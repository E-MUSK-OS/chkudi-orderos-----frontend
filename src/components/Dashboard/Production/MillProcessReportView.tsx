"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  ChevronDown,
  ChevronRight,
  ClipboardList,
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
  millProcessReportService,
  type MillProcessReportRow,
} from "./services/millProcessReport.service";

const panel =
  "rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm";

function fmtDate(val?: string | null): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "-";
  return `${String(d.getDate()).padStart(2, "0")}-${String(d.getMonth() + 1).padStart(
    2,
    "0"
  )}-${d.getFullYear()}`;
}

function fmtQty(n: number | undefined | null): string {
  return Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function MillProcessReportView() {
  const [rows, setRows] = useState<MillProcessReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const [partyFilter, setPartyFilter] = useState("");
  const [skuFilter, setSkuFilter] = useState("");
  const [dateRange, setDateRange] = useState<{
    start: Date | null;
    end: Date | null;
  }>({ start: null, end: null });
  const [expDateRange, setExpDateRange] = useState<{
    start: Date | null;
    end: Date | null;
  }>({ start: null, end: null });
  const [mobileSearch, setMobileSearch] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [downloadBarOpen, setDownloadBarOpen] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await millProcessReportService.getAll();
      setRows(Array.isArray(data.rows) ? data.rows : []);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to load Mill Process Report."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Load report on mount.
    void loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    const pf = partyFilter.trim().toLowerCase();
    const sf = skuFilter.trim().toLowerCase();
    const q = mobileSearch.trim().toLowerCase();
    const dStart = dateRange.start
      ? new Date(dateRange.start).setHours(0, 0, 0, 0)
      : null;
    const dEnd = dateRange.end
      ? new Date(dateRange.end).setHours(23, 59, 59, 999)
      : null;
    const eStart = expDateRange.start
      ? new Date(expDateRange.start).setHours(0, 0, 0, 0)
      : null;
    const eEnd = expDateRange.end
      ? new Date(expDateRange.end).setHours(23, 59, 59, 999)
      : null;

    return rows.filter((r) => {
      if (q) {
        const searchable = `${r.orderNo} ${r.stnNo} ${r.partyName} ${r.designSku} ${r.processName} ${r.materialSku} ${r.unit}`.toLowerCase();
        if (!searchable.includes(q)) return false;
      }
      if (pf && !String(r.partyName || "").toLowerCase().includes(pf)) return false;
      if (sf && !String(r.designSku || "").toLowerCase().includes(sf)) return false;
      if (dStart !== null || dEnd !== null) {
        const ms = new Date(r.orderDate).getTime();
        if (Number.isNaN(ms)) return false;
        if (dStart !== null && ms < dStart) return false;
        if (dEnd !== null && ms > dEnd) return false;
      }
      if (eStart !== null || eEnd !== null) {
        if (!r.expRequiredDate) return false;
        const ms = new Date(r.expRequiredDate).getTime();
        if (Number.isNaN(ms)) return false;
        if (eStart !== null && ms < eStart) return false;
        if (eEnd !== null && ms > eEnd) return false;
      }
      return true;
    });
  }, [rows, partyFilter, skuFilter, dateRange, expDateRange, mobileSearch]);

  const totals = useMemo(() => {
    const sum = filtered.reduce(
      (acc, r) => ({
        orderQty: acc.orderQty + Number(r.orderQty || 0),
        consumedQty: acc.consumedQty + Number(r.consumedQty || 0),
        returnQty: acc.returnQty + Number(r.returnQty || 0),
        returnWeight: acc.returnWeight + Number(r.returnWeight || 0),
        shortSum: acc.shortSum + Number(r.shortPercent || 0),
        pendingQty: acc.pendingQty + Number(r.pendingQty || 0),
      }),
      {
        orderQty: 0,
        consumedQty: 0,
        returnQty: 0,
        returnWeight: 0,
        shortSum: 0,
        pendingQty: 0,
      }
    );
    return {
      ...sum,
      avgShort: filtered.length ? sum.shortSum / filtered.length : 0,
    };
  }, [filtered]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = useMemo(
    () => filtered.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filtered, safePage, pageSize]
  );

  const handleReset = () => {
    setPartyFilter("");
    setSkuFilter("");
    setDateRange({ start: null, end: null });
    setExpDateRange({ start: null, end: null });
    setMobileSearch("");
    setPage(1);
    void loadData();
  };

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
            if (rightAlignedCols.includes(colNumber)) {
              cell.alignment = { horizontal: "right", vertical: "middle" };
            } else {
              cell.alignment = { horizontal: "left", vertical: "middle" };
            }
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
        { header: "Date (dd/mm/yyyy)", key: "orderDate", width: 18 },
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
          orderDate: fmtDate(r.orderDate),
        });
      });
      styleHeaderRow(summarySheet);
      styleDataRows(summarySheet, [3, 6, 7, 8, 9, 10]);

      // Sheet 2: Order Details
      const orderSheet = workbook.addWorksheet("Order Details");
      orderSheet.columns = [
        { header: "Order No", key: "orderNo", width: 20 },
        { header: "Date (dd/mm/yyyy)", key: "orderDate", width: 18 },
        { header: "Exp. Req. Date", key: "expRequiredDate", width: 18 },
        { header: "Party Name", key: "partyName", width: 30 },
        { header: "Design SKU", key: "designSku", width: 28 },
        { header: "Process Name", key: "processName", width: 16 },
        { header: "Order Qty", key: "orderQty", width: 14 },
        { header: "Unit", key: "unit", width: 10 },
      ];
      filtered.forEach((r) => {
        orderSheet.addRow({
          orderNo: r.orderNo,
          orderDate: fmtDate(r.orderDate),
          expRequiredDate: fmtDate(r.expRequiredDate),
          partyName: r.partyName || "-",
          designSku: r.designSku || "-",
          processName: r.processName,
          orderQty: Number(r.orderQty || 0),
          unit: r.unit,
        });
      });
      styleHeaderRow(orderSheet);
      styleDataRows(orderSheet, [7]);

      // Sheet 3: Return Details
      const returnSheet = workbook.addWorksheet("Return Details");
      returnSheet.columns = [
        { header: "Return No", key: "mprNo", width: 20 },
        { header: "Order No", key: "orderNo", width: 20 },
        { header: "Party Name", key: "partyName", width: 30 },
        { header: "Design SKU", key: "designSku", width: 28 },
        { header: "Date (dd/mm/yyyy)", key: "returnDate", width: 18 },
        { header: "Consumed Qty", key: "conQty", width: 15 },
        { header: "Return Qty", key: "retQty", width: 14 },
        { header: "Return Weight", key: "returnWeight", width: 15 },
        { header: "Short %", key: "shortPercent", width: 12 },
        { header: "Rate", key: "rate", width: 12 },
      ];
      filtered.forEach((r) => {
        (r.linkedReturns || []).forEach((lr) => {
          returnSheet.addRow({
            mprNo: lr.mprNo,
            orderNo: r.orderNo,
            partyName: r.partyName || "-",
            designSku: r.designSku || "-",
            returnDate: fmtDate(lr.returnDate),
            conQty: Number(lr.conQty || 0),
            retQty: Number(lr.retQty || 0),
            returnWeight: Number(lr.returnWeight || 0),
            shortPercent: `${Number(lr.shortPercent || 0).toFixed(2)}%`,
            rate: Number(lr.rate || 0),
          });
        });
      });
      styleHeaderRow(returnSheet);
      styleDataRows(returnSheet, [6, 7, 8, 9, 10]);

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Mill-Process-Report-${new Date().toISOString().slice(0, 10)}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      setDownloadBarOpen(false);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to generate Excel workbook."
      );
    }
  };

  const handleDownloadPdf = () => {
    if (!filtered.length) {
      toast.info("No data to print.");
      return;
    }
    const esc = (s: string | number | undefined | null) =>
      String(s ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");

    const bodyRows = filtered
      .map(
        (r) => `
      <tr>
        <td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-weight:600;">${esc(
          r.partyName || "-"
        )}</td>
        <td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;">${esc(
          r.designSku || "-"
        )}</td>
        <td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:700;">
          ${esc(fmtQty(r.orderQty))}<div style="font-size:8px;color:#64748b;">${esc(
          r.unit
        )}</div>
        </td>
        <td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;">${esc(
          r.processName
        )}</td>
        <td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;">${esc(
          r.materialSku || "-"
        )}</td>
        <td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:700;">
          ${esc(fmtQty(r.consumedQty))}<div style="font-size:8px;color:#64748b;">${esc(
          r.unit
        )}</div>
        </td>
        <td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;text-align:right;color:#059669;font-weight:700;">
          ${esc(fmtQty(r.returnQty))}<div style="font-size:8px;">${esc(r.unit)}</div>
        </td>
        <td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;text-align:right;color:#059669;font-weight:700;">
          ${esc(fmtQty(r.returnWeight))}<div style="font-size:8px;">KG</div>
        </td>
        <td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;text-align:right;color:#e11d48;font-weight:700;">
          ${Number(r.shortPercent || 0).toFixed(2)}%
        </td>
        <td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;white-space:nowrap;">${esc(
          fmtDate(r.orderDate)
        )}</td>
        <td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:700;">
          ${esc(fmtQty(r.pendingQty))}<div style="font-size:8px;color:#64748b;">${esc(
          r.unit
        )}</div>
        </td>
      </tr>`
      )
      .join("");

    const html = `
      <div style="font-family:Inter,Arial,sans-serif;color:#0f172a;padding:12px;">
        <div style="text-align:center;font-size:13px;font-weight:800;margin-bottom:10px;">
          Mill Process Report
        </div>
        <table style="width:100%;border-collapse:collapse;font-size:10px;">
          <thead>
            <tr style="background:#f8fafc;border-top:1px solid #cbd5e1;border-bottom:1px solid #cbd5e1;text-align:left;">
              <th style="padding:6px 8px;">Party Name.</th>
              <th style="padding:6px 8px;">Design SKU.</th>
              <th style="padding:6px 8px;text-align:right;">Order Qty.</th>
              <th style="padding:6px 8px;">Process Name.</th>
              <th style="padding:6px 8px;">Material SKU.</th>
              <th style="padding:6px 8px;text-align:right;">Consumed Qty.</th>
              <th style="padding:6px 8px;text-align:right;">Return Qty.</th>
              <th style="padding:6px 8px;text-align:right;">Return Weight.</th>
              <th style="padding:6px 8px;text-align:right;">Short(%).</th>
              <th style="padding:6px 8px;">Date.</th>
              <th style="padding:6px 8px;text-align:right;">Pending Qty.</th>
            </tr>
          </thead>
          <tbody>${bodyRows}</tbody>
          <tfoot>
            <tr style="border-top:1px solid #cbd5e1;font-weight:700;background:#f8fafc;">
              <td colspan="2" style="padding:6px 8px;">Total: ${filtered.length}</td>
              <td style="padding:6px 8px;text-align:right;">SUM : ${esc(fmtQty(totals.orderQty))}</td>
              <td colspan="2"></td>
              <td style="padding:6px 8px;text-align:right;">SUM : ${esc(fmtQty(totals.consumedQty))}</td>
              <td style="padding:6px 8px;text-align:right;color:#059669;">SUM : ${esc(fmtQty(totals.returnQty))}</td>
              <td style="padding:6px 8px;text-align:right;color:#059669;">SUM : ${esc(fmtQty(totals.returnWeight))}</td>
              <td style="padding:6px 8px;text-align:right;color:#e11d48;">AVG : ${totals.avgShort.toFixed(2)}%</td>
              <td></td>
              <td style="padding:6px 8px;text-align:right;">SUM : ${esc(fmtQty(totals.pendingQty))}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    `;
    printHtmlInIframe(html, "Mill Process Report");
    setDownloadBarOpen(false);
  };

  return (
    <DashboardLayout title="Report [ Mill Process ]">
      <div className="flex w-full min-w-0 max-w-full flex-col gap-4 h-[calc(100dvh-140px)] min-h-0 overflow-x-hidden">
        {/* Header */}
        <div
          className={`${panel} shrink-0 px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3`}
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center shrink-0">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-tight">
                Report [ Mill Process ]
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Mill Process Report
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setDownloadBarOpen((o) => !o)}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs font-semibold text-slate-800 dark:text-white hover:bg-[#FFF3D6] dark:hover:bg-[#262014] transition cursor-pointer self-start sm:self-auto"
          >
            <Download className="w-4 h-4 text-[#B88728] dark:text-[#E8C16D]" />
            Download
          </button>
        </div>

        {/* Filter Bar */}
        <div className={`${panel} w-full min-w-0 shrink-0 px-3 sm:px-4 py-3 flex flex-wrap items-center justify-between gap-2.5 sm:flex-col sm:items-stretch xl:flex-row xl:flex-nowrap xl:items-center xl:gap-1.5`}>
            <div className="flex sm:hidden w-full flex-col gap-2">
              <div className="relative w-full min-w-0">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={mobileSearch}
                  onChange={(e) => { setMobileSearch(e.target.value); setPage(1); }}
                  placeholder="Global search.."
                  aria-label="Global search report"
                  className="h-10 pl-9 pr-3.5 w-full rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F4D37C]/40"
                />
              </div>
              <div className="flex w-full items-center gap-2">
                <button type="button" onClick={() => setFiltersOpen((open) => !open)} aria-expanded={filtersOpen} aria-label="Toggle filters" className="h-10 w-10 shrink-0 rounded-full border border-[#E8C16D]/40 bg-[#1A160E] text-[#E8C16D] flex items-center justify-center transition cursor-pointer">
                  <Filter className="w-4 h-4" />
                </button>
                <button type="button" onClick={() => void loadData()} className="inline-flex flex-1 items-center justify-center gap-1.5 h-10 px-4 rounded-full bg-[#F4D37C] hover:bg-[#e9c461] text-[#111827] text-xs font-bold shadow-sm transition cursor-pointer">
                  <Search className="w-3.5 h-3.5" /> Search
                </button>
                <button type="button" onClick={handleReset} title="Reset filters & refresh" aria-label="Reset filters and refresh" className="w-10 h-10 shrink-0 rounded-full border border-rose-500/40 bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 flex items-center justify-center transition cursor-pointer">
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className={`${filtersOpen ? "grid" : "hidden"} grid-cols-1 sm:grid sm:grid-cols-2 xl:flex xl:flex-nowrap items-center gap-2.5 xl:gap-1.5 2xl:gap-2.5 w-full sm:min-w-0 xl:w-auto xl:flex-1 xl:min-w-0 sm:order-1 xl:order-1`}>
              <span className="hidden xl:flex w-10 h-10 shrink-0 rounded-full border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] items-center justify-center">
                <Filter className="w-4 h-4" />
              </span>

              <div className="relative w-full min-w-0 sm:w-full xl:w-[150px] xl:shrink-0 2xl:w-auto 2xl:flex-1 2xl:min-w-[170px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={partyFilter}
                  onChange={(e) => {
                    setPartyFilter(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Party"
                  className="h-11 pl-9 pr-3.5 w-full rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F4D37C]/40"
                />
              </div>

              <div className="relative w-full min-w-0 sm:w-full xl:w-[170px] xl:shrink-0 2xl:w-auto 2xl:flex-1 2xl:min-w-[180px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={skuFilter}
                  onChange={(e) => {
                    setSkuFilter(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Design SKU"
                  className="h-11 pl-9 pr-3.5 w-full rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F4D37C]/40"
                />
              </div>

              <div className="w-full min-w-0 sm:w-full xl:w-[150px] xl:shrink-0 2xl:w-auto 2xl:flex-1 2xl:min-w-[170px]">
                <DateRangePicker
                  from={dateRange.start ?? undefined}
                  to={dateRange.end ?? undefined}
                  onChange={({ from, to }) => {
                    setDateRange({ start: from ?? null, end: to ?? null });
                    setPage(1);
                  }}
                  onClear={() => {
                    setDateRange({ start: null, end: null });
                    setPage(1);
                  }}
                  placeholder="Date"
                  triggerClassName="h-11 sm:h-11 w-full sm:w-full min-w-0 sm:min-w-0 rounded-full px-3.5 py-0 text-xs border-[#E7E0D2] bg-[#FAF8F3] dark:border-white/[0.1] dark:bg-[#0B0F1A]"
                />
              </div>

              <div className="w-full min-w-0 sm:w-full xl:w-[170px] xl:shrink-0 2xl:w-auto 2xl:flex-1 2xl:min-w-[180px]">
                <DateRangePicker
                  from={expDateRange.start ?? undefined}
                  to={expDateRange.end ?? undefined}
                  onChange={({ from, to }) => {
                    setExpDateRange({ start: from ?? null, end: to ?? null });
                    setPage(1);
                  }}
                  onClear={() => {
                    setExpDateRange({ start: null, end: null });
                    setPage(1);
                  }}
                  placeholder="Exp. Req. Date"
                  triggerClassName="h-11 sm:h-11 w-full sm:w-full min-w-0 sm:min-w-0 rounded-full px-3.5 py-0 text-xs border-[#E7E0D2] bg-[#FAF8F3] dark:border-white/[0.1] dark:bg-[#0B0F1A]"
                />
              </div>

            </div>

            <div className="hidden sm:flex sm:w-full xl:w-auto flex-wrap items-center justify-end gap-2.5 xl:gap-1.5 shrink-0 sm:order-2 xl:order-2">
              <span className="hidden sm:flex xl:hidden w-10 h-10 shrink-0 rounded-full border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] items-center justify-center">
                <Filter className="w-4 h-4" />
              </span>
              <button type="button" onClick={() => void loadData()} className="inline-flex items-center justify-center gap-1.5 h-11 px-3 lg:px-4 xl:px-4 rounded-full bg-[#F4D37C] hover:bg-[#e9c461] text-[#111827] text-xs font-bold shadow-sm transition cursor-pointer">
                <Search className="w-3.5 h-3.5" /> Search
              </button>
              <button type="button" onClick={handleReset} title="Reset filters & refresh" aria-label="Reset filters and refresh" className="w-10 h-10 shrink-0 rounded-full border border-rose-500/40 bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 flex items-center justify-center transition cursor-pointer">
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
        </div>

        {/* Table Card */}
        <div className={`${panel} w-full min-w-0 flex-1 min-h-0 flex flex-col overflow-hidden`}>
          <div className="w-full min-w-0 flex-1 min-h-0 overflow-auto">
            <table className="w-full min-w-[1320px] text-sm border-collapse">
              <thead className="sticky top-0 z-10">
                <tr className="bg-[#FAF7F0] dark:bg-[#080B11] border-b border-[#E7E0D2] dark:border-white/[0.08] text-xs sm:text-sm font-bold text-[#B88728] dark:text-[#E8C16D] whitespace-nowrap">
                  <th className="py-3 px-3 text-center w-10" />
                  <th className="py-3 px-3 text-left">Party Name.</th>
                  <th className="py-3 px-3 text-left">Design SKU.</th>
                  <th className="py-3 px-3 text-right">Order Qty.</th>
                  <th className="py-3 px-3 text-left">Process Name.</th>
                  <th className="py-3 px-3 text-left">Material SKU.</th>
                  <th className="py-3 px-3 text-right">Consumed Qty.</th>
                  <th className="py-3 px-3 text-right">Return Qty.</th>
                  <th className="py-3 px-3 text-right">Return Weight.</th>
                  <th className="py-3 px-3 text-right">Short(%).</th>
                  <th className="py-3 px-3 text-left">Date.</th>
                  <th className="py-3 px-3 text-right">Pending Qty.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEAE0] dark:divide-white/[0.05]">
                {loading ? (
                  <tr>
                    <td colSpan={12} className="py-16 text-center text-slate-500">
                      Loading report...
                    </td>
                  </tr>
                ) : paginated.length === 0 ? (
                  <tr>
                    <td colSpan={12} className="py-20 text-center">
                      <div className="flex flex-col items-center gap-2 text-slate-500 dark:text-slate-400">
                        <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center">
                          <ClipboardList className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-medium">
                          No Mill Process Report records found
                        </span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  paginated.map((row) => {
                    const isOpen = Boolean(expandedIds[row.id]);
                    return (
                      <React.Fragment key={row.id}>
                        <tr className="hover:bg-[#FAF8F3]/70 dark:hover:bg-white/[0.03] transition">
                          <td className="py-3 px-3 text-center">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedIds((prev) => ({
                                  ...prev,
                                  [row.id]: !prev[row.id],
                                }))
                              }
                              className="w-6 h-6 rounded-md hover:bg-slate-100 dark:hover:bg-white/[0.08] inline-flex items-center justify-center text-slate-500 cursor-pointer"
                            >
                              {isOpen ? (
                                <ChevronDown className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronRight className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </td>
                          <td className="py-3 px-3 font-bold text-slate-900 dark:text-white">
                            {row.partyName || "-"}
                          </td>
                          <td className="py-3 px-3 font-medium">{row.designSku || "-"}</td>
                          <td className="py-3 px-3 text-right tabular-nums">
                            <div className="font-bold">{fmtQty(row.orderQty)}</div>
                            <div className="text-[9px] text-slate-400 uppercase">
                              {row.unit}
                            </div>
                          </td>
                          <td className="py-3 px-3">{row.processName}</td>
                          <td className="py-3 px-3">{row.materialSku || "-"}</td>
                          <td className="py-3 px-3 text-right tabular-nums">
                            <div className="font-bold">{fmtQty(row.consumedQty)}</div>
                            <div className="text-[9px] text-slate-400 uppercase">
                              {row.unit}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-right tabular-nums text-emerald-500">
                            <div className="font-bold">{fmtQty(row.returnQty)}</div>
                            <div className="text-[9px] uppercase">{row.unit}</div>
                          </td>
                          <td className="py-3 px-3 text-right tabular-nums text-emerald-500">
                            <div className="font-bold">{fmtQty(row.returnWeight)}</div>
                            <div className="text-[9px] uppercase">KG</div>
                          </td>
                          <td className="py-3 px-3 text-right font-bold text-rose-500 tabular-nums">
                            {Number(row.shortPercent || 0).toFixed(2)}%
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            {fmtDate(row.orderDate)}
                          </td>
                          <td className="py-3 px-3 text-right tabular-nums">
                            <div className="font-bold">{fmtQty(row.pendingQty)}</div>
                            <div className="text-[9px] text-slate-400 uppercase">
                              {row.unit}
                            </div>
                          </td>
                        </tr>
                        {isOpen && (
                          <tr className="bg-[#FAF8F3]/60 dark:bg-[#0B0F1A]/80">
                            <td colSpan={12} className="px-4 py-3.5">
                              <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
                                {/* Order Details */}
                                <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] overflow-hidden">
                                  <div className="px-3.5 py-2 border-b border-[#E7E0D2] dark:border-white/[0.08] text-xs font-bold text-slate-900 dark:text-white">
                                    Order Details
                                  </div>
                                  <table className="w-full text-[11px] border-collapse">
                                    <thead>
                                      <tr className="bg-[#FAF7F0] dark:bg-[#080B11] border-b border-[#E7E0D2] dark:border-white/[0.08] text-[10px] font-bold uppercase text-[#B88728] dark:text-[#E8C16D]">
                                        <th className="py-2 px-3 text-left">No.</th>
                                        <th className="py-2 px-2.5 text-left">Date.</th>
                                        <th className="py-2 px-2.5 text-left">Exp. Req. Date.</th>
                                        <th className="py-2 px-2.5 text-left">Process Name.</th>
                                        <th className="py-2 px-3 text-right">Order Qty.</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      <tr>
                                        <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                                          {row.orderNo}
                                        </td>
                                        <td className="py-2.5 px-2.5 whitespace-nowrap">
                                          {fmtDate(row.orderDate)}
                                        </td>
                                        <td className="py-2.5 px-2.5 whitespace-nowrap">
                                          {fmtDate(row.expRequiredDate)}
                                        </td>
                                        <td className="py-2.5 px-2.5">{row.processName}</td>
                                        <td className="py-2.5 px-3 text-right tabular-nums text-emerald-500">
                                          <div className="font-bold">
                                            {fmtQty(row.orderQty)}
                                          </div>
                                          <div className="text-[9px] uppercase">
                                            {row.unit}
                                          </div>
                                        </td>
                                      </tr>
                                    </tbody>
                                  </table>
                                </div>

                                {/* Return Details */}
                                <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] overflow-hidden">
                                  <div className="px-3.5 py-2 border-b border-[#E7E0D2] dark:border-white/[0.08] text-xs font-bold text-slate-900 dark:text-white">
                                    Return Details
                                  </div>
                                  <table className="w-full text-[11px] border-collapse">
                                    <thead>
                                      <tr className="bg-[#FAF7F0] dark:bg-[#080B11] border-b border-[#E7E0D2] dark:border-white/[0.08] text-[10px] font-bold uppercase text-[#B88728] dark:text-[#E8C16D]">
                                        <th className="py-2 px-3 text-left">No.</th>
                                        <th className="py-2 px-2 text-left">Date.</th>
                                        <th className="py-2 px-2 text-right">Consumed Qty.</th>
                                        <th className="py-2 px-2 text-right">Return Qty.</th>
                                        <th className="py-2 px-2 text-right">Return Weight.</th>
                                        <th className="py-2 px-2 text-right">Short(%).</th>
                                        <th className="py-2 px-3 text-right">Rate.</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-[#EFEAE0] dark:divide-white/[0.05]">
                                      {row.linkedReturns.length === 0 ? (
                                        <tr>
                                          <td
                                            colSpan={7}
                                            className="py-4 text-center text-slate-500"
                                          >
                                            No returns recorded yet
                                          </td>
                                        </tr>
                                      ) : (
                                        row.linkedReturns.map((lr, idx) => (
                                          <tr key={`${lr.mprNo}-${idx}`}>
                                            <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                                              {lr.mprNo}
                                            </td>
                                            <td className="py-2.5 px-2 whitespace-nowrap">
                                              {fmtDate(lr.returnDate)}
                                            </td>
                                            <td className="py-2.5 px-2 text-right tabular-nums">
                                              <div className="font-bold">
                                                {fmtQty(lr.conQty)}
                                              </div>
                                              <div className="text-[9px] text-slate-400 uppercase">
                                                {row.unit}
                                              </div>
                                            </td>
                                            <td className="py-2.5 px-2 text-right tabular-nums text-emerald-500">
                                              <div className="font-bold">
                                                {fmtQty(lr.retQty)}
                                              </div>
                                              <div className="text-[9px] uppercase">
                                                {row.unit}
                                              </div>
                                            </td>
                                            <td className="py-2.5 px-2 text-right tabular-nums text-emerald-500">
                                              <div className="font-bold">
                                                {fmtQty(lr.returnWeight || 0)}
                                              </div>
                                              <div className="text-[9px] uppercase">KG</div>
                                            </td>
                                            <td className="py-2.5 px-2 text-right font-bold text-rose-500 tabular-nums">
                                              {Number(lr.shortPercent || 0).toFixed(2)}%
                                            </td>
                                            <td className="py-2.5 px-3 text-right font-semibold tabular-nums whitespace-nowrap">
                                              ₹ {fmtQty(lr.rate || 0)}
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
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
              <tfoot className="sticky bottom-0 z-10">
                <tr className="bg-[#FAF8F3] dark:bg-[#0B0F1A] border-t border-[#E7E0D2] dark:border-white/[0.08] font-bold text-slate-900 dark:text-white">
                  <td colSpan={3} className="py-2.5 px-3 text-emerald-500">
                    total: {filtered.length}
                  </td>
                  <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                    <span className="text-[10px] font-semibold text-slate-500 mr-1">
                      SUM :
                    </span>
                    {fmtQty(totals.orderQty)}
                  </td>
                  <td colSpan={2} />
                  <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                    <span className="text-[10px] font-semibold text-slate-500 mr-1">
                      SUM :
                    </span>
                    {fmtQty(totals.consumedQty)}
                  </td>
                  <td className="py-2.5 px-3 text-right tabular-nums text-emerald-500 whitespace-nowrap">
                    <span className="text-[10px] font-semibold text-slate-500 mr-1">
                      SUM :
                    </span>
                    {fmtQty(totals.returnQty)}
                  </td>
                  <td className="py-2.5 px-3 text-right tabular-nums text-emerald-500 whitespace-nowrap">
                    <span className="text-[10px] font-semibold text-slate-500 mr-1">
                      SUM :
                    </span>
                    {fmtQty(totals.returnWeight)}
                  </td>
                  <td className="py-2.5 px-3 text-right tabular-nums text-rose-500 whitespace-nowrap">
                    <span className="text-[10px] font-semibold text-slate-500 mr-1">
                      AVG :
                    </span>
                    {totals.avgShort.toFixed(2)}%
                  </td>
                  <td />
                  <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                    <span className="text-[10px] font-semibold text-slate-500 mr-1">
                      SUM :
                    </span>
                    {fmtQty(totals.pendingQty)}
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
            variant="theme"
            onPageChange={setPage}
            onPageSizeChange={(n: number) => {
              setPageSize(n);
              setPage(1);
            }}
            className="shrink-0 border-t border-[#E7E0D2] dark:border-white/[0.08] px-4 py-3"
          />
        </div>
      </div>

      {/* Floating Download Action Bar */}
      {downloadBarOpen && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white/95 dark:bg-[#0F1626]/95 backdrop-blur-md shadow-2xl p-1.5 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => void handleDownloadExcel()}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs font-semibold text-slate-800 dark:text-white hover:bg-[#FFF3D6] dark:hover:bg-[#262014] transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
            Download
          </button>
          <button
            type="button"
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-[#F4D37C] hover:bg-[#e9c461] text-[#111827] text-xs font-bold shadow-sm transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Download PDF
          </button>
          <button
            type="button"
            onClick={() => setDownloadBarOpen(false)}
            aria-label="Close download options"
            className="w-9 h-9 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-slate-500 hover:text-slate-900 dark:hover:text-white flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </DashboardLayout>
  );
}
