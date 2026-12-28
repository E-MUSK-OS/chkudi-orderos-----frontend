"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  ArrowUpDown,
  Calculator,
  Check,
  Columns3,
  Download,
  Eye,
  FileText,
  Filter,
  MoreHorizontal,
  Pencil,
  PinOff,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import DateRangePicker from "@/components/ui/DateRangePicker";
import Pagination from "@/components/ui/Pagination";
import DeleteConfirmModal from "@/components/ui/DeleteConfirmModal";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import {
  PreFinishingInvoiceRecord,
  preFinishingInvoiceService,
} from "./services/preFinishingInvoice.service";

function fmtDate(val?: string | null): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "-";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`;
}

function fmtMoney(val: number | string | undefined | null): string {
  const n = Number(val || 0);
  return `₹ ${n.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function computeStatusBadge(row: PreFinishingInvoiceRecord): {
  label: string;
  tone: "due" | "partial" | "close";
} {
  const status = String(row.paymentStatus || "Due");
  if (status === "Close" || status === "Closed") {
    return { label: "Close", tone: "close" };
  }
  if (status === "Partial") {
    return { label: "Partial", tone: "partial" };
  }
  if (row.dueDate) {
    const due = new Date(row.dueDate);
    const today = new Date();
    due.setHours(0, 0, 0, 0);
    today.setHours(0, 0, 0, 0);
    const diffDays = Math.floor(
      (today.getTime() - due.getTime()) / (1000 * 60 * 60 * 24)
    );
    if (diffDays > 0) {
      return { label: `Due [${diffDays}]`, tone: "due" };
    }
  }
  return { label: "Due", tone: "due" };
}

const COLS_LIST = [
  "PfivNo",
  "LotProduct",
  "Date",
  "Party",
  "PartyBillNo",
  "PartyChallanNo",
  "InvoiceType",
  "Qty",
  "NetAmount",
  "Paid",
  "DebitNote",
  "Pending",
  "PaymentStatus",
  "DnStatus",
] as const;

type ColKey = (typeof COLS_LIST)[number];

const COL_LABELS: Record<ColKey, string> = {
  PfivNo: "Invoice No.",
  LotProduct: "Lot No. & Product SKU.",
  Date: "Date.",
  Party: "Party.",
  PartyBillNo: "Party Bill No.",
  PartyChallanNo: "Party Challan No.",
  InvoiceType: "Invoice Type.",
  Qty: "Qty.",
  NetAmount: "Net Amount.",
  Paid: "Paid.",
  DebitNote: "Debit Note.",
  Pending: "Pending.",
  PaymentStatus: "Payment Status.",
  DnStatus: "DN Status.",
};

export default function PreFinishingInvoiceView() {
  const router = useRouter();
  const [invoices, setInvoices] = useState<PreFinishingInvoiceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Filters
  const [productSkuFilter, setProductSkuFilter] = useState("");
  const [lotNoFilter, setLotNoFilter] = useState("");
  const [partyFilter, setPartyFilter] = useState("");
  const [partyBillFilter, setPartyBillFilter] = useState("");
  const [invoiceTypeFilter, setInvoiceTypeFilter] = useState("");
  const [dateRange, setDateRange] = useState<{ start: Date | null; end: Date | null }>({
    start: null,
    end: null,
  });
  const [globalSearch, setGlobalSearch] = useState("");

  // Columns visibility
  const [visibleCols, setVisibleCols] = useState<Record<ColKey, boolean>>({
    PfivNo: true,
    LotProduct: true,
    Date: true,
    Party: true,
    PartyBillNo: true,
    PartyChallanNo: true,
    InvoiceType: true,
    Qty: true,
    NetAmount: true,
    Paid: true,
    DebitNote: true,
    Pending: true,
    PaymentStatus: true,
    DnStatus: true,
  });
  const [colsOpen, setColsOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const colsBtnRef = useRef<HTMLButtonElement | null>(null);
  const colsMenuRef = useRef<HTMLDivElement | null>(null);

  // Table Settings dropdown
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [showAggregations, setShowAggregations] = useState(true);
  const settingsBtnRef = useRef<HTMLButtonElement | null>(null);
  const settingsMenuRef = useRef<HTMLDivElement | null>(null);

  // Row Actions menu
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PreFinishingInvoiceRecord | null>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number }>({
    top: 0,
    left: 0,
  });

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [downloadBarOpen, setDownloadBarOpen] = useState(false);
  const [exportingExcel, setExportingExcel] = useState<"detail" | "sku" | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await preFinishingInvoiceService.getAll();
      setInvoices(Array.isArray(data.invoices) ? data.invoices : []);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to load pre finishing invoices"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (colsOpen && !target.closest("[data-pfiv-cols]")) {
        setColsOpen(false);
      }
      if (settingsOpen && !target.closest("[data-pfiv-settings]")) {
        setSettingsOpen(false);
      }
      if (openMenuId && !target.closest("[data-pfiv-action-menu]")) {
        setOpenMenuId(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [colsOpen, settingsOpen, openMenuId]);

  const filteredInvoices = useMemo(() => {
    return invoices.filter((row) => {
      const lotsArr = Array.isArray(row.lots) ? row.lots : [];
      const lotText = lotsArr.map((l) => l.lotNo || "").join(" ").toLowerCase();
      const skuText = lotsArr.map((l) => l.productSku || "").join(" ").toLowerCase();
      const partyText = String(row.partyName || "").toLowerCase();
      const billText = String(row.partyBillNo || "").toLowerCase();
      const challanText = (Array.isArray(row.partyChallanNos)
        ? row.partyChallanNos
        : []
      )
        .join(" ")
        .toLowerCase();

      if (
        productSkuFilter.trim() &&
        !skuText.includes(productSkuFilter.trim().toLowerCase())
      ) {
        return false;
      }
      if (lotNoFilter.trim() && !lotText.includes(lotNoFilter.trim().toLowerCase())) {
        return false;
      }
      if (partyFilter.trim() && !partyText.includes(partyFilter.trim().toLowerCase())) {
        return false;
      }
      if (
        partyBillFilter.trim() &&
        !billText.includes(partyBillFilter.trim().toLowerCase())
      ) {
        return false;
      }
      if (invoiceTypeFilter && row.invoiceType !== invoiceTypeFilter) {
        return false;
      }

      if (dateRange.start || dateRange.end) {
        const d = row.invoiceDate ? new Date(row.invoiceDate) : null;
        if (!d || Number.isNaN(d.getTime())) return false;
        if (dateRange.start) {
          const s = new Date(dateRange.start);
          s.setHours(0, 0, 0, 0);
          if (d < s) return false;
        }
        if (dateRange.end) {
          const e = new Date(dateRange.end);
          e.setHours(23, 59, 59, 999);
          if (d > e) return false;
        }
      }

      if (globalSearch.trim()) {
        const q = globalSearch.trim().toLowerCase();
        const hay = [
          row.pfivNo,
          lotText,
          skuText,
          partyText,
          billText,
          challanText,
          row.invoiceType,
          row.paymentStatus,
          row.remarks,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [
    invoices,
    productSkuFilter,
    lotNoFilter,
    partyFilter,
    partyBillFilter,
    invoiceTypeFilter,
    dateRange,
    globalSearch,
  ]);

  useEffect(() => {
    setCurrentPage(1);
  }, [
    productSkuFilter,
    lotNoFilter,
    partyFilter,
    partyBillFilter,
    invoiceTypeFilter,
    dateRange,
    globalSearch,
  ]);

  const paginatedInvoices = useMemo(() => {
    const start = (currentPage - 1) * rowsPerPage;
    return filteredInvoices.slice(start, start + rowsPerPage);
  }, [filteredInvoices, currentPage, rowsPerPage]);

  const totalQty = useMemo(
    () => filteredInvoices.reduce((acc, r) => acc + (Number(r.qty) || 0), 0),
    [filteredInvoices]
  );

  const totalNetAmount = useMemo(
    () => filteredInvoices.reduce((acc, r) => acc + (Number(r.netAmount) || 0), 0),
    [filteredInvoices]
  );

  const totalPaidAmount = useMemo(
    () => filteredInvoices.reduce((acc, r) => acc + (Number(r.paidAmount) || 0), 0),
    [filteredInvoices]
  );

  const totalDebitNoteAmount = useMemo(
    () =>
      filteredInvoices.reduce(
        (acc, r) => acc + (Number((r as { debitNoteAmount?: number }).debitNoteAmount) || 0),
        0
      ),
    [filteredInvoices]
  );

  const handleResetFilters = () => {
    setProductSkuFilter("");
    setLotNoFilter("");
    setPartyFilter("");
    setPartyBillFilter("");
    setInvoiceTypeFilter("");
    setDateRange({ start: null, end: null });
    setGlobalSearch("");
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeletingId(deleteTarget.id);
    try {
      await preFinishingInvoiceService.remove(deleteTarget.id);
      toast.success(`Deleted ${deleteTarget.pfivNo}`);
      setInvoices((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete invoice");
    } finally {
      setDeletingId(null);
    }
  };

  const toggleMenu = (e: React.MouseEvent<HTMLButtonElement>, id: string) => {
    e.stopPropagation();
    if (openMenuId === id) {
      setOpenMenuId(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    setMenuPos({
      top: rect.bottom + 6,
      left: Math.min(window.innerWidth - 176, Math.max(12, rect.right - 160)),
    });
    setOpenMenuId(id);
  };

  const activeMenuRow = useMemo(
    () => invoices.find((r) => r.id === openMenuId) || null,
    [invoices, openMenuId]
  );

  const triggerWorkbookDownload = async (
    wb: import("exceljs").Workbook,
    fileName: string
  ) => {
    const buffer = await wb.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const styleExcelSheet = (
    ws: import("exceljs").Worksheet,
    currencyCols: number[],
    percentCols: number[] = []
  ) => {
    const headerRow = ws.getRow(1);
    headerRow.font = { bold: true, size: 11, color: { argb: "FF0A0E1A" } };
    headerRow.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFBDD7EE" },
    };
    headerRow.height = 22;
    headerRow.alignment = { vertical: "middle" };

    ws.columns.forEach((col, idx) => {
      const colNo = idx + 1;
      let maxLen = String(col.header || "").length + 3;
      col.eachCell?.({ includeEmpty: false }, (cell, rowNo) => {
        if (rowNo === 1) return;
        const valLen = String(cell.value ?? "").length + 3;
        if (valLen > maxLen) maxLen = valLen;
        if (currencyCols.includes(colNo) && typeof cell.value === "number") {
          cell.numFmt = "₹#,##0.00";
        } else if (percentCols.includes(colNo) && typeof cell.value === "number") {
          cell.numFmt = "0.00%";
        }
      });
      col.width = Math.min(Math.max(maxLen, 10), 34);
    });
  };

  const addExcelTotalsRow = (
    ws: import("exceljs").Worksheet,
    totals: Record<string, number>,
    colCount: number
  ) => {
    const row = ws.addRow(totals);
    row.font = { bold: true, size: 11, color: { argb: "FF0A0E1A" } };
    row.height = 20;
    for (let c = 1; c <= colCount; c++) {
      const cell = row.getCell(c);
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFD9D9D9" },
      };
      cell.border = {
        top: { style: "thin", color: { argb: "FF808080" } },
        bottom: { style: "double", color: { argb: "FF808080" } },
      };
    }
  };

  const handleDownloadDetailExcel = async () => {
    if (filteredInvoices.length === 0) {
      toast.info("No invoice records to export.");
      return;
    }
    try {
      setExportingExcel("detail");
      const ExcelJS = (await import("exceljs")).default;
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet("PreFinishingInvoice");

      ws.columns = [
        { header: "Invoice No", key: "invoiceNo" },
        { header: "Date", key: "date" },
        { header: "Party Name", key: "partyName" },
        { header: "Party Bill No", key: "partyBillNo" },
        { header: "Party Challan No", key: "partyChallanNo" },
        { header: "Invoice Type", key: "invoiceType" },
        { header: "Net Amount", key: "netAmount" },
        { header: "Broker Name", key: "brokerName" },
        { header: "Lot No", key: "lotNo" },
        { header: "Product SKU", key: "productSku" },
        { header: "Return Sr No", key: "returnSrNo" },
        { header: "HSN Code", key: "hsnCode" },
        { header: "Process Name", key: "processName" },
        { header: "Received Qty", key: "receivedQty" },
        { header: "Process Rate", key: "processRate" },
        { header: "Short Qty", key: "shortQty" },
        { header: "Short Qty Rate", key: "shortQtyRate" },
        { header: "Total Amount", key: "totalAmount" },
        { header: "Add Amount", key: "addAmount" },
        { header: "Less Amount", key: "lessAmount" },
        { header: "GST %", key: "gstPct" },
        { header: "Total GST", key: "totalGst" },
        { header: "TDS Amount", key: "tdsAmount" },
        { header: "TCS Amount", key: "tcsAmount" },
        { header: "Round Off", key: "roundOff" },
        { header: "Remark", key: "remark" },
        { header: "Uploaded Document", key: "uploadedDocument" },
      ];

      const detailTotals = {
        netAmount: 0,
        receivedQty: 0,
        processRate: 0,
        shortQty: 0,
        shortQtyRate: 0,
        totalAmount: 0,
        addAmount: 0,
        lessAmount: 0,
        totalGst: 0,
        tdsAmount: 0,
        tcsAmount: 0,
        roundOff: 0,
      };

      for (const inv of filteredInvoices) {
        const items =
          Array.isArray(inv.items) && inv.items.length > 0 ? inv.items : [null];
        const b = inv.addLessBreakdown;
        const dateStr = fmtDate(inv.invoiceDate);

        items.forEach((item, idx) => {
          const challan =
            item?.partyChallanNo ||
            (Array.isArray(inv.partyChallanNos)
              ? inv.partyChallanNos[idx] ?? inv.partyChallanNos[0] ?? ""
              : "");
          const netAmtVal = idx === 0 ? Number(inv.netAmount || 0) : null;
          const receivedQtyVal = Number(item?.qty || 0);
          const processRateVal = Number(item?.rate || 0);
          const shortQtyVal = Number(item?.shortQty || 0);
          const shortQtyRateVal = Number(item?.shortQtyRate || 0);
          const totalAmtVal = Number(item?.amount ?? inv.subTotal ?? 0);
          const addAmtVal = Number(b?.addAmount ?? 0);
          const lessAmtVal = Number(b?.lessAmount ?? 0);
          const totalGstVal = Number(b?.gstAmount ?? inv.taxAmount ?? 0);
          const tdsAmtVal = Number(b?.tdsAmount ?? 0);
          const tcsAmtVal = Number(b?.tcsAmount ?? 0);
          const roundOffVal = Number(inv.roundOffValue ?? inv.roundOff ?? 0);

          if (netAmtVal !== null) detailTotals.netAmount += netAmtVal;
          detailTotals.receivedQty += receivedQtyVal;
          detailTotals.processRate += processRateVal;
          detailTotals.shortQty += shortQtyVal;
          detailTotals.shortQtyRate += shortQtyRateVal;
          detailTotals.totalAmount += totalAmtVal;
          detailTotals.addAmount += addAmtVal;
          detailTotals.lessAmount += lessAmtVal;
          detailTotals.totalGst += totalGstVal;
          detailTotals.tdsAmount += tdsAmtVal;
          detailTotals.tcsAmount += tcsAmtVal;
          detailTotals.roundOff += roundOffVal;

          ws.addRow({
            invoiceNo: idx === 0 ? inv.pfivNo || "" : "",
            date: dateStr,
            partyName: idx === 0 ? inv.partyName || "" : "",
            partyBillNo: idx === 0 ? inv.partyBillNo || "" : "",
            partyChallanNo: challan,
            invoiceType: idx === 0 ? inv.invoiceType || "" : "",
            netAmount: netAmtVal,
            brokerName: idx === 0 ? inv.brokerName || "" : "",
            lotNo: item?.lotNo || "",
            productSku: item?.productSku || "",
            returnSrNo: item?.pfrNo || "",
            hsnCode: item?.hsnCode || "",
            processName: item?.processName || "",
            receivedQty: receivedQtyVal,
            processRate: processRateVal,
            shortQty: shortQtyVal,
            shortQtyRate: shortQtyRateVal,
            totalAmount: totalAmtVal,
            addAmount: addAmtVal,
            lessAmount: lessAmtVal,
            gstPct: Number(b?.gstPercent ?? item?.taxPct ?? 0) / 100,
            totalGst: totalGstVal,
            tdsAmount: tdsAmtVal,
            tcsAmount: tcsAmtVal,
            roundOff: roundOffVal,
            remark: inv.remarks || "",
            uploadedDocument: "",
          });
        });
      }

      styleExcelSheet(ws, [7, 15, 17, 18, 19, 20, 22, 23, 24, 25], [21]);
      addExcelTotalsRow(
        ws,
        {
          netAmount: Number(detailTotals.netAmount.toFixed(2)),
          receivedQty: Number(detailTotals.receivedQty.toFixed(2)),
          processRate: Number(detailTotals.processRate.toFixed(2)),
          shortQty: Number(detailTotals.shortQty.toFixed(2)),
          shortQtyRate: Number(detailTotals.shortQtyRate.toFixed(2)),
          totalAmount: Number(detailTotals.totalAmount.toFixed(2)),
          addAmount: Number(detailTotals.addAmount.toFixed(2)),
          lessAmount: Number(detailTotals.lessAmount.toFixed(2)),
          totalGst: Number(detailTotals.totalGst.toFixed(2)),
          tdsAmount: Number(detailTotals.tdsAmount.toFixed(2)),
          tcsAmount: Number(detailTotals.tcsAmount.toFixed(2)),
          roundOff: Number(detailTotals.roundOff.toFixed(2)),
        },
        27
      );
      await triggerWorkbookDownload(wb, "PreFinishingInvoice.xlsx");
      setDownloadBarOpen(false);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to export Excel (Detail)"
      );
    } finally {
      setExportingExcel(null);
    }
  };

  const handleDownloadSkuWiseExcel = async () => {
    if (filteredInvoices.length === 0) {
      toast.info("No invoice records to export.");
      return;
    }
    try {
      setExportingExcel("sku");
      const ExcelJS = (await import("exceljs")).default;
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet("PreFinishingInvoice(SKU-WISE)");

      ws.columns = [
        { header: "Lot No", key: "lotNo" },
        { header: "Product SKU", key: "productSku" },
        { header: "HSN Code", key: "hsnCode" },
        { header: "Received Qty", key: "receivedQty" },
        { header: "Process Rate", key: "processRate" },
        { header: "Short Qty", key: "shortQty" },
        { header: "Short Qty Rate", key: "shortQtyRate" },
        { header: "Process Amount", key: "processAmount" },
        { header: "Short Amount", key: "shortAmount" },
      ];

      const skuMap = new Map<
        string,
        {
          lotNo: string;
          productSku: string;
          hsnCode: string;
          receivedQty: number;
          processAmount: number;
          shortQty: number;
          shortAmount: number;
          rateSum: number;
          rateCount: number;
          shortRateSum: number;
          shortRateCount: number;
        }
      >();

      for (const inv of filteredInvoices) {
        const items = Array.isArray(inv.items) ? inv.items : [];
        for (const item of items) {
          const lotNo = String(item.lotNo || "").trim();
          const productSku = String(item.productSku || "").trim();
          const hsnCode = String(item.hsnCode || "").trim();
          const key = `${lotNo}::${productSku}::${hsnCode}`;
          const qty = Number(item.qty || 0);
          const rate = Number(item.rate || 0);
          const shortQty = Number(item.shortQty || 0);
          const shortQtyRate = Number(item.shortQtyRate || 0);
          const procAmt = Number(item.grossAmount ?? qty * rate);
          const shortAmt = Number(item.deductAmount ?? shortQty * shortQtyRate);

          const existing = skuMap.get(key) || {
            lotNo,
            productSku,
            hsnCode,
            receivedQty: 0,
            processAmount: 0,
            shortQty: 0,
            shortAmount: 0,
            rateSum: 0,
            rateCount: 0,
            shortRateSum: 0,
            shortRateCount: 0,
          };
          existing.receivedQty += qty;
          existing.processAmount += procAmt;
          existing.shortQty += shortQty;
          existing.shortAmount += shortAmt;
          if (rate > 0) {
            existing.rateSum += rate;
            existing.rateCount += 1;
          }
          if (shortQtyRate > 0) {
            existing.shortRateSum += shortQtyRate;
            existing.shortRateCount += 1;
          }
          skuMap.set(key, existing);
        }
      }

      const skuTotals = {
        receivedQty: 0,
        processRate: 0,
        shortQty: 0,
        shortQtyRate: 0,
        processAmount: 0,
        shortAmount: 0,
      };

      for (const row of skuMap.values()) {
        const procRate =
          row.receivedQty > 0
            ? Number((row.processAmount / row.receivedQty).toFixed(2))
            : row.rateCount > 0
              ? Number((row.rateSum / row.rateCount).toFixed(2))
              : 0;
        const shortRate =
          row.shortRateCount > 0
            ? Number((row.shortRateSum / row.shortRateCount).toFixed(2))
            : 0;
        const procAmt = Number(row.processAmount.toFixed(2));
        const shortAmt = Number(row.shortAmount.toFixed(2));

        skuTotals.receivedQty += row.receivedQty;
        skuTotals.processRate += procRate;
        skuTotals.shortQty += row.shortQty;
        skuTotals.shortQtyRate += shortRate;
        skuTotals.processAmount += procAmt;
        skuTotals.shortAmount += shortAmt;

        ws.addRow({
          lotNo: row.lotNo,
          productSku: row.productSku,
          hsnCode: row.hsnCode,
          receivedQty: row.receivedQty,
          processRate: procRate,
          shortQty: row.shortQty,
          shortQtyRate: shortRate,
          processAmount: procAmt,
          shortAmount: shortAmt,
        });
      }

      styleExcelSheet(ws, [5, 7, 8, 9]);
      addExcelTotalsRow(
        ws,
        {
          receivedQty: Number(skuTotals.receivedQty.toFixed(2)),
          processRate: Number(skuTotals.processRate.toFixed(2)),
          shortQty: Number(skuTotals.shortQty.toFixed(2)),
          shortQtyRate: Number(skuTotals.shortQtyRate.toFixed(2)),
          processAmount: Number(skuTotals.processAmount.toFixed(2)),
          shortAmount: Number(skuTotals.shortAmount.toFixed(2)),
        },
        9
      );
      await triggerWorkbookDownload(wb, "PreFinishingInvoice_SKU_Wise.xlsx");
      setDownloadBarOpen(false);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to export Excel (SKU wise)"
      );
    } finally {
      setExportingExcel(null);
    }
  };

  return (
    <DashboardLayout fitViewport title="Invoice [ Pre Finishing ]">
      <div className="h-full min-h-0 flex flex-col gap-3 overflow-hidden font-sans min-w-0 w-full">
        {/* Header Card */}
        <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
              <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/40 shrink-0">
                <FileText className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
              </div>
              <div className="space-y-1 min-w-0">
                <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black text-[#0A0E1A] dark:text-white tracking-tight truncate">
                  Invoice [ Pre Finishing ]
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 truncate">
                  Manage Pre Finishing invoice.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setDownloadBarOpen((v) => !v)}
                className="inline-flex w-full md:w-auto min-h-[40px] min-[425px]:h-11 items-center justify-center gap-1.5 rounded-2xl border border-[#E8C16D] dark:border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] px-4 text-xs min-[425px]:text-sm font-bold text-[#0A0E1A] dark:text-[#E8C16D] transition-all shadow-xs hover:bg-[#FFF3D6] dark:hover:bg-[#262014] cursor-pointer shrink-0"
              >
                <Download className="w-4 h-4 text-[#B88728] dark:text-[#E8C16D]" />
                <span>Download</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  router.push(
                    "/dashboard/production/in-house/pre-finishing/invoice/create"
                  )
                }
                className="inline-flex w-full md:w-auto min-h-[40px] min-[425px]:h-11 items-center justify-center gap-1.5 rounded-2xl border border-transparent bg-[#E8C16D] dark:bg-[#F5C451] px-4 sm:px-5 text-xs min-[425px]:text-sm font-bold text-[#0A0E1A] dark:text-[#080B11] transition-all shadow-xs hover:bg-[#d4af5a] dark:hover:bg-[#e0b040] active:scale-[0.98] cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4 stroke-[2.75]" />
                <span>Create</span>
              </button>
            </div>
          </div>
        </section>

        {/* Filter Card */}
        <section className="relative shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3 sm:p-3.5 shadow-sm">
          {/* Mobile, Tablet & Laptop (< 1280px) */}
          <div className="xl:hidden space-y-2.5">
            <div className="relative flex flex-wrap items-center gap-2">
              {/* Global Search */}
              <div className="relative order-1 w-full min-[375px]:flex-1 min-[375px]:w-auto min-[425px]:min-w-[110px] md:order-2">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  placeholder="Global search.."
                  className="h-10 sm:h-11 w-full pl-8 pr-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                />
              </div>

              {/* Filters Toggle */}
              <button
                type="button"
                onClick={() => setFiltersOpen((o) => !o)}
                aria-expanded={filtersOpen}
                title="Filters"
                className={`order-2 flex-1 min-[375px]:flex-none min-[375px]:w-10 min-[425px]:order-3 md:order-1 md:w-11 inline-flex h-10 sm:h-11 items-center justify-center gap-1.5 px-3 min-[375px]:px-0 rounded-2xl border text-xs font-bold transition-all cursor-pointer shrink-0 ${
                  filtersOpen ||
                  Boolean(
                    productSkuFilter ||
                      lotNoFilter ||
                      partyFilter ||
                      partyBillFilter ||
                      invoiceTypeFilter ||
                      dateRange.start ||
                      dateRange.end
                  )
                    ? "border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D]"
                    : "border-[#E7E0D2] dark:border-white/[0.08] bg-[#FFF9EC]/60 dark:bg-[#1A160E]/60 text-[#B88728] dark:text-[#E8C16D]"
                }`}
              >
                <Filter className="w-4 h-4 shrink-0" />
                <span className="inline min-[375px]:hidden">Filters</span>
              </button>

              {/* Columns + Settings + Reset */}
              <div className="order-3 shrink-0 min-[375px]:w-full min-[425px]:order-2 min-[425px]:w-auto md:order-3 flex items-center gap-2">
                <div className="static sm:relative flex-1 min-[425px]:flex-none" data-pfiv-cols>
                  <button
                    type="button"
                    onClick={() => {
                      setColsOpen((v) => !v);
                      setSettingsOpen(false);
                    }}
                    title="Columns"
                    className="w-full min-[425px]:w-auto inline-flex items-center justify-center gap-1.5 h-10 sm:h-11 px-2.5 min-[375px]:px-3.5 min-[425px]:px-3 md:px-3.5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-xs font-semibold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer"
                  >
                    <Columns3 className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D] shrink-0" />
                    <span className="hidden min-[375px]:inline">Columns</span>
                  </button>

                  {colsOpen && (
                    <div className="absolute left-0 right-0 top-full sm:left-auto sm:right-0 sm:top-auto mt-1.5 w-auto sm:w-56 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] shadow-2xl z-40 p-1.5 space-y-0.5">
                      {COLS_LIST.map((colKey) => (
                        <button
                          key={colKey}
                          type="button"
                          onClick={() =>
                            setVisibleCols((prev) => ({
                              ...prev,
                              [colKey]: !prev[colKey],
                            }))
                          }
                          className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] cursor-pointer"
                        >
                          <span>{COL_LABELS[colKey]}</span>
                          {visibleCols[colKey] && (
                            <Check className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="static sm:relative shrink-0" data-pfiv-settings>
                  <button
                    type="button"
                    onClick={() => {
                      setSettingsOpen((v) => !v);
                      setColsOpen(false);
                    }}
                    title="Table Settings"
                    className={`grid h-10 w-10 sm:h-11 sm:w-11 place-items-center rounded-2xl border transition-colors cursor-pointer ${
                      settingsOpen
                        ? "border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D]"
                        : "border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#B88728] dark:text-[#F5C451] hover:border-[#E8C16D]"
                    }`}
                  >
                    <SlidersHorizontal className="w-4 h-4" />
                  </button>

                  {settingsOpen && (
                    <div className="absolute left-0 right-0 top-full sm:left-auto sm:right-0 sm:top-auto mt-1.5 w-auto sm:w-60 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] shadow-2xl z-40 overflow-hidden">
                      <div className="px-3.5 py-2.5 border-b border-[#E7E0D2]/60 dark:border-white/[0.08] text-xs font-bold text-[#0A0E1A] dark:text-white">
                        Table Settings
                      </div>
                      <div className="p-1.5 space-y-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            setSettingsOpen(false);
                            loadData();
                          }}
                          className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] cursor-pointer"
                        >
                          <ArrowUpDown className="w-3.5 h-3.5" />
                          <span>Clear All Sorting</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            handleResetFilters();
                            setSettingsOpen(false);
                          }}
                          className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] cursor-pointer"
                        >
                          <Filter className="w-3.5 h-3.5" />
                          <span>Clear All Filters</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setShowAggregations((v) => !v);
                            setSettingsOpen(false);
                          }}
                          className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] cursor-pointer"
                        >
                          <Calculator className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                          <span>
                            {showAggregations
                              ? "Clear Aggregations"
                              : "Show Aggregations"}
                          </span>
                        </button>
                      </div>
                      <div className="px-3.5 py-2 border-y border-[#E7E0D2]/60 dark:border-white/[0.08] text-xs font-bold text-[#0A0E1A] dark:text-white">
                        Column Pinning
                      </div>
                      <div className="p-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setVisibleCols({
                              PfivNo: true,
                              LotProduct: true,
                              Date: true,
                              Party: true,
                              PartyBillNo: true,
                              PartyChallanNo: true,
                              InvoiceType: true,
                              Qty: true,
                              NetAmount: true,
                              Paid: true,
                              DebitNote: true,
                              Pending: true,
                              PaymentStatus: true,
                              DnStatus: true,
                            });
                            setSettingsOpen(false);
                          }}
                          className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] cursor-pointer"
                        >
                          <PinOff className="w-3.5 h-3.5" />
                          <span>Reset All Pinning</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    handleResetFilters();
                    loadData();
                  }}
                  title="Reset & Refresh"
                  className="grid h-10 w-10 sm:h-11 sm:w-11 shrink-0 place-items-center rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-500/20 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {filtersOpen && (
              <div className="pt-2.5 border-t border-[#E7E0D2]/60 dark:border-white/[0.06] grid grid-cols-2 md:grid-cols-3 gap-2">
                <div className="relative min-w-0">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={productSkuFilter}
                    onChange={(e) => setProductSkuFilter(e.target.value)}
                    placeholder="Product SKU"
                    className="h-10 sm:h-11 w-full pl-8 pr-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                  />
                </div>

                <div className="relative min-w-0">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={lotNoFilter}
                    onChange={(e) => setLotNoFilter(e.target.value)}
                    placeholder="Lot No"
                    className="h-10 sm:h-11 w-full pl-8 pr-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                  />
                </div>

                <div className="relative min-w-0">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={partyFilter}
                    onChange={(e) => setPartyFilter(e.target.value)}
                    placeholder="Party"
                    className="h-10 sm:h-11 w-full pl-8 pr-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                  />
                </div>

                <div className="relative min-w-0">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={partyBillFilter}
                    onChange={(e) => setPartyBillFilter(e.target.value)}
                    placeholder="Party Bill No"
                    className="h-10 sm:h-11 w-full pl-8 pr-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                  />
                </div>

                <div className="min-w-0">
                  <ThemeSelectDropdown
                    value={invoiceTypeFilter}
                    onChange={setInvoiceTypeFilter}
                    options={[
                      { value: "", label: "All" },
                      { value: "URD Tax Invoice", label: "URD Tax Invoice" },
                      { value: "Tax Invoice", label: "Tax Invoice" },
                      { value: "Retail Invoice", label: "Retail Invoice" },
                    ]}
                    placeholder="Invoice Type"
                    searchable
                    searchPlaceholder="Search select..."
                    usePortal
                    className="w-full"
                    buttonClassName="w-full justify-between h-10 sm:h-11 px-3 text-xs font-semibold rounded-2xl border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
                  />
                </div>

                <div className="min-w-0">
                  <DateRangePicker
                    align="end"
                    from={dateRange.start ?? undefined}
                    to={dateRange.end ?? undefined}
                    onChange={({ from, to }) =>
                      setDateRange({ start: from ?? null, end: to ?? null })
                    }
                    onClear={() => setDateRange({ start: null, end: null })}
                    placeholder="Select Date"
                    className="w-full min-w-0 sm:min-w-0"
                    triggerClassName="h-10 sm:h-11 py-0 w-full sm:w-full min-w-0 sm:min-w-0 px-3 rounded-2xl text-xs sm:text-xs border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Desktop (>= 1280px) */}
          <div className="hidden xl:flex xl:flex-col 2xl:flex-row 2xl:flex-nowrap 2xl:items-center gap-2">
          <div className="flex items-center gap-2 w-full 2xl:contents">
            <div className="grid h-11 w-11 place-items-center rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] shrink-0">
              <Filter className="w-4 h-4" />
            </div>

            <div className="relative flex-1 min-w-0 2xl:min-w-[105px] 2xl:max-w-[165px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={productSkuFilter}
                onChange={(e) => setProductSkuFilter(e.target.value)}
                placeholder="Product SKU"
                className="h-11 w-full pl-8 pr-3 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 outline-none focus:border-[#E8C16D]"
              />
            </div>

            <div className="relative flex-1 min-w-0 2xl:min-w-[95px] 2xl:max-w-[150px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={lotNoFilter}
                onChange={(e) => setLotNoFilter(e.target.value)}
                placeholder="Lot No"
                className="h-11 w-full pl-8 pr-3 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 outline-none focus:border-[#E8C16D]"
              />
            </div>

            <div className="relative flex-1 min-w-0 2xl:min-w-[100px] 2xl:max-w-[155px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={partyFilter}
                onChange={(e) => setPartyFilter(e.target.value)}
                placeholder="Party"
                className="h-11 w-full pl-8 pr-3 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 outline-none focus:border-[#E8C16D]"
              />
            </div>

            <div className="relative flex-1 min-w-0 2xl:min-w-[105px] 2xl:max-w-[165px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={partyBillFilter}
                onChange={(e) => setPartyBillFilter(e.target.value)}
                placeholder="Party Bill No"
                className="h-11 w-full pl-8 pr-3 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 outline-none focus:border-[#E8C16D]"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 w-full 2xl:contents">
            <ThemeSelectDropdown
              value={invoiceTypeFilter}
              onChange={setInvoiceTypeFilter}
              options={[
                { value: "", label: "All" },
                { value: "URD Tax Invoice", label: "URD Tax Invoice" },
                { value: "Tax Invoice", label: "Tax Invoice" },
                { value: "Retail Invoice", label: "Retail Invoice" },
              ]}
              placeholder="Invoice Type"
              searchable
              searchPlaceholder="Search select..."
              usePortal
              className="flex-1 min-w-0 2xl:min-w-[120px] 2xl:max-w-[165px]"
              buttonClassName="w-full justify-between h-11 px-3.5 text-xs font-semibold rounded-full border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
            />

            <div className="flex-[1.2] min-w-0 2xl:min-w-[145px] 2xl:max-w-[195px]">
              <DateRangePicker
                from={dateRange.start ?? undefined}
                to={dateRange.end ?? undefined}
                onChange={({ from, to }) =>
                  setDateRange({ start: from ?? null, end: to ?? null })
                }
                onClear={() => setDateRange({ start: null, end: null })}
                placeholder="Select Date"
                className="w-full min-w-0 sm:w-full sm:min-w-0"
                triggerClassName="h-11 sm:h-11 py-0 w-full sm:w-full min-w-0 sm:min-w-0 px-3.5 rounded-full text-xs border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
              />
            </div>

          <div className="flex items-center gap-1.5 sm:gap-2 ml-auto shrink-0 flex-nowrap">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Global search.."
                className="h-11 w-52 2xl:w-44 pl-7 sm:pl-8 pr-2 sm:pr-3 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 outline-none focus:border-[#E8C16D]"
              />
            </div>

              <div className="relative shrink-0" data-pfiv-cols>
                <button
                  ref={colsBtnRef}
                  type="button"
                  onClick={() => setColsOpen((v) => !v)}
                  className="inline-flex items-center gap-1 sm:gap-1.5 h-11 px-2.5 sm:px-3.5 rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-xs font-semibold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer"
                >
                  <Columns3 className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                  <span>Columns</span>
                </button>

                {colsOpen && (
                  <div
                    ref={colsMenuRef}
                    className="absolute right-0 mt-1.5 w-56 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] shadow-2xl z-40 p-1.5 space-y-0.5"
                  >
                    {COLS_LIST.map((colKey) => (
                      <button
                        key={colKey}
                        type="button"
                        onClick={() =>
                          setVisibleCols((prev) => ({
                            ...prev,
                            [colKey]: !prev[colKey],
                          }))
                        }
                        className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] cursor-pointer"
                      >
                        <span>{COL_LABELS[colKey]}</span>
                        {visibleCols[colKey] && (
                          <Check className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="relative shrink-0" data-pfiv-settings>
                <button
                  ref={settingsBtnRef}
                  type="button"
                  onClick={() => setSettingsOpen((v) => !v)}
                  title="Table Settings"
                  className="w-11 h-11 rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] hover:border-[#E8C16D] flex items-center justify-center text-[#0A0E1A] dark:text-white transition-colors cursor-pointer shrink-0"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#B88728] dark:text-[#E8C16D]" />
                </button>

                {settingsOpen && (
                  <div
                    ref={settingsMenuRef}
                    className="absolute right-0 mt-1.5 w-60 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] shadow-2xl z-40 overflow-hidden"
                  >
                    <div className="px-3.5 py-2.5 border-b border-[#E7E0D2]/60 dark:border-white/[0.08] text-xs font-bold text-[#0A0E1A] dark:text-white">
                      Table Settings
                    </div>
                    <div className="p-1.5 space-y-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setSettingsOpen(false);
                          loadData();
                        }}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] cursor-pointer"
                      >
                        <ArrowUpDown className="w-3.5 h-3.5" />
                        <span>Clear All Sorting</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          handleResetFilters();
                          setSettingsOpen(false);
                        }}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] cursor-pointer"
                      >
                        <Filter className="w-3.5 h-3.5" />
                        <span>Clear All Filters</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowAggregations((v) => !v);
                          setSettingsOpen(false);
                        }}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] cursor-pointer"
                      >
                        <Calculator className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                        <span>
                          {showAggregations
                            ? "Clear Aggregations"
                            : "Show Aggregations"}
                        </span>
                      </button>
                    </div>
                    <div className="px-3.5 py-2 border-y border-[#E7E0D2]/60 dark:border-white/[0.08] text-xs font-bold text-[#0A0E1A] dark:text-white">
                      Column Pinning
                    </div>
                    <div className="p-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setVisibleCols({
                            PfivNo: true,
                            LotProduct: true,
                            Date: true,
                            Party: true,
                            PartyBillNo: true,
                            PartyChallanNo: true,
                            InvoiceType: true,
                            Qty: true,
                            NetAmount: true,
                            Paid: true,
                            DebitNote: true,
                            Pending: true,
                            PaymentStatus: true,
                            DnStatus: true,
                          });
                          setSettingsOpen(false);
                        }}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] cursor-pointer"
                      >
                        <PinOff className="w-3.5 h-3.5" />
                        <span>Reset All Pinning</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  handleResetFilters();
                  loadData();
                }}
                title="Reset & Refresh"
                className="w-11 h-11 rounded-full border border-rose-200 dark:border-rose-500/30 bg-rose-50/70 dark:bg-rose-500/10 hover:bg-rose-100 dark:hover:bg-rose-500/20 flex items-center justify-center text-rose-500 transition-colors cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>
          </div>
          </div>
          </div>
        </section>

        {/* Table Card */}
        <section className="flex min-h-0 flex-1 flex-col rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden">
          <div className="min-h-0 flex-1 overflow-auto custom-scrollbar">
            <table className="w-full text-left border-collapse min-w-[1160px]">
              <thead>
                <tr className="sticky top-0 z-20 bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] uppercase tracking-wider whitespace-nowrap">
                  <th className="py-3 px-3.5 w-12">No.</th>
                  {visibleCols.PfivNo && <th className="py-3 px-3.5">Invoice No.</th>}
                  {visibleCols.LotProduct && (
                    <th className="py-3 px-3.5">Lot No. &amp; Product SKU.</th>
                  )}
                  {visibleCols.Date && <th className="py-3 px-3.5">Date.</th>}
                  {visibleCols.Party && <th className="py-3 px-3.5">Party.</th>}
                  {visibleCols.PartyBillNo && (
                    <th className="py-3 px-3.5">Party Bill No.</th>
                  )}
                  {visibleCols.PartyChallanNo && (
                    <th className="py-3 px-3.5">Party Challan No.</th>
                  )}
                  {visibleCols.InvoiceType && (
                    <th className="py-3 px-3.5">Invoice Type.</th>
                  )}
                  {visibleCols.Qty && (
                    <th className="py-3 px-3.5 text-right">
                      <span className="inline-flex items-center justify-end gap-1">
                        <Calculator className="w-3 h-3" />
                        <span>Qty.</span>
                      </span>
                    </th>
                  )}
                  {visibleCols.NetAmount && (
                    <th className="py-3 px-3.5 text-right">
                      <span className="inline-flex items-center justify-end gap-1">
                        <Calculator className="w-3 h-3" />
                        <span>Net Amount.</span>
                      </span>
                    </th>
                  )}
                  {visibleCols.Paid && (
                    <th className="py-3 px-3.5 text-right">
                      <span className="inline-flex items-center justify-end gap-1">
                        <Calculator className="w-3 h-3" />
                        <span>Paid.</span>
                      </span>
                    </th>
                  )}
                  {visibleCols.DebitNote && (
                    <th className="py-3 px-3.5 text-right">
                      <span className="inline-flex items-center justify-end gap-1">
                        <Calculator className="w-3 h-3" />
                        <span>Debit Note.</span>
                      </span>
                    </th>
                  )}
                  {visibleCols.Pending && (
                    <th className="py-3 px-3.5 text-right">
                      <span>Pending.</span>
                    </th>
                  )}
                  {visibleCols.PaymentStatus && (
                    <th className="py-3 px-3.5 text-center">Payment Status.</th>
                  )}
                  {visibleCols.DnStatus && (
                    <th className="py-3 px-3.5 text-center">DN Status.</th>
                  )}
                  <th className="py-3 px-3.5 text-center w-14">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05] text-xs">
                {loading ? (
                  <tr>
                    <td
                      colSpan={16}
                      className="py-16 text-center text-xs text-slate-400"
                    >
                      Loading Pre Finishing Invoices...
                    </td>
                  </tr>
                ) : paginatedInvoices.length === 0 ? (
                  <tr>
                    <td colSpan={16} className="py-16 text-center">
                      <div className="flex flex-col items-center justify-center gap-2 text-slate-400">
                        <div className="grid h-11 w-11 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/30">
                          <FileText className="w-5 h-5" />
                        </div>
                        <p className="text-xs font-semibold">
                          No Pre Finishing Invoice records found
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  paginatedInvoices.map((row, idx) => {
                    const rowNo = (currentPage - 1) * rowsPerPage + idx + 1;
                    const lotsArr = Array.isArray(row.lots) ? row.lots : [];
                    const challansArr = Array.isArray(row.partyChallanNos)
                      ? row.partyChallanNos
                      : [];
                    const badge = computeStatusBadge(row);

                    return (
                      <tr
                        key={row.id}
                        className="hover:bg-[#FFF9EC]/45 dark:hover:bg-white/[0.02] transition-colors"
                      >
                        <td className="py-3 px-3.5 text-slate-500 dark:text-slate-400 font-medium">
                          {rowNo}
                        </td>

                        {visibleCols.PfivNo && (
                          <td className="py-3 px-3.5">
                            <button
                              type="button"
                              onClick={() =>
                                router.push(
                                  `/dashboard/production/in-house/pre-finishing/invoice/view/${row.id}`
                                )
                              }
                              className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/40 hover:underline cursor-pointer"
                            >
                              {row.pfivNo}
                            </button>
                          </td>
                        )}

                        {visibleCols.LotProduct && (
                          <td className="py-3 px-3.5">
                            {lotsArr.length === 0 ? (
                              <span className="text-slate-400">-</span>
                            ) : (
                              <div className="space-y-1">
                                {lotsArr.map((l, lIdx) => (
                                  <div key={`${row.id}-lot-${lIdx}`}>
                                    <div className="flex items-center gap-1.5 font-semibold text-[#0A0E1A] dark:text-white text-xs">
                                      <span className="w-1.5 h-1.5 rounded-full bg-slate-400 dark:bg-slate-300" />
                                      <span>{l.lotNo || "-"}</span>
                                    </div>
                                    <div className="text-[11px] text-slate-500 dark:text-slate-400 uppercase pl-3">
                                      {l.productSku || "-"}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </td>
                        )}

                        {visibleCols.Date && (
                          <td className="py-3 px-3.5 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {fmtDate(row.invoiceDate)}
                          </td>
                        )}

                        {visibleCols.Party && (
                          <td className="py-3 px-3.5 font-medium text-[#0A0E1A] dark:text-slate-200">
                            {row.partyName || "-"}
                          </td>
                        )}

                        {visibleCols.PartyBillNo && (
                          <td className="py-3 px-3.5 font-mono text-slate-700 dark:text-slate-300">
                            {row.partyBillNo || "-"}
                          </td>
                        )}

                        {visibleCols.PartyChallanNo && (
                          <td className="py-3 px-3.5">
                            {challansArr.length === 0 ? (
                              <span className="text-slate-400">-</span>
                            ) : (
                              <div className="space-y-0.5">
                                {challansArr.map((c, cIdx) => (
                                  <div
                                    key={`${row.id}-ch-${cIdx}`}
                                    className="flex items-center gap-1.5 text-xs font-mono text-[#0A0E1A] dark:text-slate-200"
                                  >
                                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                                    <span>{c}</span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </td>
                        )}

                        {visibleCols.InvoiceType && (
                          <td className="py-3 px-3.5 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {row.invoiceType || "-"}
                          </td>
                        )}

                        {visibleCols.Qty && (
                          <td className="py-3 px-3.5 text-right font-semibold text-[#0A0E1A] dark:text-white tabular-nums">
                            {Number(row.qty || 0).toFixed(2)}
                          </td>
                        )}

                        {visibleCols.NetAmount && (
                          <td className="py-3 px-3.5 text-right font-semibold text-[#0A0E1A] dark:text-white tabular-nums whitespace-nowrap">
                            {fmtMoney(row.netAmount)}
                          </td>
                        )}

                        {visibleCols.Paid && (
                          <td className="py-3 px-3.5 text-right font-semibold text-[#0A0E1A] dark:text-white tabular-nums whitespace-nowrap">
                            {fmtMoney(row.paidAmount)}
                          </td>
                        )}

                        {visibleCols.DebitNote && (
                          <td className="py-3 px-3.5 text-right font-semibold text-[#0A0E1A] dark:text-white tabular-nums whitespace-nowrap">
                            {fmtMoney(
                              Number(
                                (row as { debitNoteAmount?: number }).debitNoteAmount ?? 0
                              )
                            )}
                          </td>
                        )}

                        {visibleCols.Pending && (
                          <td className="py-3 px-3.5 text-right font-bold text-[#0A0E1A] dark:text-white tabular-nums whitespace-nowrap">
                            {fmtMoney(
                              Number(
                                (row as { pendingAmount?: number }).pendingAmount ??
                                  Math.max(
                                    0,
                                    Number(row.netAmount || 0) -
                                      Number(row.paidAmount || 0) -
                                      Number(
                                        (row as { debitNoteAmount?: number })
                                          .debitNoteAmount ?? 0
                                      )
                                  )
                              )
                            )}
                          </td>
                        )}

                        {visibleCols.PaymentStatus && (
                          <td className="py-3 px-3.5 text-center">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-lg text-[11px] font-bold ${badge.tone === "close"
                                ? "bg-slate-100 dark:bg-white/[0.1] text-slate-700 dark:text-slate-200"
                                : badge.tone === "partial"
                                  ? "bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30"
                                  : "bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30"
                                }`}
                            >
                              {badge.label}
                            </span>
                          </td>
                        )}

                        {visibleCols.DnStatus && (
                          <td className="py-3 px-3.5 text-center">
                            <span
                              title={
                                (row as { dnStatus?: string }).dnStatus || "Pending"
                              }
                              className={`inline-flex items-center justify-center w-7 h-7 rounded-lg border ${
                                String(
                                  (row as { dnStatus?: string }).dnStatus || ""
                                ).toLowerCase() === "created"
                                  ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
                                  : "border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]"
                              }`}
                            >
                              <FileText className="w-3.5 h-3.5" />
                            </span>
                          </td>
                        )}

                        <td className="py-3 px-3.5 text-center">
                          <button
                            type="button"
                            data-pfiv-action-menu
                            disabled={deletingId === row.id}
                            onClick={(e) => toggleMenu(e, row.id)}
                            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/[0.06] text-slate-500 dark:text-slate-400 cursor-pointer"
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>

              <tfoot>
                <tr className="bg-[#FEFAEE]/70 dark:bg-[#080B11] border-t border-[#E7E0D2] dark:border-white/[0.08] text-xs font-bold text-[#0A0E1A] dark:text-white">
                  <td
                    colSpan={
                      1 +
                      (visibleCols.PfivNo ? 1 : 0) +
                      (visibleCols.LotProduct ? 1 : 0)
                    }
                    className="py-2.5 px-4"
                  >
                    Total. {filteredInvoices.length}
                  </td>
                  {visibleCols.Date && <td />}
                  {visibleCols.Party && <td />}
                  {visibleCols.PartyBillNo && <td />}
                  {visibleCols.PartyChallanNo && <td />}
                  {visibleCols.InvoiceType && <td />}
                  {visibleCols.Qty && (
                    <td className="py-2.5 px-3 text-right font-mono">
                      {showAggregations && (
                        <>
                          <span className="text-slate-400 mr-1.5 font-sans font-semibold">
                            Sum.
                          </span>
                          {totalQty.toFixed(2)}
                        </>
                      )}
                    </td>
                  )}
                  {visibleCols.NetAmount && (
                    <td className="py-2.5 px-3 text-right font-mono text-[#B88728] dark:text-[#E8C16D] whitespace-nowrap">
                      {showAggregations && (
                        <>
                          <span className="text-slate-400 mr-1.5 font-sans font-semibold">
                            Sum.
                          </span>
                          {totalNetAmount.toLocaleString("en-IN", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </>
                      )}
                    </td>
                  )}
                  {visibleCols.Paid && (
                    <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                      {showAggregations && (
                        <>
                          <span className="text-slate-400 mr-1.5 font-sans font-semibold">
                            Sum.
                          </span>
                          {totalPaidAmount.toLocaleString("en-IN", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </>
                      )}
                    </td>
                  )}
                  {visibleCols.DebitNote && (
                    <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                      {showAggregations && (
                        <>
                          <span className="text-slate-400 mr-1.5 font-sans font-semibold">
                            Sum.
                          </span>
                          {totalDebitNoteAmount.toLocaleString("en-IN", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </>
                      )}
                    </td>
                  )}
                  {visibleCols.Pending && <td />}
                  {visibleCols.PaymentStatus && <td />}
                  {visibleCols.DnStatus && <td />}
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>

          <Pagination
            page={currentPage}
            totalPages={Math.max(1, Math.ceil(filteredInvoices.length / rowsPerPage))}
            totalRecords={filteredInvoices.length}
            pageSize={rowsPerPage}
            itemName="entries"
            variant="theme"
            onPageChange={setCurrentPage}
            onPageSizeChange={(n: number) => {
              setRowsPerPage(n);
              setCurrentPage(1);
            }}
            className="shrink-0 px-3 sm:px-6 py-3 border-t border-[#E7E0D2]/70 dark:border-white/[0.08] bg-[#FEFAEE]/40 dark:bg-[#080B11]/40"
          />
        </section>
      </div>

      {/* Portal Action Menu */}
      {openMenuId &&
        activeMenuRow &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            data-pfiv-action-menu
            style={{ top: menuPos.top, left: menuPos.left }}
            className="fixed z-50 w-40 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] shadow-2xl p-1.5"
          >
            <button
              type="button"
              onClick={() => {
                const id = activeMenuRow.id;
                setOpenMenuId(null);
                router.push(
                  `/dashboard/production/in-house/pre-finishing/invoice/view/${id}`
                );
              }}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>View</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const id = activeMenuRow.id;
                setOpenMenuId(null);
                router.push(
                  `/dashboard/production/in-house/pre-finishing/invoice/create?id=${id}`
                );
              }}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const target = activeMenuRow;
                setOpenMenuId(null);
                setDeleteTarget(target);
              }}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          </div>,
          document.body
        )}

      <DeleteConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Pre Finishing Invoice"
        itemLabel={deleteTarget?.pfivNo}
        loading={Boolean(deleteTarget && deletingId === deleteTarget.id)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />

      {downloadBarOpen && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white/95 dark:bg-[#141A29]/95 backdrop-blur-md shadow-2xl px-3 py-2 flex items-center gap-2">
          <button
            type="button"
            disabled={exportingExcel !== null}
            onClick={() => void handleDownloadDetailExcel()}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] hover:border-[#E8C16D] text-xs font-bold text-[#0A0E1A] dark:text-white transition cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
            <span>
              {exportingExcel === "detail" ? "Exporting..." : "Excel (Detail)"}
            </span>
          </button>

          <button
            type="button"
            disabled={exportingExcel !== null}
            onClick={() => void handleDownloadSkuWiseExcel()}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] hover:border-[#E8C16D] text-xs font-bold text-[#0A0E1A] dark:text-white transition cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
            <span>
              {exportingExcel === "sku" ? "Exporting..." : "Excel (SKU wise)"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setDownloadBarOpen(false)}
            aria-label="Close download options"
            className="grid h-8 w-8 place-items-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-white/[0.08] dark:hover:text-white transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </DashboardLayout>
  );
}
