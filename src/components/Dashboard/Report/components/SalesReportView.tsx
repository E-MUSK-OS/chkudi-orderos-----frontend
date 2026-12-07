"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Check,
  ChevronDown,
  ChevronRight,
  Download,
  FileSpreadsheet,
  FileText,
  Menu,
  Search,
  X,
} from "lucide-react";
import { format } from "date-fns";
import * as XLSX from "xlsx";
import ExcelJS from "exceljs";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import DateRangePicker from "@/components/ui/DateRangePicker";
import Modal from "@/components/ui/Modal";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import {
  SalesDetailRow,
  SalesDetailTotal,
  SalesReportPartyGroup,
  SalesSummaryRow,
  SalesSummaryTotal,
  reportService,
} from "../services/report.service";

type SalesReportKey = "outstanding-invoice" | "sales-summary" | "sales-detail";

const REPORT_ITEMS: { key: SalesReportKey; label: string }[] = [
  { key: "outstanding-invoice", label: "Outstanding Invoice" },
  { key: "sales-summary", label: "Sales Summary" },
  { key: "sales-detail", label: "Sales Detail" },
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

export default function SalesReportView() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const resolveKeyFromUrl = useCallback((): SalesReportKey | null => {
    const rep = searchParams.get("report");
    const found = REPORT_ITEMS.find((it) => it.key === rep);
    return found ? found.key : null;
  }, [searchParams]);

  // Open Reports List drawer on load only when no report is selected
  const [drawerOpen, setDrawerOpen] = useState(() => !resolveKeyFromUrl());
  const [selectedKey, setSelectedKey] = useState<SalesReportKey | null>(() =>
    resolveKeyFromUrl()
  );
  const [drawerSearch, setDrawerSearch] = useState("");
  const [partySearch, setPartySearch] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [loading, setLoading] = useState(false);
  const [parties, setParties] = useState<SalesReportPartyGroup[]>([]);
  const [grandTotal, setGrandTotal] = useState<Record<string, number>>({});
  const [expandedParties, setExpandedParties] = useState<Record<string, boolean>>({});
  const [activePartyModal, setActivePartyModal] = useState<SalesReportPartyGroup | null>(null);
  const [modalStatusFilter, setModalStatusFilter] = useState("All");
  const [modalExportOpen, setModalExportOpen] = useState(false);

  // Sales Summary specific states
  const [selectedParty, setSelectedParty] = useState("All");
  const [skuSearch, setSkuSearch] = useState("");
  const [groupBy, setGroupBy] = useState<"month-sku" | "sku">("month-sku");
  const [summaryRows, setSummaryRows] = useState<SalesSummaryRow[]>([]);
  const [summaryTotal, setSummaryTotal] = useState<SalesSummaryTotal>({
    count: 0,
    salesQty: 0,
    salesAmount: 0,
    returnQty: 0,
    returnAmount: 0,
    netQty: 0,
    netAmount: 0,
  });
  const [partyOptions, setPartyOptions] = useState<string[]>([]);
  const [exportBarOpen, setExportBarOpen] = useState(false);
  const [outstandingExportMode, setOutstandingExportMode] = useState<
    "summary" | "detail" | null
  >(null);

  // Sales Detail specific states
  const todayStr = useMemo(() => format(new Date(), "yyyy-MM-dd"), []);
  const [detailParty, setDetailParty] = useState("");
  const [detailMaterialSku, setDetailMaterialSku] = useState("");
  const [detailProductSku, setDetailProductSku] = useState("");
  const [detailInvoiceType, setDetailInvoiceType] = useState("All");
  const [detailStartDate, setDetailStartDate] = useState(() => format(new Date(), "yyyy-MM-dd"));
  const [detailEndDate, setDetailEndDate] = useState(() => format(new Date(), "yyyy-MM-dd"));
  const [detailSearched, setDetailSearched] = useState(false);
  const [detailExportBarOpen, setDetailExportBarOpen] = useState(false);
  const [salesDetailRows, setSalesDetailRows] = useState<SalesDetailRow[]>([]);
  const [salesDetailTotal, setSalesDetailTotal] = useState<SalesDetailTotal>({
    count: 0,
    qty: 0,
    taxableAmount: 0,
    gstAmount: 0,
    netAmount: 0,
  });
  const [detailFilterOptions, setDetailFilterOptions] = useState<{
    parties: string[];
    materialSkus: string[];
    productSkus: string[];
    invoiceTypes: string[];
  }>({
    parties: [],
    materialSkus: [],
    productSkus: [],
    invoiceTypes: ["All", "Tax Invoice", "Retail Invoice", "Bill of Supply"],
  });

  useEffect(() => {
    setSelectedKey(resolveKeyFromUrl());
    setExportBarOpen(false);
    setDetailExportBarOpen(false);
    setOutstandingExportMode(null);
    setDetailSearched(false);
  }, [resolveKeyFromUrl]);

  const selectedLabel =
    REPORT_ITEMS.find((it) => it.key === selectedKey)?.label || "";

  const fetchSalesDetail = useCallback(
    async (markSearched: boolean) => {
      try {
        setLoading(true);
        const data = await reportService.getAccountReport("sales-report", {
          reportKey: "sales-detail",
          party: detailParty,
          materialSku: detailMaterialSku,
          productSku: detailProductSku,
          invoiceType: detailInvoiceType,
          startDate: detailStartDate,
          endDate: detailEndDate,
        });
        if (data.detailFilterOptions) {
          setDetailFilterOptions(data.detailFilterOptions);
        }
        if (markSearched) {
          setSalesDetailRows(data.detailRows || []);
          setSalesDetailTotal(
            data.detailTotal || {
              count: 0,
              qty: 0,
              taxableAmount: 0,
              gstAmount: 0,
              netAmount: 0,
            }
          );
          setDetailSearched(true);
        }
      } catch (err: any) {
        toast.error(err?.message || "Failed to load Sales Detail");
      } finally {
        setLoading(false);
      }
    },
    [
      detailParty,
      detailMaterialSku,
      detailProductSku,
      detailInvoiceType,
      detailStartDate,
      detailEndDate,
    ]
  );

  const fetchReport = useCallback(async () => {
    if (!selectedKey) {
      setParties([]);
      setGrandTotal({});
      setSummaryRows([]);
      return;
    }
    if (selectedKey === "sales-detail") {
      await fetchSalesDetail(false);
      return;
    }
    try {
      setLoading(true);
      const data = await reportService.getAccountReport("sales-report", {
        reportKey: selectedKey,
        search: selectedKey === "sales-summary" ? skuSearch : partySearch,
        party: selectedKey === "sales-summary" ? selectedParty : undefined,
        sku: selectedKey === "sales-summary" ? skuSearch : undefined,
        groupBy: selectedKey === "sales-summary" ? groupBy : undefined,
        startDate,
        endDate,
      });
      if (selectedKey === "sales-summary") {
        setSummaryRows(data.summaryRows || []);
        setSummaryTotal(
          data.summaryTotal || {
            count: 0,
            salesQty: 0,
            salesAmount: 0,
            returnQty: 0,
            returnAmount: 0,
            netQty: 0,
            netAmount: 0,
          }
        );
        setPartyOptions(data.partyOptions || []);
      } else {
        setParties((data.parties as SalesReportPartyGroup[]) || []);
        setGrandTotal(data.grandTotal || {});
        setExpandedParties({});
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to load Sales Reports");
    } finally {
      setLoading(false);
    }
  }, [
    selectedKey,
    partySearch,
    selectedParty,
    skuSearch,
    groupBy,
    startDate,
    endDate,
    fetchSalesDetail,
  ]);

  useEffect(() => {
    fetchReport();
  }, [selectedKey, partySearch, selectedParty, skuSearch, groupBy, startDate, endDate]);

  const handleDetailReset = () => {
    setDetailParty("");
    setDetailMaterialSku("");
    setDetailProductSku("");
    setDetailInvoiceType("All");
    setDetailStartDate(todayStr);
    setDetailEndDate(todayStr);
    setDetailSearched(false);
    setDetailExportBarOpen(false);
    setSalesDetailRows([]);
  };

  const handleExportSalesDetailExcel = async () => {
    if (!detailSearched || salesDetailRows.length === 0) {
      toast.info("No sales detail records to export.");
      return;
    }
    try {
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet("Sales Detail");
      const headers = [
        "Date.",
        "Invoice No.",
        "Invoice Type.",
        "Party.",
        "Sales For.",
        "SKU.",
        "Size.",
        "Qty.",
        "Rate.",
        "Amount.",
        "Net Amount.",
      ];
      const currencyFmt = '"₹"#,##,##0.00';
      const qtyFmt = "#,##0.##";

      const headerRow = ws.addRow(headers);
      headerRow.font = { bold: true, size: 11, color: { argb: "FF0F172A" } };
      headerRow.height = 24;
      headerRow.eachCell((cell, colNumber) => {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFBFDBFE" },
        };
        cell.border = {
          top: { style: "thin", color: { argb: "FF94A3B8" } },
          bottom: { style: "thin", color: { argb: "FF64748B" } },
          left: { style: "thin", color: { argb: "FFCBD5E1" } },
          right: { style: "thin", color: { argb: "FFCBD5E1" } },
        };
        cell.alignment = {
          vertical: "middle",
          horizontal: colNumber >= 8 ? "right" : "left",
        };
      });

      ws.autoFilter = {
        from: { row: 1, column: 1 },
        to: { row: 1, column: headers.length },
      };

      salesDetailRows.forEach((r, idx) => {
        const prev = idx > 0 ? salesDetailRows[idx - 1] : null;
        const sameInvoice =
          !!prev &&
          prev.invoiceNo === r.invoiceNo &&
          prev.invoiceType === r.invoiceType &&
          prev.partyName === r.partyName &&
          prev.source === r.source;
        const sameSku = sameInvoice && prev?.sku === r.sku;

        const row = ws.addRow([
          fmtDate(r.date),
          sameInvoice ? "" : r.invoiceNo,
          sameInvoice ? "" : r.invoiceType,
          sameInvoice ? "" : r.partyName,
          sameInvoice ? "" : r.source,
          sameSku ? "" : r.sku,
          r.size || "",
          Number(r.qty || 0),
          Number(r.rate || 0),
          Number(r.taxableAmount || 0),
          Number(r.netAmount || 0),
        ]);
        row.eachCell((cell, colNumber) => {
          cell.border = {
            top: { style: "thin", color: { argb: "FFE2E8F0" } },
            bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
            left: { style: "thin", color: { argb: "FFE2E8F0" } },
            right: { style: "thin", color: { argb: "FFE2E8F0" } },
          };
          if (colNumber === 8) {
            cell.numFmt = qtyFmt;
            cell.alignment = { vertical: "middle", horizontal: "right" };
          } else if (colNumber >= 9) {
            cell.numFmt = currencyFmt;
            cell.alignment = { vertical: "middle", horizontal: "right" };
          } else {
            cell.alignment = { vertical: "middle", horizontal: "left" };
          }
        });
      });

      const totalRow = ws.addRow([
        "TOTAL",
        "",
        "",
        "",
        "",
        "",
        "",
        Number(salesDetailTotal.qty || 0),
        "",
        Number(salesDetailTotal.taxableAmount || 0),
        Number(salesDetailTotal.netAmount || 0),
      ]);
      totalRow.font = { bold: true, size: 11 };
      totalRow.height = 22;
      totalRow.eachCell((cell, colNumber) => {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFF8FAFC" },
        };
        cell.border = {
          top: { style: "medium", color: { argb: "FF64748B" } },
          bottom: { style: "medium", color: { argb: "FF64748B" } },
          left: { style: "thin", color: { argb: "FFCBD5E1" } },
          right: { style: "thin", color: { argb: "FFCBD5E1" } },
        };
        if (colNumber === 8) {
          cell.numFmt = qtyFmt;
          cell.alignment = { vertical: "middle", horizontal: "right" };
        } else if (colNumber >= 9) {
          cell.numFmt = currencyFmt;
          cell.alignment = { vertical: "middle", horizontal: "right" };
        } else {
          cell.alignment = { vertical: "middle", horizontal: "left" };
        }
      });

      ws.columns.forEach((col, i) => {
        let maxLen = headers[i].length + 5;
        col.eachCell?.({ includeEmpty: false }, (cell) => {
          const valStr = cell.value != null ? String(cell.value) : "";
          const len = i >= 8 ? Math.max(valStr.length + 6, 14) : valStr.length + 4;
          if (len > maxLen) maxLen = len;
        });
        col.width = Math.min(maxLen, 38);
      });

      const buffer = await wb.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `sales-detail-${format(new Date(), "yyyy-MM-dd")}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Exported Sales Detail Excel.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to export Sales Detail Excel");
    }
  };

  const handleExportSalesDetailPdf = () => {
    if (!detailSearched || salesDetailRows.length === 0) {
      toast.info("No sales detail records to export.");
      return;
    }
    const esc = (v: string) =>
      String(v ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
    const fmtNum = (n: number) =>
      Number(n || 0).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
    const fmtQty = (n: number) =>
      Number(n || 0).toLocaleString("en-IN", {
        maximumFractionDigits: 2,
      });

    const bodyRows = salesDetailRows
      .map(
        (r, idx) => `<tr>
          <td style="text-align:center;">${idx + 1}</td>
          <td style="white-space:nowrap;">${esc(fmtDate(r.date))}</td>
          <td style="white-space:nowrap;">${esc(r.invoiceNo)}</td>
          <td>${esc(r.partyName)}</td>
          <td>${esc(r.sku)}</td>
          <td style="text-align:center;">${esc(r.size || "")}</td>
          <td class="num">${fmtQty(r.qty)}</td>
          <td class="num">&#8377;${fmtNum(r.rate)}</td>
          <td class="num">&#8377;${fmtNum(r.taxableAmount)}</td>
          <td class="num">&#8377;${fmtNum(r.netAmount)}</td>
        </tr>`
      )
      .join("");

    const tableHtml = `<table>
      <thead>
        <tr>
          <th style="text-align:center;width:28px;">Sr.</th>
          <th>Date.</th>
          <th>Invoice No.</th>
          <th>Party</th>
          <th>SKU</th>
          <th style="text-align:center;">Size</th>
          <th class="num">Qty</th>
          <th class="num">Rate</th>
          <th class="num">Amount</th>
          <th class="num">Net Amount</th>
        </tr>
      </thead>
      <tbody>
        ${bodyRows}
        <tr class="total-row">
          <td colspan="6">Total</td>
          <td class="num">${fmtQty(salesDetailTotal.qty)}</td>
          <td></td>
          <td class="num">&#8377;${fmtNum(salesDetailTotal.taxableAmount)}</td>
          <td class="num">&#8377;${fmtNum(salesDetailTotal.netAmount)}</td>
        </tr>
      </tbody>
    </table>`;

    openSalesPrintHtml("SALES", "", tableHtml, {
      centeredHeader: true,
      footerNote: "Thank you for your business!",
    });
  };

  const handleSelectReport = (key: SalesReportKey) => {
    const next = selectedKey === key ? null : key;
    setSelectedKey(next);
    if (next) {
      setDrawerOpen(false);
    }
    if (!next) {
      router.replace(pathname, { scroll: false });
    } else {
      router.replace(`${pathname}?report=${next}`, { scroll: false });
    }
  };

  const toggleParty = (name: string) => {
    setExpandedParties((prev) => ({ ...prev, [name]: !prev[name] }));
  };

  const detailRows = useMemo(() => {
    return parties.flatMap((p) => p.items || []);
  }, [parties]);

  const handleExportSummary = async () => {
    if (parties.length === 0) {
      toast.info("No summary records to export.");
      return;
    }
    try {
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet("Outstanding Summary");
      const headers = [
        "Party Name",
        "Invoices",
        "Qty",
        "Taxable Amount",
        "GST Amount",
        "Credit Note",
        "TDS Amount",
        "Net Amount",
        "Received Amount",
        "Pending Amount",
      ];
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

      for (const p of parties) {
        const row = ws.addRow([
          p.partyName,
          Number(p.count || 0),
          Number(p.qty || 0),
          Number(p.taxableAmount || 0),
          Number(p.gstAmount || 0),
          Number(p.creditNoteAmount || 0),
          Number(p.tdsAmount || 0),
          Number(p.netAmount || 0),
          Number(p.receivedAmount || 0),
          Number(p.pendingAmount || 0),
        ]);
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
      a.download = `sales-${selectedKey}-summary-${format(new Date(), "yyyy-MM-dd")}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Exported summary Excel.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to export summary Excel");
    }
  };

  const handleExportDetail = async () => {
    if (parties.length === 0 || detailRows.length === 0) {
      toast.info("No detail records to export.");
      return;
    }
    try {
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet("Detailed Report");
      const numFmt = "#,##,##0.00";

      const titleRow = ws.addRow(["Outstanding Sales Invoices - Party-wise Detailed Report"]);
      titleRow.font = { bold: true, size: 12, color: { argb: "FFFFFFFF" } };
      titleRow.height = 24;
      ws.mergeCells("A1:L1");
      titleRow.getCell(1).fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF0F172A" },
      };
      titleRow.getCell(1).alignment = { vertical: "middle", horizontal: "left" };

      const subRow = ws.addRow([
        `${parties.length} parties · ${detailRows.length} invoice(s) · Each party: heading, its invoices, then party total`,
      ]);
      subRow.font = { italic: true, size: 10, color: { argb: "FF475569" } };
      subRow.height = 18;
      ws.mergeCells("A2:L2");

      const headers = [
        "Party / Invoice No",
        "Invoice Type",
        "Date",
        "Qty",
        "Taxable Amount",
        "GST Amount",
        "Credit Note",
        "TDS Amount",
        "Net Amount",
        "Received Amount",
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
        ]);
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
            it.invoiceNo,
            it.invoiceType,
            fmtDate(it.date),
            Number(it.qty || 0),
            Number(it.taxableAmount || 0),
            Number(it.gstAmount || 0),
            Number(it.creditNoteAmount || 0),
            Number(it.tdsAmount || 0),
            Number(it.netAmount || 0),
            Number(it.receivedAmount || 0),
            Number(it.pendingAmount || 0),
            it.paymentStatus || "Due",
          ]);
          invRow.eachCell((cell, colNumber) => {
            cell.border = {
              top: { style: "thin", color: { argb: "FFE5E7EB" } },
              bottom: { style: "thin", color: { argb: "FFE5E7EB" } },
              left: { style: "thin", color: { argb: "FFE5E7EB" } },
              right: { style: "thin", color: { argb: "FFE5E7EB" } },
            };
            if (colNumber >= 4 && colNumber <= 11) {
              cell.numFmt = numFmt;
              cell.alignment = { vertical: "middle", horizontal: "right" };
            } else {
              cell.alignment = { vertical: "middle", horizontal: "left" };
            }
          });
        }

        const ptRow = ws.addRow([
          `TOTAL: ${p.partyName}`,
          `${p.count} invoice(s)`,
          "",
          Number(p.qty || 0),
          Number(p.taxableAmount || 0),
          Number(p.gstAmount || 0),
          Number(p.creditNoteAmount || 0),
          Number(p.tdsAmount || 0),
          Number(p.netAmount || 0),
          Number(p.receivedAmount || 0),
          Number(p.pendingAmount || 0),
          "",
        ]);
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
          if (colNumber >= 4 && colNumber <= 11) {
            cell.numFmt = numFmt;
            cell.alignment = { vertical: "middle", horizontal: "right" };
          } else {
            cell.alignment = { vertical: "middle", horizontal: "left" };
          }
        });
      }

      ws.addRow([]);
      const gRow = ws.addRow([
        "GRAND TOTAL",
        `${detailRows.length} invoice(s)`,
        "",
        Number(grandTotal.qty || 0),
        Number(grandTotal.taxableAmount || 0),
        Number(grandTotal.gstAmount || 0),
        Number(grandTotal.creditNoteAmount || 0),
        Number(grandTotal.tdsAmount || 0),
        Number(grandTotal.netAmount || 0),
        Number(grandTotal.receivedAmount || 0),
        Number(grandTotal.pendingAmount || 0),
        "",
      ]);
      gRow.font = { bold: true, size: 10 };
      gRow.height = 22;
      gRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFCBD5E1" },
        };
        cell.border = {
          top: { style: "thin", color: { argb: "FF111827" } },
          bottom: { style: "medium", color: { argb: "FF111827" } },
          left: { style: "thin", color: { argb: "FF94A3B8" } },
          right: { style: "thin", color: { argb: "FF94A3B8" } },
        };
        if (colNumber >= 4 && colNumber <= 11) {
          cell.numFmt = numFmt;
          cell.alignment = { vertical: "middle", horizontal: "right" };
        } else {
          cell.alignment = { vertical: "middle", horizontal: "left" };
        }
      });

      ws.columns.forEach((col, i) => {
        col.width = i === 0 ? 28 : i >= 3 && i <= 10 ? 16 : 15;
      });

      const buffer = await wb.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `sales-${selectedKey}-detail-${format(new Date(), "yyyy-MM-dd")}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Exported detail Excel.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to export detail Excel");
    }
  };

  const handleExportSummaryExcel = async () => {
    if (summaryRows.length === 0) {
      toast.info("No sales summary records to export.");
      return;
    }
    try {
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet("Sales Summary");
      const isMonthSku = groupBy === "month-sku";
      const headers = [
        ...(isMonthSku ? ["Month"] : []),
        "SKU",
        "Source",
        "Unit",
        "Sales Qty",
        "Sales Amount",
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

      for (const r of summaryRows) {
        const vals = [
          ...(isMonthSku ? [r.month] : []),
          r.sku,
          r.source,
          r.unit,
          Number(r.salesQty || 0),
          Number(r.salesAmount || 0),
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
        Number(summaryTotal.salesQty || 0),
        Number(summaryTotal.salesAmount || 0),
        Number(summaryTotal.returnQty || 0),
        Number(summaryTotal.returnAmount || 0),
        Number(summaryTotal.netQty || 0),
        Number(summaryTotal.netAmount || 0),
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
      a.download = `sales-summary-${groupBy}-${format(new Date(), "yyyy-MM-dd")}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Exported Sales Summary Excel.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to export Sales Summary Excel");
    }
  };

  const openSalesPrintHtml = (
    docTitle: string,
    subTitle: string,
    tableHtml: string,
    options?: { centeredHeader?: boolean; footerNote?: string }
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
    @page { size: A4 portrait; margin: 0; }
    * { box-sizing: border-box; font-family: Arial, Helvetica, sans-serif; }
    body { margin: 0; padding: 14mm 12mm; color: #111827; font-size: 9px; }
    .hdr { display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: 8px; }
    .title { font-size: 13px; font-weight: 700; color: #111827; }
    .sub { font-size: 9px; color: #6b7280; margin-top: 2px; }
    .date { font-size: 9px; color: #374151; }
    table { width: 100%; border-collapse: collapse; }
    thead { display: table-header-group; }
    th, td { border: 1px solid #d1d5db; padding: 4px 5px; vertical-align: middle; }
    th { background: #f3f4f6; font-weight: 700; text-align: left; font-size: 8.5px; }
    th.num, td.num { text-align: right; white-space: nowrap; }
    tr { page-break-inside: avoid; }
    .total-row td { font-weight: 700; background: #f9fafb; border-top: 1.5px solid #111827; border-bottom: 1.5px solid #111827; }
    .sig-wrap { margin-top: 28px; display: flex; justify-content: flex-end; }
    .sig-box { display: inline-block; text-align: center; font-size: 10px; min-width: 115px; }
    .sig-watermark { font-size: 9px; font-style: italic; color: #cbd5e1; margin-bottom: 3px; letter-spacing: 0.3px; }
    .sig-line { width: 100%; border-top: 1px solid #cbd5e1; margin-bottom: 4px; }
    .sig-company { font-size: 9.5px; font-weight: 700; color: #1e293b; text-align: right; }
    .sig-label { font-size: 7.5px; color: #94a3b8; margin-top: 2px; text-align: right; letter-spacing: 0.4px; }
    .hdr-center { text-align: center; font-size: 15px; font-weight: 700; letter-spacing: 0.5px; color: #111827; margin-bottom: 10px; }
    .hdr-meta { display: flex; justify-content: space-between; align-items: center; padding-bottom: 6px; margin-bottom: 8px; border-bottom: 1px solid #cbd5e1; font-size: 9px; color: #374151; }
    .footer-note { margin-top: 18px; text-align: center; font-size: 8px; color: #94a3b8; }
  </style>
</head>
<body>
  ${
    options?.centeredHeader
      ? `<div class="hdr-center">${esc(docTitle)}</div>
  <div class="hdr-meta">
    <div style="font-weight:700;color:#111827;">${esc(companyName)}</div>
    <div>Date: ${esc(format(new Date(), "dd-MM-yyyy"))}</div>
  </div>`
      : `<div class="hdr">
    <div>
      <div class="title">${esc(docTitle)}</div>
      <div class="sub">${esc(subTitle)}</div>
    </div>
    <div class="date">${esc(companyName)} · Date: ${esc(format(new Date(), "dd-MM-yyyy"))}</div>
  </div>`
  }
  ${tableHtml}
  <div class="sig-wrap">
    <div class="sig-box">
      <div class="sig-watermark">signature</div>
      <div class="sig-line"></div>
      <div class="sig-company">For ${esc(companyName)}</div>
      <div class="sig-label">AUTHORIZED SIGNATORY</div>
    </div>
  </div>
  ${options?.footerNote ? `<div class="footer-note">${esc(options.footerNote)}</div>` : ""}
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

  const handleExportSummaryPdf = () => {
    if (summaryRows.length === 0) {
      toast.info("No sales summary records to export.");
      return;
    }
    const esc = (v: string) =>
      String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const isMonthSku = groupBy === "month-sku";
    const headers = [
      ...(isMonthSku ? ["Month"] : []),
      "SKU",
      "Source",
      "Sales Qty",
      "Sales Amount",
      "Return Qty",
      "Return Amount",
      "Net Qty",
      "Net Amount",
    ];
    const numStart = isMonthSku ? 3 : 2;
    const thHtml = headers
      .map((h, i) => `<th class="${i >= numStart ? "num" : ""}">${esc(h)}</th>`)
      .join("");
    const bodyHtml = summaryRows
      .map((r) => {
        const monthCell = isMonthSku ? `<td>${esc(r.month)}</td>` : "";
        return `<tr>
          ${monthCell}
          <td><strong>${esc(r.sku)}</strong></td>
          <td>${esc(r.source)}</td>
          <td class="num"><div><strong>${esc(String(r.salesQty))}</strong></div><div style="font-size:7px;color:#6b7280;">${esc(r.unit)}</div></td>
          <td class="num">${esc(fmtMoney(r.salesAmount))}</td>
          <td class="num"><div><strong>${esc(String(r.returnQty))}</strong></div><div style="font-size:7px;color:#6b7280;">${esc(r.unit)}</div></td>
          <td class="num">${esc(fmtMoney(r.returnAmount))}</td>
          <td class="num"><div><strong>${esc(String(r.netQty))}</strong></div><div style="font-size:7px;color:#6b7280;">${esc(r.unit)}</div></td>
          <td class="num"><strong>${esc(fmtMoney(r.netAmount))}</strong></td>
        </tr>`;
      })
      .join("");
    const totalHtml = `<tr class="total-row">
      <td colspan="${numStart}">total: ${summaryTotal.count}</td>
      <td class="num">${esc(String(summaryTotal.salesQty))}</td>
      <td class="num">${esc(fmtMoney(summaryTotal.salesAmount))}</td>
      <td class="num">${esc(String(summaryTotal.returnQty))}</td>
      <td class="num">${esc(fmtMoney(summaryTotal.returnAmount))}</td>
      <td class="num">${esc(String(summaryTotal.netQty))}</td>
      <td class="num">${esc(fmtMoney(summaryTotal.netAmount))}</td>
    </tr>`;
    const partyLabel = selectedParty === "All" ? "All parties" : selectedParty;
    openSalesPrintHtml(
      "Sales Summary",
      `${isMonthSku ? "Month & SKU" : "SKU"} · ${partyLabel}`,
      `<table><thead><tr>${thHtml}</tr></thead><tbody>${bodyHtml}${totalHtml}</tbody></table>`
    );
  };

  const handleExportOutstandingSummaryPdf = () => {
    if (parties.length === 0) {
      toast.info("No summary records to export.");
      return;
    }
    const esc = (v: string) =>
      String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const headers = [
      "Sr No",
      "Party Name",
      "Qty",
      "Taxable Amount",
      "GST Amount",
      "Credit Note",
      "TDS Amount",
      "Net Amount",
      "Received Amount",
      "Pending Amount",
    ];
    const thHtml = headers
      .map((h, i) => `<th class="${i >= 2 ? "num" : ""}">${esc(h)}</th>`)
      .join("");
    const bodyHtml = parties
      .map(
        (p, idx) => `<tr>
          <td>${idx + 1}</td>
          <td>${esc(p.partyName)} (${p.count})</td>
          <td class="num">${esc(String(p.qty))}</td>
          <td class="num">${esc(fmtMoney(p.taxableAmount))}</td>
          <td class="num">${esc(fmtMoney(p.gstAmount))}</td>
          <td class="num">${esc(fmtMoney(p.creditNoteAmount))}</td>
          <td class="num">${esc(fmtMoney(p.tdsAmount))}</td>
          <td class="num">${esc(fmtMoney(p.netAmount))}</td>
          <td class="num">${esc(fmtMoney(p.receivedAmount))}</td>
          <td class="num">${esc(fmtMoney(p.pendingAmount))}</td>
        </tr>`
      )
      .join("");
    const totalHtml = `<tr class="total-row">
      <td colspan="2"></td>
      <td class="num">${esc(String(grandTotal.qty || 0))}</td>
      <td class="num">${esc(fmtMoney(grandTotal.taxableAmount || 0))}</td>
      <td class="num">${esc(fmtMoney(grandTotal.gstAmount || 0))}</td>
      <td class="num">${esc(fmtMoney(grandTotal.creditNoteAmount || 0))}</td>
      <td class="num">${esc(fmtMoney(grandTotal.tdsAmount || 0))}</td>
      <td class="num">${esc(fmtMoney(grandTotal.netAmount || 0))}</td>
      <td class="num">${esc(fmtMoney(grandTotal.receivedAmount || 0))}</td>
      <td class="num">${esc(fmtMoney(grandTotal.pendingAmount || 0))}</td>
    </tr>`;
    openSalesPrintHtml(
      "Export Summary",
      "Party-wise outstanding invoices",
      `<table style="font-size:8px;"><thead><tr>${thHtml}</tr></thead><tbody>${bodyHtml}${totalHtml}</tbody></table>`
    );
  };

  const handleExportOutstandingDetailPdf = () => {
    if (parties.length === 0 || detailRows.length === 0) {
      toast.info("No detail records to export.");
      return;
    }
    const esc = (v: string) =>
      String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const headers = [
      "Party / Invoice No",
      "Invoice Type",
      "Date",
      "Qty",
      "Taxable Amount",
      "GST Amount",
      "Credit Note",
      "TDS Amount",
      "Net Amount",
      "Received Amount",
      "Pending Amount",
      "Payment Status",
    ];
    const thHtml = headers
      .map((h, i) => `<th class="${i >= 3 && i <= 10 ? "num" : ""}">${esc(h)}</th>`)
      .join("");

    const bodyHtml = parties
      .map((p, pIdx) => {
        const pHeading = `<tr>
          <td colspan="12" style="background:#f1f5f9;font-weight:700;padding:4px 5px;">
            <span style="display:inline-block;padding:1px 4px;border:1px solid #94a3b8;border-radius:3px;font-size:7.5px;margin-right:5px;">PARTY</span>
            ${pIdx + 1}. ${esc(p.partyName)} (${p.count} invoice(s))
          </td>
        </tr>`;

        const itemRows = (p.items || [])
          .map(
            (it, iIdx) => `<tr>
              <td>${iIdx + 1}. ${esc(it.invoiceNo)}</td>
              <td>${esc(it.invoiceType)}</td>
              <td>${esc(fmtDate(it.date))}</td>
              <td class="num">${esc(String(it.qty))}</td>
              <td class="num">${esc(fmtMoney(it.taxableAmount))}</td>
              <td class="num">${esc(fmtMoney(it.gstAmount))}</td>
              <td class="num">${esc(fmtMoney(it.creditNoteAmount || 0))}</td>
              <td class="num">${esc(fmtMoney(it.tdsAmount || 0))}</td>
              <td class="num">${esc(fmtMoney(it.netAmount))}</td>
              <td class="num">${esc(fmtMoney(it.receivedAmount))}</td>
              <td class="num">${esc(fmtMoney(it.pendingAmount))}</td>
              <td>${esc(it.paymentStatus || "Due")}</td>
            </tr>`
          )
          .join("");

        const pTotal = `<tr style="background:#fef3c7;font-weight:700;">
          <td colspan="3">TOTAL: ${esc(p.partyName)}</td>
          <td class="num">${esc(String(p.qty))}</td>
          <td class="num">${esc(fmtMoney(p.taxableAmount))}</td>
          <td class="num">${esc(fmtMoney(p.gstAmount))}</td>
          <td class="num">${esc(fmtMoney(p.creditNoteAmount))}</td>
          <td class="num">${esc(fmtMoney(p.tdsAmount))}</td>
          <td class="num">${esc(fmtMoney(p.netAmount))}</td>
          <td class="num">${esc(fmtMoney(p.receivedAmount))}</td>
          <td class="num">${esc(fmtMoney(p.pendingAmount))}</td>
          <td></td>
        </tr>`;

        return pHeading + itemRows + pTotal;
      })
      .join("");

    const grandRow = `<tr class="total-row">
      <td colspan="3">GRAND TOTAL (${parties.length} parties, ${detailRows.length} invoices)</td>
      <td class="num">${esc(String(grandTotal.qty || 0))}</td>
      <td class="num">${esc(fmtMoney(grandTotal.taxableAmount || 0))}</td>
      <td class="num">${esc(fmtMoney(grandTotal.gstAmount || 0))}</td>
      <td class="num">${esc(fmtMoney(grandTotal.creditNoteAmount || 0))}</td>
      <td class="num">${esc(fmtMoney(grandTotal.tdsAmount || 0))}</td>
      <td class="num">${esc(fmtMoney(grandTotal.netAmount || 0))}</td>
      <td class="num">${esc(fmtMoney(grandTotal.receivedAmount || 0))}</td>
      <td class="num">${esc(fmtMoney(grandTotal.pendingAmount || 0))}</td>
      <td></td>
    </tr>`;

    openSalesPrintHtml(
      "Outstanding Sales Invoices - Party-wise Detailed Report",
      `${parties.length} parties · ${detailRows.length} invoice(s) · Each party: heading, its invoices, then party total`,
      `<table style="font-size:7.5px;"><thead><tr>${thHtml}</tr></thead><tbody>${bodyHtml}${grandRow}</tbody></table>`
    );
  };

  const filteredModalItems = useMemo(() => {
    if (!activePartyModal) return [];
    const items = activePartyModal.items || [];
    if (modalStatusFilter === "All") return items;
    return items.filter((it) =>
      String(it.paymentStatus || "")
        .toLowerCase()
        .startsWith(modalStatusFilter.toLowerCase())
    );
  }, [activePartyModal, modalStatusFilter]);

  const handleExportPartyModalExcel = async () => {
    if (!activePartyModal || filteredModalItems.length === 0) {
      toast.info("No invoice records to export.");
      return;
    }
    try {
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet("Invoices");
      const headers = [
        "Date",
        "Invoice No",
        "Invoice Type",
        "Qty",
        "Taxable Amount",
        "GST Amount",
        "Credit Note",
        "TDS Amount",
        "Net Amount",
        "Received Amount",
        "Pending Amount",
        "Payment Status",
      ];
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
      });
      ws.autoFilter = {
        from: { row: 1, column: 1 },
        to: { row: 1, column: headers.length },
      };

      let sumQty = 0;
      let sumTax = 0;
      let sumGst = 0;
      let sumCn = 0;
      let sumTds = 0;
      let sumNet = 0;
      let sumRec = 0;
      let sumPend = 0;

      filteredModalItems.forEach((it) => {
        const qty = Number(it.qty || 0);
        const tax = Number(it.taxableAmount || 0);
        const gst = Number(it.gstAmount || 0);
        const cn = Number(it.creditNoteAmount || 0);
        const tds = Number(it.tdsAmount || 0);
        const net = Number(it.netAmount || 0);
        const rec = Number(it.receivedAmount || 0);
        const pend = Number(it.pendingAmount || 0);
        sumQty += qty;
        sumTax += tax;
        sumGst += gst;
        sumCn += cn;
        sumTds += tds;
        sumNet += net;
        sumRec += rec;
        sumPend += pend;

        const r = ws.addRow([
          fmtDate(it.date),
          it.invoiceNo,
          it.invoiceType || "",
          qty,
          tax,
          gst,
          cn,
          tds,
          net,
          rec,
          pend,
          it.paymentStatus || "Due",
        ]);
        r.eachCell((cell, colNumber) => {
          cell.border = {
            top: { style: "thin", color: { argb: "FFE5E7EB" } },
            bottom: { style: "thin", color: { argb: "FFE5E7EB" } },
            left: { style: "thin", color: { argb: "FFE5E7EB" } },
            right: { style: "thin", color: { argb: "FFE5E7EB" } },
          };
          if (colNumber >= 4 && colNumber <= 11) {
            cell.numFmt = numFmt;
            cell.alignment = { vertical: "middle", horizontal: "right" };
          } else {
            cell.alignment = { vertical: "middle", horizontal: "left" };
          }
        });
      });

      const totalRow = ws.addRow([
        "TOTAL",
        `${filteredModalItems.length} invoice(s)`,
        "",
        sumQty,
        sumTax,
        sumGst,
        sumCn,
        sumTds,
        sumNet,
        sumRec,
        sumPend,
        "",
      ]);
      totalRow.font = { bold: true, size: 11 };
      totalRow.eachCell((cell, colNumber) => {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFFEF3C7" },
        };
        cell.border = {
          top: { style: "thin", color: { argb: "FF9CA3AF" } },
          bottom: { style: "medium", color: { argb: "FF4B5563" } },
          left: { style: "thin", color: { argb: "FFE5E7EB" } },
          right: { style: "thin", color: { argb: "FFE5E7EB" } },
        };
        if (colNumber >= 4 && colNumber <= 11) {
          cell.numFmt = numFmt;
          cell.alignment = { vertical: "middle", horizontal: "right" };
        }
      });

      ws.columns.forEach((col, i) => {
        col.width = i === 1 ? 22 : i >= 3 && i <= 10 ? 16 : 14;
      });

      const buffer = await wb.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${activePartyModal.partyName.replace(/\s+/g, "_")}-invoices-${format(new Date(), "yyyy-MM-dd")}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Exported party invoices Excel.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to export Excel");
    }
  };

  const handleExportPartyModalPdf = () => {
    if (!activePartyModal || filteredModalItems.length === 0) {
      toast.info("No invoice records to export.");
      return;
    }
    const esc = (v: string) =>
      String(v ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
    const fmtNum = (n: number) =>
      Number(n || 0).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });

    const rowsHtml = filteredModalItems
      .map(
        (it, idx) => `<tr>
          <td style="text-align:center;">${idx + 1}</td>
          <td><div><strong>${esc(it.invoiceNo)}</strong></div><div style="font-size:7px;color:#6b7280;">${esc(it.invoiceType || "")}</div></td>
          <td style="white-space:nowrap;">${esc(fmtDate(it.date))}</td>
          <td class="num">${Number(it.qty || 0)}</td>
          <td class="num">&#8377;${fmtNum(it.taxableAmount)}</td>
          <td class="num">&#8377;${fmtNum(it.gstAmount)}</td>
          <td class="num">&#8377;${fmtNum(it.creditNoteAmount || 0)}</td>
          <td class="num">&#8377;${fmtNum(it.tdsAmount || 0)}</td>
          <td class="num">&#8377;${fmtNum(it.netAmount)}</td>
          <td class="num">&#8377;${fmtNum(it.receivedAmount)}</td>
          <td class="num">&#8377;${fmtNum(it.pendingAmount)}</td>
          <td style="text-align:center;"><div>${esc(it.paymentStatus || "Due")}</div>${
            it.dueDate ? `<div style="font-size:7px;color:#6b7280;">Due Date: ${esc(fmtDate(it.dueDate))}</div>` : ""
          }</td>
        </tr>`
      )
      .join("");

    const sum = (fn: (i: Record<string, any>) => number) =>
      filteredModalItems.reduce((s, i) => s + fn(i), 0);

    const tableHtml = `<table>
      <thead>
        <tr>
          <th style="text-align:center;">Sr No</th>
          <th>Invoice No</th>
          <th>Date</th>
          <th class="num">Qty</th>
          <th class="num">Taxable Amount</th>
          <th class="num">GST Amount</th>
          <th class="num">Credit Note</th>
          <th class="num">TDS Amount</th>
          <th class="num">Net Amount</th>
          <th class="num">Received Amount</th>
          <th class="num">Pending Amount</th>
          <th style="text-align:center;">Payment Status</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
        <tr class="total-row">
          <td colspan="3"></td>
          <td class="num">${sum((i) => Number(i.qty || 0))}</td>
          <td class="num">&#8377;${fmtNum(sum((i) => Number(i.taxableAmount || 0)))}</td>
          <td class="num">&#8377;${fmtNum(sum((i) => Number(i.gstAmount || 0)))}</td>
          <td class="num">&#8377;${fmtNum(sum((i) => Number(i.creditNoteAmount || 0)))}</td>
          <td class="num">&#8377;${fmtNum(sum((i) => Number(i.tdsAmount || 0)))}</td>
          <td class="num">&#8377;${fmtNum(sum((i) => Number(i.netAmount || 0)))}</td>
          <td class="num">&#8377;${fmtNum(sum((i) => Number(i.receivedAmount || 0)))}</td>
          <td class="num">&#8377;${fmtNum(sum((i) => Number(i.pendingAmount || 0)))}</td>
          <td></td>
        </tr>
      </tbody>
    </table>`;

    openSalesPrintHtml(activePartyModal.partyName, "Outstanding invoices", tableHtml);
  };

  const filteredReportItems = useMemo(() => {
    const q = drawerSearch.trim().toLowerCase();
    if (!q) return REPORT_ITEMS;
    return REPORT_ITEMS.filter((it) => it.label.toLowerCase().includes(q));
  }, [drawerSearch]);

  return (
    <DashboardLayout title="Sales Reports">
      <div className="w-full">
        {/* Unified Full-Width Container with Attached Sliding Right Drawer */}
        <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden flex flex-col min-h-[calc(100vh-140px)]">
          {/* Top Header Bar */}
          <div className="px-4 sm:px-6 py-4 border-b border-[#E7E0D2] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#0F1626]">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/30 shrink-0">
                <FileSpreadsheet className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h1 className="text-base sm:text-lg font-bold text-[#0A0E1A] dark:text-white leading-snug">
                  Sales Reports
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Party wise outstanding invoice(s).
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

                    {selectedKey === "sales-summary" ? (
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
                              usePortal
                              className="w-full"
                              buttonClassName="w-full h-9 px-3 text-xs rounded-xl border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11]"
                            />
                          </div>

                          <div className="space-y-1 min-w-[160px] flex-1 max-w-[230px]">
                            <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                              SKU
                            </label>
                            <div className="relative">
                              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                              <input aria-label="SKU"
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
                    ) : selectedKey === "sales-detail" ? (
                      <div
                        className={`flex flex-col 2xl:flex-row 2xl:flex-wrap items-stretch 2xl:items-center justify-between gap-2.5 ${
                          !drawerOpen ? "2xl:flex-nowrap" : ""
                        }`}
                      >
                        <div
                          className={`grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 2xl:flex 2xl:items-center gap-2.5 w-full 2xl:w-auto 2xl:flex-1 min-w-0 ${
                            !drawerOpen ? "2xl:flex-nowrap" : ""
                          }`}
                        >
                          <div className="flex items-center gap-1.5 w-full min-w-0 xl:flex-1">
                            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap shrink-0">
                              Party
                            </span>
                            <ThemeSelectDropdown
                              value={detailParty}
                              onChange={(v) => setDetailParty(v === "__all__" ? "" : v)}
                              options={[
                                { value: "__all__", label: "All" },
                                ...detailFilterOptions.parties.map((p) => ({
                                  value: p,
                                  label: p,
                                })),
                              ]}
                              placeholder="Select..."
                              searchable
                              searchPlaceholder="Search select..."
                              usePortal
                              className="flex-1 min-w-0 xl:w-full"
                              buttonClassName={`w-full justify-between h-9 px-2.5 text-xs rounded-xl border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] ${
                                !detailParty
                                  ? "font-normal text-slate-400"
                                  : "font-semibold text-[#0A0E1A] dark:text-white"
                              }`}
                            />
                          </div>

                          <div className="flex items-center gap-1.5 w-full min-w-0 xl:flex-1">
                            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap shrink-0">
                              Material SKU
                            </span>
                            <ThemeSelectDropdown
                              value={detailMaterialSku}
                              onChange={(v) => setDetailMaterialSku(v === "__all__" ? "" : v)}
                              options={[
                                { value: "__all__", label: "All" },
                                ...detailFilterOptions.materialSkus.map((s) => ({
                                  value: s,
                                  label: s,
                                })),
                              ]}
                              placeholder="Select..."
                              searchable
                              searchPlaceholder="Search select..."
                              usePortal
                              className="flex-1 min-w-0 xl:w-full"
                              buttonClassName={`w-full justify-between h-9 px-2.5 text-xs rounded-xl border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] ${
                                !detailMaterialSku
                                  ? "font-normal text-slate-400"
                                  : "font-semibold text-[#0A0E1A] dark:text-white"
                              }`}
                            />
                          </div>

                          <div className="flex items-center gap-1.5 w-full min-w-0 xl:flex-1">
                            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap shrink-0">
                              Product SKU
                            </span>
                            <ThemeSelectDropdown
                              value={detailProductSku}
                              onChange={(v) => setDetailProductSku(v === "__all__" ? "" : v)}
                              options={[
                                { value: "__all__", label: "All" },
                                ...detailFilterOptions.productSkus.map((s) => ({
                                  value: s,
                                  label: s,
                                })),
                              ]}
                              placeholder="Select..."
                              searchable
                              searchPlaceholder="Search select..."
                              usePortal
                              className="flex-1 min-w-0 xl:w-full"
                              buttonClassName={`w-full justify-between h-9 px-2.5 text-xs rounded-xl border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] ${
                                !detailProductSku
                                  ? "font-normal text-slate-400"
                                  : "font-semibold text-[#0A0E1A] dark:text-white"
                              }`}
                            />
                          </div>

                          <div className="flex items-center gap-1.5 w-full min-w-0 xl:flex-1">
                            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap shrink-0">
                              Invoice Type
                            </span>
                            <ThemeSelectDropdown
                              value={detailInvoiceType}
                              onChange={setDetailInvoiceType}
                              options={detailFilterOptions.invoiceTypes.map((t) => ({
                                value: t,
                                label: t,
                              }))}
                              showAllLabel
                              usePortal
                              className="flex-1 min-w-0 xl:w-full"
                              buttonClassName="w-full justify-between h-9 px-2.5 text-xs rounded-xl border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] font-semibold text-[#0A0E1A] dark:text-white"
                            />
                          </div>
                        </div>

                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 w-full 2xl:w-auto 2xl:justify-end shrink-0">
                          <DateRangePicker
                            from={parseFilterDate(detailStartDate)}
                            to={parseFilterDate(detailEndDate)}
                            onChange={(range) => {
                              setDetailStartDate(
                                range.from ? format(range.from, "yyyy-MM-dd") : ""
                              );
                              setDetailEndDate(
                                range.to ? format(range.to, "yyyy-MM-dd") : ""
                              );
                            }}
                            onClear={() => {
                              setDetailStartDate("");
                              setDetailEndDate("");
                            }}
                            placeholder="Select date range"
                            className="w-full sm:w-64 2xl:w-56 shrink-0"
                            triggerClassName="w-full sm:w-64 2xl:w-56 min-w-0 sm:min-w-0 h-9 sm:h-9 py-0 px-2.5 text-xs sm:text-xs rounded-xl border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11]"
                          />

                          <div className="flex items-center justify-end sm:justify-start gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setDetailExportBarOpen((prev) => !prev)}
                            disabled={!detailSearched || salesDetailRows.length === 0}
                            className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border text-xs font-bold disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition ${
                              detailExportBarOpen
                                ? "border-[#E8C16D] bg-[#FEFAEE] dark:bg-[#E8C16D]/10 text-[#6A4D1D] dark:text-[#E8C16D]"
                                : "border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white hover:border-[#E8C16D]"
                            }`}
                          >
                            <Download className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                            <span>Export</span>
                          </button>

                          <button
                            type="button"
                            onClick={handleDetailReset}
                            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer transition"
                          >
                            <span>Reset</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => fetchSalesDetail(true)}
                            disabled={loading}
                            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-[#E8C16D] hover:bg-[#d9b25d] text-xs font-bold text-[#0A0E1A] shadow-xs cursor-pointer disabled:opacity-50 transition"
                          >
                            <span>{loading ? "Searching..." : "Search"}</span>
                          </button>
                          </div>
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

                          <div className="space-y-1 min-w-0">
                            <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                              Party name
                            </label>
                            <div className="relative">
                              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                              <input aria-label="Party name"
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
                              setOutstandingExportMode((prev) =>
                                prev === "summary" ? null : "summary"
                              )
                            }
                            className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border text-xs font-bold cursor-pointer transition ${
                              outstandingExportMode === "summary"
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
                              setOutstandingExportMode((prev) =>
                                prev === "detail" ? null : "detail"
                              )
                            }
                            className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl text-xs font-bold shadow-xs cursor-pointer transition ${
                              outstandingExportMode === "detail"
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
                  <div className="flex-1 p-4 sm:p-5 flex flex-col">
                    {selectedKey === "sales-summary" ? (
                      <div className="overflow-x-auto custom-scrollbar rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626]">
                        <table className="w-full text-left border-collapse min-w-[920px]">
                          <thead>
                            <tr className="border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                              {groupBy === "month-sku" && (
                                <th className="py-2.5 px-3">Month</th>
                              )}
                              <th className="py-2.5 px-3">SKU</th>
                              <th className="py-2.5 px-3">Source</th>
                              <th className="py-2.5 px-3 text-right">Sales Qty</th>
                              <th className="py-2.5 px-3 text-right">Sales Amount</th>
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
                            ) : summaryRows.length === 0 ? (
                              <tr>
                                <td
                                  colSpan={groupBy === "month-sku" ? 9 : 8}
                                  className="py-16 text-center text-slate-400"
                                >
                                  No sales summary records found for the selected filters.
                                </td>
                              </tr>
                            ) : (
                              summaryRows.map((r) => (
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
                                      {r.salesQty}
                                    </div>
                                    <div className="text-[10px] text-slate-400 uppercase">
                                      {r.unit}
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono font-bold whitespace-nowrap text-[#0A0E1A] dark:text-white">
                                    {fmtMoney(r.salesAmount)}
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
                          {summaryRows.length > 0 && (
                            <tfoot>
                              <tr className="border-t border-[#E8C16D]/40 bg-[#FEFAEE] dark:bg-[#080B11] text-xs font-bold">
                                <td
                                  colSpan={groupBy === "month-sku" ? 3 : 2}
                                  className="py-2.5 px-3 text-emerald-600 dark:text-emerald-400"
                                >
                                  total: {summaryTotal.count}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono">
                                  {summaryTotal.salesQty.toLocaleString("en-IN")}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                                  {fmtMoney(summaryTotal.salesAmount)}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono">
                                  {summaryTotal.returnQty.toLocaleString("en-IN")}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                                  {fmtMoney(summaryTotal.returnAmount)}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono">
                                  {summaryTotal.netQty.toLocaleString("en-IN")}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap text-[#B88728] dark:text-[#E8C16D]">
                                  {fmtMoney(summaryTotal.netAmount)}
                                </td>
                              </tr>
                            </tfoot>
                          )}
                        </table>
                      </div>
                    ) : selectedKey === "sales-detail" ? (
                      !detailSearched ? (
                        <div className="flex-1 grid place-items-center py-20 text-center">
                          <p className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400">
                            Select filters and click &quot;Search&quot; to view report
                          </p>
                        </div>
                      ) : (
                        <div className="overflow-x-auto custom-scrollbar rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626]">
                          <table className="w-full text-left border-collapse min-w-[1120px]">
                            <thead>
                              <tr className="border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                                <th className="py-2.5 px-3 text-center w-14">No.</th>
                                <th className="py-2.5 px-3">Date.</th>
                                <th className="py-2.5 px-3">Invoice No.</th>
                                <th className="py-2.5 px-3">Invoice Type.</th>
                                <th className="py-2.5 px-3">Party.</th>
                                <th className="py-2.5 px-3">Sales For.</th>
                                <th className="py-2.5 px-3">SKU.</th>
                                <th className="py-2.5 px-3 text-center">Size.</th>
                                <th className="py-2.5 px-3 text-right">Qty.</th>
                                <th className="py-2.5 px-3 text-right">Rate.</th>
                                <th className="py-2.5 px-3 text-right">Amount.</th>
                                <th className="py-2.5 px-3 text-right">Net Amount.</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05] text-xs">
                              {loading ? (
                                <tr>
                                  <td colSpan={12} className="py-16 text-center text-slate-400">
                                    Loading {selectedLabel}...
                                  </td>
                                </tr>
                              ) : salesDetailRows.length === 0 ? (
                                <tr>
                                  <td colSpan={12} className="py-16 text-center text-slate-400">
                                    No sales detail records found for the selected filters.
                                  </td>
                                </tr>
                              ) : (
                                salesDetailRows.map((it, idx) => (
                                  <tr
                                    key={it.id}
                                    className="bg-white dark:bg-[#0F1626] hover:bg-[#FFFDF7] dark:hover:bg-white/[0.03] transition-colors"
                                  >
                                    <td className="py-2.5 px-3 text-center font-mono text-slate-500">
                                      {idx + 1}
                                    </td>
                                    <td className="py-2.5 px-3 font-mono whitespace-nowrap text-slate-600 dark:text-slate-300">
                                      {fmtDate(it.date)}
                                    </td>
                                    <td className="py-2.5 px-3 font-mono font-bold whitespace-nowrap text-[#0A0E1A] dark:text-white">
                                      {it.invoiceNo}
                                    </td>
                                    <td className="py-2.5 px-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                                      {it.invoiceType}
                                    </td>
                                    <td className="py-2.5 px-3 whitespace-nowrap font-semibold text-[#0A0E1A] dark:text-white">
                                      {it.partyName}
                                    </td>
                                    <td className="py-2.5 px-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                                      {it.source}
                                    </td>
                                    <td className="py-2.5 px-3 whitespace-nowrap font-semibold text-[#0A0E1A] dark:text-white">
                                      {it.sku}
                                    </td>
                                    <td className="py-2.5 px-3 text-center whitespace-nowrap text-slate-600 dark:text-slate-300">
                                      {it.size || ""}
                                    </td>
                                    <td className="py-2.5 px-3 text-right font-mono font-semibold">
                                      {it.qty}
                                    </td>
                                    <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap text-slate-600 dark:text-slate-300">
                                      {fmtMoney(it.rate)}
                                    </td>
                                    <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                                      {fmtMoney(it.taxableAmount)}
                                    </td>
                                    <td className="py-2.5 px-3 text-right font-mono font-bold whitespace-nowrap text-[#B88728] dark:text-[#E8C16D]">
                                      {fmtMoney(it.netAmount)}
                                    </td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                            {salesDetailRows.length > 0 && (
                              <tfoot>
                                <tr className="border-t border-[#E8C16D]/40 bg-[#FEFAEE] dark:bg-[#080B11] text-xs font-bold">
                                  <td colSpan={8} className="py-2.5 px-3 text-emerald-600 dark:text-emerald-400">
                                    Total. {salesDetailTotal.count}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono">
                                    <span className="text-slate-400 font-normal mr-1.5">Sum.</span>
                                    {salesDetailTotal.qty.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                  </td>
                                  <td className="py-2.5 px-3" />
                                  <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                                    <span className="text-slate-400 font-normal mr-1.5">Sum.</span>
                                    {fmtMoney(salesDetailTotal.taxableAmount)}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap text-[#B88728] dark:text-[#E8C16D]">
                                    <span className="text-slate-400 font-normal mr-1.5">Sum.</span>
                                    {fmtMoney(salesDetailTotal.netAmount)}
                                  </td>
                                </tr>
                              </tfoot>
                            )}
                          </table>
                        </div>
                      )
                    ) : (
                      <div className="overflow-x-auto custom-scrollbar rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626]">
                        <table className="w-full text-left border-collapse min-w-[980px]">
                          <thead>
                            <tr className="border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                              <th className="py-2.5 px-3 text-center w-14">Sr No</th>
                              <th className="py-2.5 px-3">Party Name</th>
                              <th className="py-2.5 px-3 text-right">Qty</th>
                              <th className="py-2.5 px-3 text-right">Taxable Amount</th>
                              <th className="py-2.5 px-3 text-right">GST Amount</th>
                              <th className="py-2.5 px-3 text-right">Credit Note</th>
                              <th className="py-2.5 px-3 text-right">TDS Amount</th>
                              <th className="py-2.5 px-3 text-right">Net Amount</th>
                              <th className="py-2.5 px-3 text-right">Received Amount</th>
                              <th className="py-2.5 px-3 text-right">Pending Amount</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05] text-xs">
                            {loading ? (
                              <tr>
                                <td colSpan={10} className="py-16 text-center text-slate-400">
                                  Loading {selectedLabel}...
                                </td>
                              </tr>
                            ) : parties.length === 0 ? (
                              <tr>
                                <td colSpan={10} className="py-16 text-center text-slate-400">
                                  No sales records found for the selected filters.
                                </td>
                              </tr>
                            ) : (
                              parties.map((p, idx) => (
                                <tr
                                  key={p.partyName}
                                  onClick={() => {
                                    setActivePartyModal(p);
                                    setModalStatusFilter("All");
                                  }}
                                  className="bg-white dark:bg-[#0F1626] hover:bg-[#FFFDF7] dark:hover:bg-white/[0.03] cursor-pointer font-bold transition-colors"
                                >
                                  <td className="py-3 px-3 text-center font-mono text-slate-500">
                                    {idx + 1}
                                  </td>
                                  <td className="py-3 px-3 whitespace-nowrap text-[#0A0E1A] dark:text-white">
                                    <span className="inline-flex items-center gap-1.5">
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
                                    {fmtMoney(p.gstAmount)}
                                  </td>
                                  <td className="py-3 px-3 text-right font-mono whitespace-nowrap text-slate-600 dark:text-slate-300">
                                    {fmtMoney(p.creditNoteAmount)}
                                  </td>
                                  <td className="py-3 px-3 text-right font-mono whitespace-nowrap text-amber-600 dark:text-amber-400">
                                    {fmtMoney(p.tdsAmount)}
                                  </td>
                                  <td className="py-3 px-3 text-right font-mono whitespace-nowrap text-[#B88728] dark:text-[#E8C16D]">
                                    {fmtMoney(p.netAmount)}
                                  </td>
                                  <td className="py-3 px-3 text-right font-mono whitespace-nowrap text-emerald-600 dark:text-emerald-400">
                                    {fmtMoney(p.receivedAmount)}
                                  </td>
                                  <td className="py-3 px-3 text-right font-mono whitespace-nowrap text-[#0A0E1A] dark:text-white">
                                    {fmtMoney(p.pendingAmount)}
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                          {parties.length > 0 && (
                            <tfoot>
                              <tr className="border-t border-[#E8C16D]/40 bg-[#FEFAEE] dark:bg-[#080B11] text-xs font-bold">
                                <td colSpan={2} className="py-2.5 px-3 text-emerald-600 dark:text-emerald-400">
                                  Total ({grandTotal.partyCount || parties.length})
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono">
                                  {grandTotal.qty || 0}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                                  {fmtMoney(grandTotal.taxableAmount || 0)}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                                  {fmtMoney(grandTotal.gstAmount || 0)}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                                  {fmtMoney(grandTotal.creditNoteAmount || 0)}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                                  {fmtMoney(grandTotal.tdsAmount || 0)}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap text-[#B88728] dark:text-[#E8C16D]">
                                  {fmtMoney(grandTotal.netAmount || 0)}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap text-emerald-600 dark:text-emerald-400">
                                  {fmtMoney(grandTotal.receivedAmount || 0)}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                                  {fmtMoney(grandTotal.pendingAmount || 0)}
                                </td>
                              </tr>
                            </tfoot>
                          )}
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Attached Sliding Right-side Reports List Drawer */}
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
                    Reports List
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    {REPORT_ITEMS.length} reports available
                  </p>
                </div>

                {/* Search reports... */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input aria-label="Search reports"
                    type="text"
                    value={drawerSearch}
                    onChange={(e) => setDrawerSearch(e.target.value)}
                    placeholder="Search reports..."
                    className="w-full h-9 pl-8 pr-3 text-xs rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/40 dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 outline-none focus:border-[#E8C16D]"
                  />
                </div>

                {/* 3 Report Items */}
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

        {/* Party Outstanding Invoices Modal */}
        <Modal
          open={Boolean(activePartyModal)}
          onClose={() => {
            setActivePartyModal(null);
            setModalExportOpen(false);
          }}
          size="full"
          showHeader={false}
          bodyClassName="p-0"
        >
          {activePartyModal && (
            <div className="flex flex-col">
              <div className="px-5 pr-12 py-4 border-b border-[#E7E0D2] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#0F1626]">
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-[#0A0E1A] dark:text-white">
                    {activePartyModal.partyName}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {filteredModalItems.length} outstanding invoice(s)
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <ThemeSelectDropdown
                    value={modalStatusFilter}
                    onChange={setModalStatusFilter}
                    options={[
                      { value: "All", label: "All" },
                      { value: "In-Grace", label: "In-Grace" },
                      { value: "Overdue", label: "Overdue" },
                      { value: "Due", label: "Due" },
                      { value: "Paid", label: "Paid" },
                    ]}
                    showAllLabel
                    usePortal
                    className="w-48"
                    buttonClassName="w-full justify-between h-9 px-3.5 text-xs rounded-xl border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11]"
                  />

                  <button
                    type="button"
                    onClick={() => setModalExportOpen((prev) => !prev)}
                    className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border text-xs font-bold cursor-pointer transition ${
                      modalExportOpen
                        ? "border-[#E8C16D] bg-[#FEFAEE] dark:bg-[#E8C16D]/10 text-[#6A4D1D] dark:text-[#E8C16D]"
                        : "border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white hover:border-[#E8C16D]"
                    }`}
                  >
                    <Download className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                    <span>Export</span>
                  </button>
                </div>
              </div>

              <div className="p-4 sm:p-5 bg-[#FEFAEE]/25 dark:bg-[#0B0F1A]">
                <div className="overflow-x-auto custom-scrollbar rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626]">
                  <table className="w-full text-left border-collapse min-w-[1160px]">
                    <thead>
                      <tr className="border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap">
                        <th className="py-2.5 px-3 text-center w-14">Sr No</th>
                        <th className="py-2.5 px-3">Invoice No</th>
                        <th className="py-2.5 px-3">Date</th>
                        <th className="py-2.5 px-3 text-right">Qty</th>
                        <th className="py-2.5 px-3 text-right">Taxable Amount</th>
                        <th className="py-2.5 px-3 text-right">GST Amount</th>
                        <th className="py-2.5 px-3 text-right">Credit Note</th>
                        <th className="py-2.5 px-3 text-right">TDS Amount</th>
                        <th className="py-2.5 px-3 text-right">Net Amount</th>
                        <th className="py-2.5 px-3 text-right">Received Amount</th>
                        <th className="py-2.5 px-3 text-right">Pending Amount</th>
                        <th className="py-2.5 px-3 text-center">Payment Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05] text-xs">
                      {filteredModalItems.length === 0 ? (
                        <tr>
                          <td colSpan={12} className="py-12 text-center text-slate-400">
                            No invoices match the selected filter.
                          </td>
                        </tr>
                      ) : (
                        filteredModalItems.map((it, idx) => {
                          const pStatus = String(it.paymentStatus || "Due");
                          const isPaid = pStatus === "Paid";
                          const isOverdue = pStatus.startsWith("Overdue");
                          return (
                            <tr
                              key={it.id}
                              className="hover:bg-[#FFFDF7] dark:hover:bg-white/[0.02]"
                            >
                              <td className="py-2.5 px-3 text-center font-mono text-slate-500">
                                {idx + 1}
                              </td>
                              <td className="py-2.5 px-3 whitespace-nowrap">
                                <div className="font-mono font-bold text-[#0A0E1A] dark:text-white">
                                  {it.invoiceNo}
                                </div>
                                <div className="text-[10px] uppercase text-slate-400">
                                  {it.invoiceType}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 font-mono whitespace-nowrap text-slate-600 dark:text-slate-300">
                                {fmtDate(it.date)}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono font-semibold">
                                {it.qty}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                                {fmtMoney(it.taxableAmount)}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                                {fmtMoney(it.gstAmount)}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                                {fmtMoney(it.creditNoteAmount || 0)}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                                {fmtMoney(it.tdsAmount || 0)}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono font-bold whitespace-nowrap text-[#B88728] dark:text-[#E8C16D]">
                                {fmtMoney(it.netAmount)}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap text-emerald-600 dark:text-emerald-400">
                                {fmtMoney(it.receivedAmount)}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono font-bold whitespace-nowrap">
                                {fmtMoney(it.pendingAmount)}
                              </td>
                              <td className="py-2.5 px-3 text-center whitespace-nowrap">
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
                        })
                      )}
                    </tbody>
                    {filteredModalItems.length > 0 && (
                      <tfoot>
                        <tr className="border-t border-[#E8C16D]/40 bg-[#FEFAEE] dark:bg-[#080B11] text-xs font-bold">
                          <td colSpan={3} />
                          <td className="py-2.5 px-3 text-right font-mono">
                            {filteredModalItems.reduce((s, i) => s + Number(i.qty || 0), 0)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                            {fmtMoney(filteredModalItems.reduce((s, i) => s + Number(i.taxableAmount || 0), 0))}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                            {fmtMoney(filteredModalItems.reduce((s, i) => s + Number(i.gstAmount || 0), 0))}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                            {fmtMoney(filteredModalItems.reduce((s, i) => s + Number(i.creditNoteAmount || 0), 0))}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                            {fmtMoney(filteredModalItems.reduce((s, i) => s + Number(i.tdsAmount || 0), 0))}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap text-[#B88728] dark:text-[#E8C16D]">
                            {fmtMoney(filteredModalItems.reduce((s, i) => s + Number(i.netAmount || 0), 0))}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap text-emerald-600 dark:text-emerald-400">
                            {fmtMoney(filteredModalItems.reduce((s, i) => s + Number(i.receivedAmount || 0), 0))}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                            {fmtMoney(filteredModalItems.reduce((s, i) => s + Number(i.pendingAmount || 0), 0))}
                          </td>
                          <td />
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
              </div>
            </div>
          )}
        </Modal>

        {/* Floating 3-Option Export Bar inside Party Modal */}
        {activePartyModal && modalExportOpen && filteredModalItems.length > 0 && (
          <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[60] flex items-center gap-1.5 px-2.5 py-2 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white/95 dark:bg-[#0F1626]/95 backdrop-blur-md shadow-xl">
            <button
              type="button"
              onClick={() => setModalExportOpen(false)}
              className="inline-flex items-center gap-2 h-8 px-3 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FEFAEE]/60 dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer transition"
              title="Close export bar"
            >
              <span>{filteredModalItems.length} invoice(s)</span>
              <X className="w-3.5 h-3.5 text-slate-400" />
            </button>

            <button
              type="button"
              onClick={handleExportPartyModalExcel}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer transition"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Export Excel</span>
            </button>

            <button
              type="button"
              onClick={handleExportPartyModalPdf}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl bg-[#E8C16D] hover:bg-[#d9b25d] text-xs font-bold text-[#0A0E1A] shadow-xs cursor-pointer transition"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Export PDF</span>
            </button>
          </div>
        )}

        {/* Floating 3-Option Export Bar for Sales Summary */}
        {selectedKey === "sales-summary" && exportBarOpen && (
          <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 flex items-center gap-1.5 px-2.5 py-2 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white/95 dark:bg-[#0F1626]/95 backdrop-blur-md shadow-xl">
            <button
              type="button"
              onClick={() => setExportBarOpen(false)}
              className="inline-flex items-center gap-2 h-8 px-3 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FEFAEE]/60 dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer transition"
              title="Close export bar"
            >
              <span>{summaryRows.length} row(s)</span>
              <X className="w-3.5 h-3.5 text-slate-400" />
            </button>

            <button
              type="button"
              onClick={handleExportSummaryExcel}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer transition"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Export Excel</span>
            </button>

            <button
              type="button"
              onClick={handleExportSummaryPdf}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl bg-[#E8C16D] hover:bg-[#d9b25d] text-xs font-bold text-[#0A0E1A] shadow-xs cursor-pointer transition"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Export PDF</span>
            </button>
          </div>
        )}

        {/* Floating Export Bar for Sales Detail */}
        {selectedKey === "sales-detail" &&
          detailExportBarOpen &&
          detailSearched &&
          salesDetailRows.length > 0 && (
            <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 flex items-center gap-1.5 px-2.5 py-2 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white/95 dark:bg-[#0F1626]/95 backdrop-blur-md shadow-xl">
              <button
                type="button"
                onClick={handleExportSalesDetailExcel}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer transition"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Export Excel</span>
              </button>

              <button
                type="button"
                onClick={handleExportSalesDetailPdf}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl bg-[#E8C16D] hover:bg-[#d9b25d] text-xs font-bold text-[#0A0E1A] shadow-xs cursor-pointer transition"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Download PDF</span>
              </button>

              <button
                type="button"
                onClick={() => setDetailExportBarOpen(false)}
                className="inline-flex items-center justify-center w-8 h-8 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FEFAEE]/60 dark:bg-[#080B11] text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white hover:border-[#E8C16D] cursor-pointer transition"
                title="Close export bar"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

        {/* Floating 3-Option Export Bar for Outstanding Invoice */}
        {selectedKey === "outstanding-invoice" && outstandingExportMode && (
          <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 flex items-center gap-1.5 px-2.5 py-2 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white/95 dark:bg-[#0F1626]/95 backdrop-blur-md shadow-xl">
            <button
              type="button"
              onClick={() => setOutstandingExportMode(null)}
              className="inline-flex items-center gap-2 h-8 px-3 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FEFAEE]/60 dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer transition"
              title="Close export bar"
            >
              <span>
                {outstandingExportMode === "summary"
                  ? `${parties.length} parties`
                  : `${detailRows.length} invoice(s)`}
              </span>
              <X className="w-3.5 h-3.5 text-slate-400" />
            </button>

            <button
              type="button"
              onClick={
                outstandingExportMode === "summary"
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
                outstandingExportMode === "summary"
                  ? handleExportOutstandingSummaryPdf
                  : handleExportOutstandingDetailPdf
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
