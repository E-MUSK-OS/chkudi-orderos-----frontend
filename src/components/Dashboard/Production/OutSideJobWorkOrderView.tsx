"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Briefcase,
  Check,
  ClipboardList,
  Columns3,
  Filter,
  FilterX,
  RotateCcw,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import DateRangePicker from "@/components/ui/DateRangePicker";
import Pagination from "@/components/ui/Pagination";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import {
  outSideJobWorkOrderService,
  type OutSideJobWorkOrderRecord,
} from "./services/outSideJobWorkOrder.service";

const panel =
  "rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm";

const ALL_COLUMNS = [
  "orderNo",
  "lotSku",
  "date",
  "party",
  "orderQty",
  "receivedQty",
  "pendingQty",
  "status",
  "jwoDays",
  "source",
] as const;
type ColumnKey = (typeof ALL_COLUMNS)[number];

const COLUMN_LABELS: Record<ColumnKey, string> = {
  orderNo: "Order No.",
  lotSku: "Lot No. & Product SKU.",
  date: "Date.",
  party: "Party & Contact No.",
  orderQty: "Order Qty.",
  receivedQty: "Received Qty.",
  pendingQty: "Pending Qty.",
  status: "Status.",
  jwoDays: "JWO Days.",
  source: "Source.",
};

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

