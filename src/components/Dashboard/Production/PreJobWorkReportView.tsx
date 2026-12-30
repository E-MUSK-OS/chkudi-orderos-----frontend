"use client";

import React, { Fragment, useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  ChevronDown,
  ChevronRight,
  Columns3,
  Download,
  Filter,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import DateRangePicker from "@/components/ui/DateRangePicker";
import Pagination from "@/components/ui/Pagination";
import { printHtmlInIframe } from "@/components/Dashboard/OfflineSales/SalesInvoice/components/InvoiceViewModal";
import {
  preJobWorkReportService,
  type PreJobWorkReportRow,
} from "./services/preJobWorkReport.service";

const panel =
  "rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm";

const REPORT_COLUMNS = [
  ["partyName", "Party Name"],
  ["designSku", "Design SKU"],
  ["orderQty", "Order Qty."],
  ["processName", "Process Name"],
  ["materialSku", "Material SKU"],
  ["consumedQty", "Consumed Qty."],
  ["returnQty", "Return Qty."],
  ["returnWeight", "Return Weight"],
  ["shortPercent", "Short (%)"],
  ["date", "Date"],
  ["pendingQty", "Pending Qty."],
] as const;
type ReportColumnKey = (typeof REPORT_COLUMNS)[number][0];

function fmtDate(val?: string | null): string {
  if (!val) return "-";
  const trimmed = String(val).trim();
  if (/^\d{2}-\d{2}-\d{4}$/.test(trimmed)) return trimmed;
  const ymd = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (ymd) return `${ymd[3]}-${ymd[2]}-${ymd[1]}`;
  const d = new Date(trimmed);
  if (Number.isNaN(d.getTime())) return trimmed;
  return `${String(d.getDate()).padStart(2, "0")}-${String(
    d.getMonth() + 1
  ).padStart(2, "0")}-${d.getFullYear()}`;
}

function parseDateMs(val?: string | null): number | null {
  if (!val) return null;
  const s = String(val).trim();
  const dmy = s.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (dmy) {
    return new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1])).getTime();
  }
  const ymd = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (ymd) {
    return new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3])).getTime();
  }
  const t = new Date(s).getTime();
  return Number.isNaN(t) ? null : t;
}

