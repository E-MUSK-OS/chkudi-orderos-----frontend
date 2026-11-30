"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Check,
  ChevronDown,
  ChevronRight,
  ChevronsUpDown,
  Download,
  FileSpreadsheet,
  FileText,
  Menu,
  Search,
  ShoppingBag,
  X,
} from "lucide-react";
import { format } from "date-fns";
import * as XLSX from "xlsx";
import ExcelJS from "exceljs";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import DateRangePicker from "@/components/ui/DateRangePicker";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import {
  PurchaseReportPartyGroup,
  PurchaseSummaryRow,
  PurchaseSummaryTotal,
  reportService,
} from "../services/report.service";

type PurchaseReportKey =
  | "party-statement"
  | "tds-deduction"
  | "outstanding-invoice"
  | "purchase-summary";

const REPORT_ITEMS: { key: PurchaseReportKey; label: string }[] = [
  { key: "party-statement", label: "Party Statement [Purchase]" },
  { key: "tds-deduction", label: "TDS Deduction Report" },
  { key: "outstanding-invoice", label: "Outstanding Invoice" },
  { key: "purchase-summary", label: "Purchase Summary" },
];

function parseFilterDate(dateStr?: string): Date | undefined {
  if (!dateStr) return undefined;
  const parts = dateStr.split("-");
  if (parts.length !== 3) return undefined;
  const [y, m, d] = parts.map(Number);
  if (isNaN(y) || isNaN(m) || isNaN(d)) return undefined;
  return new Date(y, m - 1, d);
}

function fmtDate(val?: string | Date | null): string {
  if (!val) return "—";
  const d = new Date(val);
  if (isNaN(d.getTime())) return String(val);
  return format(d, "dd-MM-yyyy");
}

