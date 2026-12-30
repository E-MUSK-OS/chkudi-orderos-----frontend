"use client";

import React, { useEffect, useMemo, useState } from "react";
import type { MouseEvent as ReactMouseEvent } from "react";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import {
  Check,
  Columns3,
  Download,
  Ellipsis,
  Eye,
  File,
  FileCheck2,
  Filter,
  Pencil,
  Plus,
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
  preJobWorkReturnService,
  type PreJobWorkReturnRecord,
} from "./services/preJobWorkReturn.service";

const panel =
  "rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm";

const ALL_COLUMNS = [
  "pjwrNo",
  "date",
  "designSku",
  "returnQty",
  "shortQty",
  "partyName",
  "pjwoNo",
  "partyChallanNo",
  "preparedBy",
  "status",
] as const;
type ColumnKey = (typeof ALL_COLUMNS)[number];

const COLUMN_LABELS: Record<ColumnKey, string> = {
  pjwrNo: "PJWR No.",
  date: "Date.",
  designSku: "Design SKU.",
  returnQty: "Return Qty.",
  shortQty: "Short Qty.",
  partyName: "Party Name.",
  pjwoNo: "PJWO No.",
  partyChallanNo: "Party Challan No.",
  preparedBy: "Prepared By.",
  status: "Status",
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

export default function PreJobWorkReturnView() {
  const router = useRouter();
  const [records, setRecords] = useState<PreJobWorkReturnRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [designSkuFilter, setDesignSkuFilter] = useState("");
  const [partyFilter, setPartyFilter] = useState("");
  const [challanFilter, setChallanFilter] = useState("");
  const [dateFrom, setDateFrom] = useState<Date | undefined>(undefined);
  const [dateTo, setDateTo] = useState<Date | undefined>(undefined);
  const [globalSearch, setGlobalSearch] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [laptopFiltersOpen, setLaptopFiltersOpen] = useState(true);

  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});

  const [visibleCols, setVisibleCols] = useState<Record<ColumnKey, boolean>>({
    pjwrNo: true,
    date: true,
    designSku: true,
    returnQty: true,
    shortQty: true,
    partyName: true,
    pjwoNo: true,
    partyChallanNo: true,
    preparedBy: true,
    status: true,
  });
  const [columnsOpen, setColumnsOpen] = useState(false);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const [menuState, setMenuState] = useState<{
    id: string;
    top: number;
    left: number;
  } | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await preJobWorkReturnService.getAll();
        if (active) {
          setRecords(Array.isArray(data.returns) ? data.returns : []);
        }
      } catch (err) {
        if (active) {
          toast.error(
            err instanceof Error
              ? err.message
              : "Failed to load Pre Job Work Returns"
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

  useEffect(() => {
    if (!menuState) return;
    const close = () => setMenuState(null);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    window.addEventListener("click", close);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
      window.removeEventListener("click", close);
    };
  }, [menuState]);

  const filtered = useMemo(() => {
    const skuQ = designSkuFilter.trim().toLowerCase();
    const partyQ = partyFilter.trim().toLowerCase();
    const challanQ = challanFilter.trim().toLowerCase();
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
      const skus = (rec.items || [])
        .map((i) => i.designMaterial)
        .filter(Boolean);
      const pjwoList = (rec.items || []).map((i) => i.pjwoNo).filter(Boolean);

      if (skuQ && !skus.some((s) => s.toLowerCase().includes(skuQ))) {
        return false;
      }
      if (partyQ && !(rec.partyName || "").toLowerCase().includes(partyQ)) {
        return false;
      }
      if (
        challanQ &&
        !(rec.partyChallanNo || "").toLowerCase().includes(challanQ)
      ) {
        return false;
      }
      if (dFrom !== null || dTo !== null) {
        const ms = parseDateMs(rec.returnDate);
        if (ms === null) return false;
        if (dFrom !== null && ms < dFrom) return false;
        if (dTo !== null && ms > dTo) return false;
      }
      if (globalQ) {
        const hay = [
          rec.pjwrNo,
          rec.partyName,
          rec.partyChallanNo,
          rec.preparedBy,
          rec.status,
          ...skus,
          ...pjwoList,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(globalQ)) return false;
      }
      return true;
    });
  }, [
    records,
    designSkuFilter,
    partyFilter,
    challanFilter,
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
        acc.returnQty += Number(r.totalReturnQty || 0);
        acc.shortQty += Number(r.totalShortQty || 0);
        return acc;
      },
      { returnQty: 0, shortQty: 0 }
    );
  }, [filtered]);

  const allPageSelected =
    paged.length > 0 && paged.every((r) => selectedIds[r.id]);

  const toggleAllOnPage = () => {
    setSelectedIds((prev) => {
      const next = { ...prev };
      const targetVal = !allPageSelected;
      for (const r of paged) {
        next[r.id] = targetVal;
      }
      return next;
    });
  };

  const handleReset = () => {
    setDesignSkuFilter("");
    setPartyFilter("");
    setChallanFilter("");
    setDateFrom(undefined);
    setDateTo(undefined);
    setGlobalSearch("");
    setPage(1);
  };

  const handleOpenMenu = (
    e: ReactMouseEvent<HTMLButtonElement>,
    id: string
  ) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    setMenuState((prev) =>
      prev?.id === id
        ? null
        : {
            id,
            top: rect.bottom + 6,
            left: Math.min(
              window.innerWidth - 170,
              Math.max(12, rect.right - 150)
            ),
          }
    );
  };

  const selectedList = useMemo(
    () => Object.keys(selectedIds).filter((id) => selectedIds[id]),
    [selectedIds]
  );

  const handleQualityCheck = async () => {
    if (selectedList.length === 0) return;
    try {
      for (const id of selectedList) {
        const rec = records.find((r) => r.id === id);
        if (!rec) continue;
        await preJobWorkReturnService.update(id, {
          ...rec,
          status: "Quality Checked",
        });
      }
      setRecords((prev) =>
        prev.map((r) =>
          selectedIds[r.id] ? { ...r, status: "Quality Checked" } : r
        )
      );
      setSelectedIds({});
      toast.success(
        `Quality Check completed for ${selectedList.length} return(s).`
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update Quality Check."
      );
    }
  };

  const activeMenuRecord = menuState
    ? records.find((r) => r.id === menuState.id) || null
    : null;

  return (
    <DashboardLayout title="Return [ Pre Job Work ]">
      <div className="space-y-4">
        {/* Header */}
        <div
          className={`${panel} px-5 py-4 flex flex-wrap items-center justify-between gap-3`}
        >
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center shrink-0">
              <RotateCw className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-[#111827] dark:text-white">
                Return [ Pre Job Work ]
              </h1>
              <p className="text-xs sm:text-sm text-[#6B7280] dark:text-[#9CA3AF]">
                Manage Pre Job Work Return
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              router.push(
                "/dashboard/production/out-side/pre-job-work/return/create"
              )
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#F4D37C] dark:bg-[#F5C451] hover:bg-[#e9c461] dark:hover:bg-[#e0b040] text-[#111827] dark:text-[#080B11] px-4 py-2 text-xs sm:text-sm font-semibold shadow-sm transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create</span>
          </button>
        </div>

        {/* Filter Bar Card */}
        <div
          className={`${panel} min-w-0 p-3 sm:p-3.5`}
        >
          {/* Mobile and tablet toolbar */}
          <div className="lg:hidden space-y-2.5">
            <div className="relative flex flex-wrap items-center gap-2">
              <div className="relative order-1 w-full min-[375px]:flex-1 min-[375px]:w-auto md:order-2 md:flex-1 md:w-auto">
                <Search className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={globalSearch}
                  onChange={(e) => {
                    setGlobalSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Global search.."
                  aria-label="Global search"
                  className="h-10 sm:h-11 w-full pl-8 pr-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#111827] dark:text-white outline-none focus:border-[#E8C16D]"
                />
              </div>

              <button
                type="button"
                onClick={() => setFiltersOpen((open) => !open)}
                aria-expanded={filtersOpen}
                title="Filters"
                    className={`order-2 flex-1 min-[375px]:flex-none min-[375px]:w-10 md:order-1 md:w-11 inline-flex h-10 sm:h-11 items-center justify-center gap-1.5 px-3 min-[375px]:px-0 rounded-2xl border text-xs font-bold transition cursor-pointer shrink-0 ${filtersOpen || designSkuFilter || partyFilter || challanFilter || dateFrom || dateTo ? "border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D]" : "border-[#E7E0D2] dark:border-white/[0.08] bg-[#FFF9EC]/60 dark:bg-[#1A160E]/60 text-[#B88728] dark:text-[#E8C16D]"}`}
              >
                <Filter className="w-4 h-4 shrink-0" />
                <span className="inline min-[375px]:hidden">Filters</span>
              </button>

              <div className="order-3 ml-auto flex shrink-0 items-center gap-2">
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setColumnsOpen((open) => !open)}
                    title="Columns"
                    aria-label="Columns"
                    className="inline-flex h-10 sm:h-11 w-10 sm:w-11 items-center justify-center rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-xs font-semibold text-[#111827] dark:text-white hover:border-[#E8C16D] cursor-pointer"
                  >
                    <Columns3 className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                  </button>
                  {columnsOpen && (
                    <div className="absolute right-0 mt-1.5 w-48 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#131B2E] shadow-xl p-2 z-50 space-y-1">
                      {ALL_COLUMNS.map((col) => (
                        <button key={col} type="button" onClick={() => setVisibleCols((prev) => ({ ...prev, [col]: !prev[col] }))} className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-[#111827] dark:text-white hover:bg-[#FAF7F0] dark:hover:bg-white/[0.06] cursor-pointer">
                          <span>{COLUMN_LABELS[col]}</span>
                          {visibleCols[col] && <Check className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <button type="button" onClick={handleReset} title="Reset filters" aria-label="Reset filters" className="inline-flex h-10 sm:h-11 w-10 sm:w-11 items-center justify-center rounded-2xl border border-rose-500/35 bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 cursor-pointer">
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {filtersOpen && (
              <div className="grid grid-cols-1 min-[375px]:grid-cols-2 gap-2 border-t border-[#E7E0D2]/60 dark:border-white/[0.06] pt-2.5 md:grid-cols-2">
                <div className="relative min-w-0">
                  <Search className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input type="text" value={designSkuFilter} onChange={(e) => { setDesignSkuFilter(e.target.value); setPage(1); }} placeholder="Design SKU" className="h-10 sm:h-11 w-full pl-8 pr-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#111827] dark:text-white outline-none focus:border-[#E8C16D]" />
                </div>
                <div className="relative min-w-0">
                  <Search className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input type="text" value={partyFilter} onChange={(e) => { setPartyFilter(e.target.value); setPage(1); }} placeholder="Party" className="h-10 sm:h-11 w-full pl-8 pr-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#111827] dark:text-white outline-none focus:border-[#E8C16D]" />
                </div>
                <div className="relative min-w-0">
                  <Search className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input type="text" value={challanFilter} onChange={(e) => { setChallanFilter(e.target.value); setPage(1); }} placeholder="Party Challan No" className="h-10 sm:h-11 w-full pl-8 pr-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#111827] dark:text-white outline-none focus:border-[#E8C16D]" />
                </div>
                <DateRangePicker from={dateFrom} to={dateTo} placeholder="Date" onChange={({ from, to }) => { setDateFrom(from); setDateTo(to); setPage(1); }} onClear={() => { setDateFrom(undefined); setDateTo(undefined); setPage(1); }} className="w-full min-w-0" triggerClassName="h-10 w-full sm:w-full min-w-0 sm:min-w-0 rounded-2xl border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-xs" />
              </div>
            )}
          </div>

          {/* Laptop 1024-1279px: four readable fields, actions on the second row */}
          <div className="hidden lg:grid xl:hidden w-full min-w-0 grid-cols-12 items-center gap-2">
            {laptopFiltersOpen && (
              <>
                <div className="relative min-w-0 lg:col-start-1 lg:col-span-3 lg:row-start-1">
                  <Search className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input type="text" value={designSkuFilter} onChange={(e) => { setDesignSkuFilter(e.target.value); setPage(1); }} placeholder="Design SKU" className="h-9 sm:h-11 w-full min-w-0 pl-8 pr-2 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-[#111827] dark:text-white placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#E8C16D]" />
                </div>
                <div className="relative min-w-0 lg:col-start-4 lg:col-span-3 lg:row-start-1">
                  <Search className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input type="text" value={partyFilter} onChange={(e) => { setPartyFilter(e.target.value); setPage(1); }} placeholder="Party" className="h-9 sm:h-11 w-full min-w-0 pl-8 pr-2 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-[#111827] dark:text-white placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#E8C16D]" />
                </div>
                <div className="relative min-w-0 lg:col-start-7 lg:col-span-3 lg:row-start-1">
                  <Search className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input type="text" value={challanFilter} onChange={(e) => { setChallanFilter(e.target.value); setPage(1); }} placeholder="Party Challan No" className="h-9 sm:h-11 w-full min-w-0 pl-8 pr-2 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-[#111827] dark:text-white placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#E8C16D]" />
                </div>
                <div className="min-w-0 lg:col-start-10 lg:col-span-3 lg:row-start-1">
                  <DateRangePicker from={dateFrom} to={dateTo} placeholder="Date" onChange={({ from, to }) => { setDateFrom(from); setDateTo(to); setPage(1); }} onClear={() => { setDateFrom(undefined); setDateTo(undefined); setPage(1); }} className="w-full min-w-0" triggerClassName="h-9 w-full sm:w-full min-w-0 sm:min-w-0 rounded-full border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs" />
                </div>
              </>
            )}
            <div className="flex items-center justify-end gap-2 lg:col-start-6 lg:col-span-7 lg:row-start-2">
              <button type="button" onClick={() => setLaptopFiltersOpen((open) => !open)} aria-expanded={laptopFiltersOpen} title="Filters" aria-label="Filters" className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border cursor-pointer ${laptopFiltersOpen ? "border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D]" : "border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-[#B88728] dark:text-[#E8C16D]"}`}>
                <Filter className="w-3.5 h-3.5" />
              </button>
              <div className="relative min-w-[140px] flex-1">
                <Search className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input type="text" value={globalSearch} onChange={(e) => { setGlobalSearch(e.target.value); setPage(1); }} placeholder="Global search.." className="h-9 sm:h-11 w-full min-w-0 pl-8 pr-2 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-[#111827] dark:text-white placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#E8C16D]" />
              </div>
              <div className="relative shrink-0">
                <button type="button" onClick={() => setColumnsOpen((open) => !open)} title="Columns" className="inline-flex h-9 sm:h-11 w-[104px] items-center justify-center gap-1 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] px-2.5 text-xs font-medium text-[#111827] dark:text-white cursor-pointer">
                  <Columns3 className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                  <span>Columns</span>
                </button>
                {columnsOpen && (
                  <div className="absolute right-0 mt-1.5 w-48 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#131B2E] shadow-xl p-2 z-50 space-y-1">
                    {ALL_COLUMNS.map((col) => (
                      <button key={col} type="button" onClick={() => setVisibleCols((prev) => ({ ...prev, [col]: !prev[col] }))} className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-[#111827] dark:text-white hover:bg-[#FAF7F0] dark:hover:bg-white/[0.06] cursor-pointer">
                        <span>{COLUMN_LABELS[col]}</span>
                        {visibleCols[col] && <Check className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <button type="button" onClick={handleReset} title="Reset filters" aria-label="Reset filters" className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-rose-500/35 bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 cursor-pointer">
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Desktop 1280px+: original single-row filter bar */}
          <div className="hidden xl:flex w-full min-w-0 items-center gap-1.5">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]">
              <Filter className="w-4 h-4" />
            </span>
            <div className="relative min-w-0 flex-[1.05]">
              <Search className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input type="text" value={designSkuFilter} onChange={(e) => { setDesignSkuFilter(e.target.value); setPage(1); }} placeholder="Design SKU" className="h-9 sm:h-11 w-full min-w-0 pl-8 pr-2 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-[#111827] dark:text-white placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#E8C16D]" />
            </div>
            <div className="relative min-w-0 flex-[0.85]">
              <Search className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input type="text" value={partyFilter} onChange={(e) => { setPartyFilter(e.target.value); setPage(1); }} placeholder="Party" className="h-9 sm:h-11 w-full min-w-0 pl-8 pr-2 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-[#111827] dark:text-white placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#E8C16D]" />
            </div>
            <div className="relative min-w-0 flex-[1.15]">
              <Search className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input type="text" value={challanFilter} onChange={(e) => { setChallanFilter(e.target.value); setPage(1); }} placeholder="Party Challan No" className="h-9 sm:h-11 w-full min-w-0 pl-8 pr-2 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-[#111827] dark:text-white placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#E8C16D]" />
            </div>
            <div className="min-w-0 flex-[1.15]">
              <DateRangePicker from={dateFrom} to={dateTo} placeholder="Date" onChange={({ from, to }) => { setDateFrom(from); setDateTo(to); setPage(1); }} onClear={() => { setDateFrom(undefined); setDateTo(undefined); setPage(1); }} className="w-full min-w-0" triggerClassName="h-9 w-full sm:w-full min-w-0 sm:min-w-0 rounded-full border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs" />
            </div>
            <div className="relative min-w-0 flex-[1.05]">
              <Search className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => {
                  setGlobalSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Global search.."
                className="w-full h-9 sm:h-11 min-w-0 pl-8 pr-2 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-[#111827] dark:text-white placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#E8C16D]"
              />
            </div>
            <div className="relative">
              <button
                type="button"
                onClick={() => setColumnsOpen((o) => !o)}
                className="inline-flex items-center gap-1.5 h-9 sm:h-11 px-2.5 xl:px-3.5 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs font-medium text-[#111827] dark:text-white hover:border-[#E8C16D] cursor-pointer shrink-0"
              >
                <Columns3 className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                <span>Columns</span>
              </button>
              {columnsOpen && (
                <div className="absolute right-0 mt-1.5 w-48 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#131B2E] shadow-xl p-2 z-50 space-y-1">
                  {ALL_COLUMNS.map((col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() =>
                        setVisibleCols((prev) => ({
                          ...prev,
                          [col]: !prev[col],
                        }))
                      }
                      className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-[#111827] dark:text-white hover:bg-[#FAF7F0] dark:hover:bg-white/[0.06] cursor-pointer"
                    >
                      <span>{COLUMN_LABELS[col]}</span>
                      {visibleCols[col] && (
                        <Check className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleReset}
              title="Reset filters"
              className="inline-flex items-center justify-center w-9 h-9 shrink-0 rounded-full border border-rose-500/35 bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Table Card */}
        <div className={panel}>
          <div className="overflow-x-auto rounded-t-2xl sm:rounded-t-3xl">
            <table className="w-full min-w-[1150px] text-xs border-collapse">
              <thead>
                <tr className="bg-[#FEFAEE] dark:bg-[#080B11] text-sm uppercase tracking-wider text-[#6A4D1D] dark:text-[#E8C16D] border-b border-[#F5E6BE] dark:border-white/[0.08]">
                  <th className="px-3 py-3 text-center font-bold w-12">
                    No.
                  </th>
                  <th className="px-2 py-3 text-center w-10">
                    <input
                      type="checkbox"
                      checked={allPageSelected}
                      onChange={toggleAllOnPage}
                      className="rounded border-slate-400 cursor-pointer"
                    />
                  </th>
                  {visibleCols.pjwrNo && (
                    <th className="px-3 py-3 text-left font-bold">
                      PJWR No.
                    </th>
                  )}
                  {visibleCols.date && (
                    <th className="px-3 py-3 text-left font-bold">Date.</th>
                  )}
                  {visibleCols.designSku && (
                    <th className="px-3 py-3 text-left font-bold">
                      Design SKU.
                    </th>
                  )}
                  {visibleCols.returnQty && (
                    <th className="px-3 py-3 text-right font-bold">
                      Return Qty.
                    </th>
                  )}
                  {visibleCols.shortQty && (
                    <th className="px-3 py-3 text-right font-bold">
                      Short Qty.
                    </th>
                  )}
                  {visibleCols.partyName && (
                    <th className="px-3 py-3 text-left font-bold">
                      Party Name.
                    </th>
                  )}
                  {visibleCols.pjwoNo && (
                    <th className="px-3 py-3 text-left font-bold">
                      PJWO No.
                    </th>
                  )}
                  {visibleCols.partyChallanNo && (
                    <th className="px-3 py-3 text-left font-bold">
                      Party Challan No.
                    </th>
                  )}
                  {visibleCols.preparedBy && (
                    <th className="px-3 py-3 text-left font-bold">
                      Prepared By.
                    </th>
                  )}
                  {visibleCols.status && (
                    <th className="px-3 py-3 text-center font-bold">
                      Status
                    </th>
                  )}
                  <th className="px-3 py-3 text-center font-bold w-16">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06]">
                {loading ? (
                  <tr>
                    <td
                      colSpan={13}
                      className="px-4 py-16 text-center text-[#6B7280] dark:text-[#9CA3AF]"
                    >
                      Loading Pre Job Work Returns...
                    </td>
                  </tr>
                ) : paged.length === 0 ? (
                  <tr>
                    <td colSpan={13} className="px-4 py-16 text-center">
                      <div className="flex flex-col items-center justify-center gap-2.5">
                        <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/35 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center">
                          <RotateCw className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF]">
                          No Pre Job Work Returns found
                        </span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  paged.map((rec, idx) => {
                    const skus = Array.from(
                      new Set(
                        (rec.items || [])
                          .map((i) => i.designMaterial)
                          .filter(Boolean)
                      )
                    );
                    const pjwos = Array.from(
                      new Set(
                        (rec.items || []).map((i) => i.pjwoNo).filter(Boolean)
                      )
                    );
                    const rowNo = (safePage - 1) * pageSize + idx + 1;

                    return (
                      <tr
                        key={rec.id}
                        className="hover:bg-[#FAF7F0]/60 dark:hover:bg-white/[0.02] transition-colors"
                      >
                        <td className="px-3 py-2.5 text-center text-[#6B7280] dark:text-[#9CA3AF] font-medium">
                          {rowNo}
                        </td>
                        <td className="px-2 py-2.5 text-center">
                          <input
                            type="checkbox"
                            checked={Boolean(selectedIds[rec.id])}
                            onChange={() =>
                              setSelectedIds((prev) => ({
                                ...prev,
                                [rec.id]: !prev[rec.id],
                              }))
                            }
                            className="rounded border-slate-400 cursor-pointer"
                          />
                        </td>
                        {visibleCols.pjwrNo && (
                          <td className="px-3 py-2.5 font-semibold text-[#111827] dark:text-white whitespace-nowrap">
                            {rec.pjwrNo}
                          </td>
                        )}
                        {visibleCols.date && (
                          <td className="px-3 py-2.5 text-[#374151] dark:text-[#D1D5DB] whitespace-nowrap">
                            {fmtDate(rec.returnDate)}
                          </td>
                        )}
                        {visibleCols.designSku && (
                          <td className="px-3 py-2.5 text-[#111827] dark:text-white">
                            {skus.length > 0 ? (
                              <ul className="space-y-0.5">
                                {skus.map((s, i) => (
                                  <li
                                    key={`${s}-${i}`}
                                    className="flex items-center gap-1.5"
                                  >
                                    <span className="w-1 h-1 rounded-full bg-[#9CA3AF] shrink-0" />
                                    <span className="font-medium">{s}</span>
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              "-"
                            )}
                          </td>
                        )}
                        {visibleCols.returnQty && (
                          <td className="px-3 py-2.5 text-right font-semibold text-[#111827] dark:text-white whitespace-nowrap">
                            {fmtQty(rec.totalReturnQty)}
                          </td>
                        )}
                        {visibleCols.shortQty && (
                          <td className="px-3 py-2.5 text-right font-medium text-[#374151] dark:text-[#D1D5DB] whitespace-nowrap">
                            {fmtQty(rec.totalShortQty)}
                          </td>
                        )}
                        {visibleCols.partyName && (
                          <td className="px-3 py-2.5 text-[#111827] dark:text-white font-medium">
                            {rec.partyName || "-"}
                          </td>
                        )}
                        {visibleCols.pjwoNo && (
                          <td className="px-3 py-2.5 text-[#374151] dark:text-[#D1D5DB]">
                            {pjwos.length > 0 ? (
                              <ul className="space-y-0.5">
                                {pjwos.map((o, i) => (
                                  <li
                                    key={`${o}-${i}`}
                                    className="flex items-center gap-1.5"
                                  >
                                    <span className="w-1 h-1 rounded-full bg-[#9CA3AF] shrink-0" />
                                    <span className="whitespace-nowrap">
                                      {o}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              rec.pjwoNos || "-"
                            )}
                          </td>
                        )}
                        {visibleCols.partyChallanNo && (
                          <td className="px-3 py-2.5 text-[#374151] dark:text-[#D1D5DB] whitespace-nowrap">
                            {rec.partyChallanNo || "-"}
                          </td>
                        )}
                        {visibleCols.preparedBy && (
                          <td className="px-3 py-2.5 text-[#374151] dark:text-[#D1D5DB] whitespace-nowrap">
                            {rec.preparedBy || "-"}
                          </td>
                        )}
                        {visibleCols.status && (
                          <td className="px-3 py-2.5 text-center">
                            {["quality checked", "complete", "completed", "invoiced"].includes(
                              String(rec.status || "").trim().toLowerCase()
                            ) ? (
                              <span
                                title={rec.status || "Quality Checked"}
                                className="inline-flex items-center justify-center w-7 h-7 rounded-lg border border-emerald-500/35 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                              >
                                <FileCheck2 className="w-3.5 h-3.5" />
                              </span>
                            ) : (
                              <span
                                title={rec.status || "Pending"}
                                className="inline-flex items-center justify-center w-7 h-7 rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-slate-400"
                              >
                                <File className="w-3.5 h-3.5" />
                              </span>
                            )}
                          </td>
                        )}
                        <td className="px-3 py-2.5 text-center">
                          <button
                            type="button"
                            onClick={(e) => handleOpenMenu(e, rec.id)}
                            className="inline-flex items-center justify-center w-7 h-7 rounded-lg text-[#6B7280] dark:text-[#9CA3AF] hover:bg-[#FAF7F0] dark:hover:bg-white/[0.08] hover:text-[#111827] dark:hover:text-white cursor-pointer"
                          >
                            <Ellipsis className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              <tfoot>
                <tr className="bg-[#FAF7F0] dark:bg-[#080B11] border-t border-[#E7E0D2] dark:border-white/[0.08] font-bold text-[#111827] dark:text-white">
                  <td className="px-3 py-2.5 text-left" colSpan={3}>
                    Total. {filtered.length}
                  </td>
                  {visibleCols.date && <td />}
                  {visibleCols.designSku && <td />}
                  {visibleCols.returnQty && (
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      <span className="text-[10px] text-[#6B7280] dark:text-[#9CA3AF] font-semibold mr-1">
                        Sum.
                      </span>
                      {fmtQty(totals.returnQty)}
                    </td>
                  )}
                  {visibleCols.shortQty && (
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      <span className="text-[10px] text-[#6B7280] dark:text-[#9CA3AF] font-semibold mr-1">
                        Sum.
                      </span>
                      {fmtQty(totals.shortQty)}
                    </td>
                  )}
                  {visibleCols.partyName && <td />}
                  {visibleCols.pjwoNo && <td />}
                  {visibleCols.partyChallanNo && <td />}
                  {visibleCols.preparedBy && <td />}
                  {visibleCols.status && <td />}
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
            onPageChange={(p) => setPage(p)}
            onPageSizeChange={(n: number) => {
              setPageSize(n);
              setPage(1);
            }}
            variant="theme"
            className="border-t border-[#E7E0D2] dark:border-white/[0.08] px-4 py-3"
          />
        </div>
      </div>

      {selectedList.length > 0 && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white/95 dark:bg-[#131B2E]/95 backdrop-blur-md shadow-2xl px-3.5 py-2 flex items-center gap-2">
          <div className="inline-flex items-center gap-2 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] px-3 py-1.5 text-xs font-bold text-[#111827] dark:text-white">
            <span>{selectedList.length} selected</span>
            <button
              type="button"
              onClick={() => setSelectedIds({})}
              className="text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              const ids = selectedList.join(",");
              router.push(
                `/dashboard/production/out-side/pre-job-work/invoice?returnIds=${encodeURIComponent(
                  ids
                )}`
              );
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] hover:border-[#E8C16D] px-3.5 py-1.5 text-xs font-semibold text-[#111827] dark:text-white cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
            <span>Invoice</span>
          </button>

          <button
            type="button"
            onClick={() => void handleQualityCheck()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] hover:border-[#E8C16D] px-3.5 py-1.5 text-xs font-semibold text-[#111827] dark:text-white cursor-pointer"
          >
            <FileCheck2 className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
            <span>Quality Check</span>
          </button>
        </div>
      )}

      {menuState &&
        activeMenuRecord &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            style={{ top: menuState.top, left: menuState.left }}
            onClick={(e) => e.stopPropagation()}
            className="fixed z-[9999] w-[152px] rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#111827] shadow-2xl p-1.5"
          >
            <button
              type="button"
              onClick={() => {
                setMenuState(null);
                router.push(
                  `/dashboard/production/out-side/pre-job-work/return/view/${activeMenuRecord.id}`
                );
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-slate-400" />
              <span>View</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuState(null);
                router.push(
                  `/dashboard/production/out-side/pre-job-work/return/create?id=${activeMenuRecord.id}`
                );
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5 text-slate-400" />
              <span>Edit</span>
            </button>
          </div>,
          document.body
        )}
    </DashboardLayout>
  );
}
