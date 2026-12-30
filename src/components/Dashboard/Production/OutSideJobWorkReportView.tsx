"use client";

import React, { Fragment, useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  ChevronDown,
  ChevronRight,
  Download,
  Filter,
  FilterX,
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
  outSideJobWorkReportService,
  type OutSideJobWorkReportRow,
} from "./services/outSideJobWorkReport.service";

const panel =
  "rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm";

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
  return Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function statusBadge(status: string): string {
  const s = status.toLowerCase();
  if (s === "completed" || s === "close") {
    return "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30";
  }
  if (s === "partial") {
    return "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30";
  }
  return "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30";
}

export default function OutSideJobWorkReportView() {
  const [rows, setRows] = useState<OutSideJobWorkReportRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [partyInput, setPartyInput] = useState("");
  const [skuInput, setSkuInput] = useState("");
  const [lotInput, setLotInput] = useState("");
  const [dateFromInput, setDateFromInput] = useState<Date | undefined>(undefined);
  const [dateToInput, setDateToInput] = useState<Date | undefined>(undefined);
  const [globalSearchInput, setGlobalSearchInput] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [appliedFilters, setAppliedFilters] = useState({
    party: "",
    sku: "",
    lot: "",
    globalSearch: "",
    dateFrom: undefined as Date | undefined,
    dateTo: undefined as Date | undefined,
  });

  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [downloadMenuOpen, setDownloadMenuOpen] = useState(false);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await outSideJobWorkReportService.getAll();
        if (!active) return;
        setRows(Array.isArray(data.rows) ? data.rows : []);
      } catch (err) {
        if (active) {
          toast.error(
            err instanceof Error
              ? err.message
              : "Failed to load Job Work Report"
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
      lot: lotInput,
      globalSearch: globalSearchInput,
      dateFrom: dateFromInput,
      dateTo: dateToInput,
    });
    setPage(1);
  };

  const handleClearFilters = () => {
    setPartyInput("");
    setSkuInput("");
    setLotInput("");
    setGlobalSearchInput("");
    setDateFromInput(undefined);
    setDateToInput(undefined);
    setAppliedFilters({
      party: "",
      sku: "",
      lot: "",
      globalSearch: "",
      dateFrom: undefined,
      dateTo: undefined,
    });
    setPage(1);
  };

  const hasAnyFilter = Boolean(
    partyInput.trim() ||
      skuInput.trim() ||
      lotInput.trim() ||
      globalSearchInput.trim() ||
      dateFromInput ||
      dateToInput ||
      appliedFilters.party.trim() ||
      appliedFilters.sku.trim() ||
      appliedFilters.lot.trim() ||
      appliedFilters.globalSearch.trim() ||
      appliedFilters.dateFrom ||
      appliedFilters.dateTo
  );

  const filtered = useMemo(() => {
    const pQ = appliedFilters.party.trim().toLowerCase();
    const sQ = appliedFilters.sku.trim().toLowerCase();
    const lQ = appliedFilters.lot.trim().toLowerCase();
    const globalQ = appliedFilters.globalSearch.trim().toLowerCase();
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

    return rows.filter((r) => {
      if (pQ && !r.partyName.toLowerCase().includes(pQ)) return false;
      if (sQ && !r.productSku.toLowerCase().includes(sQ)) return false;
      if (lQ && !r.lotNo.toLowerCase().includes(lQ)) return false;
      if (
        globalQ &&
        ![
          r.orderNo,
          r.orderDate,
          r.partyName,
          r.lotNo,
          r.productSku,
          r.unit,
          r.returnNo,
          r.partyChallanNo,
          r.returnDate,
          r.status,
          ...r.returnDetails.flatMap((detail) => [
            detail.no,
            detail.partyChallanNo,
            detail.date,
            detail.unit,
            detail.source,
          ]),
        ]
          .join(" ")
          .toLowerCase()
          .includes(globalQ)
      ) return false;
      if (dFrom !== null || dTo !== null) {
        const ms = parseDateMs(r.orderDate);
        if (ms === null) return false;
        if (dFrom !== null && ms < dFrom) return false;
        if (dTo !== null && ms > dTo) return false;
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
    return filtered.reduce(
      (acc, r) => {
        acc.orderQty += Number(r.orderQty || 0);
        acc.returnQty += Number(r.returnQty || 0);
        acc.pendingQty += Number(r.pendingQty || 0);
        return acc;
      },
      { orderQty: 0, returnQty: 0, pendingQty: 0 }
    );
  }, [filtered]);

  const handleDownloadExcel = async () => {
    setDownloadMenuOpen(false);
    if (!filtered.length) {
      toast.info("No data to download.");
      return;
    }
    try {
      const ExcelJS = (await import("exceljs")).default;
      const workbook = new ExcelJS.Workbook();

      const headerFill = {
        type: "pattern" as const,
        pattern: "solid" as const,
        fgColor: { argb: "FF8FBCE6" },
      };
      const thinBorder = {
        top: { style: "thin" as const, color: { argb: "FFD1D5DB" } },
        left: { style: "thin" as const, color: { argb: "FFD1D5DB" } },
        bottom: { style: "thin" as const, color: { argb: "FFD1D5DB" } },
        right: { style: "thin" as const, color: { argb: "FFD1D5DB" } },
      };

      const styleHeader = (sheet: import("exceljs").Worksheet) => {
        const row = sheet.getRow(1);
        row.height = 22;
        row.eachCell((cell) => {
          cell.fill = headerFill;
          cell.font = { bold: true, size: 10, color: { argb: "FF000000" } };
          cell.alignment = { vertical: "middle", horizontal: "left" };
          cell.border = thinBorder;
        });
      };

      const summarySheet = workbook.addWorksheet("Summary");
      summarySheet.columns = [
        { header: "Order No", key: "orderNo", width: 18 },
        { header: "Order Date", key: "orderDate", width: 14 },
        { header: "Party Name", key: "partyName", width: 28 },
        { header: "Lot No", key: "lotNo", width: 16 },
        { header: "Product SKU", key: "productSku", width: 28 },
        { header: "Order Qty", key: "orderQty", width: 14 },
        { header: "Unit", key: "unit", width: 10 },
        { header: "Challan / Return No", key: "returnNo", width: 20 },
        { header: "Return Date", key: "returnDate", width: 14 },
        { header: "Return Qty", key: "returnQty", width: 14 },
        { header: "Pending Qty", key: "pendingQty", width: 14 },
        { header: "Status", key: "status", width: 14 },
      ];
      filtered.forEach((r) => {
        summarySheet.addRow({
          orderNo: r.orderNo,
          orderDate: fmtDate(r.orderDate),
          partyName: r.partyName,
          lotNo: r.lotNo,
          productSku: r.productSku,
          orderQty: Number(r.orderQty || 0),
          unit: r.unit,
          returnNo: r.returnNo || "-",
          returnDate: fmtDate(r.returnDate),
          returnQty: Number(r.returnQty || 0),
          pendingQty: Number(r.pendingQty || 0),
          status: r.status,
        });
      });
      styleHeader(summarySheet);

      const retSheet = workbook.addWorksheet("Return Details");
      retSheet.columns = [
        { header: "Order No", key: "orderNo", width: 18 },
        { header: "Party Name", key: "partyName", width: 28 },
        { header: "Lot No", key: "lotNo", width: 16 },
        { header: "Product SKU", key: "productSku", width: 28 },
        { header: "Source", key: "source", width: 12 },
        { header: "Challan / Invoice No", key: "returnNo", width: 20 },
        { header: "Party Challan No", key: "partyChallanNo", width: 18 },
        { header: "Date", key: "date", width: 14 },
        { header: "Qty", key: "qty", width: 12 },
        { header: "Rate", key: "rate", width: 12 },
        { header: "Amount", key: "amount", width: 14 },
      ];
      filtered.forEach((r) => {
        (r.returnDetails || []).forEach((rd) => {
          retSheet.addRow({
            orderNo: r.orderNo,
            partyName: r.partyName,
            lotNo: r.lotNo,
            productSku: r.productSku,
            source: rd.source,
            returnNo: rd.no,
            partyChallanNo: rd.partyChallanNo || "-",
            date: fmtDate(rd.date),
            qty: Number(rd.qty || 0),
            rate: Number(rd.rate || 0),
            amount: Number(rd.amount || 0),
          });
        });
      });
      styleHeader(retSheet);

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "Out-Side-Job-Work-Report.xlsx";
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Downloaded Out-Side-Job-Work-Report.xlsx");
    } catch {
      toast.error("Failed to generate Excel report.");
    }
  };

  const handleDownloadPdf = () => {
    setDownloadMenuOpen(false);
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
          <td>${esc(r.orderNo)}</td>
          <td>${esc(fmtDate(r.orderDate))}</td>
          <td>${esc(r.partyName)}</td>
          <td>${esc(r.lotNo)}</td>
          <td>${esc(r.productSku)}</td>
          <td class="num"><strong>${fmtNum(r.orderQty)}</strong><div class="unit">${esc(r.unit)}</div></td>
          <td>${esc(r.returnNo || "-")}</td>
          <td>${esc(fmtDate(r.returnDate))}</td>
          <td class="num green"><strong>${fmtNum(r.returnQty)}</strong><div class="unit">${esc(r.unit)}</div></td>
          <td class="num"><strong>${fmtNum(r.pendingQty)}</strong><div class="unit">${esc(r.unit)}</div></td>
          <td>${esc(r.status)}</td>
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
          tfoot td { border-top: 1px solid #9ca3af; border-bottom: 1px solid #9ca3af; font-weight: 700; background: #f9fafb; }
        </style>
        <h2>Report [ Job Work ]</h2>
        <table>
          <thead>
            <tr>
              <th colspan="6">Order Details</th>
              <th colspan="5">Return Details</th>
            </tr>
            <tr>
              <th>Order No.</th>
              <th>Date.</th>
              <th>Party Name.</th>
              <th>Lot No.</th>
              <th>Product SKU.</th>
              <th class="num">Order Qty.</th>
              <th>Challan / Return No.</th>
              <th>Return Date.</th>
              <th class="num">Return Qty.</th>
              <th class="num">Pending Qty.</th>
              <th>Status.</th>
            </tr>
          </thead>
          <tbody>${bodyRows}</tbody>
          <tfoot>
            <tr>
              <td colspan="5">Total: ${filtered.length}</td>
              <td class="num">SUM : ${fmtNum(summary.orderQty)}</td>
              <td colspan="2"></td>
              <td class="num">SUM : ${fmtNum(summary.returnQty)}</td>
              <td class="num">SUM : ${fmtNum(summary.pendingQty)}</td>
              <td></td>
            </tr>
          </tfoot>
        </table>
      </div>
    `;
    printHtmlInIframe(html, "Out-Side-Job-Work-Report");
  };

  return (
    <DashboardLayout title="Report [ Job Work ]">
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
                Report [ Job Work ]
              </h1>
              <p className="text-xs sm:text-sm text-[#6B7280] dark:text-[#9CA3AF]">
                Job work report
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setDownloadMenuOpen((o) => !o)}
            className="inline-flex items-center gap-2 rounded-xl border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F3] dark:bg-[#131B2E] hover:border-[#E8C16D] text-[#111827] dark:text-white px-4 py-2 text-xs sm:text-sm font-semibold shadow-sm transition cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#B88728] dark:text-[#E8C16D]" />
            <span>Download</span>
          </button>
        </div>

        {/* Filter Bar + Table */}
        <div className={`${panel} flex min-h-0 flex-1 flex-col overflow-hidden`}>
          <div className="shrink-0 border-b border-[#EFE9DC] dark:border-white/[0.07] p-3 sm:p-4">
            {/* Compact mobile/tablet toolbar. Filter fields expand below it. */}
            <div className="flex lg:hidden items-center gap-2">
              <div className="relative min-w-0 flex-1">
                <Search className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={globalSearchInput}
                  onChange={(e) => setGlobalSearchInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                  placeholder="Global search..."
                  aria-label="Search report records"
                  className="w-full h-10 pl-8 pr-3 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-[#111827] dark:text-white placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#E8C16D]"
                />
              </div>
              <button
                type="button"
                aria-expanded={filtersOpen}
                onClick={() => setFiltersOpen((open) => !open)}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 h-10 px-3 rounded-full border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] text-xs font-semibold"
              >
                <Filter className="w-4 h-4" />
                <span>Filters</span>
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${filtersOpen ? "rotate-180" : ""}`} />
              </button>
              <button
                type="button"
                onClick={handleClearFilters}
                aria-label="Reset filters"
                title="Reset filters"
                className="inline-flex shrink-0 items-center justify-center w-10 h-10 rounded-full border border-rose-500/40 text-rose-500 hover:bg-rose-500/10"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>

            {/* Expandable mobile/tablet filters */}
            <div className={`${filtersOpen ? "grid" : "hidden"} lg:hidden grid-cols-1 sm:grid-cols-2 gap-2.5 mt-3`}>
              <input
                type="text" value={partyInput} onChange={(e) => setPartyInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSearch()} placeholder="Party Name"
                className="w-full h-10 px-4 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-[#111827] dark:text-white placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#E8C16D]"
              />
              <input
                type="text" value={skuInput} onChange={(e) => setSkuInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSearch()} placeholder="Product SKU"
                className="w-full h-10 px-4 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-[#111827] dark:text-white placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#E8C16D]"
              />
              <input
                type="text" value={lotInput} onChange={(e) => setLotInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSearch()} placeholder="Lot No"
                className="w-full h-10 px-4 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-[#111827] dark:text-white placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#E8C16D]"
              />
              <DateRangePicker
                from={dateFromInput} to={dateToInput} placeholder="Date"
                onChange={({ from, to }) => { setDateFromInput(from); setDateToInput(to); }}
                onClear={() => { setDateFromInput(undefined); setDateToInput(undefined); }}
                triggerClassName="h-10 w-full min-w-0 sm:min-w-0 rounded-full border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs"
              />
              <div className="flex gap-2 sm:col-span-2">
                <button type="button" onClick={handleSearch} className="inline-flex flex-1 items-center justify-center gap-1.5 h-10 px-4 rounded-full bg-[#F4D37C] hover:bg-[#e9c461] text-[#111827] text-xs font-semibold shadow-sm transition cursor-pointer">
                  <Search className="w-3.5 h-3.5" /><span>Search</span>
                </button>
                {hasAnyFilter && <button type="button" onClick={handleClearFilters} className="inline-flex items-center justify-center gap-1.5 h-10 px-3 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF] hover:border-[#E8C16D]"><FilterX className="w-3.5 h-3.5" /><span>Clear</span></button>}
              </div>
            </div>

            {/* 1024px–1535px: filters on the first row, date/search/actions on the second. */}
            <div className="hidden lg:grid 2xl:hidden grid-cols-12 gap-2.5">
              <span className="col-span-1 inline-flex items-center justify-center h-10 rounded-full border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]"><Filter className="w-4 h-4" /></span>
              <input type="text" value={partyInput} onChange={(e) => setPartyInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && handleSearch()} placeholder="Party Name" className="col-span-3 w-full h-10 px-4 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-[#111827] dark:text-white placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#E8C16D]" />
              <input type="text" value={skuInput} onChange={(e) => setSkuInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && handleSearch()} placeholder="Product SKU" className="col-span-3 w-full h-10 px-4 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-[#111827] dark:text-white placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#E8C16D]" />
              <input type="text" value={lotInput} onChange={(e) => setLotInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && handleSearch()} placeholder="Lot No" className="col-span-3 w-full h-10 px-4 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-[#111827] dark:text-white placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#E8C16D]" />
              <div className="col-span-3 min-w-0"><DateRangePicker from={dateFromInput} to={dateToInput} placeholder="Date" onChange={({ from, to }) => { setDateFromInput(from); setDateToInput(to); }} onClear={() => { setDateFromInput(undefined); setDateToInput(undefined); }} triggerClassName="h-10 w-full min-w-0 sm:min-w-0 rounded-full border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs" /></div>
              <div className="relative col-span-5 min-w-0">
                <Search className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input type="text" value={globalSearchInput} onChange={(e) => setGlobalSearchInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && handleSearch()} placeholder="Global search..." aria-label="Search report records" className="w-full h-10 pl-8 pr-3 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-[#111827] dark:text-white placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#E8C16D]" />
              </div>
              <button type="button" onClick={handleSearch} className="col-span-2 inline-flex items-center justify-center gap-1.5 h-10 rounded-full bg-[#F4D37C] hover:bg-[#e9c461] text-[#111827] text-xs font-semibold"><Search className="w-3.5 h-3.5" /><span>Search</span></button>
              <button type="button" onClick={handleClearFilters} aria-label="Clear filters" title="Clear filters" className="col-span-2 inline-flex items-center justify-center h-10 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] text-[#6B7280] dark:text-[#9CA3AF] hover:border-[#E8C16D]"><FilterX className="w-4 h-4" /></button>
            </div>

            {/* 1536px+: keep every control on one row. */}
            <div className="hidden 2xl:grid grid-cols-[40px_repeat(3,minmax(0,1fr))_minmax(150px,1.1fr)_minmax(180px,1.4fr)_auto_auto] items-center gap-2.5">
              <span className="inline-flex items-center justify-center h-10 rounded-full border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]"><Filter className="w-4 h-4" /></span>
              <input type="text" value={partyInput} onChange={(e) => setPartyInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && handleSearch()} placeholder="Party Name" className="w-full h-10 px-4 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-[#111827] dark:text-white placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#E8C16D]" />
              <input type="text" value={skuInput} onChange={(e) => setSkuInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && handleSearch()} placeholder="Product SKU" className="w-full h-10 px-4 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-[#111827] dark:text-white placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#E8C16D]" />
              <input type="text" value={lotInput} onChange={(e) => setLotInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && handleSearch()} placeholder="Lot No" className="w-full h-10 px-4 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-[#111827] dark:text-white placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#E8C16D]" />
              <DateRangePicker from={dateFromInput} to={dateToInput} placeholder="Date" onChange={({ from, to }) => { setDateFromInput(from); setDateToInput(to); }} onClear={() => { setDateFromInput(undefined); setDateToInput(undefined); }} triggerClassName="h-10 w-full min-w-0 rounded-full border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs" />
              <div className="relative min-w-0">
                <Search className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input type="text" value={globalSearchInput} onChange={(e) => setGlobalSearchInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && handleSearch()} placeholder="Global search..." aria-label="Search report records" className="w-full h-10 pl-8 pr-3 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-[#111827] dark:text-white placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#E8C16D]" />
              </div>
              <button type="button" onClick={handleSearch} className="inline-flex items-center gap-1.5 h-10 px-4 rounded-full bg-[#F4D37C] hover:bg-[#e9c461] text-[#111827] text-xs font-semibold"><Search className="w-3.5 h-3.5" /><span>Search</span></button>
              <button type="button" onClick={handleClearFilters} aria-label="Clear filters" title="Clear filters" className="inline-flex items-center justify-center h-10 px-3 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] text-[#6B7280] dark:text-[#9CA3AF] hover:border-[#E8C16D]"><FilterX className="w-4 h-4" /></button>
            </div>
          </div>

          {/* Table */}
          <div className="min-h-0 flex-1 overflow-auto">
            {loading ? (
              <div className="py-16 text-center text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                Loading job work report...
              </div>
            ) : filtered.length === 0 ? (
              <table className="w-full min-w-[1100px] text-sm border-collapse">
                <thead className="sticky top-0 z-10">
                  <tr className="border-b border-[#EFE9DC] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#131B2E] text-xs lg:text-sm font-semibold text-[#111827] dark:text-[#E8C16D]">
                    <th className="px-4 py-3 text-left w-1/2 border-r border-[#EFE9DC] dark:border-white/[0.06]">
                      Order Details
                    </th>
                    <th className="px-4 py-3 text-left w-1/2">
                      Return Details
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td
                      colSpan={2}
                      className="py-16 text-center text-xs text-[#6B7280] dark:text-[#9CA3AF]"
                    >
                      No results.
                    </td>
                  </tr>
                </tbody>
              </table>
            ) : (
              <table className="w-full min-w-[1100px] text-sm border-collapse">
                <thead className="sticky top-0 z-10">
                  <tr className="border-b border-[#EFE9DC] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#131B2E] text-xs lg:text-sm font-bold text-[#111827] dark:text-[#E8C16D]">
                    <th
                      colSpan={7}
                      className="px-4 py-2.5 text-left border-r border-[#EFE9DC] dark:border-white/[0.08]"
                    >
                      Order Details
                    </th>
                    <th colSpan={5} className="px-4 py-2.5 text-left">
                      Return Details
                    </th>
                  </tr>
                  <tr className="border-b border-[#EFE9DC] dark:border-white/[0.08] bg-[#FEFAEE]/60 dark:bg-[#080B11] text-xs lg:text-sm font-semibold text-[#6B7280] dark:text-[#9CA3AF]">
                    <th className="px-3 py-2.5 w-8"></th>
                    <th className="px-3 py-2.5 text-left">Order No.</th>
                    <th className="px-3 py-2.5 text-left">Date.</th>
                    <th className="px-3 py-2.5 text-left">Party Name.</th>
                    <th className="px-3 py-2.5 text-left">Lot No.</th>
                    <th className="px-3 py-2.5 text-left">Product SKU.</th>
                    <th className="px-3 py-2.5 text-right border-r border-[#EFE9DC] dark:border-white/[0.08]">
                      Order Qty.
                    </th>
                    <th className="px-3 py-2.5 text-left">
                      Challan / Return No.
                    </th>
                    <th className="px-3 py-2.5 text-left">Return Date.</th>
                    <th className="px-3 py-2.5 text-right">Return Qty.</th>
                    <th className="px-3 py-2.5 text-right">Pending Qty.</th>
                    <th className="px-3 py-2.5 text-center">Status.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE9DC] dark:divide-white/[0.05]">
                  {paged.map((row) => {
                    const hasDetails = (row.returnDetails || []).length > 0;
                    const isExpanded = Boolean(expandedIds[row.id]);
                    return (
                      <Fragment key={row.id}>
                        <tr className="hover:bg-[#FAF8F3]/70 dark:hover:bg-white/[0.02] transition">
                          <td className="px-3 py-2.5 text-center">
                            {hasDetails && (
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedIds((prev) => ({
                                    ...prev,
                                    [row.id]: !prev[row.id],
                                  }))
                                }
                                className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-[#6B7280] dark:text-[#9CA3AF] cursor-pointer"
                              >
                                {isExpanded ? (
                                  <ChevronDown className="w-3.5 h-3.5" />
                                ) : (
                                  <ChevronRight className="w-3.5 h-3.5" />
                                )}
                              </button>
                            )}
                          </td>
                          <td className="px-3 py-2.5 font-semibold text-[#111827] dark:text-white whitespace-nowrap">
                            {row.orderNo || "-"}
                          </td>
                          <td className="px-3 py-2.5 text-[#4B5563] dark:text-[#D1D5DB] whitespace-nowrap">
                            {fmtDate(row.orderDate)}
                          </td>
                          <td className="px-3 py-2.5 font-medium text-[#111827] dark:text-white">
                            {row.partyName || "-"}
                          </td>
                          <td className="px-3 py-2.5 text-[#4B5563] dark:text-[#D1D5DB]">
                            {row.lotNo || "-"}
                          </td>
                          <td className="px-3 py-2.5 text-[#4B5563] dark:text-[#D1D5DB]">
                            {row.productSku || "-"}
                          </td>
                          <td className="px-3 py-2.5 text-right border-r border-[#EFE9DC] dark:border-white/[0.06] whitespace-nowrap">
                            <span className="font-semibold text-[#111827] dark:text-white">
                              {fmtNum(row.orderQty)}
                            </span>
                            <span className="ml-1 text-[10px] text-[#9CA3AF]">
                              {row.unit}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-[#111827] dark:text-white whitespace-nowrap">
                            {row.returnNo || "-"}
                          </td>
                          <td className="px-3 py-2.5 text-[#4B5563] dark:text-[#D1D5DB] whitespace-nowrap">
                            {fmtDate(row.returnDate)}
                          </td>
                          <td className="px-3 py-2.5 text-right whitespace-nowrap">
                            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                              {fmtNum(row.returnQty)}
                            </span>
                            <span className="ml-1 text-[10px] text-[#9CA3AF]">
                              {row.unit}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-right whitespace-nowrap">
                            <span className="font-semibold text-[#111827] dark:text-white">
                              {fmtNum(row.pendingQty)}
                            </span>
                            <span className="ml-1 text-[10px] text-[#9CA3AF]">
                              {row.unit}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-center">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${statusBadge(
                                row.status
                              )}`}
                            >
                              {row.status}
                            </span>
                          </td>
                        </tr>
                        {isExpanded && hasDetails && (
                          <tr className="bg-[#FAF8F3]/50 dark:bg-[#0B0F1A]/70">
                            <td colSpan={12} className="px-8 py-3">
                              <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] overflow-hidden">
                                <table className="w-full text-[11px] border-collapse">
                                  <thead>
                                    <tr className="bg-[#FEFAEE] dark:bg-[#131B2E] text-[#6B7280] dark:text-[#9CA3AF] border-b border-[#EFE9DC] dark:border-white/[0.06]">
                                      <th className="px-3 py-1.5 text-left">
                                        Source
                                      </th>
                                      <th className="px-3 py-1.5 text-left">
                                        No.
                                      </th>
                                      <th className="px-3 py-1.5 text-left">
                                        Party Challan No.
                                      </th>
                                      <th className="px-3 py-1.5 text-left">
                                        Date
                                      </th>
                                      <th className="px-3 py-1.5 text-right">
                                        Qty
                                      </th>
                                      <th className="px-3 py-1.5 text-right">
                                        Rate
                                      </th>
                                      <th className="px-3 py-1.5 text-right">
                                        Amount
                                      </th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-[#EFE9DC] dark:divide-white/[0.05]">
                                    {row.returnDetails.map((rd, rIdx) => (
                                      <tr key={`${row.id}-rd-${rIdx}`}>
                                        <td className="px-3 py-1.5 text-[#6B7280] dark:text-[#9CA3AF]">
                                          {rd.source}
                                        </td>
                                        <td className="px-3 py-1.5 font-medium text-[#111827] dark:text-white">
                                          {rd.no}
                                        </td>
                                        <td className="px-3 py-1.5 text-[#4B5563] dark:text-[#D1D5DB]">
                                          {rd.partyChallanNo || "-"}
                                        </td>
                                        <td className="px-3 py-1.5 text-[#4B5563] dark:text-[#D1D5DB]">
                                          {fmtDate(rd.date)}
                                        </td>
                                        <td className="px-3 py-1.5 text-right font-semibold text-emerald-600 dark:text-emerald-400">
                                          {fmtNum(rd.qty)} {rd.unit}
                                        </td>
                                        <td className="px-3 py-1.5 text-right text-[#4B5563] dark:text-[#D1D5DB]">
                                          {fmtNum(rd.rate)}
                                        </td>
                                        <td className="px-3 py-1.5 text-right font-semibold text-[#111827] dark:text-white">
                                          {fmtNum(rd.amount)}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
                <tfoot className="sticky bottom-0 z-10">
                  <tr className="border-t border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3] dark:bg-[#131B2E] text-xs font-bold text-[#111827] dark:text-white">
                    <td colSpan={6} className="px-4 py-2.5">
                      Total: {filtered.length}
                    </td>
                    <td className="px-3 py-2.5 text-right border-r border-[#EFE9DC] dark:border-white/[0.08]">
                      Sum. {fmtNum(summary.orderQty)}
                    </td>
                    <td colSpan={2} className="px-3 py-2.5"></td>
                    <td className="px-3 py-2.5 text-right text-emerald-600 dark:text-emerald-400">
                      Sum. {fmtNum(summary.returnQty)}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      Sum. {fmtNum(summary.pendingQty)}
                    </td>
                    <td className="px-3 py-2.5"></td>
                  </tr>
                </tfoot>
              </table>
            )}
          </div>

          {/* Pagination */}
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
      {downloadMenuOpen && (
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
            onClick={() => setDownloadMenuOpen(false)}
            className="text-slate-400 hover:text-slate-900 dark:hover:text-white p-1 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </DashboardLayout>
  );
}
