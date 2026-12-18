"use client";

import React, { useState, useMemo, useRef, useEffect, useCallback } from "react";
import {
  FileSpreadsheet,
  DollarSign,
  Boxes,
  X,
  AlertCircle,
  CheckCircle2,
  Trash2,
  Barcode,
  ClipboardList,
} from "lucide-react";
import { RequestedPOItem } from "../types/requestedPo.types";
import { isExcludedHeader } from "../utils/excelParser";
import Pagination from "@/components/ui/Pagination";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import type { Row as ExcelJSRow } from "exceljs";

import SearchBar from "@/components/ui/SearchBar";
interface POItemsTableProps {
  items: RequestedPOItem[];
  poNumber?: string;
  columns?: string[];
  onClose?: () => void;
  readOnly?: boolean;
  onDeletePo?: () => void;
  onItemsChange?: (updatedItems: RequestedPOItem[]) => void;
  targetHeight?: number | null;
  isDesktop?: boolean;
  scrollRef?: React.RefObject<HTMLDivElement | null>;
  cardRef?: React.RefObject<HTMLDivElement | null>;
}

function getHeaderAlignment(colName: string): string {
  void colName;
  return "text-left";
}

function getCellAlignment(colName: string): string {
  void colName;
  return "text-left";
}

// Check if search code matches an item's ASIN or SKU (with O vs 0 normalization)
function isMatch(item: RequestedPOItem, searchCode: string): boolean {
  const s = searchCode.replace(/[\r\n\t]/g, "").trim().toLowerCase();
  if (!s) return false;

  // Support 'o' <-> '0' in case user typed letter O instead of digit 0 (e.g. BOFTG... vs B0FTG...)
  const sAlt = s.startsWith("bo") ? "b0" + s.slice(2) : s.startsWith("b0") ? "bo" + s.slice(2) : s;

  const checkVal = (val?: unknown): boolean => {
    if (!val) return false;
    const v = String(val).trim().toLowerCase();
    return v === s || v === sAlt;
  };

  if (checkVal(item.asin)) return true;
  if (checkVal(item.sku)) return true;

  if (item.rawData) {
    for (const [k, val] of Object.entries(item.rawData)) {
      const normKey = k.toLowerCase().replace(/[^a-z0-9]/g, "");
      if (
        (normKey === "asin" ||
          normKey === "externalid" ||
          normKey === "vendorsku" ||
          normKey === "sku" ||
          normKey === "modelnumber") &&
        checkVal(val)
      ) {
        return true;
      }
    }
  }

  return false;
}