function fmtQty(n: number | undefined | null): string {
  return Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function calcDays(dateStr?: string | null): number {
  const ms = parseDateMs(dateStr);
  if (ms === null) return 0;
  return Math.max(0, Math.floor((Date.now() - ms) / (1000 * 60 * 60 * 24)));
}

function getStatusPillClass(raw?: string | null): string {
  const s = String(raw || "").trim().toLowerCase();
  if (s === "complete" || s === "completed") {
    return "border-emerald-500/35 bg-emerald-500/15 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/20 dark:text-emerald-300";
  }
  if (s === "partial") {
    return "border-[#E8C16D]/45 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]";
  }
  return "border-slate-300 bg-slate-100 text-slate-700 dark:border-white/[0.15] dark:bg-white/[0.08] dark:text-slate-200";
}

export default function OutSideJobWorkOrderView() {
  const [records, setRecords] = useState<OutSideJobWorkOrderRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [skuFilter, setSkuFilter] = useState("");
  const [lotFilter, setLotFilter] = useState("");
  const [partyFilter, setPartyFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [dateFrom, setDateFrom] = useState<Date | undefined>(undefined);
  const [dateTo, setDateTo] = useState<Date | undefined>(undefined);
  const [globalSearch, setGlobalSearch] = useState("");

  const [visibleCols, setVisibleCols] = useState<Record<ColumnKey, boolean>>({
    orderNo: true,
    lotSku: true,
    date: true,
    party: true,
    orderQty: true,
    receivedQty: true,
    pendingQty: true,
    status: true,
    jwoDays: true,
    source: true,
  });
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await outSideJobWorkOrderService.getAll();
        if (active) {
          setRecords(Array.isArray(data.orders) ? data.orders : []);
        }
      } catch (err) {
        if (active) {
          toast.error(
            err instanceof Error
              ? err.message
              : "Failed to load Job Work Orders"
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

  const filtered = useMemo(() => {
    const skuQ = skuFilter.trim().toLowerCase();
    const lotQ = lotFilter.trim().toLowerCase();
    const partyQ = partyFilter.trim().toLowerCase();
    const globalQ = globalSearch.trim().toLowerCase();
    const dFrom = dateFrom
      ? new Date(
          dateFrom.getFullYear(),
          dateFrom.getMonth(),
          dateFrom.getDate()
        ).getTime()
      : null;
    const dTo = dateTo
      ? new Date(
          dateTo.getFullYear(),
          dateTo.getMonth(),
          dateTo.getDate(),
          23,
          59,
          59,
          999
        ).getTime()
      : null;

    return records.filter((rec) => {
      if (skuQ && !(rec.productSku || "").toLowerCase().includes(skuQ)) {
        return false;
      }
      if (lotQ && !(rec.lotNo || "").toLowerCase().includes(lotQ)) {
        return false;
      }
      if (partyQ && !(rec.partyName || "").toLowerCase().includes(partyQ)) {
        return false;
      }
      if (
        statusFilter !== "All" &&
        (rec.status || "Pending").toLowerCase() !== statusFilter.toLowerCase()
      ) {
        return false;
      }
      if (dFrom !== null || dTo !== null) {
        const ms = parseDateMs(rec.orderDate);
        if (ms === null) return false;
        if (dFrom !== null && ms < dFrom) return false;
        if (dTo !== null && ms > dTo) return false;
      }
      if (globalQ) {
        const hay = [
          rec.orderNo,
          rec.lotNo,
          rec.productSku,
          rec.partyName,
          rec.partyMobile,
          rec.status,
          rec.source,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(globalQ)) return false;
      }
      return true;
    });
  }, [
    records,
    skuFilter,
    lotFilter,
    partyFilter,
    statusFilter,
    dateFrom,
    dateTo,
    globalSearch,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, safePage, pageSize]);

  const totals = useMemo(() => {
    return filtered.reduce(
      (acc, r) => {
        acc.orderQty += Number(r.orderQty || 0);
        acc.receivedQty += Number(r.receivedQty || 0);
        acc.pendingQty += Number(r.pendingQty || 0);
        return acc;
      },
      { orderQty: 0, receivedQty: 0, pendingQty: 0 }
    );
  }, [filtered]);

  const hasActiveFilters = Boolean(
    skuFilter.trim() ||
      lotFilter.trim() ||
      partyFilter.trim() ||
      statusFilter !== "All" ||
      dateFrom ||
      dateTo ||
      globalSearch.trim()
  );

  const handleReset = () => {
    setSkuFilter("");
    setLotFilter("");
    setPartyFilter("");
    setStatusFilter("All");
    setDateFrom(undefined);
    setDateTo(undefined);
    setGlobalSearch("");
    setPage(1);
  };

  const renderTextFilter = (value: string, onChange: (value: string) => void, placeholder: string, className: string) => (
    <label className={`relative block min-w-0 ${className}`}>
      <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF]" />
      <input value={value} onChange={(event) => { onChange(event.target.value); setPage(1); }} placeholder={placeholder} className="h-10 w-full min-w-0 rounded-full border border-[#E7E0D2] bg-[#FAF8F3] pl-8 pr-3 text-xs text-[#111827] outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#0B0F1A] dark:text-white" />
    </label>
  );

  const renderStatusFilter = (className: string) => (
    <div className={`min-w-0 ${className}`}>
      <ThemeSelectDropdown value={statusFilter} onChange={(value) => { setStatusFilter(value); setPage(1); }} options={[{ value: "All", label: "Status" }, { value: "Pending", label: "Pending" }, { value: "Partial", label: "Partial" }, { value: "Complete", label: "Complete" }]} usePortal className="w-full" buttonClassName="h-10 w-full justify-between rounded-full border-[#E7E0D2] bg-[#FAF8F3] px-3.5 text-xs dark:border-white/[0.1] dark:bg-[#0B0F1A]" />
    </div>
  );

  const renderDateFilter = (className: string) => (
    <div className={`min-w-0 ${className}`}>
      <DateRangePicker from={dateFrom} to={dateTo} placeholder="Select Date" onChange={({ from, to }) => { setDateFrom(from); setDateTo(to); setPage(1); }} onClear={() => { setDateFrom(undefined); setDateTo(undefined); setPage(1); }} triggerClassName="h-10 w-full min-w-0 sm:w-full sm:min-w-0 rounded-full border-[#E7E0D2] bg-[#FAF8F3] text-xs dark:border-white/[0.1] dark:bg-[#0B0F1A]" />
    </div>
  );

  const renderColumnsControl = (iconOnly = false) => (
    <div className="relative shrink-0">
      <button type="button" onClick={() => setColumnsOpen((open) => !open)} aria-label="Columns" title="Columns" className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-[#E7E0D2] bg-[#FAF8F3] text-xs font-medium text-[#111827] dark:border-white/[0.1] dark:bg-[#0B0F1A] dark:text-white ${iconOnly ? "w-10" : "px-3.5"}`}>
        <Columns3 className="h-3.5 w-3.5 shrink-0 text-[#B88728] dark:text-[#E8C16D]" />{!iconOnly && <span>Columns</span>}
      </button>
      {columnsOpen && <div className="absolute right-0 z-50 mt-1.5 w-52 rounded-2xl border border-[#E7E0D2] bg-white p-2 shadow-xl dark:border-white/[0.12] dark:bg-[#131B2E]">{ALL_COLUMNS.map((col) => <button key={col} type="button" onClick={() => setVisibleCols((prev) => ({ ...prev, [col]: !prev[col] }))} className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-[#111827] hover:bg-[#FAF7F0] dark:text-white dark:hover:bg-white/[0.06]"><span>{COLUMN_LABELS[col]}</span>{visibleCols[col] && <Check className="h-3.5 w-3.5 text-[#B88728] dark:text-[#E8C16D]" />}</button>)}</div>}
    </div>
  );

  return (
    <DashboardLayout title="Order [ Job Work ]">
      <div className="flex h-[calc(100dvh-140px)] min-h-0 flex-col gap-3 overflow-hidden">
        {/* Header */}
        <div
          className={`${panel} shrink-0 px-5 py-4 flex flex-wrap items-center justify-between gap-3`}
        >
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center shrink-0">
              <Briefcase className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-[#111827] dark:text-white">
                Order [ Job Work ]
              </h1>
              <p className="text-xs sm:text-sm text-[#6B7280] dark:text-[#9CA3AF]">
                Manage Job Work
              </p>
            </div>
          </div>
        </div>

        {/* Responsive Filter Bar */}
        <div className={`${panel} shrink-0 min-w-0 p-3 sm:p-3.5`}>
          <div className="lg:hidden space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <label className="relative order-1 w-full min-[375px]:flex-1 min-[375px]:w-auto">
                <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF]" />
                <input value={globalSearch} onChange={(event) => { setGlobalSearch(event.target.value); setPage(1); }} placeholder="Global search..." className="h-10 w-full rounded-full border border-[#E7E0D2] bg-[#FAF8F3] pl-8 pr-3 text-xs text-[#111827] outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#0B0F1A] dark:text-white" />
              </label>
              <button type="button" onClick={() => setFiltersOpen((open) => !open)} aria-expanded={filtersOpen} className="order-2 inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-[#E8C16D] bg-[#FFF9EC] px-3 text-xs font-semibold text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]"><Filter className="h-3.5 w-3.5" /><span>Filters</span></button>
              <div className="order-3">{renderColumnsControl(true)}</div>
              <button type="button" onClick={handleReset} aria-label="Reset filters" title="Reset filters" className="order-4 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-rose-500/35 bg-rose-500/10 text-rose-500"><RotateCcw className="h-3.5 w-3.5" /></button>
            </div>
            {filtersOpen && <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-2">
              {renderTextFilter(skuFilter, setSkuFilter, "Product SKU", "")}
              {renderTextFilter(lotFilter, setLotFilter, "Lot No", "")}
              {renderTextFilter(partyFilter, setPartyFilter, "Party", "")}
              {renderStatusFilter("")}
              {renderDateFilter("")}
              {hasActiveFilters && <button type="button" onClick={handleReset} className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-[#E7E0D2] bg-[#FAF8F3] px-3 text-xs text-[#6B7280] dark:border-white/[0.1] dark:bg-[#0B0F1A] dark:text-[#9CA3AF]"><FilterX className="h-3.5 w-3.5" /><span>Clear Filters</span></button>}
            </div>}
          </div>

          <div className="hidden lg:block 2xl:hidden">
            <div className="flex min-w-0 items-center gap-2">
              <span aria-hidden="true" className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]"><Filter className="h-4 w-4" /></span>
              {renderTextFilter(skuFilter, setSkuFilter, "Product SKU", "flex-1")}
              {renderTextFilter(lotFilter, setLotFilter, "Lot No", "flex-1")}
              {renderTextFilter(partyFilter, setPartyFilter, "Party", "flex-1")}
              {renderStatusFilter("flex-1")}
            </div>
            <div className="mt-2 flex min-w-0 items-center gap-2">
              {renderDateFilter("min-w-[160px] flex-1")}
              <label className="relative min-w-[150px] flex-[1.2]"><Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF]" /><input value={globalSearch} onChange={(event) => { setGlobalSearch(event.target.value); setPage(1); }} placeholder="Global search..." className="h-10 w-full rounded-full border border-[#E7E0D2] bg-[#FAF8F3] pl-8 pr-3 text-xs text-[#111827] outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#0B0F1A] dark:text-white" /></label>
              {renderColumnsControl()}
              <button type="button" onClick={handleReset} title="Reset filters" aria-label="Reset filters" className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-rose-500/35 bg-rose-500/10 text-rose-500"><RotateCcw className="h-3.5 w-3.5" /></button>
            </div>
          </div>

          <div className="hidden 2xl:flex min-w-0 items-center gap-2">
            <span aria-hidden="true" className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]"><Filter className="h-4 w-4" /></span>
            {renderTextFilter(skuFilter, setSkuFilter, "Product SKU", "flex-1")}
            {renderTextFilter(lotFilter, setLotFilter, "Lot No", "flex-1")}
            {renderTextFilter(partyFilter, setPartyFilter, "Party", "flex-1")}
            {renderStatusFilter("flex-1")}
            {renderDateFilter("flex-1")}
            <label className="relative min-w-0 flex-1"><Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF]" /><input value={globalSearch} onChange={(event) => { setGlobalSearch(event.target.value); setPage(1); }} placeholder="Global search..." className="h-10 w-full rounded-full border border-[#E7E0D2] bg-[#FAF8F3] pl-8 pr-3 text-xs text-[#111827] outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#0B0F1A] dark:text-white" /></label>
            {renderColumnsControl()}
            <button type="button" onClick={handleReset} aria-label="Reset filters" title="Reset filters" className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-rose-500/35 bg-rose-500/10 text-rose-500"><RotateCcw className="h-3.5 w-3.5" /></button>
          </div>
        </div>

        {/* Table Card */}
        <div className={`${panel} flex min-h-0 flex-1 flex-col overflow-hidden`}>
          <div className="min-h-0 flex-1 overflow-auto rounded-t-2xl sm:rounded-t-3xl">
            <table className="w-full min-w-[1160px] text-sm border-collapse">
              <thead className="sticky top-0 z-10">
                <tr className="bg-[#FEFAEE] dark:bg-[#080B11] text-xs lg:text-sm font-bold uppercase tracking-wider text-[#6A4D1D] dark:text-[#E8C16D] border-b border-[#F5E6BE] dark:border-white/[0.08]">
                  <th className="px-3 py-3 text-center font-bold w-12">
                    No.
                  </th>
                  {visibleCols.orderNo && (
                    <th className="px-3 py-3 text-left font-bold">
                      Order No.
                    </th>
                  )}
                  {visibleCols.lotSku && (
                    <th className="px-3 py-3 text-left font-bold">
                      Lot No. &amp; Product SKU.
                    </th>
                  )}
                  {visibleCols.date && (
                    <th className="px-3 py-3 text-left font-bold">Date.</th>
                  )}
                  {visibleCols.party && (
                    <th className="px-3 py-3 text-left font-bold">
                      Party &amp; Contact No.
                    </th>
                  )}
                  {visibleCols.orderQty && (
                    <th className="px-3 py-3 text-right font-bold">
                      Order Qty.
                    </th>
                  )}
                  {visibleCols.receivedQty && (
                    <th className="px-3 py-3 text-right font-bold">
                      Received Qty.
                    </th>
                  )}
                  {visibleCols.pendingQty && (
                    <th className="px-3 py-3 text-right font-bold">
                      Pending Qty.
                    </th>
                  )}
                  {visibleCols.status && (
                    <th className="px-3 py-3 text-center font-bold">
                      Status.
                    </th>
                  )}
                  {visibleCols.jwoDays && (
                    <th className="px-3 py-3 text-center font-bold">
                      JWO Days.
                    </th>
                  )}
                  {visibleCols.source && (
                    <th className="px-3 py-3 text-left font-bold">Source.</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06]">
                {loading ? (
                  <tr>
                    <td
                      colSpan={11}
                      className="px-4 py-16 text-center text-[#6B7280] dark:text-[#9CA3AF]"
                    >
                      Loading Job Work Orders...
                    </td>
                  </tr>
                ) : paged.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="px-4 py-16 text-center">
                      <div className="flex flex-col items-center justify-center gap-2.5">
                        <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/35 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center">
                          <ClipboardList className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF]">
                          No data available
                        </span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  paged.map((rec, idx) => {
                    const rowNo = (safePage - 1) * pageSize + idx + 1;
                    return (
                      <tr
                        key={rec.id}
                        className="hover:bg-[#FAF7F0]/60 dark:hover:bg-white/[0.02] transition-colors"
                      >
                        <td className="px-3 py-2.5 text-center text-[#6B7280] dark:text-[#9CA3AF] font-medium">
                          {rowNo}
                        </td>
                        {visibleCols.orderNo && (
                          <td className="px-3 py-2.5 font-semibold text-[#111827] dark:text-white whitespace-nowrap">
                            {rec.orderNo}
                          </td>
                        )}
                        {visibleCols.lotSku && (
                          <td className="px-3 py-2.5">
                            <div className="font-semibold text-[#111827] dark:text-white">
                              {rec.productSku || "-"}
                            </div>
                            <div className="text-[10px] text-[#6B7280] dark:text-[#9CA3AF]">
                              {rec.lotNo || "-"}
                            </div>
                          </td>
                        )}
                        {visibleCols.date && (
                          <td className="px-3 py-2.5 text-[#374151] dark:text-[#D1D5DB] whitespace-nowrap">
                            {fmtDate(rec.orderDate)}
                          </td>
                        )}
                        {visibleCols.party && (
                          <td className="px-3 py-2.5">
                            <div className="font-medium text-[#111827] dark:text-white">
                              {rec.partyName || "-"}
                            </div>
                            {rec.partyMobile && (
                              <div className="text-[10px] text-[#6B7280] dark:text-[#9CA3AF]">
                                {rec.partyMobile}
                              </div>
                            )}
                          </td>
                        )}
                        {visibleCols.orderQty && (
                          <td className="px-3 py-2.5 text-right font-semibold text-[#111827] dark:text-white whitespace-nowrap">
                            {fmtQty(rec.orderQty)}
                          </td>
                        )}
                        {visibleCols.receivedQty && (
                          <td className="px-3 py-2.5 text-right font-medium text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                            {fmtQty(rec.receivedQty)}
                          </td>
                        )}
                        {visibleCols.pendingQty && (
                          <td className="px-3 py-2.5 text-right font-semibold text-[#111827] dark:text-white whitespace-nowrap">
                            {fmtQty(rec.pendingQty)}
                          </td>
                        )}
                        {visibleCols.status && (
                          <td className="px-3 py-2.5 text-center">
                            <span
                              className={`inline-flex items-center justify-center rounded-md border px-2.5 py-0.5 text-[11px] font-semibold ${getStatusPillClass(
                                rec.status
                              )}`}
                            >
                              {rec.status || "Pending"}
                            </span>
                          </td>
                        )}
                        {visibleCols.jwoDays && (
                          <td className="px-3 py-2.5 text-center font-semibold text-[#374151] dark:text-[#D1D5DB]">
                            {calcDays(rec.orderDate)}
                          </td>
                        )}
                        {visibleCols.source && (
                          <td className="px-3 py-2.5 text-[#374151] dark:text-[#D1D5DB] whitespace-nowrap">
                            {rec.source || "Out Side"}
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
              <tfoot className="sticky bottom-0 z-10">
                <tr className="bg-[#FAF7F0] dark:bg-[#080B11] border-t border-[#E7E0D2] dark:border-white/[0.08] font-bold text-[#111827] dark:text-white">
                  <td className="px-3 py-2.5 text-left" colSpan={2}>
                    Total. {filtered.length}
                  </td>
                  {visibleCols.lotSku && <td />}
                  {visibleCols.date && <td />}
                  {visibleCols.party && <td />}
                  {visibleCols.orderQty && (
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      <span className="text-[10px] text-[#6B7280] dark:text-[#9CA3AF] font-semibold mr-1">
                        Sum.
                      </span>
                      {fmtQty(totals.orderQty)}
                    </td>
                  )}
                  {visibleCols.receivedQty && (
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      <span className="text-[10px] text-[#6B7280] dark:text-[#9CA3AF] font-semibold mr-1">
                        Sum.
                      </span>
                      {fmtQty(totals.receivedQty)}
                    </td>
                  )}
                  {visibleCols.pendingQty && (
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      <span className="text-[10px] text-[#6B7280] dark:text-[#9CA3AF] font-semibold mr-1">
                        Sum.
                      </span>
                      {fmtQty(totals.pendingQty)}
                    </td>
                  )}
                  {visibleCols.status && <td />}
                  {visibleCols.jwoDays && <td />}
                  {visibleCols.source && <td />}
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
    </DashboardLayout>
  );
}
