"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import type { MouseEvent as ReactMouseEvent } from "react";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import {
  Check,
  ClipboardCheck,
  ClipboardList,
  Columns3,
  Ellipsis,
  Eye,
  FileText,
  Filter,
  Pencil,
  Plus,
  Receipt,
  RotateCcw,
  RotateCw,
  Search,
  X,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import DateRangePicker from "@/components/ui/DateRangePicker";
import Pagination from "@/components/ui/Pagination";
import {
  millProcessReturnService,
  type MillProcessReturnRecord,
} from "./services/millProcessReturn.service";

const panel =
  "rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm";

const ALL_COLUMNS = [
  "mprNo",
  "designSku",
  "returnQty",
  "shortQty",
  "mpoNo",
  "stnNo",
  "partyChallanNo",
  "preparedBy",
  "status",
] as const;
type ColumnKey = (typeof ALL_COLUMNS)[number];

const COLUMN_LABELS: Record<ColumnKey, string> = {
  mprNo: "MPR No.",
  designSku: "Design SKU.",
  returnQty: "Return Qty.",
  shortQty: "Short Qty.",
  mpoNo: "MPO No.",
  stnNo: "STN No.",
  partyChallanNo: "Party Challan No.",
  preparedBy: "Prepared By.",
  status: "Status.",
};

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

function renderBullets(values: string[]) {
  if (values.length === 0) return "-";
  return (
    <div className="flex flex-col gap-0.5">
      {values.map((v, i) => (
        <span key={`${v}-${i}`} className="inline-flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-[#E8C16D] shrink-0" />
          <span className="truncate">{v}</span>
        </span>
      ))}
    </div>
  );
}