function renderCellValue(
  item: RequestedPOItem,
  colName: string,
  isHighlighted: boolean = false,
  currentScanInput: string = ""
) {
  const colNorm = colName.toLowerCase().replace(/[^a-z0-9]/g, "");

  // 1. Scanned Quantity Column (matches user request: shows scanned count)
  if (colNorm.includes("scanned")) {
    const scanned = item.scannedQuantity || 0;
    if (scanned > 0) {
      return (
        <span className="inline-flex items-center justify-center min-w-[28px] px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-400">
          {scanned}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center justify-center min-w-[28px] px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-400 border border-slate-200 dark:bg-white/[0.04] dark:text-slate-500">
        0
      </span>
    );
  }

  // 2. Quantity Requested Column (decrements as item is scanned: e.g. 5 -> 4 -> 3...)
  if (
    colNorm.includes("requested") ||
    (colNorm.includes("qty") &&
      !colNorm.includes("asn") &&
      !colNorm.includes("received") &&
      !colNorm.includes("accepted"))
  ) {
    const requestedQty = item.initialQuantity ?? item.quantity;
    return (
      <span className="inline-flex items-center justify-center min-w-[28px] px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 dark:bg-[#1A160E] dark:text-[#E8C16D]">
        {requestedQty}
      </span>
    );
  }

  // Look up rawData or top-level item property
  let val: unknown = item.rawData ? item.rawData[colName] : undefined;
  if ((val === undefined || val === null) && item.rawData) {
    const targetNorm = colName.toLowerCase().replace(/[^a-z0-9]/g, "");
    for (const [k, v] of Object.entries(item.rawData)) {
      if (k.toLowerCase().replace(/[^a-z0-9]/g, "") === targetNorm) {
        val = v;
        break;
      }
    }
  }
  if (val === undefined || val === null) {
    const norm = colName.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (norm === "sku" || norm === "externalid") val = item.sku;
    else if (norm === "asin") val = item.asin;
    else if (norm.includes("qty") || norm.includes("quant")) val = item.quantity;
    else if (norm.includes("cost") || norm.includes("price")) val = item.unitPrice;
    else if (norm.includes("total") || norm.includes("amount")) val = item.totalAmount;
    else if (norm === "hsn") val = item.hsn;
    else val = (item as Record<string, unknown>)[colName];
  }

  if (val === undefined || val === null || String(val).trim() === "" || val === "-") {
    return <span className="text-slate-300 dark:text-slate-600">-</span>;
  }

  // SKU / ASIN / External Id: Badge
  if (colNorm === "sku" || colNorm === "externalid" || colNorm === "asin") {
    const cleanScan = currentScanInput.replace(/[\r\n\t]/g, "").trim();
    const isMatchingScan =
      cleanScan.length >= 3 &&
      (isMatch(item, cleanScan) ||
        (item.asin && item.asin.toLowerCase().includes(cleanScan.toLowerCase())));
    const isAsinHighlight = colNorm === "asin" && (isHighlighted || isMatchingScan);

    return (
      <span
        className={cn(
          "inline-flex items-center px-2 py-0.5 rounded-xl font-bold border font-mono whitespace-nowrap transition-all",
          isAsinHighlight
            ? "bg-slate-100 border-[#D4C5A5] dark:bg-white/[0.08] dark:border-[#D4C5A5]/40"
            : "bg-slate-100 text-slate-900 border-slate-200 dark:bg-white/[0.06] dark:text-[#E8C16D] dark:border-white/[0.1]"
        )}
      >
        {isAsinHighlight ? (
          <span className="bg-[#EEE2C8] text-[#0A0E1A] px-1.5 py-0.5 rounded font-bold tracking-wide">
            {String(val)}
          </span>
        ) : (
          String(val)
        )}
      </span>
    );
  }

  // Quantity columns (ASN quantity, Quantity received, Accepted quantity, etc.): Pill Badge
  if (colNorm.includes("qty") || colNorm.includes("quant")) {
    const num = Number(String(val).replace(/[^0-9.-]/g, ""));
    const displayNum = !isNaN(num) && num > 0 ? num : String(val);
    if (!displayNum || displayNum === "-") {
      return <span className="text-slate-300 dark:text-slate-600">-</span>;
    }
    return (
      <span className="inline-flex items-center justify-center min-w-[28px] px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 dark:bg-[#1A160E] dark:text-[#E8C16D]">
        {displayNum}
      </span>
    );
  }

  // Price / Cost / Amount columns: Currency formatted
  if (colNorm.includes("cost") || colNorm.includes("price") || colNorm.includes("amount") || colNorm === "rate") {
    const cleanNum = typeof val === "number" ? val : parseFloat(String(val).replace(/[^0-9.-]/g, ""));
    if (!isNaN(cleanNum) && cleanNum > 0) {
      return (
        <span className="font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap">
          ₹{cleanNum.toLocaleString("en-IN", { minimumFractionDigits: cleanNum % 1 !== 0 ? 2 : 0 })}
        </span>
      );
    }
    return <span className="text-slate-300 dark:text-slate-600">-</span>;
  }

  // Default clean text cell
  return (
    <span className="font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
      {String(val)}
    </span>
  );
}

// Extract the "Accepted Quantity" value for an item from rawData or top-level fields
function getAcceptedQty(item: RequestedPOItem): number | null {
  if (item.packableQuantity != null) return item.packableQuantity;
  // Check rawData keys for an "accepted" quantity column
  if (item.rawData) {
    for (const [k, v] of Object.entries(item.rawData)) {
      const norm = k.toLowerCase().replace(/[^a-z0-9]/g, "");
      if (norm.includes("accepted") && (norm.includes("qty") || norm.includes("quant"))) {
        const text = String(v ?? "").trim();
        if (!text || text === "-") return 0;
        const num = Number(text.replace(/[^0-9.-]/g, ""));
        return Number.isFinite(num) && num >= 0 ? num : 0;
      }
    }
  }
  return null;
}

function getPicklistAcceptedQty(item: RequestedPOItem): number | null {
  if (item.packableQuantity != null) return item.packableQuantity;
  if (!item.rawData) return null;

  for (const [key, value] of Object.entries(item.rawData)) {
    const norm = key.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (!norm.includes("accepted") || (!norm.includes("qty") && !norm.includes("quant"))) continue;

    const text = String(value ?? "").trim();
    if (!text || text === "-") return 0;

    const quantity = Number(text.replace(/[^0-9.-]/g, ""));
    return Number.isFinite(quantity) && quantity >= 0 ? quantity : 0;
  }

  return null;
}

// Download a print-ready PO picklist using Amazon's restrained table styling.
async function downloadPicklist(items: RequestedPOItem[], poNumber?: string) {
  const skuRows = new Map<string, { sku: string; quantity: number }>();

  for (const item of items) {
    const acceptedQty = getPicklistAcceptedQty(item);
    const quantity = acceptedQty !== null
      ? acceptedQty
      : (item.initialQuantity ?? item.quantity ?? 0);
    if (quantity <= 0) continue;

    const sku = String(item.sku || item.asin || "UNKNOWN-SKU").trim();
    const normalizedSku = sku.toUpperCase();
    const existing = skuRows.get(normalizedSku);

    if (existing) {
      existing.quantity += quantity;
    } else {
      skuRows.set(normalizedSku, { sku, quantity });
    }
  }

  try {
    const [{ default: ExcelJS }, { saveAs }] = await Promise.all([
      import("exceljs"),
      import("file-saver"),
    ]);
    const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
    const picklistItems = [...skuRows.values()].sort((a, b) => {
      return collator.compare(a.sku, b.sku);
    });
    const hasRightBlock = picklistItems.length > 1;

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "OrderOS";
    const worksheet = workbook.addWorksheet("PO Picklist");
    worksheet.columns = hasRightBlock
      ? [
          { key: "leftSku", width: 34 },
          { key: "leftQty", width: 13 },
          { key: "spacer", width: 4 },
          { key: "rightSku", width: 34 },
          { key: "rightQty", width: 13 },
        ]
      : [
          { key: "sku", width: 38 },
          { key: "quantity", width: 14 },
        ];
    worksheet.views = [{ state: "frozen", ySplit: 2, activeCell: "A3" }];
    worksheet.pageSetup = {
      paperSize: 9,
      orientation: "portrait",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      horizontalCentered: true,
      margins: { left: 0.25, right: 0.25, top: 0.45, bottom: 0.5, header: 0.25, footer: 0.25 },
    };
    worksheet.pageSetup.printTitlesRow = "2:2";
    worksheet.headerFooter.oddHeader = "&C&B  PURCHASE ORDER PICKLIST  &B";
    const totalQuantity = picklistItems.reduce((total, item) => total + item.quantity, 0);
    worksheet.headerFooter.oddFooter = `&L Total Qty: ${totalQuantity} &R Page &P of &N `;

    const generatedOn = new Date().toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
    const lastColumn = hasRightBlock ? 5 : 2;
    const generatedRow = worksheet.addRow([`Picklist Generated on: ${generatedOn}`]);
    worksheet.mergeCells(generatedRow.number, 1, generatedRow.number, lastColumn);
    generatedRow.height = 24;
    const generatedCell = generatedRow.getCell(1);
    generatedCell.font = { bold: true, size: 10, name: "Calibri", color: { argb: "FF0F172A" } };
    generatedCell.alignment = { vertical: "middle", horizontal: "center" };

    const styleHeaderRow = (row: ExcelJSRow) => {
      row.height = 20;
      row.eachCell({ includeEmpty: true }, (cell, columnNumber) => {
        if (hasRightBlock && columnNumber === 3) return;
        cell.font = { bold: true, size: 10, name: "Calibri", color: { argb: "FF000000" } };
        cell.alignment = { vertical: "middle", horizontal: "center" };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };
        cell.border = {
          top: { style: "thin", color: { argb: "FFD4D4D8" } },
          left: { style: "thin", color: { argb: "FFD4D4D8" } },
          bottom: { style: "medium", color: { argb: "FF000000" } },
          right: { style: "thin", color: { argb: "FFD4D4D8" } },
        };
      });
    };

    const styleItemRow = (row: ExcelJSRow, rowIndex: number) => {
      row.height = 16;
      row.eachCell({ includeEmpty: true }, (cell, columnNumber) => {
        if (hasRightBlock && columnNumber === 3) return;
        cell.font = { size: 10, name: "Calibri", color: { argb: "FF000000" } };
        cell.alignment = {
          vertical: "middle",
          horizontal: columnNumber === 1 || columnNumber === 4 ? "left" : "center",
        };
        cell.border = {
          top: { style: "thin", color: { argb: "FFE2E8F0" } },
          left: { style: "thin", color: { argb: "FFE2E8F0" } },
          bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
          right: { style: "thin", color: { argb: "FFE2E8F0" } },
        };
        if (rowIndex % 2 === 1) {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFAFAF9" } };
        }
        if (columnNumber === 2 || columnNumber === 5) cell.numFmt = "#,##0";
      });
    };

    const headerRow = worksheet.addRow(
      hasRightBlock ? ["SKU", "Qty", "", "SKU", "Qty"] : ["SKU", "Qty"]
    );
    styleHeaderRow(headerRow);

    const leftCount = hasRightBlock ? Math.ceil(picklistItems.length / 2) : picklistItems.length;
    const leftItems = picklistItems.slice(0, leftCount);
    const rightItems = hasRightBlock ? picklistItems.slice(leftCount) : [];
    for (let index = 0; index < leftCount; index++) {
      const leftItem = leftItems[index];
      const rightItem = rightItems[index];
      const row = worksheet.addRow(
        hasRightBlock
          ? [leftItem.sku, leftItem.quantity, "", rightItem?.sku ?? "", rightItem?.quantity ?? ""]
          : [leftItem.sku, leftItem.quantity]
      );
      styleItemRow(row, index);
    }

    const signatureSpacer = worksheet.addRow([]);
    signatureSpacer.height = 10;
    const signatureRow = worksheet.addRow([]);
    signatureRow.height = 30;
    if (hasRightBlock) {
      signatureRow.getCell(1).value = "Time: __________________________";
      signatureRow.getCell(4).value = "Signature: __________________________";
      worksheet.mergeCells(signatureRow.number, 1, signatureRow.number, 2);
      worksheet.mergeCells(signatureRow.number, 4, signatureRow.number, 5);
      signatureRow.getCell(1).alignment = { vertical: "bottom", horizontal: "center" };
      signatureRow.getCell(4).alignment = { vertical: "bottom", horizontal: "center" };
    } else {
      signatureRow.getCell(1).value = "Time: __________________________";
      signatureRow.getCell(1).alignment = { vertical: "bottom", horizontal: "left" };
      const secondSignatureRow = worksheet.addRow(["Signature: __________________________"]);
      secondSignatureRow.height = 30;
      worksheet.mergeCells(secondSignatureRow.number, 1, secondSignatureRow.number, 2);
      secondSignatureRow.getCell(1).alignment = { vertical: "bottom", horizontal: "left" };
    }
    [signatureRow, worksheet.lastRow].forEach((row) => {
      if (!row) return;
      row.eachCell({ includeEmpty: true }, (cell) => {
        cell.font = { bold: true, size: 10, name: "Calibri", color: { argb: "FF0F172A" } };
      });
    });

    worksheet.pageSetup.printArea = `A1:${hasRightBlock ? "E" : "B"}${worksheet.lastRow?.number ?? 1}`;

    const poSuffix = poNumber ? `_${poNumber.replace(/[<>:"/\\|?*]/g, "_")}` : "";
    const fileName = `Picklist_PO${poSuffix}.xlsx`;
    const buffer = await workbook.xlsx.writeBuffer();
    saveAs(
      new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
      fileName
    );
    toast.success(`Picklist downloaded: ${fileName}`);
  } catch (error) {
    console.error("Failed to generate PO picklist:", error);
    toast.error("Failed to generate the PO picklist.");
  }
}