function fmtMoney(val: number): string {
  return `₹ ${Number(val || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function PurchaseReportView() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const resolveKeyFromUrl = useCallback((): PurchaseReportKey | null => {
    const rep = searchParams.get("report");
    const found = REPORT_ITEMS.find((it) => it.key === rep);
    return found ? found.key : null;
  }, [searchParams]);

  // Automatically open Reports List drawer on page load
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [selectedKey, setSelectedKey] = useState<PurchaseReportKey | null>(() =>
    resolveKeyFromUrl()
  );
  const [drawerSearch, setDrawerSearch] = useState("");
  const [partySearch, setPartySearch] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [loading, setLoading] = useState(false);
  const [parties, setParties] = useState<PurchaseReportPartyGroup[]>([]);
  const [grandTotal, setGrandTotal] = useState<Record<string, number>>({});
  const [expandedParties, setExpandedParties] = useState<Record<string, boolean>>({});

  // Purchase Summary specific states
  const [selectedParty, setSelectedParty] = useState("All");
  const [skuSearch, setSkuSearch] = useState("");
  const [groupBy, setGroupBy] = useState<"month-sku" | "sku">("month-sku");
  const [purchaseSummaryRows, setPurchaseSummaryRows] = useState<PurchaseSummaryRow[]>([]);
  const [purchaseSummaryTotal, setPurchaseSummaryTotal] = useState<PurchaseSummaryTotal>({
    count: 0,
    purchaseQty: 0,
    purchaseAmount: 0,
    returnQty: 0,
    returnAmount: 0,
    netQty: 0,
    netAmount: 0,
  });
  const [partyOptions, setPartyOptions] = useState<string[]>([]);
  const [exportBarOpen, setExportBarOpen] = useState(false);
  const [partyExportMode, setPartyExportMode] = useState<
    "summary" | "detail" | null
  >(null);

  useEffect(() => {
    setSelectedKey(resolveKeyFromUrl());
    setExportBarOpen(false);
    setPartyExportMode(null);
  }, [resolveKeyFromUrl]);

  const selectedLabel =
    REPORT_ITEMS.find((it) => it.key === selectedKey)?.label || "";

  const fetchReport = useCallback(async () => {
    if (!selectedKey) {
      setParties([]);
      setGrandTotal({});
      setPurchaseSummaryRows([]);
      return;
    }
    try {
      setLoading(true);
      const data = await reportService.getAccountReport("purchase-report", {
        reportKey: selectedKey,
        search: selectedKey === "purchase-summary" ? skuSearch : partySearch,
        party: selectedKey === "purchase-summary" ? selectedParty : undefined,
        sku: selectedKey === "purchase-summary" ? skuSearch : undefined,
        groupBy: selectedKey === "purchase-summary" ? groupBy : undefined,
        startDate,
        endDate,
      });
      if (selectedKey === "purchase-summary") {
        setPurchaseSummaryRows(data.purchaseSummaryRows || []);
        setPurchaseSummaryTotal(
          data.purchaseSummaryTotal || {
            count: 0,
            purchaseQty: 0,
            purchaseAmount: 0,
            returnQty: 0,
            returnAmount: 0,
            netQty: 0,
            netAmount: 0,
          }
        );
        setPartyOptions(data.partyOptions || []);
      } else {
        const fetchedParties = data.parties || [];
        setParties(fetchedParties);
        setGrandTotal(data.grandTotal || {});
        // Auto-expand first party for immediate visibility
        if (fetchedParties.length > 0) {
          setExpandedParties({ [fetchedParties[0].partyName]: true });
        } else {
          setExpandedParties({});
        }
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to load Purchase Report");
    } finally {
      setLoading(false);
    }
  }, [selectedKey, partySearch, selectedParty, skuSearch, groupBy, startDate, endDate]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const handleSelectReport = (key: PurchaseReportKey) => {
    const next = selectedKey === key ? null : key;
    setSelectedKey(next);
    if (!next) {
      router.replace(pathname, { scroll: false });
    } else {
      router.replace(`${pathname}?report=${next}`, { scroll: false });
    }
  };

  const toggleParty = (name: string) => {
    setExpandedParties((prev) => ({ ...prev, [name]: !prev[name] }));
  };

  const toggleAllParties = () => {
    const allOpen = parties.length > 0 && parties.every((p) => expandedParties[p.partyName]);
    const next: Record<string, boolean> = {};
    parties.forEach((p) => {
      next[p.partyName] = !allOpen;
    });
    setExpandedParties(next);
  };

  const handleExportSummary = async () => {
    if (parties.length === 0) {
      toast.info("No summary records to export.");
      return;
    }
    try {
      const wb = new ExcelJS.Workbook();
      const isOutstanding = selectedKey === "outstanding-invoice";
      const ws = wb.addWorksheet(isOutstanding ? "Outstanding Summary" : "Party Summary");

      const headers = isOutstanding
        ? [
            "Party Name",
            "Invoices",
            "Qty",
            "Taxable Amount",
            "GST Amount",
            "Debit Note",
            "Discount Debit Note",
            "TDS Amount",
            "Net Amount",
            "Paid Amount",
            "Pending Amount",
          ]
        : [
            "Party Name",
            "Invoices",
            "Qty",
            "Taxable Amount",
            "SGST",
            "CGST",
            "IGST",
            "Before TDS",
            "TDS",
            "Net Amount",
          ];
      const headerRow = ws.addRow(headers);
      headerRow.font = { bold: true, size: 11 };
      headerRow.eachCell((cell, colNumber) => {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFF3F4F6" },
        };
        cell.border = {
          top: { style: "thin", color: { argb: "FFD1D5DB" } },
          bottom: { style: "thin", color: { argb: "FF9CA3AF" } },
          left: { style: "thin", color: { argb: "FFE5E7EB" } },
          right: { style: "thin", color: { argb: "FFE5E7EB" } },
        };
        cell.alignment = {
          vertical: "middle",
          horizontal: "left",
        };
      });
      headerRow.height = 22;
      ws.autoFilter = {
        from: { row: 1, column: 1 },
        to: { row: 1, column: headers.length },
      };

      const numFmt = "#,##,##0.00";
      const colSums = new Array(headers.length - 1).fill(0);

      for (const p of parties) {
        const vals = isOutstanding
          ? [
              Number(p.count || 0),
              Number(p.qty || 0),
              Number(p.taxableAmount || 0),
              Number(p.gstAmount ?? p.sgst + p.cgst + p.igst),
              Number(p.debitNoteAmount ?? 0),
              Number(p.discountDebitNoteAmount ?? 0),
              Number(p.tds || 0),
              Number(p.netAmount || 0),
              Number(p.paidAmount || 0),
              Number(p.pendingAmount ?? p.balanceAmount),
            ]
          : [
              Number(p.count || 0),
              Number(p.qty || 0),
              Number(p.taxableAmount || 0),
              Number(p.sgst || 0),
              Number(p.cgst || 0),
              Number(p.igst || 0),
              Number(p.beforeTds || 0),
              Number(p.tds || 0),
              Number(p.netAmount || 0),
            ];
        vals.forEach((v, idx) => {
          colSums[idx] += v;
        });

        const row = ws.addRow([p.partyName, ...vals]);
        row.eachCell((cell, colNumber) => {
          cell.border = {
            top: { style: "thin", color: { argb: "FFE5E7EB" } },
            bottom: { style: "thin", color: { argb: "FFE5E7EB" } },
            left: { style: "thin", color: { argb: "FFE5E7EB" } },
            right: { style: "thin", color: { argb: "FFE5E7EB" } },
          };
          if (colNumber > 1) {
            cell.numFmt = numFmt;
            cell.alignment = { vertical: "middle", horizontal: "right" };
          } else {
            cell.alignment = { vertical: "middle", horizontal: "left" };
          }
        });
      }

      const totalRow = ws.addRow(["TOTAL", ...colSums]);
      totalRow.font = { bold: true, size: 11 };
      totalRow.height = 22;
      totalRow.eachCell((cell, colNumber) => {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFFEF3C7" },
        };
        cell.border = {
          top: { style: "thin", color: { argb: "FF111827" } },
          bottom: { style: "medium", color: { argb: "FF111827" } },
          left: { style: "thin", color: { argb: "FFE5E7EB" } },
          right: { style: "thin", color: { argb: "FFE5E7EB" } },
        };
        if (colNumber > 1) {
          cell.numFmt = numFmt;
          cell.alignment = { vertical: "middle", horizontal: "right" };
        } else {
          cell.alignment = { vertical: "middle", horizontal: "left" };
        }
      });

      ws.columns.forEach((col, i) => {
        let maxLen = headers[i].length + 6;
        col.eachCell?.({ includeEmpty: false }, (cell) => {
          const valStr = cell.value != null ? String(cell.value) : "";
          const len = i === 0 ? valStr.length + 4 : Math.max(valStr.length + 6, 14);
          if (len > maxLen) maxLen = len;
        });
        col.width = Math.min(maxLen, 42);
      });

      const buffer = await wb.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `purchase-${selectedKey}-summary-${format(new Date(), "yyyy-MM-dd")}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Exported summary Excel.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to export summary Excel");
    }
  };

  const handleExportDetail = async () => {
    const sortedParties = [...parties].sort((a, b) =>
      a.partyName.localeCompare(b.partyName)
    );
    const allItems = sortedParties.flatMap((p) => p.items || []);
    if (allItems.length === 0) {
      toast.info("No detail records to export.");
      return;
    }
    try {
      const wb = new ExcelJS.Workbook();

      if (selectedKey === "outstanding-invoice") {
        const ws = wb.addWorksheet("Detailed Report");
        const numFmt = "#,##,##0.00";

        const titleRow = ws.addRow(["Outstanding Invoices - Party-wise Detailed Report"]);
        titleRow.font = { bold: true, size: 12, color: { argb: "FFFFFFFF" } };
        titleRow.height = 24;
        ws.mergeCells("A1:O1");
        titleRow.getCell(1).fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FF0F172A" },
        };
        titleRow.getCell(1).alignment = { vertical: "middle", horizontal: "left" };

        const subRow = ws.addRow([
          `${parties.length} parties · ${allItems.length} invoice(s) · Each party: heading, its invoices, then party total`,
        ]);
        subRow.font = { italic: true, size: 10, color: { argb: "FF475569" } };
        subRow.height = 18;
        ws.mergeCells("A2:O2");

        const headers = [
          "Date",
          "Party Bill No.",
          "Invoice No",
          "Invoice Type",
          "Source Type",
          "Qty",
          "Taxable Amount",
          "GST Amount",
          "Debit Note",
          "Discount Debit Note",
          "TDS Amount",
          "Net Amount",
          "Paid Amount",
          "Pending Amount",
          "Payment Status",
        ];
        const headerRow = ws.addRow(headers);
        headerRow.font = { bold: true, size: 10 };
        headerRow.height = 22;
        headerRow.eachCell((cell) => {
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FFF3F4F6" },
          };
          cell.border = {
            top: { style: "thin", color: { argb: "FFD1D5DB" } },
            bottom: { style: "thin", color: { argb: "FF9CA3AF" } },
            left: { style: "thin", color: { argb: "FFE5E7EB" } },
            right: { style: "thin", color: { argb: "FFE5E7EB" } },
          };
          cell.alignment = { vertical: "middle", horizontal: "left" };
        });

        for (const p of parties) {
          ws.addRow([]);
          const pRow = ws.addRow([
            `PARTY: ${p.partyName}`,
            "",
            "",
            `${p.count} invoice(s)`,
            "",
            "",
            "",
            "",
            "",
            "",
            "",
            "",
            "",
            "",
            "",
          ]);
          const pRowNum = pRow.number;
          ws.mergeCells(`A${pRowNum}:C${pRowNum}`);
          pRow.font = { bold: true, size: 10, color: { argb: "FF0F172A" } };
          pRow.height = 20;
          pRow.eachCell({ includeEmpty: true }, (cell) => {
            cell.fill = {
              type: "pattern",
              pattern: "solid",
              fgColor: { argb: "FFE2E8F0" },
            };
            cell.border = {
              top: { style: "thin", color: { argb: "FF94A3B8" } },
              bottom: { style: "thin", color: { argb: "FF94A3B8" } },
            };
            cell.alignment = { vertical: "middle", horizontal: "left" };
          });

          for (const it of p.items || []) {
            const invRow = ws.addRow([
              fmtDate(it.date),
              it.partyBillNo || "-",
              it.invoiceNo,
              it.invoiceType,
              it.invoiceFor,
              Number(it.qty || 0),
              Number(it.taxableAmount || 0),
              Number(it.gstAmount ?? it.sgst + it.cgst + it.igst),
              Number(it.debitNoteAmount ?? 0),
              Number(it.discountDebitNoteAmount ?? 0),
              Number(it.tds || 0),
              Number(it.netAmount || 0),
              Number(it.paidAmount || 0),
              Number(it.balanceAmount || 0),
              it.paymentStatus || "Due",
            ]);
            invRow.eachCell((cell, colNumber) => {
              cell.border = {
                top: { style: "thin", color: { argb: "FFE5E7EB" } },
                bottom: { style: "thin", color: { argb: "FFE5E7EB" } },
                left: { style: "thin", color: { argb: "FFE5E7EB" } },
                right: { style: "thin", color: { argb: "FFE5E7EB" } },
              };
              if (colNumber >= 6 && colNumber <= 14) {
                cell.numFmt = numFmt;
                cell.alignment = { vertical: "middle", horizontal: "right" };
              } else {
                cell.alignment = { vertical: "middle", horizontal: "left" };
              }
            });
          }

          const ptRow = ws.addRow([
            `TOTAL: ${p.partyName}`,
            "",
            "",
            `${p.count} invoice(s)`,
            "",
            Number(p.qty || 0),
            Number(p.taxableAmount || 0),
            Number(p.gstAmount ?? p.sgst + p.cgst + p.igst),
            Number(p.debitNoteAmount ?? 0),
            Number(p.discountDebitNoteAmount ?? 0),
            Number(p.tds || 0),
            Number(p.netAmount || 0),
            Number(p.paidAmount || 0),
            Number(p.pendingAmount ?? p.balanceAmount),
            "",
          ]);
          const ptRowNum = ptRow.number;
          ws.mergeCells(`A${ptRowNum}:C${ptRowNum}`);
          ptRow.font = { bold: true, size: 10 };
          ptRow.height = 20;
          ptRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
            cell.fill = {
              type: "pattern",
              pattern: "solid",
              fgColor: { argb: "FFFEF3C7" },
            };
            cell.border = {
              top: { style: "thin", color: { argb: "FF9CA3AF" } },
              bottom: { style: "thin", color: { argb: "FF111827" } },
              left: { style: "thin", color: { argb: "FFE5E7EB" } },
              right: { style: "thin", color: { argb: "FFE5E7EB" } },
            };
            if (colNumber >= 6 && colNumber <= 14) {
              cell.numFmt = numFmt;
              cell.alignment = { vertical: "middle", horizontal: "right" };
            } else {
              cell.alignment = { vertical: "middle", horizontal: "left" };
            }
          });
        }

        ws.columns.forEach((col, i) => {
          col.width = i === 2 ? 20 : i >= 5 && i <= 13 ? 16 : 14;
        });

        const buffer = await wb.xlsx.writeBuffer();
        const blob = new Blob([buffer], {
          type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `purchase-outstanding-detail-${format(new Date(), "yyyy-MM-dd")}.xlsx`;
        a.click();
        URL.revokeObjectURL(url);
        toast.success("Exported outstanding detail Excel.");
        return;
      }




      const ws = wb.addWorksheet(
        selectedKey === "party-statement" ? "Party Statement" : "Party Detail"
      );

      const headers = [
        "Party Name",
        "Date",
        "Party Bill No.",
        "Invoice No",
        "Invoice Type",
        "Invoice For",
        "Qty",
        "Taxable Amount",
        "SGST",
        "CGST",
        "IGST",
        "Before TDS",
        "TDS",
        "Net Amount",
        "Cumulative Amount",
      ];
      const numStartCol = 7; // Qty .. Cumulative Amount
      const numFmt = "#,##,##0.00";

      const headerRow = ws.addRow(headers);
      headerRow.font = { bold: true, size: 11 };
      headerRow.height = 22;
      headerRow.eachCell((cell, colNumber) => {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFF3F4F6" },
        };
        cell.border = {
          top: { style: "thin", color: { argb: "FFD1D5DB" } },
          bottom: { style: "thin", color: { argb: "FF9CA3AF" } },
          left: { style: "thin", color: { argb: "FFE5E7EB" } },
          right: { style: "thin", color: { argb: "FFE5E7EB" } },
        };
        cell.alignment = {
          vertical: "middle",
          horizontal: "left",
        };
      });
      ws.autoFilter = {
        from: { row: 1, column: 1 },
        to: { row: 1, column: headers.length },
      };

      let sumQty = 0;
      let sumTaxable = 0;
      let sumSgst = 0;
      let sumCgst = 0;
      let sumIgst = 0;
      let sumBeforeTds = 0;
      let sumTds = 0;
      let sumNet = 0;

      for (const it of allItems) {
        sumQty += Number(it.qty || 0);
        sumTaxable += Number(it.taxableAmount || 0);
        sumSgst += Number(it.sgst || 0);
        sumCgst += Number(it.cgst || 0);
        sumIgst += Number(it.igst || 0);
        sumBeforeTds += Number(it.beforeTds || 0);
        sumTds += Number(it.tds || 0);
        sumNet += Number(it.netAmount || 0);

        const row = ws.addRow([
          it.partyName,
          fmtDate(it.date),
          it.partyBillNo,
          it.invoiceNo,
          it.invoiceType,
          it.invoiceFor,
          Number(it.qty || 0),
          Number(it.taxableAmount || 0),
          Number(it.sgst || 0),
          Number(it.cgst || 0),
          Number(it.igst || 0),
          Number(it.beforeTds || 0),
          Number(it.tds || 0),
          Number(it.netAmount || 0),
          Number(it.cumulativeAmount ?? 0),
        ]);
        row.eachCell((cell, colNumber) => {
          cell.border = {
            top: { style: "thin", color: { argb: "FFE5E7EB" } },
            bottom: { style: "thin", color: { argb: "FFE5E7EB" } },
            left: { style: "thin", color: { argb: "FFE5E7EB" } },
            right: { style: "thin", color: { argb: "FFE5E7EB" } },
          };
          if (colNumber >= numStartCol) {
            cell.numFmt = numFmt;
            cell.alignment = { vertical: "middle", horizontal: "right" };
          } else if (colNumber === 2) {
            cell.alignment = { vertical: "middle", horizontal: "center" };
          } else {
            cell.alignment = { vertical: "middle", horizontal: "left" };
          }
        });
      }

      const totalRow = ws.addRow([
        "TOTAL",
        "",
        "",
        "",
        `${allItems.length} invoice(s)`,
        "",
        sumQty,
        sumTaxable,
        sumSgst,
        sumCgst,
        sumIgst,
        sumBeforeTds,
        sumTds,
        sumNet,
        "",
      ]);
      totalRow.font = { bold: true, size: 11 };
      totalRow.height = 22;
      totalRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFFEF3C7" },
        };
        cell.border = {
          top: { style: "thin", color: { argb: "FF111827" } },
          bottom: { style: "medium", color: { argb: "FF111827" } },
          left: { style: "thin", color: { argb: "FFE5E7EB" } },
          right: { style: "thin", color: { argb: "FFE5E7EB" } },
        };
        if (colNumber >= numStartCol && colNumber < headers.length) {
          cell.numFmt = numFmt;
          cell.alignment = { vertical: "middle", horizontal: "right" };
        } else {
          cell.alignment = { vertical: "middle", horizontal: "left" };
        }
      });

      ws.columns.forEach((col, i) => {
        let maxLen = headers[i].length + 6;
        col.eachCell?.({ includeEmpty: false }, (cell) => {
          const valStr = cell.value != null ? String(cell.value) : "";
          const len = i < numStartCol - 1 ? valStr.length + 4 : Math.max(valStr.length + 6, 14);
          if (len > maxLen) maxLen = len;
        });
        col.width = Math.min(maxLen, 42);
      });

      const buffer = await wb.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `purchase-${selectedKey}-detail-${format(new Date(), "yyyy-MM-dd")}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Exported detail Excel.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to export detail Excel");
    }
  };

  const handleExportPurchaseSummaryExcel = async () => {
    if (purchaseSummaryRows.length === 0) {
      toast.info("No purchase summary records to export.");
      return;
    }
    try {
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet("Purchase Summary");
      const isMonthSku = groupBy === "month-sku";
      const headers = [
        ...(isMonthSku ? ["Month"] : []),
        "SKU",
        "Source",
        "Unit",
        "Purchase Qty",
        "Purchase Amount",
        "Return Qty",
        "Return Amount",
        "Net Qty",
        "Net Amount",
      ];
      const numStartCol = isMonthSku ? 5 : 4;
      const numFmt = "#,##,##0.00";

      const headerRow = ws.addRow(headers);
      headerRow.font = { bold: true, size: 11 };
      headerRow.height = 22;
      headerRow.eachCell((cell) => {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFF3F4F6" },
        };
        cell.border = {
          top: { style: "thin", color: { argb: "FFD1D5DB" } },
          bottom: { style: "thin", color: { argb: "FF9CA3AF" } },
          left: { style: "thin", color: { argb: "FFE5E7EB" } },
          right: { style: "thin", color: { argb: "FFE5E7EB" } },
        };
        cell.alignment = { vertical: "middle", horizontal: "left" };
      });
      ws.autoFilter = {
        from: { row: 1, column: 1 },
        to: { row: 1, column: headers.length },
      };

      for (const r of purchaseSummaryRows) {
        const vals = [
          ...(isMonthSku ? [r.month] : []),
          r.sku,
          r.source,
          r.unit,
          Number(r.purchaseQty || 0),
          Number(r.purchaseAmount || 0),
          Number(r.returnQty || 0),
          Number(r.returnAmount || 0),
          Number(r.netQty || 0),
          Number(r.netAmount || 0),
        ];
        const row = ws.addRow(vals);
        row.eachCell((cell, colNumber) => {
          cell.border = {
            top: { style: "thin", color: { argb: "FFE5E7EB" } },
            bottom: { style: "thin", color: { argb: "FFE5E7EB" } },
            left: { style: "thin", color: { argb: "FFE5E7EB" } },
            right: { style: "thin", color: { argb: "FFE5E7EB" } },
          };
          if (colNumber >= numStartCol) {
            cell.numFmt = numFmt;
            cell.alignment = { vertical: "middle", horizontal: "right" };
          } else {
            cell.alignment = { vertical: "middle", horizontal: "left" };
          }
        });
      }

      const totalRow = ws.addRow([
        ...(isMonthSku ? ["TOTAL"] : []),
        ...(isMonthSku ? [""] : ["TOTAL"]),
        "",
        "",
        Number(purchaseSummaryTotal.purchaseQty || 0),
        Number(purchaseSummaryTotal.purchaseAmount || 0),
        Number(purchaseSummaryTotal.returnQty || 0),
        Number(purchaseSummaryTotal.returnAmount || 0),
        Number(purchaseSummaryTotal.netQty || 0),
        Number(purchaseSummaryTotal.netAmount || 0),
      ]);
      totalRow.font = { bold: true, size: 11 };
      totalRow.height = 22;
      totalRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFFEF3C7" },
        };
        cell.border = {
          top: { style: "thin", color: { argb: "FF111827" } },
          bottom: { style: "medium", color: { argb: "FF111827" } },
          left: { style: "thin", color: { argb: "FFE5E7EB" } },
          right: { style: "thin", color: { argb: "FFE5E7EB" } },
        };
        if (colNumber >= numStartCol) {
          cell.numFmt = numFmt;
          cell.alignment = { vertical: "middle", horizontal: "right" };
        } else {
          cell.alignment = { vertical: "middle", horizontal: "left" };
        }
      });

      ws.columns.forEach((col, i) => {
        let maxLen = headers[i].length + 6;
        col.eachCell?.({ includeEmpty: false }, (cell) => {
          const valStr = cell.value != null ? String(cell.value) : "";
          const len = i < numStartCol - 1 ? valStr.length + 4 : Math.max(valStr.length + 6, 14);
          if (len > maxLen) maxLen = len;
        });
        col.width = Math.min(maxLen, 42);
      });

      const buffer = await wb.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `purchase-summary-${groupBy}-${format(new Date(), "yyyy-MM-dd")}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Exported Purchase Summary Excel.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to export Purchase Summary Excel");
    }
  };

  const handleExportPurchaseSummaryPdf = () => {
    if (purchaseSummaryRows.length === 0) {
      toast.info("No purchase summary records to export.");
      return;
    }
    const esc = (v: string) =>
      String(v ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
    const isMonthSku = groupBy === "month-sku";
    const headers = [
      ...(isMonthSku ? ["Month"] : []),
      "SKU",
      "Source",
      "Purchase Qty",
      "Purchase Amount",
      "Return Qty",
      "Return Amount",
      "Net Qty",
      "Net Amount",
    ];
    const numStart = isMonthSku ? 3 : 2;
    const thHtml = headers
      .map((h, i) => `<th class="${i >= numStart ? "num" : ""}">${esc(h)}</th>`)
      .join("");

    const bodyHtml = purchaseSummaryRows
      .map((r) => {
        const monthCell = isMonthSku ? `<td>${esc(r.month)}</td>` : "";
        return `<tr>
          ${monthCell}
          <td><strong>${esc(r.sku)}</strong></td>
          <td>${esc(r.source)}</td>
          <td class="num"><div><strong>${esc(String(r.purchaseQty))}</strong></div><div style="font-size:7.5px;color:#6b7280;">${esc(r.unit)}</div></td>
          <td class="num">${esc(fmtMoney(r.purchaseAmount))}</td>
          <td class="num"><div><strong>${esc(String(r.returnQty))}</strong></div><div style="font-size:7.5px;color:#6b7280;">${esc(r.unit)}</div></td>
          <td class="num">${esc(fmtMoney(r.returnAmount))}</td>
          <td class="num"><div><strong>${esc(String(r.netQty))}</strong></div><div style="font-size:7.5px;color:#6b7280;">${esc(r.unit)}</div></td>
          <td class="num"><strong>${esc(fmtMoney(r.netAmount))}</strong></td>
        </tr>`;
      })
      .join("");

    const totalHtml = `<tr class="total-row">
      <td colspan="${numStart}">total: ${purchaseSummaryTotal.count}</td>
      <td class="num">${esc(purchaseSummaryTotal.purchaseQty.toLocaleString("en-IN"))}</td>
      <td class="num">${esc(fmtMoney(purchaseSummaryTotal.purchaseAmount))}</td>
      <td class="num">${esc(purchaseSummaryTotal.returnQty.toLocaleString("en-IN"))}</td>
      <td class="num">${esc(fmtMoney(purchaseSummaryTotal.returnAmount))}</td>
      <td class="num">${esc(purchaseSummaryTotal.netQty.toLocaleString("en-IN"))}</td>
      <td class="num">${esc(fmtMoney(purchaseSummaryTotal.netAmount))}</td>
    </tr>`;

    const dateLabel =
      startDate && endDate ? `${startDate} - ${endDate}` : "All dates";
    const partyLabel = selectedParty === "All" ? "All parties" : selectedParty;
    const modeLabel = isMonthSku ? "Month & SKU" : "SKU";
    const subHtml = `<div style="font-size:9px;color:#475569;margin-bottom:8px;">${esc(modeLabel)} · ${esc(dateLabel)} · ${esc(partyLabel)}</div>`;

    openPrintHtmlDocument(
      "Purchase Summary",
      subHtml + `<table style="font-size:8.5px;"><thead><tr>${thHtml}</tr></thead><tbody>${bodyHtml}${totalHtml}</tbody></table>`,
      false
    );
  };

  const detailItemsList = useMemo(
    () => parties.flatMap((p) => p.items || []),
    [parties]
  );

  const openPrintHtmlDocument = (
    docTitle: string,
    tableHtml: string,
    landscape = false
  ) => {
    const esc = (v: string) =>
      String(v ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");

    let companyName = "ORDEROS";
    try {
      const rawUser = localStorage.getItem("user");
      if (rawUser) {
        const parsed = JSON.parse(rawUser);
        companyName = (
          parsed?.companyName ||
          parsed?.businessName ||
          parsed?.name ||
          "ORDEROS"
        ).toUpperCase();
      }
    } catch {
      // fallback
    }

    const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${esc(docTitle)}</title>
  <style>
    @page { size: A4 ${landscape ? "landscape" : "portrait"}; margin: 0; }
    * { box-sizing: border-box; font-family: Arial, Helvetica, sans-serif; }
    body { margin: 0; padding: 14mm 12mm; color: #111827; font-size: 9.5px; }
    .title { text-align: center; font-size: 13px; font-weight: 700; letter-spacing: 0.4px; margin-bottom: 12px; }
    .meta { display: flex; justify-content: space-between; align-items: baseline; padding-bottom: 8px; margin-bottom: 12px; border-bottom: 1px solid #d1d5db; }
    .company { font-size: 15px; font-weight: 700; }
    .date { font-size: 10px; color: #374151; }
    .party-block { margin-bottom: 14px; page-break-inside: avoid; }
    .party-heading { font-size: 10.5px; font-weight: 700; color: #111827; margin-bottom: 5px; }
    table { width: 100%; border-collapse: collapse; }
    thead { display: table-header-group; }
    th, td { border: 1px solid #d1d5db; padding: 4px 5px; vertical-align: middle; }
    th { background: #f3f4f6; font-weight: 700; text-align: left; font-size: 9px; }
    th.num, td.num { text-align: right; white-space: nowrap; }
    tr { page-break-inside: avoid; }
    .total-row td { font-weight: 700; background: #f9fafb; border-top: 1px solid #9ca3af; }
    .grand-total-table { margin-top: 12px; }
    .grand-total-table td { font-weight: 700; background: #f9fafb; border: 1px solid #9ca3af; padding: 6px; font-size: 9.5px; }
    .sig-wrap { margin-top: 28px; display: flex; justify-content: flex-end; }
    .sig-box { display: inline-block; text-align: center; font-size: 10px; min-width: 115px; }
    .sig-watermark { font-size: 9px; font-style: italic; color: #cbd5e1; margin-bottom: 3px; letter-spacing: 0.3px; }
    .sig-line { width: 100%; border-top: 1px solid #cbd5e1; margin-bottom: 4px; }
    .sig-company { font-size: 9.5px; font-weight: 700; color: #1e293b; text-align: right; }
    .sig-label { font-size: 7.5px; color: #94a3b8; margin-top: 2px; text-align: right; letter-spacing: 0.4px; }
    .footer-note { margin-top: 14px; padding-top: 10px; border-top: 1px solid #e5e7eb; text-align: center; font-size: 9px; color: #6b7280; }
  </style>
</head>
<body>
  <div class="title">${esc(docTitle)}</div>
  <div class="meta">
    <div class="company">${esc(companyName)}</div>
    <div class="date">Date: ${esc(format(new Date(), "dd-MM-yyyy"))}</div>
  </div>
  ${tableHtml}
  <div class="sig-wrap">
    <div class="sig-box">
      <div class="sig-watermark">signature</div>
      <div class="sig-line"></div>
      <div class="sig-company">For ${esc(companyName)}</div>
      <div class="sig-label">AUTHORIZED SIGNATORY</div>
    </div>
  </div>
  <div class="footer-note">Thank you for your business!</div>
</body>
</html>`;

    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) {
      document.body.removeChild(iframe);
      return;
    }
    doc.open();
    doc.write(html);
    doc.close();

    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => {
        if (document.body.contains(iframe)) {
          document.body.removeChild(iframe);
        }
      }, 1000);
    }, 200);
  };

  const openPrintPdfPreview = (
    docTitle: string,
    headers: string[],
    rows: string[][],
    totalsRow: string[],
    rightAlignFromCol: number,
    landscape = false
  ) => {
    const esc = (v: string) =>
      String(v ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");

    const thHtml = headers
      .map(
        (h, i) =>
          `<th class="${i >= rightAlignFromCol ? "num" : ""}">${esc(h)}</th>`
      )
      .join("");
    const bodyHtml = rows
      .map(
        (r) =>
          `<tr>${r
            .map(
              (cell, i) =>
                `<td class="${i >= rightAlignFromCol ? "num" : ""}">${esc(cell)}</td>`
            )
            .join("")}</tr>`
      )
      .join("");
    const totalHtml =
      totalsRow.length > 0
        ? `<tr class="total-row">${totalsRow
            .map(
              (cell, i) =>
                `<td class="${i >= rightAlignFromCol ? "num" : ""}">${esc(cell)}</td>`
            )
            .join("")}</tr>`
        : "";

    openPrintHtmlDocument(
      docTitle,
      `<table><thead><tr>${thHtml}</tr></thead><tbody>${bodyHtml}${totalHtml}</tbody></table>`,
      landscape
    );
  };

  const handleExportPartySummaryPdf = () => {
    if (parties.length === 0) {
      toast.info("No summary records to export.");
      return;
    }
    if (selectedKey === "outstanding-invoice") {
      const headers = [
        "Sr No",
        "Party Name",
        "Qty",
        "Taxable Amount",
        "GST Amount",
        "Debit Note",
        "Discount Debit Note",
        "TDS Amount",
        "Net Amount",
        "Paid Amount",
        "Pending Amount",
      ];
      const rows = parties.map((p, idx) => [
        String(idx + 1),
        `${p.partyName} (${p.count})`,
        String(p.qty),
        fmtMoney(p.taxableAmount),
        fmtMoney(p.gstAmount ?? p.sgst + p.cgst + p.igst),
        fmtMoney(p.debitNoteAmount ?? 0),
        fmtMoney(p.discountDebitNoteAmount ?? 0),
        fmtMoney(p.tds),
        fmtMoney(p.netAmount),
        fmtMoney(p.paidAmount),
        fmtMoney(p.pendingAmount ?? p.balanceAmount),
      ]);
      const totalsRow = [
        "",
        "",
        String(grandTotal.qty || 0),
        fmtMoney(grandTotal.taxableAmount || 0),
        fmtMoney(
          grandTotal.gstAmount ??
            (grandTotal.sgst || 0) + (grandTotal.cgst || 0) + (grandTotal.igst || 0)
        ),
        fmtMoney(grandTotal.debitNoteAmount || 0),
        fmtMoney(grandTotal.discountDebitNoteAmount || 0),
        fmtMoney(grandTotal.tds || 0),
        fmtMoney(grandTotal.netAmount || 0),
        fmtMoney(grandTotal.paidAmount || 0),
        fmtMoney(grandTotal.pendingAmount ?? grandTotal.balanceAmount ?? 0),
      ];
      openPrintPdfPreview(
        "OUTSTANDING INVOICE - SUMMARY",
        headers,
        rows,
        totalsRow,
        2,
        false
      );
      return;
    }

    const headers = [
      "Party Name",
      "Invoices",
      "Qty",
      "Taxable Amount",
      "SGST",
      "CGST",
      "IGST",
      "Before TDS",
      "TDS",
      "Net Amount",
    ];
    const rows = parties.map((p) => [
      p.partyName,
      String(p.count),
      String(p.qty),
      fmtMoney(p.taxableAmount),
      fmtMoney(p.sgst),
      fmtMoney(p.cgst),
      fmtMoney(p.igst),
      fmtMoney(p.beforeTds),
      fmtMoney(p.tds),
      fmtMoney(p.netAmount),
    ]);
    const sumInvoices = parties.reduce((s, p) => s + Number(p.count || 0), 0);
    const totalsRow = [
      "TOTAL",
      String(sumInvoices),
      String(grandTotal.qty || 0),
      fmtMoney(grandTotal.taxableAmount || 0),
      fmtMoney(grandTotal.sgst || 0),
      fmtMoney(grandTotal.cgst || 0),
      fmtMoney(grandTotal.igst || 0),
      fmtMoney(grandTotal.beforeTds || 0),
      fmtMoney(grandTotal.tds || 0),
      fmtMoney(grandTotal.netAmount || 0),
    ];
    const titleLabel =
      selectedKey === "party-statement"
        ? "PARTY STATEMENT - SUMMARY"
        : `${selectedLabel.toUpperCase()} - SUMMARY`;
    openPrintPdfPreview(titleLabel, headers, rows, totalsRow, 1, false);
  };

  const handleExportPartyDetailPdf = () => {
    if (parties.length === 0 || detailItemsList.length === 0) {
      toast.info("No detail records to export.");
      return;
    }
    const esc = (v: string) =>
      String(v ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");

    const headers = [
      "Date",
      "Party Bill No.",
      "Invoice No",
      "Invoice For",
      "Qty",
      "Taxable Amount",
      "SGST",
      "CGST",
      "IGST",
      "Before TDS",
      "TDS",
      "Net Amount",
      "Cumulative Amount",
    ];
    const thHtml = headers
      .map((h, i) => `<th class="${i >= 4 ? "num" : ""}">${esc(h)}</th>`)
      .join("");

    const partyBlocksHtml = parties
      .map((p) => {
        const rowsHtml = (p.items || [])
          .map(
            (it) => `<tr>
              <td>${esc(fmtDate(it.date))}</td>
              <td>${esc(it.partyBillNo)}</td>
              <td>${esc(it.invoiceNo)}</td>
              <td>${esc(it.invoiceFor)}</td>
              <td class="num">${esc(String(it.qty))}</td>
              <td class="num">${esc(fmtMoney(it.taxableAmount))}</td>
              <td class="num">${esc(fmtMoney(it.sgst))}</td>
              <td class="num">${esc(fmtMoney(it.cgst))}</td>
              <td class="num">${esc(fmtMoney(it.igst))}</td>
              <td class="num">${esc(fmtMoney(it.beforeTds))}</td>
              <td class="num">${esc(fmtMoney(it.tds))}</td>
              <td class="num">${esc(fmtMoney(it.netAmount))}</td>
              <td class="num">${esc(fmtMoney(it.cumulativeAmount ?? 0))}</td>
            </tr>`
          )
          .join("");

        const partyTotalRow = `<tr class="total-row">
          <td colspan="4">Total</td>
          <td class="num">${esc(String(p.qty))}</td>
          <td class="num">${esc(fmtMoney(p.taxableAmount))}</td>
          <td class="num">${esc(fmtMoney(p.sgst))}</td>
          <td class="num">${esc(fmtMoney(p.cgst))}</td>
          <td class="num">${esc(fmtMoney(p.igst))}</td>
          <td class="num">${esc(fmtMoney(p.beforeTds))}</td>
          <td class="num">${esc(fmtMoney(p.tds))}</td>
          <td class="num">${esc(fmtMoney(p.netAmount))}</td>
          <td></td>
        </tr>`;

        return `<div class="party-block">
          <div class="party-heading">${esc(p.partyName)} (${p.count})</div>
          <table>
            <thead><tr>${thHtml}</tr></thead>
            <tbody>${rowsHtml}${partyTotalRow}</tbody>
          </table>
        </div>`;
      })
      .join("");

    const grandTotalHtml = `<table class="grand-total-table">
      <tbody>
        <tr>
          <td>GRAND TOTAL</td>
          <td class="num">${esc(String(grandTotal.qty || 0))}</td>
          <td class="num">${esc(fmtMoney(grandTotal.taxableAmount || 0))}</td>
          <td class="num">${esc(fmtMoney(grandTotal.sgst || 0))}</td>
          <td class="num">${esc(fmtMoney(grandTotal.cgst || 0))}</td>
          <td class="num">${esc(fmtMoney(grandTotal.igst || 0))}</td>
          <td class="num">${esc(fmtMoney(grandTotal.beforeTds || 0))}</td>
          <td class="num">${esc(fmtMoney(grandTotal.tds || 0))}</td>
          <td class="num">${esc(fmtMoney(grandTotal.netAmount || 0))}</td>
        </tr>
      </tbody>
    </table>`;

    const titleLabel =
      selectedKey === "party-statement"
        ? "PARTY STATEMENT - DETAILED"
        : `${selectedLabel.toUpperCase()} - DETAILED`;
    openPrintHtmlDocument(titleLabel, partyBlocksHtml + grandTotalHtml, false);
  };

  const filteredReportItems = useMemo(() => {
    const q = drawerSearch.trim().toLowerCase();
    if (!q) return REPORT_ITEMS;
    return REPORT_ITEMS.filter((it) => it.label.toLowerCase().includes(q));
  }, [drawerSearch]);

  return (
    <DashboardLayout title="Purchase Report">
      <div className="w-full">
        {/* Unified Full-Width Container with Attached Sliding Right Drawer */}
        <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden flex flex-col min-h-[calc(100vh-140px)]">
          {/* Top Header Bar */}
          <div className="px-4 sm:px-6 py-4 border-b border-[#E7E0D2] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#0F1626]">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/30 shrink-0">
                <ShoppingBag className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h1 className="text-base sm:text-lg font-bold text-[#0A0E1A] dark:text-white leading-snug">
                  Purchase Report
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Party wise purchase &amp; outstanding invoice(s).
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setDrawerOpen((p) => !p)}
              className="inline-flex items-center gap-2 h-9 px-4 rounded-xl border border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] text-xs font-bold hover:bg-[#FFF3D6] dark:hover:bg-[#262014] cursor-pointer transition shrink-0"
            >
              {drawerOpen ? <X className="w-3.5 h-3.5" /> : <Menu className="w-3.5 h-3.5" />}
              <span>Reports List</span>
            </button>
          </div>

          {/* Body Split: Main Panel + Attached Sliding Right Drawer */}
          <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
            {/* Left / Main Panel */}
            <div className="flex-1 min-w-0 flex flex-col bg-[#FEFAEE]/25 dark:bg-[#0B0F1A]">
              {!selectedKey ? (
                <div className="flex-1 grid place-items-center p-8 text-center">
                  <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                    Select a report from the Reports Menu to view its contents
                  </p>
                </div>
              ) : (
                <div className="flex-1 flex flex-col min-w-0">
                  {/* Selected Report Title + Filter & Export Toolbar */}
                  <div className="px-4 sm:px-6 py-3.5 border-b border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] space-y-3">
                    <h2 className="text-sm sm:text-base font-bold text-[#0A0E1A] dark:text-white">
                      {selectedLabel}
                    </h2>

                    {selectedKey === "purchase-summary" ? (
                      <div className="flex flex-col xl:flex-row xl:items-end xl:justify-between gap-3">
                        <div className="flex flex-wrap items-end gap-2.5 flex-1">
                          <div className="space-y-1 min-w-[180px] flex-1 max-w-[230px]">
                            <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                              Date range
                            </label>
                            <DateRangePicker
                              from={parseFilterDate(startDate)}
                              to={parseFilterDate(endDate)}
                              onChange={(range) => {
                                setStartDate(
                                  range.from ? format(range.from, "yyyy-MM-dd") : ""
                                );
                                setEndDate(
                                  range.to ? format(range.to, "yyyy-MM-dd") : ""
                                );
                              }}
                              onClear={() => {
                                setStartDate("");
                                setEndDate("");
                              }}
                              placeholder="Select date range"
                              className="w-full"
                              triggerClassName="w-full sm:w-full min-w-0 sm:min-w-0 h-9 sm:h-9 py-0 px-3 text-xs rounded-xl border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11]"
                            />
                          </div>

                          <div className="space-y-1 min-w-[160px] flex-1 max-w-[210px]">
                            <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                              Party
                            </label>
                            <ThemeSelectDropdown
                              value={selectedParty}
                              onChange={(val) => setSelectedParty(val)}
                              options={[
                                { value: "All", label: "All parties" },
                                ...partyOptions.map((pName) => ({
                                  value: pName,
                                  label: pName,
                                })),
                              ]}
                              placeholder="All parties"
                              ariaLabel="Party"
                              searchable
                              searchPlaceholder="Search party..."
                              usePortal
                              className="w-full"
                              buttonClassName="w-full justify-between h-9 px-3 text-xs rounded-xl border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11]"
                            />
                          </div>

                          <div className="space-y-1 min-w-[160px] flex-1 max-w-[230px]">
                            <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                              SKU
                            </label>
                            <div className="relative">
                              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                              <input
                                type="text"
                                value={skuSearch}
                                onChange={(e) => setSkuSearch(e.target.value)}
                                placeholder="SKU..."
                                className="w-full h-9 pl-8 pr-3 text-xs rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 outline-none focus:border-[#E8C16D]"
                              />
                            </div>
                          </div>

                          <div className="inline-flex items-center p-0.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/50 dark:bg-[#080B11] h-9">
                            <button
                              type="button"
                              onClick={() => setGroupBy("month-sku")}
                              className={`h-full px-3 rounded-lg text-xs font-bold transition cursor-pointer ${
                                groupBy === "month-sku"
                                  ? "bg-[#E8C16D] text-[#0A0E1A] shadow-xs"
                                  : "text-slate-500 dark:text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white"
                              }`}
                            >
                              Month &amp; SKU
                            </button>
                            <button
                              type="button"
                              onClick={() => setGroupBy("sku")}
                              className={`h-full px-3 rounded-lg text-xs font-bold transition cursor-pointer ${
                                groupBy === "sku"
                                  ? "bg-[#E8C16D] text-[#0A0E1A] shadow-xs"
                                  : "text-slate-500 dark:text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white"
                              }`}
                            >
                              SKU
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setExportBarOpen((prev) => !prev)}
                            className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border text-xs font-bold cursor-pointer transition ${
                              exportBarOpen
                                ? "border-[#E8C16D] bg-[#E8C16D] text-[#0A0E1A]"
                                : "border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white hover:border-[#E8C16D]"
                            }`}
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Export</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col xl:flex-row xl:items-end xl:justify-between gap-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 flex-1 max-w-xl">
                          <div className="space-y-1 min-w-0">
                            <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                              Date range
                            </label>
                            <DateRangePicker
                              from={parseFilterDate(startDate)}
                              to={parseFilterDate(endDate)}
                              onChange={(range) => {
                                setStartDate(range.from ? format(range.from, "yyyy-MM-dd") : "");
                                setEndDate(range.to ? format(range.to, "yyyy-MM-dd") : "");
                              }}
                              onClear={() => {
                                setStartDate("");
                                setEndDate("");
                              }}
                              placeholder="Select date range"
                              className="w-full"
                              triggerClassName="w-full sm:w-full min-w-0 sm:min-w-0 h-9 sm:h-9 py-0 px-3 text-xs rounded-xl border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11]"
                            />
                          </div>

                          <div className="space-y-1 min-w-0">
                            <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                              Party name
                            </label>
                            <div className="relative">
                              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                              <input
                                type="text"
                                value={partySearch}
                                onChange={(e) => setPartySearch(e.target.value)}
                                placeholder="Party name..."
                                className="w-full h-9 pl-8 pr-3 text-xs rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 outline-none focus:border-[#E8C16D]"
                              />
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setPartyExportMode((prev) =>
                                prev === "summary" ? null : "summary"
                              )
                            }
                            className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border text-xs font-bold cursor-pointer transition ${
                              partyExportMode === "summary"
                                ? "border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D]"
                                : "border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white hover:border-[#E8C16D]"
                            }`}
                          >
                            <Download className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                            <span>Export Summary</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setPartyExportMode((prev) =>
                                prev === "detail" ? null : "detail"
                              )
                            }
                            className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl text-xs font-bold shadow-xs cursor-pointer transition ${
                              partyExportMode === "detail"
                                ? "bg-[#d9b25d] text-[#0A0E1A] ring-2 ring-[#E8C16D]/50"
                                : "bg-[#E8C16D] hover:bg-[#d9b25d] text-[#0A0E1A]"
                            }`}
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Export Detail</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Report Table */}
                  {selectedKey === "purchase-summary" ? (
                    <div className="flex-1 p-4 sm:p-5 flex flex-col">
                      <div className="overflow-x-auto custom-scrollbar rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626]">
                        <table className="w-full text-left border-collapse min-w-[920px]">
                          <thead>
                            <tr className="border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                              {groupBy === "month-sku" && (
                                <th className="py-2.5 px-3">Month</th>
                              )}
                              <th className="py-2.5 px-3">SKU</th>
                              <th className="py-2.5 px-3">Source</th>
                              <th className="py-2.5 px-3 text-right">Purchase Qty</th>
                              <th className="py-2.5 px-3 text-right">Purchase Amount</th>
                              <th className="py-2.5 px-3 text-right">Return Qty</th>
                              <th className="py-2.5 px-3 text-right">Return Amount</th>
                              <th className="py-2.5 px-3 text-right">Net Qty</th>
                              <th className="py-2.5 px-3 text-right">Net Amount</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05] text-xs">
                            {loading ? (
                              <tr>
                                <td
                                  colSpan={groupBy === "month-sku" ? 9 : 8}
                                  className="py-16 text-center text-slate-400"
                                >
                                  Loading {selectedLabel}...
                                </td>
                              </tr>
                            ) : purchaseSummaryRows.length === 0 ? (
                              <tr>
                                <td
                                  colSpan={groupBy === "month-sku" ? 9 : 8}
                                  className="py-16 text-center text-slate-400"
                                >
                                  No purchase summary records found for the selected filters.
                                </td>
                              </tr>
                            ) : (
                              purchaseSummaryRows.map((r) => (
                                <tr
                                  key={r.key}
                                  className="bg-white dark:bg-[#0F1626] hover:bg-[#FFFDF7] dark:hover:bg-white/[0.03] transition-colors"
                                >
                                  {groupBy === "month-sku" && (
                                    <td className="py-2.5 px-3 whitespace-nowrap text-slate-600 dark:text-slate-300 font-medium">
                                      {r.month}
                                    </td>
                                  )}
                                  <td className="py-2.5 px-3 whitespace-nowrap font-bold text-[#0A0E1A] dark:text-white">
                                    {r.sku}
                                  </td>
                                  <td className="py-2.5 px-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                                    {r.source}
                                  </td>
                                  <td className="py-2 px-3 text-right font-mono">
                                    <div className="font-bold text-[#0A0E1A] dark:text-white">
                                      {r.purchaseQty}
                                    </div>
                                    <div className="text-[10px] text-slate-400 uppercase">
                                      {r.unit}
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono font-bold whitespace-nowrap text-[#0A0E1A] dark:text-white">
                                    {fmtMoney(r.purchaseAmount)}
                                  </td>
                                  <td className="py-2 px-3 text-right font-mono">
                                    <div className="font-bold text-slate-600 dark:text-slate-300">
                                      {r.returnQty}
                                    </div>
                                    <div className="text-[10px] text-slate-400 uppercase">
                                      {r.unit}
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap text-slate-600 dark:text-slate-300">
                                    {fmtMoney(r.returnAmount)}
                                  </td>
                                  <td className="py-2 px-3 text-right font-mono">
                                    <div className="font-bold text-[#0A0E1A] dark:text-white">
                                      {r.netQty}
                                    </div>
                                    <div className="text-[10px] text-slate-400 uppercase">
                                      {r.unit}
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono font-bold whitespace-nowrap text-[#B88728] dark:text-[#E8C16D]">
                                    {fmtMoney(r.netAmount)}
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                          {purchaseSummaryRows.length > 0 && (
                            <tfoot>
                              <tr className="border-t border-[#E8C16D]/40 bg-[#FEFAEE] dark:bg-[#080B11] text-xs font-bold">
                                <td
                                  colSpan={groupBy === "month-sku" ? 3 : 2}
                                  className="py-2.5 px-3 text-emerald-600 dark:text-emerald-400"
                                >
                                  total: {purchaseSummaryTotal.count}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono">
                                  {purchaseSummaryTotal.purchaseQty.toLocaleString("en-IN")}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                                  {fmtMoney(purchaseSummaryTotal.purchaseAmount)}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono">
                                  {purchaseSummaryTotal.returnQty.toLocaleString("en-IN")}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                                  {fmtMoney(purchaseSummaryTotal.returnAmount)}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono">
                                  {purchaseSummaryTotal.netQty.toLocaleString("en-IN")}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap text-[#B88728] dark:text-[#E8C16D]">
                                  {fmtMoney(purchaseSummaryTotal.netAmount)}
                                </td>
                              </tr>
                            </tfoot>
                          )}
                        </table>
                      </div>
                    </div>
                  ) : selectedKey === "outstanding-invoice" ? (
                    <div className="flex-1 p-4 sm:p-5 flex flex-col gap-3">
                      <div className="overflow-x-auto custom-scrollbar rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626]">
                        <table className="w-full text-left border-collapse min-w-[1060px]">
                          <thead>
                            <tr className="border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                              <th className="py-2.5 px-3 text-center w-14">Sr No</th>
                              <th className="py-2.5 px-3">Party Name</th>
                              <th className="py-2.5 px-3 text-right">Qty</th>
                              <th className="py-2.5 px-3 text-right">Taxable Amount</th>
                              <th className="py-2.5 px-3 text-right">GST Amount</th>
                              <th className="py-2.5 px-3 text-right">Debit Note</th>
                              <th className="py-2.5 px-3 text-right">Discount Debit Note</th>
                              <th className="py-2.5 px-3 text-right">TDS Amount</th>
                              <th className="py-2.5 px-3 text-right">Net Amount</th>
                              <th className="py-2.5 px-3 text-right">Paid Amount</th>
                              <th className="py-2.5 px-3 text-right">Pending Amount</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05] text-xs">
                            {loading ? (
                              <tr>
                                <td colSpan={11} className="py-16 text-center text-slate-400">
                                  Loading {selectedLabel}...
                                </td>
                              </tr>
                            ) : parties.length === 0 ? (
                              <tr>
                                <td colSpan={11} className="py-16 text-center text-slate-400">
                                  No outstanding purchase records found for the selected filters.
                                </td>
                              </tr>
                            ) : (
                              parties.map((p, idx) => {
                                const isOpen = Boolean(expandedParties[p.partyName]);
                                const gstVal = p.gstAmount ?? p.sgst + p.cgst + p.igst;
                                const dnVal = p.debitNoteAmount ?? 0;
                                const ddnVal = p.discountDebitNoteAmount ?? 0;
                                const pendingVal = p.pendingAmount ?? p.balanceAmount;
                                return (
                                  <React.Fragment key={p.partyName}>
                                    <tr
                                      onClick={() => toggleParty(p.partyName)}
                                      className="bg-white dark:bg-[#0F1626] hover:bg-[#FFFDF7] dark:hover:bg-white/[0.03] cursor-pointer font-bold transition-colors"
                                    >
                                      <td className="py-3 px-3 text-center font-mono text-slate-500">
                                        {idx + 1}
                                      </td>
                                      <td className="py-3 px-3 whitespace-nowrap text-[#0A0E1A] dark:text-white">
                                        <span className="inline-flex items-center gap-1.5">
                                          {isOpen ? (
                                            <ChevronDown className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                                          ) : (
                                            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                                          )}
                                          <span>{p.partyName}</span>
                                          <span className="text-[11px] font-semibold text-slate-400">
                                            ({p.count})
                                          </span>
                                        </span>
                                      </td>
                                      <td className="py-3 px-3 text-right font-mono text-[#0A0E1A] dark:text-white">
                                        {p.qty}
                                      </td>
                                      <td className="py-3 px-3 text-right font-mono whitespace-nowrap text-[#0A0E1A] dark:text-white">
                                        {fmtMoney(p.taxableAmount)}
                                      </td>
                                      <td className="py-3 px-3 text-right font-mono whitespace-nowrap text-slate-600 dark:text-slate-300">
                                        {fmtMoney(gstVal)}
                                      </td>
                                      <td className="py-3 px-3 text-right font-mono whitespace-nowrap text-slate-600 dark:text-slate-300">
                                        {fmtMoney(dnVal)}
                                      </td>
                                      <td className="py-3 px-3 text-right font-mono whitespace-nowrap text-slate-600 dark:text-slate-300">
                                        {fmtMoney(ddnVal)}
                                      </td>
                                      <td className="py-3 px-3 text-right font-mono whitespace-nowrap text-amber-600 dark:text-amber-400">
                                        {fmtMoney(p.tds)}
                                      </td>
                                      <td className="py-3 px-3 text-right font-mono whitespace-nowrap text-[#B88728] dark:text-[#E8C16D]">
                                        {fmtMoney(p.netAmount)}
                                      </td>
                                      <td className="py-3 px-3 text-right font-mono whitespace-nowrap text-emerald-600 dark:text-emerald-400">
                                        {fmtMoney(p.paidAmount)}
                                      </td>
                                      <td className="py-3 px-3 text-right font-mono whitespace-nowrap text-[#0A0E1A] dark:text-white">
                                        {fmtMoney(pendingVal)}
                                      </td>
                                    </tr>

                                    {isOpen && (
                                      <tr>
                                        <td
                                          colSpan={11}
                                          className="p-3 bg-[#FEFAEE]/50 dark:bg-[#080B11]/80"
                                        >
                                          <div className="overflow-x-auto rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626]">
                                            <table className="w-full text-left border-collapse min-w-[920px]">
                                              <thead>
                                                <tr className="border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] text-[10px] font-bold text-[#6A4D1D] dark:text-[#E8C16D] uppercase">
                                                  <th className="py-2 px-3 text-center w-12">Sr No</th>
                                                  <th className="py-2 px-3">Date</th>
                                                  <th className="py-2 px-3">Party Bill No.</th>
                                                  <th className="py-2 px-3">Invoice No</th>
                                                  <th className="py-2 px-3">Source Type</th>
                                                  <th className="py-2 px-3 text-right">Qty</th>
                                                  <th className="py-2 px-3 text-right">Taxable Amount</th>
                                                  <th className="py-2 px-3 text-right">GST Amount</th>
                                                  <th className="py-2 px-3 text-right">Debit Note</th>
                                                  <th className="py-2 px-3 text-right">Discount Debit Note</th>
                                                  <th className="py-2 px-3 text-right">TDS Amount</th>
                                                  <th className="py-2 px-3 text-right">Net Amount</th>
                                                  <th className="py-2 px-3 text-right">Paid Amount</th>
                                                  <th className="py-2 px-3 text-right">Pending Amount</th>
                                                  <th className="py-2 px-3 text-center">Payment Status</th>
                                                </tr>
                                              </thead>
                                              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05] text-[11px]">
                                                {p.items.map((it, itemIdx) => {
                                                  const pStatus = String(it.paymentStatus || "Due");
                                                  const isPaid = pStatus === "Paid";
                                                  const isOverdue = pStatus.startsWith("Overdue");
                                                  return (
                                                    <tr
                                                      key={it.id}
                                                      className="hover:bg-[#FFFDF7] dark:hover:bg-white/[0.02]"
                                                    >
                                                      <td className="py-2 px-3 text-center font-mono text-slate-500">
                                                        {itemIdx + 1}
                                                      </td>
                                                      <td className="py-2 px-3 font-mono whitespace-nowrap text-slate-600 dark:text-slate-300">
                                                        {fmtDate(it.date)}
                                                      </td>
                                                      <td className="py-2 px-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                                                        {it.partyBillNo || "-"}
                                                      </td>
                                                      <td className="py-2 px-3 whitespace-nowrap">
                                                        <div className="font-mono font-bold text-[#0A0E1A] dark:text-white">
                                                          {it.invoiceNo}
                                                        </div>
                                                        <div className="text-[10px] uppercase text-slate-400">
                                                          {it.invoiceType}
                                                        </div>
                                                      </td>
                                                      <td className="py-2 px-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                                                        {it.invoiceFor}
                                                      </td>
                                                      <td className="py-2 px-3 text-right font-mono font-semibold">
                                                        {it.qty}
                                                      </td>
                                                      <td className="py-2 px-3 text-right font-mono whitespace-nowrap">
                                                        {fmtMoney(it.taxableAmount)}
                                                      </td>
                                                      <td className="py-2 px-3 text-right font-mono whitespace-nowrap">
                                                        {fmtMoney(it.gstAmount ?? it.sgst + it.cgst + it.igst)}
                                                      </td>
                                                      <td className="py-2 px-3 text-right font-mono whitespace-nowrap">
                                                        {fmtMoney(it.debitNoteAmount ?? 0)}
                                                      </td>
                                                      <td className="py-2 px-3 text-right font-mono whitespace-nowrap">
                                                        {fmtMoney(it.discountDebitNoteAmount ?? 0)}
                                                      </td>
                                                      <td className="py-2 px-3 text-right font-mono whitespace-nowrap text-amber-600 dark:text-amber-400">
                                                        {fmtMoney(it.tds)}
                                                      </td>
                                                      <td className="py-2 px-3 text-right font-mono font-bold whitespace-nowrap text-[#B88728] dark:text-[#E8C16D]">
                                                        {fmtMoney(it.netAmount)}
                                                      </td>
                                                      <td className="py-2 px-3 text-right font-mono whitespace-nowrap text-emerald-600 dark:text-emerald-400">
                                                        {fmtMoney(it.paidAmount)}
                                                      </td>
                                                      <td className="py-2 px-3 text-right font-mono font-bold whitespace-nowrap">
                                                        {fmtMoney(it.balanceAmount)}
                                                      </td>
                                                      <td className="py-2 px-3 text-center whitespace-nowrap">
                                                        <span
                                                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                                            isPaid
                                                              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                                                              : isOverdue
                                                              ? "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/30"
                                                              : "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30"
                                                          }`}
                                                        >
                                                          {pStatus}
                                                        </span>
                                                        {it.dueDate && (
                                                          <div className="text-[10px] text-slate-400 mt-0.5">
                                                            Due Date: {fmtDate(it.dueDate)}
                                                          </div>
                                                        )}
                                                      </td>
                                                    </tr>
                                                  );
                                                })}
                                              </tbody>
                                              <tfoot>
                                                <tr className="border-t border-[#E8C16D]/30 bg-[#FEFAEE]/70 dark:bg-[#080B11] text-[11px] font-bold">
                                                  <td colSpan={5} />
                                                  <td className="py-2 px-3 text-right font-mono">{p.qty}</td>
                                                  <td className="py-2 px-3 text-right font-mono whitespace-nowrap">{fmtMoney(p.taxableAmount)}</td>
                                                  <td className="py-2 px-3 text-right font-mono whitespace-nowrap">{fmtMoney(gstVal)}</td>
                                                  <td className="py-2 px-3 text-right font-mono whitespace-nowrap">{fmtMoney(dnVal)}</td>
                                                  <td className="py-2 px-3 text-right font-mono whitespace-nowrap">{fmtMoney(ddnVal)}</td>
                                                  <td className="py-2 px-3 text-right font-mono whitespace-nowrap">{fmtMoney(p.tds)}</td>
                                                  <td className="py-2 px-3 text-right font-mono whitespace-nowrap text-[#B88728] dark:text-[#E8C16D]">{fmtMoney(p.netAmount)}</td>
                                                  <td className="py-2 px-3 text-right font-mono whitespace-nowrap text-emerald-600 dark:text-emerald-400">{fmtMoney(p.paidAmount)}</td>
                                                  <td className="py-2 px-3 text-right font-mono whitespace-nowrap">{fmtMoney(pendingVal)}</td>
                                                  <td />
                                                </tr>
                                              </tfoot>
                                            </table>
                                          </div>
                                        </td>
                                      </tr>
                                    )}
                                  </React.Fragment>
                                );
                              })
                            )}
                          </tbody>
                          {parties.length > 0 && (
                            <tfoot>
                              <tr className="border-t border-[#E8C16D]/40 bg-[#FEFAEE] dark:bg-[#080B11] text-xs font-bold">
                                <td colSpan={2} className="py-2.5 px-3 text-emerald-600 dark:text-emerald-400">
                                  total: {grandTotal.partyCount || parties.length}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono">{grandTotal.qty || 0}</td>
                                <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                                  {fmtMoney(grandTotal.taxableAmount || 0)}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                                  {fmtMoney(
                                    grandTotal.gstAmount ??
                                      (grandTotal.sgst || 0) + (grandTotal.cgst || 0) + (grandTotal.igst || 0)
                                  )}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                                  {fmtMoney(grandTotal.debitNoteAmount || 0)}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                                  {fmtMoney(grandTotal.discountDebitNoteAmount || 0)}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                                  {fmtMoney(grandTotal.tds || 0)}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap text-[#B88728] dark:text-[#E8C16D]">
                                  {fmtMoney(grandTotal.netAmount || 0)}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap text-emerald-600 dark:text-emerald-400">
                                  {fmtMoney(grandTotal.paidAmount || 0)}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                                  {fmtMoney(grandTotal.pendingAmount ?? grandTotal.balanceAmount ?? 0)}
                                </td>
                              </tr>
                            </tfoot>
                          )}
                        </table>
                      </div>

                      <p className="text-[11px] font-bold tracking-wide text-red-500 dark:text-red-400 uppercase px-1">
                        INCLUDES PURCHASE OF MATERIAL, PRODUCT, MILL PROCESS, PRE JOB WORK, JOB WORK AND OUTSIDE PROCESS INVOICES.
                      </p>
                    </div>
                  ) : (
                    <div className="flex-1 p-4 sm:p-5 flex flex-col">
                    <div className="overflow-x-auto custom-scrollbar rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626]">
                      <table className="w-full text-left border-collapse min-w-[920px]">
                        <thead>
                          <tr className="border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                            <th className="py-2.5 px-3">
                              <button
                                type="button"
                                onClick={toggleAllParties}
                                className="inline-flex items-center gap-1.5 cursor-pointer hover:opacity-80"
                                title="Expand / Collapse All"
                              >
                                <ChevronsUpDown className="w-3.5 h-3.5" />
                                <span>Party Name</span>
                              </button>
                            </th>
                            <th className="py-2.5 px-3 text-right">Qty</th>
                            <th className="py-2.5 px-3 text-right">Taxable Amount</th>
                            <th className="py-2.5 px-3 text-right">SGST</th>
                            <th className="py-2.5 px-3 text-right">CGST</th>
                            <th className="py-2.5 px-3 text-right">IGST</th>
                            <th className="py-2.5 px-3 text-right">Before TDS</th>
                            <th className="py-2.5 px-3 text-right">TDS</th>
                            <th className="py-2.5 px-3 text-right">Net Amount</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05] text-xs">
                          {loading ? (
                            <tr>
                              <td colSpan={9} className="py-16 text-center text-slate-400">
                                Loading {selectedLabel}...
                              </td>
                            </tr>
                          ) : parties.length === 0 ? (
                            <tr>
                              <td colSpan={9} className="py-16 text-center text-slate-400">
                                No purchase records found for the selected filters.
                              </td>
                            </tr>
                          ) : (
                            parties.map((p) => {
                              const isOpen = Boolean(expandedParties[p.partyName]);
                              return (
                                <React.Fragment key={p.partyName}>
                                  <tr
                                    onClick={() => toggleParty(p.partyName)}
                                    className="bg-white dark:bg-[#0F1626] hover:bg-[#FFFDF7] dark:hover:bg-white/[0.03] cursor-pointer font-bold transition-colors"
                                  >
                                    <td className="py-3 px-3 whitespace-nowrap text-[#0A0E1A] dark:text-white">
                                      <span className="inline-flex items-center gap-2">
                                        {isOpen ? (
                                          <ChevronDown className="w-4 h-4 text-[#B88728] dark:text-[#E8C16D]" />
                                        ) : (
                                          <ChevronRight className="w-4 h-4 text-slate-400" />
                                        )}
                                        <span>{p.partyName}</span>
                                        <span className="text-[11px] font-semibold text-slate-400">
                                          ({p.count})
                                        </span>
                                      </span>
                                    </td>
                                    <td className="py-3 px-3 text-right font-mono text-[#0A0E1A] dark:text-white">
                                      {p.qty}
                                    </td>
                                    <td className="py-3 px-3 text-right font-mono whitespace-nowrap text-[#0A0E1A] dark:text-white">
                                      {fmtMoney(p.taxableAmount)}
                                    </td>
                                    <td className="py-3 px-3 text-right font-mono whitespace-nowrap text-slate-600 dark:text-slate-300">
                                      {fmtMoney(p.sgst)}
                                    </td>
                                    <td className="py-3 px-3 text-right font-mono whitespace-nowrap text-slate-600 dark:text-slate-300">
                                      {fmtMoney(p.cgst)}
                                    </td>
                                    <td className="py-3 px-3 text-right font-mono whitespace-nowrap text-slate-600 dark:text-slate-300">
                                      {fmtMoney(p.igst)}
                                    </td>
                                    <td className="py-3 px-3 text-right font-mono whitespace-nowrap text-[#0A0E1A] dark:text-white">
                                      {fmtMoney(p.beforeTds)}
                                    </td>
                                    <td className="py-3 px-3 text-right font-mono whitespace-nowrap text-amber-600 dark:text-amber-400">
                                      {fmtMoney(p.tds)}
                                    </td>
                                    <td className="py-3 px-3 text-right font-mono whitespace-nowrap text-[#B88728] dark:text-[#E8C16D]">
                                      {fmtMoney(p.netAmount)}
                                    </td>
                                  </tr>

                                  {isOpen && (
                                    <tr>
                                      <td colSpan={9} className="p-3 bg-[#FEFAEE]/50 dark:bg-[#080B11]/80">
                                        <div className="overflow-x-auto rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626]">
                                          <table className="w-full text-left border-collapse min-w-[880px]">
                                            <thead>
                                              <tr className="border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] text-[10px] font-bold text-[#6A4D1D] dark:text-[#E8C16D] uppercase">
                                                <th className="py-2 px-3">Date</th>
                                                <th className="py-2 px-3">Party Bill No.</th>
                                                <th className="py-2 px-3">Invoice No</th>
                                                <th className="py-2 px-3">Invoice For</th>
                                                <th className="py-2 px-3 text-right">Qty</th>
                                                <th className="py-2 px-3 text-right">Taxable Amount</th>
                                                <th className="py-2 px-3 text-right">SGST</th>
                                                <th className="py-2 px-3 text-right">CGST</th>
                                                <th className="py-2 px-3 text-right">IGST</th>
                                                <th className="py-2 px-3 text-right">Before TDS</th>
                                                <th className="py-2 px-3 text-right">TDS</th>
                                                <th className="py-2 px-3 text-right">Net Amount</th>
                                                <th className="py-2 px-3 text-right">Cumulative Amount</th>
                                              </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05] text-[11px]">
                                              {p.items.map((it) => (
                                                <tr key={it.id} className="hover:bg-[#FFFDF7] dark:hover:bg-white/[0.02]">
                                                  <td className="py-2 px-3 font-mono whitespace-nowrap text-slate-600 dark:text-slate-300">
                                                    {fmtDate(it.date)}
                                                  </td>
                                                  <td className="py-2 px-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                                                    {it.partyBillNo}
                                                  </td>
                                                  <td className="py-2 px-3 whitespace-nowrap">
                                                    <div className="font-mono font-bold text-[#0A0E1A] dark:text-white">
                                                      {it.invoiceNo}
                                                    </div>
                                                    <div className="text-[10px] uppercase text-slate-400">
                                                      {it.invoiceType}
                                                    </div>
                                                  </td>
                                                  <td className="py-2 px-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                                                    {it.invoiceFor}
                                                  </td>
                                                  <td className="py-2 px-3 text-right font-mono font-semibold">
                                                    {it.qty}
                                                  </td>
                                                  <td className="py-2 px-3 text-right font-mono whitespace-nowrap">
                                                    {fmtMoney(it.taxableAmount)}
                                                  </td>
                                                  <td className="py-2 px-3 text-right font-mono whitespace-nowrap">
                                                    {fmtMoney(it.sgst)}
                                                  </td>
                                                  <td className="py-2 px-3 text-right font-mono whitespace-nowrap">
                                                    {fmtMoney(it.cgst)}
                                                  </td>
                                                  <td className="py-2 px-3 text-right font-mono whitespace-nowrap">
                                                    {fmtMoney(it.igst)}
                                                  </td>
                                                  <td className="py-2 px-3 text-right font-mono whitespace-nowrap">
                                                    {fmtMoney(it.beforeTds)}
                                                  </td>
                                                  <td className="py-2 px-3 text-right font-mono whitespace-nowrap text-amber-600 dark:text-amber-400">
                                                    {fmtMoney(it.tds)}
                                                  </td>
                                                  <td className="py-2 px-3 text-right font-mono font-bold whitespace-nowrap text-[#B88728] dark:text-[#E8C16D]">
                                                    {fmtMoney(it.netAmount)}
                                                  </td>
                                                  <td className="py-2 px-3 text-right font-mono font-bold whitespace-nowrap text-sky-600 dark:text-sky-400">
                                                    {fmtMoney(it.cumulativeAmount ?? 0)}
                                                  </td>
                                                </tr>
                                              ))}
                                            </tbody>
                                            <tfoot>
                                              <tr className="border-t border-[#E8C16D]/30 bg-[#FEFAEE]/70 dark:bg-[#080B11] text-[11px] font-bold">
                                                <td colSpan={4} className="py-2 px-3 text-center text-slate-500">
                                                  TOTAL
                                                </td>
                                                <td className="py-2 px-3 text-right font-mono">{p.qty}</td>
                                                <td className="py-2 px-3 text-right font-mono whitespace-nowrap">{fmtMoney(p.taxableAmount)}</td>
                                                <td className="py-2 px-3 text-right font-mono whitespace-nowrap">{fmtMoney(p.sgst)}</td>
                                                <td className="py-2 px-3 text-right font-mono whitespace-nowrap">{fmtMoney(p.cgst)}</td>
                                                <td className="py-2 px-3 text-right font-mono whitespace-nowrap">{fmtMoney(p.igst)}</td>
                                                <td className="py-2 px-3 text-right font-mono whitespace-nowrap">{fmtMoney(p.beforeTds)}</td>
                                                <td className="py-2 px-3 text-right font-mono whitespace-nowrap">{fmtMoney(p.tds)}</td>
                                                <td className="py-2 px-3 text-right font-mono whitespace-nowrap text-[#B88728] dark:text-[#E8C16D]">
                                                  {fmtMoney(p.netAmount)}
                                                </td>
                                                <td className="py-2 px-3" />
                                              </tr>
                                            </tfoot>
                                          </table>
                                        </div>
                                      </td>
                                    </tr>
                                  )}
                                </React.Fragment>
                              );
                            })
                          )}
                        </tbody>
                        {parties.length > 0 && (
                          <tfoot>
                            <tr className="border-t border-[#E8C16D]/40 bg-[#FEFAEE] dark:bg-[#080B11] text-xs font-bold">
                              <td className="py-2.5 px-3 text-emerald-600 dark:text-emerald-400">
                                total: {grandTotal.partyCount || parties.length}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono">{grandTotal.qty || 0}</td>
                              <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">{fmtMoney(grandTotal.taxableAmount || 0)}</td>
                              <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">{fmtMoney(grandTotal.sgst || 0)}</td>
                              <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">{fmtMoney(grandTotal.cgst || 0)}</td>
                              <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">{fmtMoney(grandTotal.igst || 0)}</td>
                              <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">{fmtMoney(grandTotal.beforeTds || 0)}</td>
                              <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">{fmtMoney(grandTotal.tds || 0)}</td>
                              <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap text-[#B88728] dark:text-[#E8C16D]">
                                {fmtMoney(grandTotal.netAmount || 0)}
                              </td>
                            </tr>
                          </tfoot>
                        )}
                      </table>
                    </div>
                  </div>
                  )}
                </div>
              )}
            </div>

            {/* Attached Sliding Right-side Report List Drawer */}
            <aside
              aria-hidden={!drawerOpen}
              className={`shrink-0 bg-white dark:bg-[#0F1626] border-[#E7E0D2] dark:border-white/[0.08] overflow-hidden transition-all duration-300 ease-in-out ${
                drawerOpen
                  ? "w-full lg:w-72 xl:w-80 max-h-[640px] lg:max-h-none opacity-100 border-t lg:border-t-0 lg:border-l"
                  : "w-full lg:w-0 max-h-0 lg:max-h-none opacity-0 border-0 pointer-events-none"
              }`}
            >
              <div
                className={`w-full lg:w-72 xl:w-80 p-4 sm:p-5 space-y-3.5 transition-transform duration-300 ease-in-out ${
                  drawerOpen ? "translate-x-0" : "translate-x-4 lg:translate-x-full"
                }`}
              >
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-[#0A0E1A] dark:text-white">
                    Report List
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    {REPORT_ITEMS.length} reports available
                  </p>
                </div>

                {/* Search reports... */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={drawerSearch}
                    onChange={(e) => setDrawerSearch(e.target.value)}
                    placeholder="Search reports..."
                    className="w-full h-9 pl-8 pr-3 text-xs rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/40 dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 outline-none focus:border-[#E8C16D]"
                  />
                </div>

                {/* 4 Report Items */}
                <div className="space-y-2">
                  {filteredReportItems.map((item) => {
                    const active = selectedKey === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => handleSelectReport(item.key)}
                        className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl border text-left transition cursor-pointer ${
                          active
                            ? "border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#0A0E1A] dark:text-white shadow-xs"
                            : "border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/40 dark:bg-[#080B11] text-slate-600 dark:text-slate-300 hover:border-[#E8C16D]/60"
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <FileText
                            className={`w-4 h-4 shrink-0 ${
                              active ? "text-[#B88728] dark:text-[#E8C16D]" : "text-slate-400"
                            }`}
                          />
                          <span className="text-xs font-semibold truncate">{item.label}</span>
                        </span>
                        {active && (
                          <Check className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D] shrink-0 stroke-[2.5]" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </aside>
          </div>
        </section>

        {/* Floating 3-Option Export Bar for Purchase Summary */}
        {selectedKey === "purchase-summary" && exportBarOpen && (
          <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 flex items-center gap-1.5 px-2.5 py-2 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white/95 dark:bg-[#0F1626]/95 backdrop-blur-md shadow-xl">
            <button
              type="button"
              onClick={() => setExportBarOpen(false)}
              className="inline-flex items-center gap-2 h-8 px-3 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FEFAEE]/60 dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer transition"
              title="Close export bar"
            >
              <span>{purchaseSummaryRows.length} row(s)</span>
              <X className="w-3.5 h-3.5 text-slate-400" />
            </button>

            <button
              type="button"
              onClick={handleExportPurchaseSummaryExcel}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer transition"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Export Excel</span>
            </button>

            <button
              type="button"
              onClick={handleExportPurchaseSummaryPdf}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl bg-[#E8C16D] hover:bg-[#d9b25d] text-xs font-bold text-[#0A0E1A] shadow-xs cursor-pointer transition"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Export PDF</span>
            </button>
          </div>
        )}

        {/* Floating 3-Option Export Bar for Party-wise Purchase Reports */}
        {selectedKey && selectedKey !== "purchase-summary" && partyExportMode && (
          <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 flex items-center gap-1.5 px-2.5 py-2 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white/95 dark:bg-[#0F1626]/95 backdrop-blur-md shadow-xl">
            <button
              type="button"
              onClick={() => setPartyExportMode(null)}
              className="inline-flex items-center gap-2 h-8 px-3 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FEFAEE]/60 dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer transition"
              title="Close export bar"
            >
              <span>
                {partyExportMode === "summary"
                  ? `${parties.length} parties`
                  : `${detailItemsList.length} invoice(s)`}
              </span>
              <X className="w-3.5 h-3.5 text-slate-400" />
            </button>

            <button
              type="button"
              onClick={
                partyExportMode === "summary"
                  ? handleExportSummary
                  : handleExportDetail
              }
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer transition"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Export Excel</span>
            </button>

            <button
              type="button"
              onClick={
                partyExportMode === "summary"
                  ? handleExportPartySummaryPdf
                  : handleExportPartyDetailPdf
              }
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl bg-[#E8C16D] hover:bg-[#d9b25d] text-xs font-bold text-[#0A0E1A] shadow-xs cursor-pointer transition"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Export PDF</span>
            </button>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