export default function MillProcessReturnView() {
  const router = useRouter();
  const [records, setRecords] = useState<MillProcessReturnRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [skuFilter, setSkuFilter] = useState("");
  const [partyFilter, setPartyFilter] = useState("");
  const [challanFilter, setChallanFilter] = useState("");
  const [dateRange, setDateRange] = useState<{
    start: Date | null;
    end: Date | null;
  }>({ start: null, end: null });
  const [search, setSearch] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [visible, setVisible] = useState<Record<ColumnKey, boolean>>({
    mprNo: true,
    designSku: true,
    returnQty: true,
    shortQty: true,
    mpoNo: true,
    stnNo: true,
    partyChallanNo: true,
    preparedBy: true,
    status: true,
  });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [openActionId, setOpenActionId] = useState<string | null>(null);
  const [actionMenuPos, setActionMenuPos] = useState({ top: 0, left: 0 });
  const [invoicesModalRecord, setInvoicesModalRecord] =
    useState<MillProcessReturnRecord | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await millProcessReturnService.getAll();
      setRecords(Array.isArray(data.records) ? data.records : []);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to load Mill Process Returns."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Load records on mount.
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (!openActionId) return;
    const onOutside = (event: MouseEvent) => {
      if (
        !(event.target instanceof Element) ||
        !event.target.closest("[data-mpr-actions]")
      ) {
        setOpenActionId(null);
      }
    };
    const onClose = () => setOpenActionId(null);
    document.addEventListener("mousedown", onOutside);
    window.addEventListener("scroll", onClose, true);
    window.addEventListener("resize", onClose);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      window.removeEventListener("scroll", onClose, true);
      window.removeEventListener("resize", onClose);
    };
  }, [openActionId]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const sf = skuFilter.trim().toLowerCase();
    const pf = partyFilter.trim().toLowerCase();
    const cf = challanFilter.trim().toLowerCase();
    const startMs = dateRange.start
      ? new Date(dateRange.start).setHours(0, 0, 0, 0)
      : null;
    const endMs = dateRange.end
      ? new Date(dateRange.end).setHours(23, 59, 59, 999)
      : null;

    return records.filter((r) => {
      const skus = (r.items || []).map((i) => i.designMaterial).join(" ").toLowerCase();
      if (sf && !skus.includes(sf)) return false;
      if (pf && !String(r.partyName || "").toLowerCase().includes(pf)) return false;
      if (cf && !String(r.partyChallanNo || "").toLowerCase().includes(cf)) return false;
      if (startMs !== null || endMs !== null) {
        const ms = new Date(r.returnDate).getTime();
        if (Number.isNaN(ms)) return false;
        if (startMs !== null && ms < startMs) return false;
        if (endMs !== null && ms > endMs) return false;
      }
      if (q) {
        const hay = `${r.mprNo} ${skus} ${r.partyName} ${r.mpoNos} ${r.stnNos} ${r.partyChallanNo} ${r.preparedBy}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [records, skuFilter, partyFilter, challanFilter, dateRange, search]);

  const totals = useMemo(
    () =>
      filtered.reduce(
        (acc, r) => ({
          returnQty: acc.returnQty + Number(r.returnQty || 0),
          shortQty: acc.shortQty + Number(r.shortQty || 0),
        }),
        { returnQty: 0, shortQty: 0 }
      ),
    [filtered]
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = useMemo(
    () => filtered.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filtered, safePage, pageSize]
  );

  const allSelected =
    paginated.length > 0 && paginated.every((r) => selectedIds.includes(r.id));

  const toggleAll = () => {
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !paginated.some((r) => r.id === id)));
    } else {
      setSelectedIds((prev) =>
        Array.from(new Set([...prev, ...paginated.map((r) => r.id)]))
      );
    }
  };

  const handleReset = () => {
    setSkuFilter("");
    setPartyFilter("");
    setChallanFilter("");
    setDateRange({ start: null, end: null });
    setSearch("");
    setPage(1);
    void loadData();
  };

  const openMenu = (e: ReactMouseEvent<HTMLButtonElement>, id: string) => {
    e.stopPropagation();
    if (openActionId === id) {
      setOpenActionId(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const menuWidth = 205;
    const menuHeight = 168;
    const left = Math.max(12, Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 12));
    const top =
      rect.bottom + menuHeight > window.innerHeight - 12
        ? Math.max(12, rect.top - menuHeight - 6)
        : rect.bottom + 6;
    setActionMenuPos({ top, left });
    setOpenActionId(id);
  };

  const activeMenuRecord = useMemo(
    () => records.find((r) => r.id === openActionId) || null,
    [records, openActionId]
  );

  const visibleCount = useMemo(
    () => ALL_COLUMNS.filter((c) => visible[c]).length + 3,
    [visible]
  );

  return (
    <DashboardLayout title="Return [ Mill Process ]">
      <div className="flex flex-col gap-4 h-[calc(100dvh-140px)] min-h-[480px]">
        {/* Header */}
        <div
          className={`${panel} shrink-0 px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3`}
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center shrink-0">
              <RotateCw className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-tight">
                Return [ Mill Process ]
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Manage Mill Process Return
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              router.push("/dashboard/production/out-side/mill-process/return/create")
            }
            className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-xl bg-[#F4D37C] hover:bg-[#e9c461] text-[#111827] text-xs font-semibold shadow-sm transition cursor-pointer self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            Create
          </button>
        </div>

        {/* Filter Bar */}
        <div className={`${panel} shrink-0 px-3 sm:px-4 py-3 flex flex-wrap items-center justify-between gap-2.5 sm:flex-col sm:items-stretch xl:flex-row xl:items-center`}>
            <div className="flex sm:hidden w-full flex-wrap items-center gap-2">
              <div className="relative order-1 basis-full w-full min-w-0">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                  placeholder="Global search.."
                  className="h-10 pl-9 pr-3.5 w-full rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F4D37C]/40"
                />
              </div>
              <button
                type="button"
                onClick={() => setFiltersOpen((open) => !open)}
                aria-expanded={filtersOpen}
                aria-label="Toggle filters"
                className={`order-2 h-10 shrink-0 rounded-full border flex items-center justify-center gap-1.5 px-3 min-[375px]:w-10 min-[375px]:px-0 transition cursor-pointer ${filtersOpen ? "border-[#E8C16D] bg-[#1A160E] text-[#E8C16D]" : "border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-[#E8C16D]"}`}
              >
                <Filter className="w-4 h-4" />
                <span className="text-xs font-semibold min-[375px]:hidden">Filters</span>
              </button>
              <div className="relative order-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setColumnsOpen((open) => !open)}
                  aria-label="Toggle columns"
                  className="h-10 w-10 min-[375px]:w-auto min-[375px]:px-3 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-1.5 hover:bg-[#FFF3D6] dark:hover:bg-[#262014] transition cursor-pointer"
                ><Columns3 className="w-3.5 h-3.5 text-[#E8C16D]" /><span className="hidden min-[375px]:inline">Columns</span></button>
                {columnsOpen && (
                  <div className="absolute left-0 mt-2 w-48 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#111827] shadow-xl p-2 z-30">
                    {ALL_COLUMNS.map((col) => (
                      <button key={col} type="button" onClick={() => setVisible((prev) => ({ ...prev, [col]: !prev[col] }))} className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer">
                        <span>{COLUMN_LABELS[col]}</span>{visible[col] && <Check className="w-3.5 h-3.5 text-[#E8C16D]" />}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <button type="button" onClick={handleReset} title="Reset filters & refresh" aria-label="Reset filters and refresh" className="order-4 w-10 h-10 shrink-0 rounded-full border border-rose-500/40 bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 flex items-center justify-center transition cursor-pointer">
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className={`${filtersOpen ? "grid" : "hidden"} grid-cols-2 sm:grid sm:grid-cols-[40px_repeat(2,minmax(0,1fr))] xl:flex xl:flex-wrap items-center gap-2.5 w-full sm:min-w-0 xl:w-auto xl:flex-1`}>
              <span className="w-10 h-10 shrink-0 rounded-full border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center col-start-1 row-start-1">
                <Filter className="w-4 h-4" />
              </span>

              <div className="relative w-full min-w-0 col-start-2 row-start-1 sm:col-start-2 sm:row-start-1 xl:w-auto xl:flex-1 xl:min-w-[120px]">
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

              <div className="relative w-full min-w-0 col-start-1 row-start-2 sm:col-start-3 sm:row-start-1 xl:w-auto xl:flex-1 xl:min-w-[110px]">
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

              <div className="relative w-full min-w-0 col-start-2 row-start-2 sm:col-start-1 sm:col-span-2 sm:row-start-2 xl:w-auto xl:flex-1 xl:min-w-[135px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={challanFilter}
                  onChange={(e) => {
                    setChallanFilter(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Party Challan No"
                  className="h-11 pl-9 pr-3.5 w-full rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F4D37C]/40"
                />
              </div>

              <div className="w-full min-w-0 col-start-1 col-span-2 row-start-3 sm:col-start-3 sm:col-span-1 sm:row-start-2 sm:min-w-0 xl:w-auto xl:flex-1 xl:min-w-[160px]">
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
            </div>

            <div className="hidden sm:flex sm:w-full xl:w-auto flex-wrap items-center justify-end gap-2.5 shrink-0">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Global search.."
                  className="h-11 pl-9 pr-3.5 w-44 sm:w-52 xl:w-40 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F4D37C]/40"
                />
              </div>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setColumnsOpen((o) => !o)}
                  className="h-11 px-4 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 hover:bg-[#FFF3D6] dark:hover:bg-[#262014] transition cursor-pointer"
                >
                  <Columns3 className="w-3.5 h-3.5 text-[#E8C16D]" />
                  Columns
                </button>
                {columnsOpen && (
                  <div className="absolute right-0 mt-2 w-48 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#111827] shadow-xl p-2 z-30">
                    {ALL_COLUMNS.map((col) => (
                      <button
                        key={col}
                        type="button"
                        onClick={() =>
                          setVisible((prev) => ({ ...prev, [col]: !prev[col] }))
                        }
                        className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
                      >
                        <span>{COLUMN_LABELS[col]}</span>
                        {visible[col] && (
                          <Check className="w-3.5 h-3.5 text-[#E8C16D]" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleReset}
                title="Reset filters & refresh"
                className="w-11 h-11 rounded-full border border-rose-500/40 bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 flex items-center justify-center transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
        </div>

        {/* Table Card */}
        <div className={`${panel} flex-1 min-h-0 flex flex-col overflow-hidden`}>
          <div className="flex-1 min-h-0 overflow-auto">
            <table className="w-full min-w-[1440px] text-sm border-collapse">
              <thead>
                <tr className="bg-[#FAF7F0] dark:bg-[#080B11] border-b border-[#E7E0D2] dark:border-white/[0.08] text-xs sm:text-sm font-bold text-[#B88728] dark:text-[#E8C16D] whitespace-nowrap">
                  <th className="py-3 px-3 text-left w-10">No.</th>
                  <th className="py-3 px-2 text-center w-9">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={toggleAll}
                      className="rounded border-slate-300 dark:border-white/20 accent-[#E8C16D]"
                    />
                  </th>
                  {visible.mprNo && <th className="py-3 px-3 text-left">MPR No.</th>}
                  {visible.designSku && <th className="py-3 px-3 text-left">Design SKU.</th>}
                  {visible.returnQty && <th className="py-3 px-3 text-right">Return Qty.</th>}
                  {visible.shortQty && <th className="py-3 px-3 text-right">Short Qty.</th>}
                  {visible.mpoNo && <th className="py-3 px-3 text-left">MPO No.</th>}
                  {visible.stnNo && <th className="py-3 px-3 text-left">STN No.</th>}
                  {visible.partyChallanNo && (
                    <th className="py-3 px-3 text-left">Party Challan No.</th>
                  )}
                  {visible.preparedBy && <th className="py-3 px-3 text-left">Prepared By.</th>}
                  {visible.status && <th className="py-3 px-3 text-center w-20">Status.</th>}
                  <th className="py-3 px-3 text-center w-16">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEAE0] dark:divide-white/[0.05]">
                {loading ? (
                  <tr>
                    <td colSpan={visibleCount} className="py-16 text-center text-slate-500">
                      Loading records...
                    </td>
                  </tr>
                ) : paginated.length === 0 ? (
                  <tr>
                    <td colSpan={visibleCount} className="py-20 text-center">
                      <div className="flex flex-col items-center gap-2 text-slate-500 dark:text-slate-400">
                        <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center">
                          <ClipboardList className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-medium">
                          No Mill Process Returns found
                        </span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  paginated.map((row, idx) => (
                    <tr
                      key={row.id}
                      className="hover:bg-[#FAF8F3]/70 dark:hover:bg-white/[0.03] transition"
                    >
                      <td className="py-3 px-3 text-slate-500">
                        {(safePage - 1) * pageSize + idx + 1}
                      </td>
                      <td className="py-3 px-2 text-center">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(row.id)}
                          onChange={() =>
                            setSelectedIds((prev) =>
                              prev.includes(row.id)
                                ? prev.filter((id) => id !== row.id)
                                : [...prev, row.id]
                            )
                          }
                          className="rounded border-slate-300 dark:border-white/20 accent-[#E8C16D]"
                        />
                      </td>
                      {visible.mprNo && (
                        <td className="py-3 px-3 whitespace-nowrap">
                          <div className="font-bold text-slate-900 dark:text-white">
                            {row.mprNo}
                          </div>
                          <div className="text-xs font-medium text-slate-600 dark:text-slate-300 mt-0.5">
                            {fmtDate(row.returnDate)}
                          </div>
                        </td>
                      )}
                      {visible.designSku && (
                        <td className="py-3 px-3">
                          {renderBullets(
                            (row.items || []).map((i) => i.designMaterial).filter(Boolean)
                          )}
                          <div className="text-xs font-medium text-slate-600 dark:text-slate-300 mt-0.5">
                            Party. {row.partyName || "-"}
                          </div>
                        </td>
                      )}
                      {visible.returnQty && (
                        <td className="py-3 px-3 text-right font-bold tabular-nums">
                          {fmtQty(row.returnQty)}
                        </td>
                      )}
                      {visible.shortQty && (
                        <td className="py-3 px-3 text-right font-bold tabular-nums text-rose-500">
                          {fmtQty(row.shortQty)}
                        </td>
                      )}
                      {visible.mpoNo && (
                        <td className="py-3 px-3 whitespace-nowrap">
                          {renderBullets(
                            String(row.mpoNos || "")
                              .split(",")
                              .map((s) => s.trim())
                              .filter(Boolean)
                          )}
                        </td>
                      )}
                      {visible.stnNo && (
                        <td className="py-3 px-3 whitespace-nowrap">
                          {renderBullets(
                            String(row.stnNos || "")
                              .split(",")
                              .map((s) => s.trim())
                              .filter(Boolean)
                          )}
                        </td>
                      )}
                      {visible.partyChallanNo && (
                        <td className="py-3 px-3 whitespace-nowrap">
                          {row.partyChallanNo || "-"}
                        </td>
                      )}
                      {visible.preparedBy && (
                        <td className="py-3 px-3 whitespace-nowrap">
                          {row.preparedBy || "-"}
                        </td>
                      )}
                      {visible.status && (
                        <td className="py-3 px-3 text-center">
                          <span
                            title={row.status || "Pending"}
                            className={`inline-flex items-center justify-center w-7 h-7 rounded-lg border ${
                              String(row.status || "").toLowerCase() === "complete"
                                ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
                                : "border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]"
                            }`}
                          >
                            <ClipboardCheck className="w-3.5 h-3.5" />
                          </span>
                        </td>
                      )}
                      <td className="py-3 px-3 text-center">
                        <button
                          type="button"
                          data-mpr-actions
                          onClick={(e) => openMenu(e, row.id)}
                          className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200 dark:hover:bg-white/[0.12] inline-flex items-center justify-center text-slate-600 dark:text-slate-300 transition cursor-pointer"
                        >
                          <Ellipsis className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot className="sticky bottom-0 z-10">
                <tr className="bg-[#FAF7F0] dark:bg-[#080B11] border-t border-[#E7E0D2] dark:border-white/[0.08] font-bold text-slate-900 dark:text-white">
                  <td
                    colSpan={2 + (visible.mprNo ? 1 : 0) + (visible.designSku ? 1 : 0)}
                    className="py-2.5 px-3"
                  >
                    Total. {filtered.length}
                  </td>
                  {visible.returnQty && (
                    <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                      <span className="text-[10px] font-semibold text-slate-500 mr-1">
                        Sum.
                      </span>
                      {fmtQty(totals.returnQty)}
                    </td>
                  )}
                  {visible.shortQty && (
                    <td className="py-2.5 px-3 text-right tabular-nums text-rose-500 whitespace-nowrap">
                      <span className="text-[10px] font-semibold text-slate-500 mr-1">
                        Sum.
                      </span>
                      {fmtQty(totals.shortQty)}
                    </td>
                  )}
                  {visible.mpoNo && <td />}
                  {visible.stnNo && <td />}
                  {visible.partyChallanNo && <td />}
                  {visible.preparedBy && <td />}
                  {visible.status && <td />}
                  <td />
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

      {/* Portal Action Menu */}
      {openActionId &&
        activeMenuRecord &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            data-mpr-actions
            style={{ top: actionMenuPos.top, left: actionMenuPos.left }}
            className="fixed z-[9999] w-[205px] rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#111827] shadow-2xl p-1.5"
          >
            <button
              type="button"
              onClick={() => {
                const id = activeMenuRecord.id;
                setOpenActionId(null);
                router.push(
                  `/dashboard/production/out-side/mill-process/return/create?edit=${encodeURIComponent(
                    id
                  )}`
                );
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5 text-slate-400" />
              Edit
            </button>
            <button
              type="button"
              onClick={() => {
                const id = activeMenuRecord.id;
                setOpenActionId(null);
                router.push(
                  `/dashboard/production/out-side/mill-process/return/view/${encodeURIComponent(
                    id
                  )}`
                );
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-slate-400" />
              View
            </button>
            <div className="my-1 border-t border-[#EFEAE0] dark:border-white/[0.08]" />
            <button
              type="button"
              onClick={() => {
                const target = activeMenuRecord;
                setOpenActionId(null);
                setInvoicesModalRecord(target);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-slate-400" />
              View Invoices
            </button>
            <div className="my-1 border-t border-[#EFEAE0] dark:border-white/[0.08]" />
            <button
              type="button"
              onClick={() => {
                const id = activeMenuRecord.id;
                setOpenActionId(null);
                router.push(
                  `/dashboard/production/out-side/mill-process/invoice/create?generateFrom=${encodeURIComponent(
                    id
                  )}`
                );
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer whitespace-nowrap"
            >
              <Receipt className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              Generate Second Invoice
            </button>
          </div>,
          document.body
        )}

      {/* Invoices Modal */}
      {invoicesModalRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-2xl rounded-3xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] shadow-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Invoices
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Invoices generated for Return (Challan){" "}
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    {invoicesModalRecord.mprNo}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInvoicesModalRecord(null)}
                aria-label="Close invoices modal"
                className="w-8 h-8 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] overflow-hidden">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-[#FAF8F3] dark:bg-[#0B0F1A] border-b border-[#E7E0D2] dark:border-white/[0.08] text-[11px] font-bold text-slate-700 dark:text-slate-200">
                    <th className="py-2.5 px-4 text-left">Party Name / Invoice No.</th>
                    <th className="py-2.5 px-4 text-center w-20">Edit</th>
                    <th className="py-2.5 px-4 text-center w-20">View</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEAE0] dark:divide-white/[0.05]">
                  {!invoicesModalRecord.invoices ||
                  invoicesModalRecord.invoices.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="py-10 text-center text-slate-500">
                        No invoices generated for this return yet.
                      </td>
                    </tr>
                  ) : (
                    invoicesModalRecord.invoices.map((inv) => (
                      <tr key={inv.id}>
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900 dark:text-white uppercase">
                            {inv.partyName || invoicesModalRecord.partyName}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {inv.invoiceNo}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => {
                              setInvoicesModalRecord(null);
                              router.push(
                                `/dashboard/production/out-side/mill-process/invoice/create?edit=${encodeURIComponent(
                                  inv.id
                                )}`
                              );
                            }}
                            title="Edit Invoice"
                            className="w-8 h-8 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] inline-flex items-center justify-center cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        </td>
                        <td className="py-3 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => {
                              setInvoicesModalRecord(null);
                              router.push(
                                `/dashboard/production/out-side/mill-process/invoice/view/${encodeURIComponent(
                                  inv.id
                                )}`
                              );
                            }}
                            title="View Invoice"
                            className="w-8 h-8 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] inline-flex items-center justify-center cursor-pointer"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setInvoicesModalRecord(null)}
                className="h-9 px-4 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.08] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