function fmtNum(n: number | undefined | null): string {
  const num = Number(n || 0);
  return num.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function PreJobWorkReportView() {
  const [rows, setRows] = useState<PreJobWorkReportRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [partyInput, setPartyInput] = useState("");
  const [skuInput, setSkuInput] = useState("");
  const [dateFromInput, setDateFromInput] = useState<Date | undefined>(
    undefined
  );
  const [dateToInput, setDateToInput] = useState<Date | undefined>(undefined);
  const [expFromInput, setExpFromInput] = useState<Date | undefined>(undefined);
  const [expToInput, setExpToInput] = useState<Date | undefined>(undefined);
  const [globalSearchInput, setGlobalSearchInput] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Record<ReportColumnKey, boolean>>({
    partyName: true,
    designSku: true,
    orderQty: true,
    processName: true,
    materialSku: true,
    consumedQty: true,
    returnQty: true,
    returnWeight: true,
    shortPercent: true,
    date: true,
    pendingQty: true,
  });

  const [appliedFilters, setAppliedFilters] = useState({
    party: "",
    sku: "",
    dateFrom: undefined as Date | undefined,
    dateTo: undefined as Date | undefined,
    expFrom: undefined as Date | undefined,
    expTo: undefined as Date | undefined,
    globalSearch: "",
  });

  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [downloadBarOpen, setDownloadBarOpen] = useState(false);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await preJobWorkReportService.getAll();
        if (!active) return;
        setRows(Array.isArray(data.rows) ? data.rows : []);
      } catch (err) {
        if (active) {
          toast.error(
            err instanceof Error
              ? err.message
              : "Failed to load Pre Job Work Report"
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleSearch = () => {
    setAppliedFilters({
      party: partyInput,
      sku: skuInput,
      dateFrom: dateFromInput,
      dateTo: dateToInput,
      expFrom: expFromInput,
      expTo: expToInput,
      globalSearch: globalSearchInput,
    });
    setPage(1);
  };

  const handleReset = () => {
    setPartyInput("");
    setSkuInput("");
    setDateFromInput(undefined);
    setDateToInput(undefined);
    setExpFromInput(undefined);
    setExpToInput(undefined);
    setGlobalSearchInput("");
    setAppliedFilters({ party: "", sku: "", dateFrom: undefined, dateTo: undefined, expFrom: undefined, expTo: undefined, globalSearch: "" });
    setPage(1);
    setFiltersOpen(false);
  };

  const renderTextFilter = (
    value: string,
    onChange: (value: string) => void,
    placeholder: string,
    className: string
  ) => (
    <label className={`relative block min-w-0 ${className}`}>
      <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF]" />
      <input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} className="h-10 w-full min-w-0 rounded-full border border-[#E7E0D2] bg-[#FAF8F3] pl-8 pr-3 text-xs text-[#111827] outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#0B0F1A] dark:text-white" />
    </label>
  );

  const renderDateFilter = (
    from: Date | undefined,
    to: Date | undefined,
    setFrom: (date: Date | undefined) => void,
    setTo: (date: Date | undefined) => void,
    placeholder: string,
    className: string
  ) => (
    <div className={`min-w-0 ${className}`}>
      <DateRangePicker from={from} to={to} placeholder={placeholder} onChange={({ from: nextFrom, to: nextTo }) => { setFrom(nextFrom); setTo(nextTo); }} onClear={() => { setFrom(undefined); setTo(undefined); }} triggerClassName="h-10 w-full min-w-0 sm:w-full sm:min-w-0 rounded-full border-[#E7E0D2] bg-[#FAF8F3] text-xs dark:border-white/[0.1] dark:bg-[#0B0F1A]" />
    </div>
  );

  const renderColumnsControl = (iconOnly = false) => (
    <div className="relative shrink-0">
      <button type="button" onClick={() => setColumnsOpen((open) => !open)} aria-label="Columns" title="Columns" className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-[#E7E0D2] bg-[#FAF8F3] text-xs text-[#111827] dark:border-white/[0.1] dark:bg-[#0B0F1A] dark:text-white ${iconOnly ? "w-10" : "px-3"}`}>
        <Columns3 className="h-3.5 w-3.5 shrink-0 text-[#B88728] dark:text-[#E8C16D]" />{!iconOnly && <span>Columns</span>}
      </button>
      {columnsOpen && <div className="absolute right-0 z-50 mt-1.5 w-48 rounded-2xl border border-[#E7E0D2] bg-white p-2 shadow-xl dark:border-white/[0.12] dark:bg-[#131B2E]">{REPORT_COLUMNS.map(([key, label]) => <button key={key} type="button" onClick={() => setVisibleColumns((current) => ({ ...current, [key]: !current[key] }))} className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs text-[#111827] hover:bg-[#FAF7F0] dark:text-white dark:hover:bg-white/[0.06]"><span>{label}</span>{visibleColumns[key] && <span className="text-[#B88728] dark:text-[#E8C16D]">✓</span>}</button>)}</div>}
    </div>
  );

  const filtered = useMemo(() => {
    const pQ = appliedFilters.party.trim().toLowerCase();
    const sQ = appliedFilters.sku.trim().toLowerCase();
    const gQ = appliedFilters.globalSearch.trim().toLowerCase();
    const dFrom = appliedFilters.dateFrom
      ? new Date(
          appliedFilters.dateFrom.getFullYear(),
          appliedFilters.dateFrom.getMonth(),
          appliedFilters.dateFrom.getDate()
        ).getTime()
      : null;
    const dTo = appliedFilters.dateTo
      ? new Date(
          appliedFilters.dateTo.getFullYear(),
          appliedFilters.dateTo.getMonth(),
          appliedFilters.dateTo.getDate(),
          23,
          59,
          59,
          999
        ).getTime()
      : null;
    const eFrom = appliedFilters.expFrom
      ? new Date(
          appliedFilters.expFrom.getFullYear(),
          appliedFilters.expFrom.getMonth(),
          appliedFilters.expFrom.getDate()
        ).getTime()
      : null;
    const eTo = appliedFilters.expTo
      ? new Date(
          appliedFilters.expTo.getFullYear(),
          appliedFilters.expTo.getMonth(),
          appliedFilters.expTo.getDate(),
          23,
          59,
          59,
          999
        ).getTime()
      : null;

    return rows.filter((r) => {
      if (pQ && !r.partyName.toLowerCase().includes(pQ)) return false;
      if (sQ && !r.designSku.toLowerCase().includes(sQ)) return false;
      if (gQ) {
        const searchable = [r.partyName, r.designSku, r.orderQty, r.processName,
          r.materialSku, r.consumedQty, r.returnQty, r.returnWeight,
          r.shortPercent, r.date, r.expRequiredDate, r.pendingQty]
          .join(" ").toLowerCase();
        if (!searchable.includes(gQ)) return false;
      }
      if (dFrom !== null || dTo !== null) {
        const ms = parseDateMs(r.date);
        if (ms === null) return false;
        if (dFrom !== null && ms < dFrom) return false;
        if (dTo !== null && ms > dTo) return false;
      }
      if (eFrom !== null || eTo !== null) {
        const ms = parseDateMs(r.expRequiredDate);
        if (ms === null) return false;
        if (eFrom !== null && ms < eFrom) return false;
        if (eTo !== null && ms > eTo) return false;
      }
      return true;
    });
  }, [rows, appliedFilters]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, safePage, pageSize]);

  const summary = useMemo(() => {
    const acc = filtered.reduce(
      (s, r) => {
        s.orderQty += Number(r.orderQty || 0);
        s.consumedQty += Number(r.consumedQty || 0);
        s.returnQty += Number(r.returnQty || 0);
        s.returnWeight += Number(r.returnWeight || 0);
        s.shortSum += Number(r.shortPercent || 0);
        s.pendingQty += Number(r.pendingQty || 0);
        return s;
      },
      {
        orderQty: 0,
        consumedQty: 0,
        returnQty: 0,
        returnWeight: 0,
        shortSum: 0,
        pendingQty: 0,
      }
    );
    const avgShort =
      filtered.length > 0 ? acc.shortSum / filtered.length : 0;
    return { ...acc, avgShort };
  }, [filtered]);

  const handleDownloadExcel = async () => {
    if (!filtered.length) {
      toast.info("No data to download.");
      return;
    }
    try {
      const ExcelJS = (await import("exceljs")).default;
      const workbook = new ExcelJS.Workbook();

      const styleHeaderRow = (sheet: import("exceljs").Worksheet) => {
        const headerRow = sheet.getRow(1);
        headerRow.font = { bold: true, size: 10, color: { argb: "FF0F172A" } };
        headerRow.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFB4C6E7" },
        };
        headerRow.alignment = { vertical: "middle" };
        headerRow.height = 22;
        headerRow.eachCell((cell) => {
          cell.border = {
            top: { style: "thin", color: { argb: "FFCBD5E1" } },
            bottom: { style: "thin", color: { argb: "FF94A3B8" } },
            left: { style: "thin", color: { argb: "FFCBD5E1" } },
            right: { style: "thin", color: { argb: "FFCBD5E1" } },
          };
        });
      };

      const styleDataRows = (
        sheet: import("exceljs").Worksheet,
        rightAlignedCols: number[]
      ) => {
        sheet.eachRow((row, rowNumber) => {
          if (rowNumber === 1) return;
          row.font = { size: 10, color: { argb: "FF0F172A" } };
          row.eachCell((cell, colNumber) => {
            cell.alignment = {
              horizontal: rightAlignedCols.includes(colNumber) ? "right" : "left",
              vertical: "middle",
            };
            cell.border = {
              top: { style: "thin", color: { argb: "FFE2E8F0" } },
              bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
              left: { style: "thin", color: { argb: "FFE2E8F0" } },
              right: { style: "thin", color: { argb: "FFE2E8F0" } },
            };
          });
        });
      };

      // Sheet 1: Summary
      const summarySheet = workbook.addWorksheet("Summary");
      summarySheet.columns = [
        { header: "Party Name", key: "partyName", width: 32 },
        { header: "Design SKU", key: "designSku", width: 30 },
        { header: "Order Qty", key: "orderQty", width: 14 },
        { header: "Process Name", key: "processName", width: 16 },
        { header: "Material SKU", key: "materialSku", width: 28 },
        { header: "Consumed Qty", key: "consumedQty", width: 15 },
        { header: "Return Qty", key: "returnQty", width: 14 },
        { header: "Return Weight", key: "returnWeight", width: 15 },
        { header: "Short %", key: "shortPercent", width: 12 },
        { header: "Pending Qty", key: "pendingQty", width: 14 },
        { header: "Date (dd/mm/yyyy)", key: "date", width: 18 },
      ];
      filtered.forEach((r) => {
        summarySheet.addRow({
          partyName: r.partyName || "-",
          designSku: r.unit ? `${r.designSku} (${r.unit})` : r.designSku,
          orderQty: Number(r.orderQty || 0),
          processName: r.processName,
          materialSku: r.unit ? `${r.materialSku} (${r.unit})` : r.materialSku,
          consumedQty: Number(r.consumedQty || 0),
          returnQty: Number(r.returnQty || 0),
          returnWeight: Number(r.returnWeight || 0),
          shortPercent: `${Number(r.shortPercent || 0).toFixed(2)}%`,
          pendingQty: Number(r.pendingQty || 0),
          date: fmtDate(r.date),
        });
      });
      styleHeaderRow(summarySheet);
      styleDataRows(summarySheet, [3, 6, 7, 8, 9, 10]);

      // Sheet 2: Order Details
      const orderSheet = workbook.addWorksheet("Order Details");
      orderSheet.columns = [
        { header: "Order No", key: "orderNo", width: 20 },
        { header: "Date (dd/mm/yyyy)", key: "orderDate", width: 18 },
        { header: "Exp. Req. Date", key: "expReqDate", width: 18 },
        { header: "Party Name", key: "partyName", width: 30 },
        { header: "Design SKU", key: "designSku", width: 28 },
        { header: "Process Name", key: "processName", width: 16 },
        { header: "Order Qty", key: "orderQty", width: 14 },
        { header: "Unit", key: "unit", width: 10 },
      ];
      filtered.forEach((r) => {
        (r.orderDetails || []).forEach((od) => {
          orderSheet.addRow({
            orderNo: od.no,
            orderDate: fmtDate(od.date),
            expReqDate: fmtDate(od.expReqDate),
            partyName: r.partyName || "-",
            designSku: r.designSku || "-",
            processName: od.processName,
            orderQty: Number(od.orderQty || 0),
            unit: od.unit,
          });
        });
      });
      styleHeaderRow(orderSheet);
      styleDataRows(orderSheet, [7]);

      // Sheet 3: Return Details
      const returnSheet = workbook.addWorksheet("Return Details");
      returnSheet.columns = [
        { header: "Return No", key: "returnNo", width: 20 },
        { header: "Date (dd/mm/yyyy)", key: "returnDate", width: 18 },
        { header: "Party Name", key: "partyName", width: 30 },
        { header: "Design SKU", key: "designSku", width: 28 },
        { header: "Consumed Qty", key: "consumedQty", width: 15 },
        { header: "Return Qty", key: "returnQty", width: 14 },
        { header: "Return Weight", key: "returnWeight", width: 15 },
        { header: "Short %", key: "shortPercent", width: 12 },
        { header: "Rate", key: "rate", width: 12 },
        { header: "Unit", key: "unit", width: 10 },
      ];
      filtered.forEach((r) => {
        (r.returnDetails || []).forEach((rd) => {
          returnSheet.addRow({
            returnNo: rd.no,
            returnDate: fmtDate(rd.date),
            partyName: r.partyName || "-",
            designSku: r.designSku || "-",
            consumedQty: Number(rd.consumedQty || 0),
            returnQty: Number(rd.returnQty || 0),
            returnWeight: Number(rd.returnWeight || 0),
            shortPercent: `${Number(rd.shortPercent || 0).toFixed(2)}%`,
            rate: Number(rd.rate || 0),
            unit: rd.unit,
          });
        });
      });
      styleHeaderRow(returnSheet);
      styleDataRows(returnSheet, [5, 6, 7, 8, 9]);

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "All-Pre-Job-Work-Report.xlsx";
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Downloaded All-Pre-Job-Work-Report.xlsx");
    } catch {
      toast.error("Failed to generate Excel report.");
    }
  };

  const handleDownloadPdf = () => {
    if (!filtered.length) {
      toast.info("No data to download.");
      return;
    }
    const esc = (s: unknown) =>
      String(s ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");

    const bodyRows = filtered
      .map(
        (r) => `
        <tr>
          <td>${esc(r.partyName)}</td>
          <td>${esc(r.designSku)}</td>
          <td class="num"><strong>${fmtNum(r.orderQty)}</strong><div class="unit">${esc(r.unit)}</div></td>
          <td>${esc(r.processName)}</td>
          <td>${esc(r.materialSku)}</td>
          <td class="num"><strong>${fmtNum(r.consumedQty)}</strong><div class="unit">${esc(r.unit)}</div></td>
          <td class="num green"><strong>${fmtNum(r.returnQty)}</strong><div class="unit">${esc(r.unit)}</div></td>
          <td class="num green"><strong>${fmtNum(r.returnWeight)}</strong><div class="unit">KG</div></td>
          <td class="num red"><strong>${r.shortPercent}%</strong><div class="unit">${esc(r.unit)}</div></td>
          <td>${esc(fmtDate(r.date))}</td>
          <td class="num"><strong>${fmtNum(r.pendingQty)}</strong><div class="unit">${esc(r.unit)}</div></td>
        </tr>`
      )
      .join("");

    const html = `
      <div style="font-family: Arial, sans-serif; color: #111827; padding: 12mm;">
        <style>
          @page { size: landscape; margin: 0; }
          html, body { margin: 0; padding: 0; }
          h2 { text-align: center; font-size: 13px; margin: 0 0 10px 0; font-weight: 700; }
          table { width: 100%; border-collapse: collapse; font-size: 10px; }
          th, td { border-bottom: 1px solid #e5e7eb; padding: 5px 6px; vertical-align: middle; text-align: left; }
          th { border-top: 1px solid #d1d5db; border-bottom: 1px solid #9ca3af; font-weight: 700; background: #f9fafb; }
          .num { text-align: right; white-space: nowrap; }
          .unit { font-size: 8px; color: #6b7280; font-weight: 400; }
          .green { color: #059669; }
          .green .unit { color: #059669; }
          .red { color: #dc2626; }
          .red .unit { color: #dc2626; }
          tfoot td { border-top: 1px solid #9ca3af; border-bottom: 1px solid #9ca3af; font-weight: 700; background: #f9fafb; }
        </style>
        <h2>Pre Job Work Process Report</h2>
        <table>
          <thead>
            <tr>
              <th>Party Name.</th>
              <th>Design SKU.</th>
              <th class="num">Order Qty.</th>
              <th>Process Name.</th>
              <th>Material SKU.</th>
              <th class="num">Consumed Qty.</th>
              <th class="num">Return Qty.</th>
              <th class="num">Return Weight.</th>
              <th class="num">Short(%).</th>
              <th>Date.</th>
              <th class="num">Pending Qty.</th>
            </tr>
          </thead>
          <tbody>${bodyRows}</tbody>
          <tfoot>
            <tr>
              <td colspan="2">Total: ${filtered.length}</td>
              <td class="num">SUM : ${fmtNum(summary.orderQty)}</td>
              <td></td>
              <td></td>
              <td class="num">SUM : ${fmtNum(summary.consumedQty)}</td>
              <td class="num green">SUM : ${fmtNum(summary.returnQty)}</td>
              <td class="num green">SUM : ${fmtNum(summary.returnWeight)}</td>
              <td class="num red">AVG : ${summary.avgShort.toFixed(2)}%</td>
              <td></td>
              <td class="num">SUM : ${fmtNum(summary.pendingQty)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    `;

    printHtmlInIframe(html, "Pre Job Work Process Report");
  };

  return (
    <DashboardLayout title="Report [ Pre Job Work ]">
      <div className="flex h-[calc(100dvh-140px)] min-h-0 flex-col gap-3 overflow-hidden">
        {/* Header */}
        <div
          className={`${panel} shrink-0 px-5 py-4 flex flex-wrap items-center justify-between gap-3`}
        >
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center shrink-0">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-[#111827] dark:text-white">
                Report [ Pre Job Work ]
              </h1>
              <p className="text-xs sm:text-sm text-[#6B7280] dark:text-[#9CA3AF]">
                Pre Job Work Report
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setDownloadBarOpen((o) => !o)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F3] dark:bg-[#0B0F1A] hover:border-[#E8C16D] text-[#111827] dark:text-white px-4 py-2 text-xs sm:text-sm font-semibold shadow-sm transition cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#B88728] dark:text-[#E8C16D]" />
            <span>Download</span>
          </button>
        </div>

        {/* Responsive Filter Bar */}
        <div className={`${panel} shrink-0 min-w-0 p-3 sm:p-3.5`}>
          <div className="lg:hidden space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <label className="relative order-1 w-full min-[375px]:flex-1 min-[375px]:w-auto">
                <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF]" />
                <input value={globalSearchInput} onChange={(event) => setGlobalSearchInput(event.target.value)} placeholder="Global search..." className="h-10 w-full rounded-full border border-[#E7E0D2] bg-[#FAF8F3] pl-8 pr-3 text-xs text-[#111827] outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#0B0F1A] dark:text-white" />
              </label>
              <button type="button" onClick={() => setFiltersOpen((open) => !open)} aria-expanded={filtersOpen} className="order-2 inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-[#E8C16D] bg-[#FFF9EC] px-3 text-xs font-semibold text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]"><Filter className="h-3.5 w-3.5" /><span>Filters</span></button>
              <div className="order-3">{renderColumnsControl(true)}</div>
              <button type="button" onClick={handleReset} aria-label="Reset filters" title="Reset filters" className="order-4 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-rose-500/35 bg-rose-500/10 text-rose-500"><RotateCcw className="h-3.5 w-3.5" /></button>
            </div>
            {filtersOpen && <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-2">
              {renderTextFilter(partyInput, setPartyInput, "Party", "")}
              {renderTextFilter(skuInput, setSkuInput, "Design SKU", "")}
              {renderDateFilter(dateFromInput, dateToInput, setDateFromInput, setDateToInput, "Date", "")}
              {renderDateFilter(expFromInput, expToInput, setExpFromInput, setExpToInput, "Exp. Req. Date", "")}
              <button type="button" onClick={handleSearch} className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#F4D37C] px-4 text-xs font-bold text-[#111827] shadow-sm hover:bg-[#e9c461]"><Search className="h-3.5 w-3.5" /><span>Search</span></button>
            </div>}
          </div>

          <div className="hidden lg:block 2xl:hidden">
            <div className="flex min-w-0 items-center gap-2">
              <span aria-hidden="true" className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]"><Filter className="h-4 w-4" /></span>
              {renderTextFilter(partyInput, setPartyInput, "Party", "flex-1")}
              {renderTextFilter(skuInput, setSkuInput, "Design SKU", "flex-1")}
              {renderDateFilter(dateFromInput, dateToInput, setDateFromInput, setDateToInput, "Date", "flex-1")}
            </div>
            <div className="mt-2 flex min-w-0 items-center gap-2">
              {renderDateFilter(expFromInput, expToInput, setExpFromInput, setExpToInput, "Exp. Req. Date", "min-w-[160px] flex-1")}
              <label className="relative min-w-[150px] flex-[1.2]"><Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF]" /><input value={globalSearchInput} onChange={(event) => setGlobalSearchInput(event.target.value)} placeholder="Global search..." className="h-10 w-full rounded-full border border-[#E7E0D2] bg-[#FAF8F3] pl-8 pr-3 text-xs text-[#111827] outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#0B0F1A] dark:text-white" /></label>
              <button type="button" onClick={handleSearch} className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-[#F4D37C] px-4 text-xs font-bold text-[#111827] shadow-sm hover:bg-[#e9c461]"><Search className="h-3.5 w-3.5" /><span>Search</span></button>
              {renderColumnsControl()}
              <button type="button" onClick={handleReset} title="Reset filters" aria-label="Reset filters" className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-rose-500/35 bg-rose-500/10 text-rose-500"><RotateCcw className="h-3.5 w-3.5" /></button>
            </div>
          </div>

          <div className="hidden 2xl:flex min-w-0 items-center gap-2">
            <span aria-hidden="true" className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]"><Filter className="h-4 w-4" /></span>
            {renderTextFilter(partyInput, setPartyInput, "Party", "flex-1")}
            {renderTextFilter(skuInput, setSkuInput, "Design SKU", "flex-1")}
            {renderDateFilter(dateFromInput, dateToInput, setDateFromInput, setDateToInput, "Date", "flex-1")}
            {renderDateFilter(expFromInput, expToInput, setExpFromInput, setExpToInput, "Exp. Req. Date", "flex-1")}
            <label className="relative min-w-0 flex-1"><Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF]" /><input value={globalSearchInput} onChange={(event) => setGlobalSearchInput(event.target.value)} placeholder="Global search..." className="h-10 w-full rounded-full border border-[#E7E0D2] bg-[#FAF8F3] pl-8 pr-3 text-xs text-[#111827] outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#0B0F1A] dark:text-white" /></label>
            {renderColumnsControl()}
            <button type="button" onClick={handleReset} aria-label="Reset filters" title="Reset filters" className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-rose-500/35 bg-rose-500/10 text-rose-500"><RotateCcw className="h-3.5 w-3.5" /></button>
            <button type="button" onClick={handleSearch} className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-[#F4D37C] px-4 text-xs font-bold text-[#111827] shadow-sm hover:bg-[#e9c461]"><Search className="h-3.5 w-3.5" /><span>Search</span></button>
          </div>
        </div>

        {/* Table Card */}
        <div className={`${panel} flex min-h-0 flex-1 flex-col overflow-hidden`}>
          <div className="min-h-0 flex-1 overflow-auto rounded-t-2xl sm:rounded-t-3xl">
            <table className="w-full min-w-[1160px] text-sm border-collapse">
              <colgroup>
                <col />
                {REPORT_COLUMNS.map(([key]) => (
                  <col key={key} style={{ display: visibleColumns[key] ? undefined : "none" }} />
                ))}
              </colgroup>
              <thead className="sticky top-0 z-10">
                <tr className="bg-[#FEFAEE] dark:bg-[#080B11] text-xs lg:text-sm font-bold uppercase tracking-wider text-[#6A4D1D] dark:text-[#E8C16D] border-b border-[#F5E6BE] dark:border-white/[0.08]">
                  <th className="px-3 py-3 text-center w-10" />
                  <th className="px-3 py-3 text-left font-bold">Party Name.</th>
                  <th className="px-3 py-3 text-left font-bold">Design SKU.</th>
                  <th className="px-3 py-3 text-right font-bold">Order Qty.</th>
                  <th className="px-3 py-3 text-left font-bold">
                    Process Name.
                  </th>
                  <th className="px-3 py-3 text-left font-bold">
                    Material SKU.
                  </th>
                  <th className="px-3 py-3 text-right font-bold">
                    Consumed Qty.
                  </th>
                  <th className="px-3 py-3 text-right font-bold">
                    Return Qty.
                  </th>
                  <th className="px-3 py-3 text-right font-bold">
                    Return Weight.
                  </th>
                  <th className="px-3 py-3 text-right font-bold">Short(%).</th>
                  <th className="px-3 py-3 text-left font-bold">Date.</th>
                  <th className="px-3 py-3 text-right font-bold">
                    Pending Qty.
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06]">
                {loading ? (
                  <tr>
                    <td
                      colSpan={12}
                      className="px-4 py-16 text-center text-[#6B7280] dark:text-[#9CA3AF]"
                    >
                      Loading Pre Job Work Report...
                    </td>
                  </tr>
                ) : paged.length === 0 ? (
                  <tr>
                    <td colSpan={12} className="px-4 py-16 text-center">
                      <div className="flex flex-col items-center justify-center gap-2.5">
                        <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/35 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center">
                          <BarChart3 className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF]">
                          No report records found
                        </span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  paged.map((row) => {
                    const isOpen = Boolean(expandedIds[row.id]);
                    return (
                      <Fragment key={row.id}>
                        <tr
                          onClick={() =>
                            setExpandedIds((prev) => ({
                              ...prev,
                              [row.id]: !prev[row.id],
                            }))
                          }
                          className="hover:bg-[#FAF7F0]/60 dark:hover:bg-white/[0.02] cursor-pointer transition-colors"
                        >
                          <td className="px-3 py-2.5 text-center text-[#6B7280] dark:text-[#9CA3AF]">
                            {isOpen ? (
                              <ChevronDown className="w-4 h-4 mx-auto" />
                            ) : (
                              <ChevronRight className="w-4 h-4 mx-auto" />
                            )}
                          </td>
                          <td className="px-3 py-2.5 font-semibold text-[#111827] dark:text-white">
                            {row.partyName}
                          </td>
                          <td className="px-3 py-2.5 font-medium text-[#111827] dark:text-white">
                            {row.designSku}
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <div className="font-bold text-[#111827] dark:text-white">
                              {fmtNum(row.orderQty)}
                            </div>
                            <div className="text-[10px] text-[#6B7280] dark:text-[#9CA3AF]">
                              {row.unit}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-[#374151] dark:text-[#D1D5DB]">
                            {row.processName}
                          </td>
                          <td className="px-3 py-2.5 text-[#374151] dark:text-[#D1D5DB]">
                            {row.materialSku}
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <div className="font-semibold text-[#111827] dark:text-white">
                              {fmtNum(row.consumedQty)}
                            </div>
                            <div className="text-[10px] text-[#6B7280] dark:text-[#9CA3AF]">
                              {row.unit}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <div className="font-bold text-emerald-600 dark:text-emerald-400">
                              {fmtNum(row.returnQty)}
                            </div>
                            <div className="text-[10px] text-emerald-600/80 dark:text-emerald-400/80">
                              {row.unit}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <div className="font-bold text-emerald-600 dark:text-emerald-400">
                              {fmtNum(row.returnWeight)}
                            </div>
                            <div className="text-[10px] text-[#6B7280] dark:text-[#9CA3AF]">
                              KG
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-right font-bold text-rose-500">
                            <div>{row.shortPercent}%</div>
                            <div className="text-[10px] font-normal">
                              {row.unit}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-[#374151] dark:text-[#D1D5DB] whitespace-nowrap">
                            {fmtDate(row.date)}
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <div className="font-bold text-[#111827] dark:text-white">
                              {fmtNum(row.pendingQty)}
                            </div>
                            <div className="text-[10px] text-[#6B7280] dark:text-[#9CA3AF]">
                              {row.unit}
                            </div>
                          </td>
                        </tr>

                        {isOpen && (
                          <tr className="bg-[#FAF8F3]/70 dark:bg-[#0B0F1A]/80">
                            <td colSpan={12} className="p-3 sm:p-4">
                              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                                {/* Order Details */}
                                <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] overflow-hidden">
                                  <div className="px-3 py-2 border-b border-[#E7E0D2] dark:border-white/[0.08] text-xs font-bold text-[#111827] dark:text-white">
                                    Order Details
                                  </div>
                                  <table className="w-full text-[11px] border-collapse">
                                    <thead>
                                      <tr className="bg-[#FEFAEE] dark:bg-[#080B11] text-[10px] uppercase text-[#6A4D1D] dark:text-[#E8C16D] border-b border-[#F5E6BE] dark:border-white/[0.08]">
                                        <th className="px-2.5 py-2 text-left">
                                          No.
                                        </th>
                                        <th className="px-2.5 py-2 text-left">
                                          Date.
                                        </th>
                                        <th className="px-2.5 py-2 text-left">
                                          Exp. Req. Date.
                                        </th>
                                        <th className="px-2.5 py-2 text-left">
                                          Process Name.
                                        </th>
                                        <th className="px-2.5 py-2 text-right">
                                          Order Qty.
                                        </th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-[#EFEAE0] dark:divide-white/[0.05]">
                                      {row.orderDetails.length === 0 ? (
                                        <tr>
                                          <td
                                            colSpan={5}
                                            className="px-3 py-4 text-center text-slate-400"
                                          >
                                            No order records
                                          </td>
                                        </tr>
                                      ) : (
                                        row.orderDetails.map((od, i) => (
                                          <tr key={`${od.no}-${i}`}>
                                            <td className="px-2.5 py-2 font-semibold text-[#111827] dark:text-white">
                                              {od.no}
                                            </td>
                                            <td className="px-2.5 py-2 text-[#374151] dark:text-[#D1D5DB]">
                                              {fmtDate(od.date)}
                                            </td>
                                            <td className="px-2.5 py-2 text-[#374151] dark:text-[#D1D5DB]">
                                              {fmtDate(od.expReqDate)}
                                            </td>
                                            <td className="px-2.5 py-2 text-[#374151] dark:text-[#D1D5DB]">
                                              {od.processName}
                                            </td>
                                            <td className="px-2.5 py-2 text-right font-bold text-emerald-600 dark:text-emerald-400">
                                              {fmtNum(od.orderQty)} {od.unit}
                                            </td>
                                          </tr>
                                        ))
                                      )}
                                    </tbody>
                                  </table>
                                </div>

                                {/* Return Details */}
                                <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] overflow-hidden">
                                  <div className="px-3 py-2 border-b border-[#E7E0D2] dark:border-white/[0.08] text-xs font-bold text-[#111827] dark:text-white">
                                    Return Details
                                  </div>
                                  <table className="w-full text-[11px] border-collapse">
                                    <thead>
                                      <tr className="bg-[#FEFAEE] dark:bg-[#080B11] text-[10px] uppercase text-[#6A4D1D] dark:text-[#E8C16D] border-b border-[#F5E6BE] dark:border-white/[0.08]">
                                        <th className="px-2.5 py-2 text-left">
                                          No.
                                        </th>
                                        <th className="px-2.5 py-2 text-left">
                                          Date.
                                        </th>
                                        <th className="px-2.5 py-2 text-right">
                                          Consumed Qty.
                                        </th>
                                        <th className="px-2.5 py-2 text-right">
                                          Return Qty.
                                        </th>
                                        <th className="px-2.5 py-2 text-right">
                                          Return Weight.
                                        </th>
                                        <th className="px-2.5 py-2 text-right">
                                          Short(%).
                                        </th>
                                        <th className="px-2.5 py-2 text-right">
                                          Rate.
                                        </th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-[#EFEAE0] dark:divide-white/[0.05]">
                                      {row.returnDetails.length === 0 ? (
                                        <tr>
                                          <td
                                            colSpan={7}
                                            className="px-3 py-4 text-center text-slate-400"
                                          >
                                            No return records
                                          </td>
                                        </tr>
                                      ) : (
                                        row.returnDetails.map((rd, i) => (
                                          <tr key={`${rd.no}-${i}`}>
                                            <td className="px-2.5 py-2 font-semibold text-[#111827] dark:text-white">
                                              {rd.no}
                                            </td>
                                            <td className="px-2.5 py-2 text-[#374151] dark:text-[#D1D5DB]">
                                              {fmtDate(rd.date)}
                                            </td>
                                            <td className="px-2.5 py-2 text-right font-semibold text-[#111827] dark:text-white">
                                              {fmtNum(rd.consumedQty)} {rd.unit}
                                            </td>
                                            <td className="px-2.5 py-2 text-right font-bold text-emerald-600 dark:text-emerald-400">
                                              {fmtNum(rd.returnQty)} {rd.unit}
                                            </td>
                                            <td className="px-2.5 py-2 text-right font-bold text-emerald-600 dark:text-emerald-400">
                                              {fmtNum(rd.returnWeight)} KG
                                            </td>
                                            <td className="px-2.5 py-2 text-right font-bold text-rose-500">
                                              {rd.shortPercent}%
                                            </td>
                                            <td className="px-2.5 py-2 text-right font-semibold text-[#111827] dark:text-white">
                                              ₹ {fmtNum(rd.rate)}
                                            </td>
                                          </tr>
                                        ))
                                      )}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })
                )}
              </tbody>
              <tfoot className="sticky bottom-0 z-10">
                <tr className="bg-[#FAF7F0] dark:bg-[#080B11] border-t border-[#E7E0D2] dark:border-white/[0.08] font-bold text-[#111827] dark:text-white">
                  <td colSpan={3} className="px-3 py-2.5 text-left text-emerald-600 dark:text-emerald-400">
                    total: {filtered.length}
                  </td>
                  <td className="px-3 py-2.5 text-right whitespace-nowrap">
                    SUM : {fmtNum(summary.orderQty)}
                  </td>
                  <td />
                  <td />
                  <td className="px-3 py-2.5 text-right whitespace-nowrap">
                    SUM : {fmtNum(summary.consumedQty)}
                  </td>
                  <td className="px-3 py-2.5 text-right text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                    SUM : {fmtNum(summary.returnQty)}
                  </td>
                  <td className="px-3 py-2.5 text-right text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                    SUM : {fmtNum(summary.returnWeight)}
                  </td>
                  <td className="px-3 py-2.5 text-right text-rose-500 whitespace-nowrap">
                    AVG : {summary.avgShort.toFixed(2)}%
                  </td>
                  <td />
                  <td className="px-3 py-2.5 text-right whitespace-nowrap">
                    SUM : {fmtNum(summary.pendingQty)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          <Pagination
            page={safePage}
            totalPages={totalPages}
            totalRecords={filtered.length}
            pageSize={pageSize}
            itemName="entries"
            onPageChange={(p) => setPage(p)}
            onPageSizeChange={(n: number) => {
              setPageSize(n);
              setPage(1);
            }}
            variant="theme"
            className="shrink-0 border-t border-[#E7E0D2] dark:border-white/[0.08] px-4 py-3"
          />
        </div>
      </div>

      {/* Floating Download Options Bar */}
      {downloadBarOpen && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white/95 dark:bg-[#131B2E]/95 backdrop-blur-md shadow-2xl px-3.5 py-2 flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleDownloadExcel()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] hover:border-[#E8C16D] px-3.5 py-1.5 text-xs font-semibold text-[#111827] dark:text-white cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
            <span>Download</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] hover:border-[#E8C16D] px-3.5 py-1.5 text-xs font-semibold text-[#111827] dark:text-white cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
            <span>Download PDF</span>
          </button>
          <button
            type="button"
            onClick={() => setDownloadBarOpen(false)}
            className="text-slate-400 hover:text-slate-900 dark:hover:text-white p-1 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </DashboardLayout>
  );
}