export default function POItemsTable({
  items,
  poNumber,
  columns,
  onClose,
  onDeletePo,
  onItemsChange,
  targetHeight,
  isDesktop,
  scrollRef,
  cardRef,
}: POItemsTableProps) {
  // Normalize items to ensure initialQuantity and scannedQuantity are present
  const [prevItems, setPrevItems] = useState(items);
  const [currentItems, setCurrentItems] = useState<RequestedPOItem[]>(() =>
    items.map((it) => ({
      ...it,
      initialQuantity: it.initialQuantity ?? it.quantity ?? 1,
      scannedQuantity: it.scannedQuantity ?? 0,
    }))
  );

  // Sync state when props change during render (standard React pattern without effects)
  if (items !== prevItems) {
    setPrevItems(items);
    setCurrentItems(
      items.map((it) => ({
        ...it,
        initialQuantity: it.initialQuantity ?? it.quantity ?? 1,
        scannedQuantity: it.scannedQuantity ?? 0,
      }))
    );
  }

  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Scan & Highlight state
  const [scanInput, setScanInput] = useState("");
  const [highlightedItemId, setHighlightedItemId] = useState<string | null>(null);
  const [inputFlash, setInputFlash] = useState<"success" | "warning" | "error" | null>(null);

  const scanInputRef = useRef<HTMLInputElement>(null);
  const isScanningRef = useRef(false);
  const acceptedLimitToastRef = useRef<string | null>(null);
  const autoScanTimerRef = useRef<NodeJS.Timeout | null>(null);
  const highlightTimerRef = useRef<NodeJS.Timeout | null>(null);
  const flashTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Highlight only the ASIN number inside the input when it matches an item in this PO or was just scanned
  const shouldHighlightInput = useMemo(() => {
    if (inputFlash === "success") return true;
    const trimmed = scanInput.replace(/[\r\n\t]/g, "").trim().toLowerCase();
    if (trimmed.length < 3) return false;
    return currentItems.some((it) => {
      const asin = (it.asin || "").toLowerCase();
      const sku = (it.sku || "").toLowerCase();
      return (
        asin.startsWith(trimmed) ||
        sku.startsWith(trimmed) ||
        isMatch(it, trimmed)
      );
    });
  }, [scanInput, currentItems, inputFlash]);

  // Audio feedback helper matching AWB scan sounds
  const playSound = async (type: "success" | "alreadyScanned" | "warning") => {
    if (typeof window === "undefined") return;
    try {
      const soundFile =
        type === "success"
          ? "/sounds/success.wav"
          : type === "alreadyScanned"
          ? "/sounds/alreadyScanne.wav"
          : "/sounds/warning.wav";

      const audio = new Audio(soundFile);
      audio.currentTime = 0;
      await audio.play();
    } catch (error) {
      console.warn("Audio playback error:", error);
    }
  };

  const refocusScanInput = useCallback(() => {
    requestAnimationFrame(() => {
      scanInputRef.current?.focus();
      scanInputRef.current?.select();
    });
    const t = setTimeout(() => {
      scanInputRef.current?.focus();
      scanInputRef.current?.select();
    }, 40);
    return () => clearTimeout(t);
  }, []);

  // Auto-focus scanner input on mount
  useEffect(() => {
    refocusScanInput();
  }, [refocusScanInput]);

  // Clean up timers on unmount
  useEffect(() => {
    return () => {
      if (autoScanTimerRef.current) clearTimeout(autoScanTimerRef.current);
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    };
  }, []);

  // Smoothly scroll the highlighted row into view
  useEffect(() => {
    if (highlightedItemId) {
      const rowEl = document.querySelector<HTMLTableRowElement>(
        `[data-po-item-id="${highlightedItemId}"]`
      );
      if (rowEl) {
        rowEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    }
  }, [highlightedItemId]);

  // Scroll table back to top when page, pageSize, or search query changes
  useEffect(() => {
    if (scrollRef?.current) {
      scrollRef.current.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [page, pageSize, searchQuery, scrollRef]);

  // Global keydown fallback: refocus scanner on typing if outside search/inputs
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tagName = target?.tagName?.toLowerCase();
      if (tagName === "input" || tagName === "textarea" || tagName === "select") {
        return;
      }
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        scanInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, []);

  // Check if this record is legacy
  const isLegacyPO = useMemo(() => {
    return (!columns || columns.length === 0) && currentItems.length > 0 && !currentItems[0]?.rawData;
  }, [columns, currentItems]);

  // Dynamic columns strictly inserting "SCANNED QUANTITY" right after "QUANTITY REQUESTED"
  const dynamicColumns = useMemo(() => {
    let rawCols: string[] = [];
    if (columns && columns.length > 0) {
      rawCols = [...columns];
    } else if (currentItems.length > 0 && currentItems[0]?.rawData) {
      rawCols = Object.keys(currentItems[0].rawData);
    }

    let filtered = rawCols.filter((col) => !isExcludedHeader(col));

    if (filtered.length === 0) {
      filtered = [
        "ASIN",
        "SKU",
        "QUANTITY REQUESTED",
        "SCANNED QUANTITY",
        "UNIT PRICE",
        "TOTAL AMOUNT",
        "HSN",
      ];
    } else {
      // Ensure "SCANNED QUANTITY" column is present
      const hasScannedCol = filtered.some((c) => {
        const n = c.toLowerCase().replace(/[^a-z0-9]/g, "");
        return n.includes("scanned");
      });

      if (!hasScannedCol) {
        // Find index of QUANTITY REQUESTED
        const qtyReqIdx = filtered.findIndex((c) => {
          const n = c.toLowerCase().replace(/[^a-z0-9]/g, "");
          return n.includes("requested");
        });

        if (qtyReqIdx >= 0) {
          filtered.splice(qtyReqIdx + 1, 0, "SCANNED QUANTITY");
        } else {
          // If no requested col, find any quantity col
          const anyQtyIdx = filtered.findIndex((c) => {
            const n = c.toLowerCase().replace(/[^a-z0-9]/g, "");
            return n.includes("qty") || n.includes("quant");
          });
          if (anyQtyIdx >= 0) {
            filtered.splice(anyQtyIdx + 1, 0, "SCANNED QUANTITY");
          } else {
            filtered.splice(Math.min(2, filtered.length), 0, "SCANNED QUANTITY");
          }
        }
      }
    }

    return filtered;
  }, [columns, currentItems]);

  const filteredItems = useMemo(() => {
    if (!searchQuery.trim()) return currentItems;
    const q = searchQuery.toLowerCase();
    return currentItems.filter((item) => {
      if (item.sku?.toLowerCase().includes(q)) return true;
      if (item.asin?.toLowerCase().includes(q)) return true;
      if (item.hsn?.toLowerCase().includes(q)) return true;
      if (item.rawData) {
        return Object.values(item.rawData).some((v) =>
          String(v).toLowerCase().includes(q)
        );
      }
      return false;
    });
  }, [currentItems, searchQuery]);

  const totalScanned = currentItems.reduce((acc, it) => acc + (it.scannedQuantity || 0), 0);
  const totalInitialUnits = currentItems.reduce(
    (acc, it) => acc + (it.packableQuantity ?? it.initialQuantity ?? it.quantity ?? 0),
    0
  );

  const totalAmount =
    Math.round(
      currentItems.reduce((acc, it) => acc + (it.totalAmount || 0), 0) * 100
    ) / 100;

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paginatedItems = filteredItems.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const handleSearchChange = (val: string) => {
    setSearchQuery(val);
    setPage(1);
  };

  // Barcode / ASIN scanning handler matching AWB scan behavior
  const handleScanBarcode = async (barcodeText?: string) => {
    if (autoScanTimerRef.current) {
      clearTimeout(autoScanTimerRef.current);
      autoScanTimerRef.current = null;
    }
    if (isScanningRef.current) return;
    isScanningRef.current = true;

    try {
      const raw = (barcodeText ?? scanInput).replace(/[\r\n\t]/g, "").trim();
      if (!raw) return;

      const clean = raw;

      // Find the item in current list where remaining requested quantity > 0
      const matchedIdx = currentItems.findIndex((it) => {
        if (!isMatch(it, clean)) return false;
        const acceptedQty = getAcceptedQty(it);
        const limit = acceptedQty !== null ? acceptedQty : (it.initialQuantity ?? it.quantity);
        const scanned = it.scannedQuantity || 0;
        return limit - scanned > 0;
      });

      if (matchedIdx >= 0) {
        // SUCCESS CASE: Increment scanned while keeping requested quantity unchanged.
        const targetItem = currentItems[matchedIdx];
        const newScanned = (targetItem.scannedQuantity || 0) + 1;

        const updatedItem: RequestedPOItem = {
          ...targetItem,
          initialQuantity: targetItem.initialQuantity ?? targetItem.quantity,
          scannedQuantity: newScanned,
          rawData: targetItem.rawData
            ? {
                ...targetItem.rawData,
                "SCANNED QUANTITY": newScanned,
                "Scanned Quantity": newScanned,
              }
            : undefined,
        };

        const updatedList = [...currentItems];
        updatedList[matchedIdx] = updatedItem;
        setCurrentItems(updatedList);
        onItemsChange?.(updatedList);

        // Flash input box green
        setInputFlash("success");

        // Highlight table row for 1500 milliseconds
        setHighlightedItemId(updatedItem.id);
        if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
        highlightTimerRef.current = setTimeout(() => {
          setHighlightedItemId(null);
        }, 1500);

        // If item is on another pagination page, switch to that page automatically
        const itemIdxInFiltered = filteredItems.findIndex((it) => it.id === targetItem.id);
        if (itemIdxInFiltered >= 0) {
          const targetPage = Math.floor(itemIdxInFiltered / pageSize) + 1;
          if (targetPage !== page) setPage(targetPage);
        }

        await playSound("success");

        // Keep input green with scanned text for 350ms, then clear and refocus
        if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
        flashTimerRef.current = setTimeout(() => {
          setScanInput("");
          setInputFlash(null);
          refocusScanInput();
        }, 350);

        return;
      }

      // ALREADY FULLY SCANNED CASE
      const alreadyFullItem = currentItems.find((it) => isMatch(it, clean));
      if (alreadyFullItem) {
        const acceptedQty = getAcceptedQty(alreadyFullItem);
        const limit = acceptedQty !== null ? acceptedQty : (alreadyFullItem.initialQuantity ?? alreadyFullItem.quantity);
        const scanned = alreadyFullItem.scannedQuantity || 0;
        const overLimit = scanned >= limit;

        setInputFlash("warning");
        setHighlightedItemId(alreadyFullItem.id);
        if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
        highlightTimerRef.current = setTimeout(() => {
          setHighlightedItemId(null);
        }, 1500);

        if (overLimit) {
          if (acceptedLimitToastRef.current !== clean) {
            toast.error(
              `ASIN "${alreadyFullItem.asin || clean}" has reached its accepted quantity limit (${limit}).`
            );
          }
          acceptedLimitToastRef.current = clean;
        } else {
          toast.warning(`ASIN "${alreadyFullItem.asin || clean}" is already fully scanned.`);
        }

        await playSound("alreadyScanned");

        if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
        flashTimerRef.current = setTimeout(() => {
          setInputFlash(null);
          refocusScanInput();
        }, 700);

        return;
      }

      // NOT FOUND CASE (only triggered when explicitly pressing Enter or clicking Scan)
      setInputFlash("error");
      await playSound("warning");
      toast.error(`Invalid Barcode: ASIN "${clean}" not found.`);

      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
      flashTimerRef.current = setTimeout(() => {
        setInputFlash(null);
        refocusScanInput();
      }, 700);
    } finally {
      isScanningRef.current = false;
    }
  };

  // Auto-scan logic on input change:
  // When number code is right, in milliseconds it automatically selects and adds!
  // Never interrupts typing with premature errors!
  const handleScanInputChange = (val: string) => {
    setScanInput(val);

    if (autoScanTimerRef.current) {
      clearTimeout(autoScanTimerRef.current);
      autoScanTimerRef.current = null;
    }

    const trimmed = val.replace(/[\r\n\t]/g, "").trim();
    if (acceptedLimitToastRef.current && acceptedLimitToastRef.current !== trimmed) {
      acceptedLimitToastRef.current = null;
    }
    if (!trimmed) return;

    const matchingItem = currentItems.find((it) => isMatch(it, trimmed));
    if (matchingItem) {
      const acceptedQty = getAcceptedQty(matchingItem);
      if (
        acceptedQty !== null &&
        (matchingItem.scannedQuantity || 0) >= acceptedQty
      ) {
        void handleScanBarcode(trimmed);
        return;
      }
    }

    // Check if trimmed matches an exact ASIN or SKU in this PO
    const matchesPoItem = currentItems.some((it) => {
      if (!isMatch(it, trimmed)) return false;
      const acceptedQty = getAcceptedQty(it);
      const limit = acceptedQty !== null ? acceptedQty : (it.initialQuantity ?? it.quantity);
      return (it.scannedQuantity || 0) < limit;
    });

    if (matchesPoItem) {
      // The moment the code is right, highlight input and automatically process into table after 200ms
      autoScanTimerRef.current = setTimeout(() => {
        handleScanBarcode(trimmed);
      }, 200);
    }
  };

  const handleScanKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      const val = e.currentTarget.value;
      handleScanBarcode(val);
    }
  };

  if (items.length === 0) {
    return (
      <div className="overflow-hidden rounded-2xl border border-[#E7E0D2] bg-white p-6 text-center shadow-sm dark:border-white/[0.08] dark:bg-[#0F1626] sm:rounded-3xl">
        <p className="text-sm text-slate-500 dark:text-slate-400">
          No line items found for this Purchase Order.
        </p>
      </div>
    );
  }

  return (
    <div
      ref={cardRef}
      className={cn(
        "flex max-h-full min-h-0 flex-col overflow-hidden rounded-2xl border border-[#E7E0D2] bg-white shadow-sm dark:border-white/[0.08] dark:bg-[#0F1626] sm:rounded-3xl animate-in fade-in duration-200",
        isDesktop && targetHeight ? "flex flex-col" : ""
      )}
      style={{
        height: isDesktop && targetHeight ? `${targetHeight}px` : undefined,
      }}
    >
      {/* Top Card Header with Summary and Metrics */}
      <div className="flex shrink-0 flex-col gap-2 border-b border-[#E7E0D2] bg-white px-5 py-4 dark:border-white/[0.08] dark:bg-[#0F1626] sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <div className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-[#E8C16D]/30 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]">
            <FileSpreadsheet className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-base font-black tracking-tight text-[#0A0E1A] dark:text-white sm:text-lg">
              Parsed PO Line Items {poNumber ? `(PO #${poNumber})` : ""}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Showing {filteredItems.length} of {currentItems.length} items from the uploaded file
            </p>
          </div>
        </div>

        {/* Totals Metric Pills, Scanned Progress & Close Button */}
        <div className="flex flex-wrap items-center gap-2 text-xs sm:justify-end">
          {/* Total Requested Units */}
          <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#E7E0D2] bg-[#FAF8F5] px-2.5 py-1 font-bold text-[#0A0E1A] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-slate-200">
            <Boxes className="h-4 w-4 text-[#B88728] dark:text-[#E8C16D]" />
            <span>Total Units: {totalInitialUnits.toLocaleString()}</span>
          </div>

          {/* Scanned Progress Pill */}
          <div
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-bold transition-all",
              totalScanned >= totalInitialUnits && totalInitialUnits > 0
                ? "bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700"
                : totalScanned > 0
                ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/40"
                : "bg-[#FAF8F5] text-slate-600 border-[#E7E0D2] dark:bg-[#080B11] dark:text-slate-400 dark:border-white/[0.08]"
            )}
          >
            <CheckCircle2
              className={cn(
                "h-4 w-4",
                totalScanned >= totalInitialUnits && totalInitialUnits > 0
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-emerald-500"
              )}
            />
            <span>
              Scanned: {totalScanned} / {totalInitialUnits}
            </span>
          </div>

          {/* Total Amount Pill */}
          {totalAmount > 0 && (
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200/80 bg-emerald-50/60 px-2.5 py-1 font-bold text-emerald-800 dark:border-emerald-800/40 dark:bg-emerald-950/20 dark:text-emerald-300">
              <DollarSign className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <span>Total: ₹{totalAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
            </div>
          )}

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              title="Close Line Items View"
              className="ml-1 cursor-pointer rounded-lg border border-slate-200 p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:border-white/[0.08] dark:hover:bg-white/[0.08] dark:hover:text-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Legacy Cached PO Notice Banner */}
      {isLegacyPO && (
        <div className="mx-4 my-3 flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-[#FFF9EC] p-3 text-xs dark:border-amber-800/40 dark:bg-amber-950/30">
          <div className="flex items-center gap-2 text-amber-800 dark:text-amber-200">
            <AlertCircle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              <strong>Outdated PO Data:</strong> PO #{poNumber} was saved before full column extraction. Please re-upload your Excel file to display all columns.
            </span>
          </div>
          {onDeletePo && (
            <button
              type="button"
              onClick={onDeletePo}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-600 transition-colors hover:bg-rose-100 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-400 dark:hover:bg-rose-500/20"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete & Re-upload</span>
            </button>
          )}
        </div>
      )}

      {/* Toolbar: Search Bar on Left + Picklist Button + ASIN Scan Bar on Right */}
      <div className="flex shrink-0 flex-col gap-3 border-b border-[#E7E0D2] bg-[#FAF8F5] px-4 py-4 dark:border-white/[0.08] dark:bg-[#080B11] sm:flex-row sm:items-center sm:justify-between sm:px-5">
        {/* Left: Search Bar */}
        <SearchBar
          value={searchQuery}
          onChange={handleSearchChange}
          placeholder="Search in all columns..."
          className="w-full min-w-0 flex-none shrink-0 sm:w-64"
        />

        {/* Right: Picklist + Scan Bar */}
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:max-w-xl">
          {/* Picklist Download Button */}
          <button
            type="button"
            disabled={currentItems.some(i => i.packableQuantity != null) && !totalInitialUnits}
            onClick={() => void downloadPicklist(currentItems, poNumber)}
            title="Download Picklist (SKU + Accepted Qty)"
            className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-2xl border border-[#E8C16D] bg-[#FFF9EC] px-3 text-xs font-bold text-[#0A0E1A] shadow-xs transition-all hover:bg-[#FFF3D6] active:scale-[0.98] dark:border-[#E8C16D]/40 dark:bg-[#1A160E] dark:text-[#E8C16D] dark:hover:bg-[#251F14] sm:px-3.5 sm:text-sm"
          >
            <ClipboardList className="h-4 w-4" />
            <span>Picklist</span>
          </button>

          {/* Scan ASIN Barcode Bar */}
          <div className="relative flex h-11 min-w-0 flex-1 items-center rounded-2xl border border-slate-200 bg-white shadow-2xs transition-all focus-within:border-[#E8C16D] focus-within:ring-2 focus-within:ring-[#E8C16D]/30 dark:border-white/[0.08] dark:bg-[#080B11]">
            {/* Barcode Icon */}
            <div className="absolute left-3 top-1/2 -translate-y-1/2 text-[#B88728] dark:text-[#F5C451] z-20 pointer-events-none">
              <Barcode className="h-4 w-4" />
            </div>

            {/* Highlight Backdrop: Highlights only the ASIN number with #EEE2C8 */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-0 flex select-none items-center overflow-hidden pl-9 pr-24"
            >
              {shouldHighlightInput && scanInput ? (
                <span className="inline-block bg-[#EEE2C8] text-transparent -ml-1 px-1 py-0.5 rounded font-mono font-bold text-xs sm:text-sm whitespace-pre">
                  {scanInput}
                </span>
              ) : null}
            </div>

            {/* Input field */}
            <input aria-label="Scan ASIN Barcode (e.g. B0FTG237SS)"
              ref={scanInputRef}
              disabled={currentItems.some(i => i.packableQuantity != null) && !totalInitialUnits}
              type="text"
              value={scanInput}
              onChange={(e) => handleScanInputChange(e.target.value)}
              onKeyDown={handleScanKeyDown}
              onFocus={refocusScanInput}
              placeholder="Scan ASIN Barcode (e.g. B0FTG237SS)..."
              autoComplete="off"
              spellCheck={false}
              className={cn(
                "relative z-10 h-full w-full bg-transparent pl-9 pr-24 font-mono text-xs font-bold outline-none sm:text-sm",
                shouldHighlightInput && scanInput
                  ? "text-[#0A0E1A] dark:text-[#0A0E1A]"
                  : "text-[#0A0E1A] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 placeholder:font-normal"
              )}
            />

            {/* Scan button */}
            <button
              type="button"
              onClick={() => handleScanBarcode()}
              disabled={!scanInput.trim()}
              className="absolute right-1.5 z-20 h-8 cursor-pointer rounded-xl bg-[#E8C16D] px-3.5 text-xs font-bold text-[#0A0E1A] shadow-xs transition-all hover:bg-[#d4af5a] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 dark:bg-[#F5C451] dark:text-[#080B11] dark:hover:bg-[#e0b040]"
            >
              Scan
            </button>
          </div>
        </div>
      </div>

      {/* Items Table matching signature OrderOS Dark & Gold table style */}
      <div
        ref={scrollRef}
        className={cn(
          "custom-scrollbar w-full min-h-0 overflow-x-auto overflow-y-auto",
          isDesktop && targetHeight ? "flex-1 overflow-y-auto min-h-0 custom-scrollbar" : ""
        )}
      >
        <table className="relative w-full min-w-[950px] border-collapse text-left font-sans">
          {/* Header styled with Dark Obsidian & Gold palette */}
          <thead className="sticky top-0 z-10 border-b border-[#F5E6BE] bg-[#FEFAEE] text-xs font-bold tracking-wider text-[#6A4D1D] shadow-xs select-none dark:border-white/[0.08] dark:bg-[#080B11] dark:text-[#E8C16D] sm:text-sm">
 <tr>
 <th className="w-14 whitespace-nowrap border-b border-[#F5E6BE] px-3 py-2.5 text-left text-xs font-bold tracking-wider text-[#6A4D1D] dark:border-white/[0.08] dark:text-[#E8C16D] sm:px-4 sm:py-3 sm:text-sm">
 #
 </th>
 {dynamicColumns.map((colName) => (
 <th
 key={colName}
 className={`whitespace-nowrap border-b border-[#F5E6BE] px-3 py-2.5 text-xs font-bold tracking-wider text-[#6A4D1D] dark:border-white/[0.08] dark:text-[#E8C16D] sm:px-4 sm:py-3 sm:text-sm ${getHeaderAlignment(colName)}`}
 >
 {colName}
 </th>
 ))}
 </tr>
 </thead>

          {/* Table Body */}
          <tbody className="divide-y divide-[#E7E0D2] bg-white text-xs dark:divide-white/[0.06] dark:bg-[#0F1626] sm:text-sm">
            {paginatedItems.map((item, idx) => {
              const isHighlighted = highlightedItemId === item.id;
              return (
                <tr
                  key={item.id || idx}
                  data-po-item-id={item.id}
                  className="transition-colors hover:bg-[#FAF8F5] dark:hover:bg-white/[0.06]"
                >
                  {/* Line number */}
                  <td className="px-3 py-3.5 text-left align-middle text-xs font-bold text-slate-500 sm:px-4 sm:text-sm dark:text-slate-400">
                    {(currentPage - 1) * pageSize + idx + 1}
                  </td>

                  {/* Dynamic columns */}
                  {dynamicColumns.map((colName) => (
                    <td
                      key={colName}
                      className={`px-3 py-3.5 text-left align-middle text-xs text-slate-700 sm:px-4 sm:text-sm dark:text-slate-300 ${getCellAlignment(colName)}`}
                    >
                      {renderCellValue(item, colName, isHighlighted, scanInput)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="shrink-0">
        <Pagination
          page={currentPage}
          totalPages={totalPages}
          totalRecords={filteredItems.length}
          total={filteredItems.length}
          pageSize={pageSize}
          limit={pageSize}
          itemName="records"
          variant="light"
          options={[10, 20, 50, 100]}
          className="border-t border-[#F1E8D0] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-none dark:bg-[#080B11] px-4 sm:px-6 py-3 sm:py-3.5"
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          onLimitChange={setPageSize}
        />
      </div>
    </div>
  );
}
