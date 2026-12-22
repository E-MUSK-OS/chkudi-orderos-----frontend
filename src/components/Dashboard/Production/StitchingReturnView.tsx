"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  ArrowUpDown,
  Check,
  ClipboardList,
  Columns3,
  Eye,
  Filter,
  MoreHorizontal,
  Pencil,
  Plus,
  RotateCcw,
  RefreshCw,
  ScanLine,
  Search,
  SlidersHorizontal,
  Trash2,
  Undo2,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import DatePicker from "@/components/ui/DatePicker";
import Pagination from "@/components/ui/Pagination";
import DeleteConfirmModal from "@/components/ui/DeleteConfirmModal";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import ViewStitchingReturnModal from "./ViewStitchingReturnModal";
import {
  StitchingReturnRecord,
  stitchingReturnService,
} from "./services/stitchingReturn.service";

function fmtDate(val?: string | null): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "-";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`;
}

type ColKey =
  | "SprNo"
  | "LotSku"
  | "Date"
  | "Party"
  | "Worksite"
  | "ReturnQty"
  | "ShortQty"
  | "PreparedBy"
  | "SourceType"
  | "Status";

const COLS_LIST: ColKey[] = [
  "SprNo",
  "LotSku",
  "Date",
  "Party",
  "Worksite",
  "ReturnQty",
  "ShortQty",
  "PreparedBy",
  "SourceType",
  "Status",
];

const COL_LABELS: Record<ColKey, string> = {
  SprNo: "SPR No.",
  LotSku: "Lot No. & Product SKU.",
  Date: "Date.",
  Party: "Party.",
  Worksite: "Worksite Type.",
  ReturnQty: "Return Qty.",
  ShortQty: "Short Qty.",
  PreparedBy: "Prepared By.",
  SourceType: "Source Type",
  Status: "Status.",
};

const SOURCE_TYPE_OPTIONS = [
  { value: "", label: "Source Type" },
  { value: "By Scan", label: "By Scan" },
  { value: "By Manual", label: "By Manual" },
];

export default function StitchingReturnView() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [records, setRecords] = useState<StitchingReturnRecord[]>([]);
  const [viewRecord, setViewRecord] = useState<StitchingReturnRecord | null>(null);

  const [skuFilter, setSkuFilter] = useState("");
  const [lotFilter, setLotFilter] = useState("");
  const [partyFilter, setPartyFilter] = useState("");
  const [sourceTypeFilter, setSourceTypeFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [globalSearch, setGlobalSearch] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [colsOpen, setColsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const colsRef = useRef<HTMLDivElement>(null);
  const settingsRef = useRef<HTMLDivElement>(null);

  const [visibleCols, setVisibleCols] = useState<Record<ColKey, boolean>>({
    SprNo: true,
    LotSku: true,
    Date: true,
    Party: true,
    Worksite: true,
    ReturnQty: true,
    ShortQty: true,
    PreparedBy: true,
    SourceType: true,
    Status: true,
  });

  const [sortConfig, setSortConfig] = useState<{
    key: "sprNo" | "returnDate" | "returnQty" | "shortQty";
    dir: "asc" | "desc";
  } | null>(null);

  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<(typeof records)[number] | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number }>({
    top: 0,
    left: 0,
  });

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const loadRecords = useCallback(async () => {
    setLoading(true);
    try {
      const res = await stitchingReturnService.getAll();
      setRecords(Array.isArray(res?.returns) ? res.returns : []);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load Stitching Return records");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (colsRef.current && !colsRef.current.contains(e.target as Node)) {
        setColsOpen(false);
      }
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
      }
      const target = e.target as HTMLElement | null;
      if (!target?.closest("[data-sr-menu]")) {
        setOpenMenuId(null);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const hasActiveFilters = Boolean(
    skuFilter || lotFilter || partyFilter || sourceTypeFilter || dateFilter || globalSearch
  );

  const resetFilters = () => {
    setSkuFilter("");
    setLotFilter("");
    setPartyFilter("");
    setSourceTypeFilter("");
    setDateFilter("");
    setGlobalSearch("");
    setPage(1);
  };

  const filteredRecords = useMemo(() => {
    const sq = skuFilter.trim().toLowerCase();
    const lq = lotFilter.trim().toLowerCase();
    const pq = partyFilter.trim().toLowerCase();
    const stq = sourceTypeFilter.trim().toLowerCase();
    const dq = dateFilter.trim();
    const gq = globalSearch.trim().toLowerCase();

    const list = records.filter((r) => {
      if (sq && !(r.productSku || "").toLowerCase().includes(sq)) return false;
      if (lq && !(r.lotNo || "").toLowerCase().includes(lq)) return false;
      if (pq && !(r.partyName || "").toLowerCase().includes(pq)) return false;
      if (stq && (r.returnMode || "").toLowerCase() !== stq) return false;
      if (dq && (!r.returnDate || String(r.returnDate).slice(0, 10) !== dq)) return false;
      if (gq) {
        const hay = [
          r.sprNo,
          r.lotNo,
          r.productSku,
          r.partyName,
          r.worksiteType,
          r.preparedBy,
          r.returnMode,
          r.status,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(gq)) return false;
      }
      return true;
    });

    if (!sortConfig) return list;
    return [...list].sort((a, b) => {
      const mult = sortConfig.dir === "asc" ? 1 : -1;
      if (sortConfig.key === "returnQty" || sortConfig.key === "shortQty") {
        return ((Number(a[sortConfig.key]) || 0) - (Number(b[sortConfig.key]) || 0)) * mult;
      }
      return String(a[sortConfig.key] || "").localeCompare(String(b[sortConfig.key] || "")) * mult;
    });
  }, [
    records,
    skuFilter,
    lotFilter,
    partyFilter,
    sourceTypeFilter,
    dateFilter,
    globalSearch,
    sortConfig,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedRecords = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredRecords.slice(start, start + pageSize);
  }, [filteredRecords, safePage, pageSize]);

  const totals = useMemo(
    () =>
      filteredRecords.reduce(
        (acc, r) => {
          acc.returnQty += Number(r.returnQty || 0);
          acc.shortQty += Number(r.shortQty || 0);
          return acc;
        },
        { returnQty: 0, shortQty: 0 }
      ),
    [filteredRecords]
  );

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeletingId(deleteTarget.id);
    try {
      await stitchingReturnService.remove(deleteTarget.id);
      toast.success("Stitching Return deleted");
      setDeleteTarget(null);
      loadRecords();
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete Stitching Return");
    } finally {
      setDeletingId(null);
    }
  };

  const activeItem = records.find((r) => r.id === openMenuId) || null;

  return (
    <DashboardLayout fitViewport title="Return [ Stitching ]">
      <div className="h-full min-h-0 flex flex-col gap-3 overflow-hidden">
        {/* Header */}
        <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] flex items-center justify-center shrink-0">
                <Undo2 className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-[#0A0E1A] dark:text-white">
                  Return [ Stitching ]
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Manage Stitching Return
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={() =>
                  router.push(
                    "/dashboard/production/in-house/stitching/return/create?mode=scan"
                  )
                }
                className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF7F2] dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer transition-colors"
              >
                <span>Create By</span>
                <ScanLine className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
              </button>

              <button
                type="button"
                onClick={() =>
                  router.push(
                    "/dashboard/production/in-house/stitching/return/create"
                  )
                }
                className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-[#E8C16D] hover:bg-[#dfb558] text-xs font-bold text-[#0A0E1A] shadow-xs cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create By Manual</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  router.push(
                    "/dashboard/production/in-house/stitching/sub-stitching/ready-to-return"
                  )
                }
                className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF7F2] dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                <span>Create from upcoming return</span>
              </button>
            </div>
          </div>
        </section>

        {/* Filter Bar */}
        <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3 sm:p-3.5 shadow-sm">
          <div className="grid grid-cols-6 sm:grid-cols-12 gap-2 lg:grid-cols-[36px_repeat(12,minmax(0,1fr))] 2xl:flex 2xl:flex-nowrap 2xl:items-center">
            <div className="hidden lg:grid h-10 w-9 place-items-center rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] shrink-0">
              <Filter className="w-4 h-4" />
            </div>

            <div className={`${filtersOpen ? "" : "hidden"} order-last col-span-3 sm:col-span-6 lg:order-none lg:block relative min-w-0 lg:col-span-3 2xl:flex-none 2xl:w-[145px]`}>
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={skuFilter}
                onChange={(e) => {
                  setSkuFilter(e.target.value);
                  setPage(1);
                }}
                placeholder="Product SKU"
                className="h-10 w-full pl-8 pr-3 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
              />
            </div>

            <div className={`${filtersOpen ? "" : "hidden"} order-last col-span-3 sm:col-span-6 lg:order-none lg:block relative min-w-0 lg:col-span-3 2xl:flex-none 2xl:w-[145px]`}>
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={lotFilter}
                onChange={(e) => {
                  setLotFilter(e.target.value);
                  setPage(1);
                }}
                placeholder="Lot No"
                className="h-10 w-full pl-8 pr-3 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
              />
            </div>

            <div className={`${filtersOpen ? "" : "hidden"} order-last col-span-3 sm:col-span-6 lg:order-none lg:block relative min-w-0 lg:col-span-3 2xl:flex-none 2xl:w-[145px]`}>
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={partyFilter}
                onChange={(e) => {
                  setPartyFilter(e.target.value);
                  setPage(1);
                }}
                placeholder="Party"
                className="h-10 w-full pl-8 pr-3 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
              />
            </div>

            <div className={`${filtersOpen ? "" : "hidden"} order-last col-span-3 sm:col-span-6 lg:order-none lg:block min-w-0 lg:col-span-3 2xl:flex-none 2xl:w-[150px]`}>
              <ThemeSelectDropdown
                value={sourceTypeFilter}
                onChange={(v) => {
                  setSourceTypeFilter(v);
                  setPage(1);
                }}
                options={SOURCE_TYPE_OPTIONS}
                placeholder="Source Type"
                usePortal
                className="w-full"
                buttonClassName="w-full justify-between !h-10 !min-h-0 !py-0 px-3 text-xs rounded-full border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11]"
              />
            </div>

            <div className={`${filtersOpen ? "" : "hidden"} order-last col-span-3 sm:col-span-6 lg:order-none lg:block min-w-0 lg:col-span-4 2xl:flex-none 2xl:w-[240px]`}>
              <DatePicker
                allowInput
                value={dateFilter}
                onChange={(_, str) => {
                  setDateFilter(str || "");
                  setPage(1);
                }}
                placeholder="Select Date"
                dateFormat="yyyy-MM-dd"
                className="w-full min-w-0"
                buttonClassName="!h-10 !min-h-0 !py-0 !w-full !min-w-0 px-3 rounded-full text-xs border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
              />
            </div>

            <div className="contents lg:col-span-9 lg:flex lg:items-center lg:gap-2 2xl:ml-auto">
              <div className="relative min-w-0 col-span-6 sm:col-span-12 order-first lg:order-none lg:flex-1 2xl:min-w-[180px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={globalSearch}
                  onChange={(e) => {
                    setGlobalSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Global search..."
                  className="h-10 w-full pl-8 pr-3 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                />
              </div>

              <button
                type="button"
                aria-expanded={filtersOpen}
                onClick={() => setFiltersOpen((open) => !open)}
                className="inline-flex lg:hidden col-span-2 sm:col-span-3 items-center justify-center gap-1 h-10 px-2 sm:px-3 rounded-full border border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] text-xs font-semibold order-2"
              >
                <Filter className="w-3.5 h-3.5" />
                <span>Filters</span>
              </button>

              <div className="relative shrink-0 col-span-1 sm:col-span-2 order-3 lg:order-none" ref={colsRef}>
                <button
                  type="button"
                  onClick={() => setColsOpen((o) => !o)}
                  className="inline-flex items-center justify-center sm:justify-start gap-1.5 h-10 px-2 sm:px-3 rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-xs font-semibold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer whitespace-nowrap"
                >
                  <Columns3 className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                  <span className="hidden sm:inline">Columns</span>
                </button>

                {colsOpen && (
                  <div className="absolute right-0 mt-1.5 w-52 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] shadow-xl p-1.5 z-30">
                    {COLS_LIST.map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() =>
                          setVisibleCols((prev) => ({
                            ...prev,
                            [key]: !prev[key],
                          }))
                        }
                        className="w-full flex items-center justify-between px-3 py-1.5 rounded-xl text-xs font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
                      >
                        <span>{COL_LABELS[key]}</span>
                        {visibleCols[key] && (
                          <Check className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="relative shrink-0 col-span-1 order-5 lg:order-none" ref={settingsRef}>
                <button
                  type="button"
                  onClick={() => setSettingsOpen((o) => !o)}
                  title="Table Settings"
                  className="grid h-10 w-9 place-items-center rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                </button>

                {settingsOpen && (
                  <div className="absolute right-0 mt-1.5 w-52 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] shadow-xl overflow-hidden z-30">
                    <div className="px-3.5 py-2.5 text-xs font-bold text-[#0A0E1A] dark:text-white border-b border-[#E7E0D2]/70 dark:border-white/[0.08]">
                      Table Settings
                    </div>
                    <div className="p-1.5 space-y-0.5">
                      <button
                        type="button"
                        disabled={!sortConfig}
                        onClick={() => {
                          setSortConfig(null);
                          setSettingsOpen(false);
                        }}
                        className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs ${
                          sortConfig
                            ? "text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
                            : "text-slate-400 dark:text-slate-500 cursor-not-allowed"
                        }`}
                      >
                        <ArrowUpDown className="w-3.5 h-3.5 shrink-0" />
                        <span>Clear All Sorting</span>
                      </button>
                      <button
                        type="button"
                        disabled={!hasActiveFilters}
                        onClick={() => {
                          setSkuFilter("");
                          setLotFilter("");
                          setPartyFilter("");
                          setSourceTypeFilter("");
                          setDateFilter("");
                          setGlobalSearch("");
                          setPage(1);
                          setSettingsOpen(false);
                        }}
                        className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs ${
                          hasActiveFilters
                            ? "text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
                            : "text-slate-400 dark:text-slate-500 cursor-not-allowed"
                        }`}
                      >
                        <Filter className="w-3.5 h-3.5 shrink-0" />
                        <span>Clear All Filters</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={resetFilters}
                title="Reset filters"
                aria-label="Reset filters"
                className="grid h-10 w-9 place-items-center rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#B88728] dark:text-[#E8C16D] hover:border-[#E8C16D] cursor-pointer order-4 lg:order-none"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={loadRecords}
                title="Refresh"
                className="grid h-10 w-9 place-items-center rounded-full border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-rose-500 hover:bg-rose-100 dark:hover:bg-rose-500/20 cursor-pointer shrink-0 order-6 lg:order-none"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              </button>
            </div>
          </div>
        </section>

        {/* Table */}
        <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 overflow-auto">
            <table className="w-full text-left border-collapse min-w-[1050px] text-sm">
              <thead>
                <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] uppercase tracking-wider whitespace-nowrap">
                  <th className="py-3 px-3.5 w-12">No.</th>
                  {visibleCols.SprNo && (
                    <th
                      onClick={() =>
                        setSortConfig((p) =>
                          p?.key === "sprNo" && p.dir === "asc"
                            ? { key: "sprNo", dir: "desc" }
                            : { key: "sprNo", dir: "asc" }
                        )
                      }
                      className="py-3 px-3.5 cursor-pointer"
                    >
                      SPR No.
                    </th>
                  )}
                  {visibleCols.LotSku && <th className="py-3 px-3.5">Lot No. &amp; Product SKU.</th>}
                  {visibleCols.Date && (
                    <th
                      onClick={() =>
                        setSortConfig((p) =>
                          p?.key === "returnDate" && p.dir === "asc"
                            ? { key: "returnDate", dir: "desc" }
                            : { key: "returnDate", dir: "asc" }
                        )
                      }
                      className="py-3 px-3.5 cursor-pointer"
                    >
                      Date.
                    </th>
                  )}
                  {visibleCols.Party && <th className="py-3 px-3.5">Party.</th>}
                  {visibleCols.Worksite && <th className="py-3 px-3.5">Worksite Type.</th>}
                  {visibleCols.ReturnQty && <th className="py-3 px-3.5 text-right">Return Qty.</th>}
                  {visibleCols.ShortQty && <th className="py-3 px-3.5 text-right">Short Qty.</th>}
                  {visibleCols.PreparedBy && <th className="py-3 px-3.5">Prepared By.</th>}
                  {visibleCols.SourceType && <th className="py-3 px-3.5">Source Type</th>}
                  {visibleCols.Status && <th className="py-3 px-3.5 text-center">Status.</th>}
                  <th className="py-3 px-3.5 text-right w-14">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05] text-sm">
                {loading ? (
                  <tr>
                    <td colSpan={12} className="py-16 text-center text-slate-400">
                      Loading Stitching Returns...
                    </td>
                  </tr>
                ) : pagedRecords.length === 0 ? (
                  <tr>
                    <td colSpan={12} className="py-20 text-center">
                      <div className="flex flex-col items-center gap-2 text-slate-400">
                        <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/30 bg-[#FFF9EC] dark:bg-[#1A160E] text-[#E8C16D] flex items-center justify-center">
                          <ClipboardList className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-medium">No data available</span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  pagedRecords.map((row, idx) => (
                    <tr
                      key={row.id}
                      className="hover:bg-[#FFF9EC]/45 dark:hover:bg-white/[0.02] transition-colors"
                    >
                      <td className="py-2.5 px-3.5 text-slate-500">
                        {(safePage - 1) * pageSize + idx + 1}
                      </td>
                      {visibleCols.SprNo && (
                        <td className="py-2.5 px-3.5 font-mono font-bold text-[#0A0E1A] dark:text-white whitespace-nowrap">
                          {row.sprNo}
                        </td>
                      )}
                      {visibleCols.LotSku && (
                        <td className="py-2.5 px-3.5">
                          <div className="font-bold text-[#0A0E1A] dark:text-white">
                            {row.lotNo || "—"}
                          </div>
                          {row.productSku && (
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {row.productSku}
                            </div>
                          )}
                        </td>
                      )}
                      {visibleCols.Date && (
                        <td className="py-2.5 px-3.5 whitespace-nowrap text-slate-700 dark:text-slate-300">
                          {fmtDate(row.returnDate)}
                        </td>
                      )}
                      {visibleCols.Party && (
                        <td className="py-2.5 px-3.5 font-medium text-[#0A0E1A] dark:text-white">
                          {row.partyName || "—"}
                        </td>
                      )}
                      {visibleCols.Worksite && (
                        <td className="py-2.5 px-3.5 text-slate-700 dark:text-slate-300">
                          {row.worksiteType || "In House"}
                        </td>
                      )}
                      {visibleCols.ReturnQty && (
                        <td className="py-2.5 px-3.5 text-right font-mono font-bold text-[#0A0E1A] dark:text-white">
                          <div>{Number(row.returnQty || 0)}</div>
                          <div className="text-[10px] font-sans text-slate-400">PCS</div>
                        </td>
                      )}
                      {visibleCols.ShortQty && (
                        <td className="py-2.5 px-3.5 text-right font-mono font-bold text-[#0A0E1A] dark:text-white">
                          <div>{Number(row.shortQty || 0)}</div>
                          <div className="text-[10px] font-sans text-slate-400">PCS</div>
                        </td>
                      )}
                      {visibleCols.PreparedBy && (
                        <td className="py-2.5 px-3.5 text-slate-700 dark:text-slate-300">
                          {row.preparedBy || "—"}
                        </td>
                      )}
                      {visibleCols.SourceType && (
                        <td className="py-2.5 px-3.5 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {row.returnMode || "By Manual"}
                        </td>
                      )}
                      {visibleCols.Status && (
                        <td className="py-2.5 px-3.5 text-center">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D]">
                            {row.status || "Open"}
                          </span>
                        </td>
                      )}
                      <td className="py-2.5 px-3.5 text-right" data-sr-menu>
                        <button
                          type="button"
                          onClick={(e) => {
                            const rect = e.currentTarget.getBoundingClientRect();
                            setMenuPos({
                              top: rect.bottom + 6,
                              left: Math.max(12, rect.right - 150),
                            });
                            setOpenMenuId((cur) => (cur === row.id ? null : row.id));
                          }}
                          className="w-8 h-8 rounded-lg hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] inline-flex items-center justify-center text-slate-500 hover:text-[#0A0E1A] dark:hover:text-white cursor-pointer"
                        >
                          <MoreHorizontal className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot>
                <tr className="border-t border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/60 dark:bg-[#0B101C] text-xs font-bold">
                  <td className="py-3 px-3.5 text-[#0A0E1A] dark:text-white whitespace-nowrap">
                    Total. {filteredRecords.length}
                  </td>
                  {visibleCols.SprNo && <td />}
                  {visibleCols.LotSku && <td />}
                  {visibleCols.Date && <td />}
                  {visibleCols.Party && <td />}
                  {visibleCols.Worksite && <td />}
                  {visibleCols.ReturnQty && (
                    <td className="py-3 px-3.5 text-right font-mono text-[#0A0E1A] dark:text-white whitespace-nowrap">
                      <span className="text-[11px] font-sans font-semibold text-slate-400 mr-2">
                        Sum.
                      </span>
                      {totals.returnQty.toFixed(2)}
                    </td>
                  )}
                  {visibleCols.ShortQty && (
                    <td className="py-3 px-3.5 text-right font-mono text-[#0A0E1A] dark:text-white whitespace-nowrap">
                      <span className="text-[11px] font-sans font-semibold text-slate-400 mr-2">
                        Sum.
                      </span>
                      {totals.shortQty.toFixed(2)}
                    </td>
                  )}
                  {visibleCols.PreparedBy && <td />}
                  {visibleCols.SourceType && <td />}
                  {visibleCols.Status && <td />}
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>

          <Pagination
            page={safePage}
            totalPages={totalPages}
            totalRecords={filteredRecords.length}
            pageSize={pageSize}
            itemName="entries"
            variant="theme"
            onPageChange={setPage}
            onPageSizeChange={(n) => {
              setPageSize(n);
              setPage(1);
            }}
            className="px-3 sm:px-6 py-3 border-t border-[#E7E0D2]/70 dark:border-white/[0.08] bg-[#FEFAEE]/40 dark:bg-[#080B11]/40"
          />
        </section>
      </div>

      {openMenuId &&
        activeItem &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            data-sr-menu
            style={{ top: menuPos.top, left: menuPos.left }}
            className="fixed z-50 w-40 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] shadow-xl p-1.5 text-xs"
          >
            <button
              type="button"
              onClick={() => {
                setViewRecord(activeItem);
                setOpenMenuId(null);
              }}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
              <span>View / Print</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setOpenMenuId(null);
                router.push(
                  `/dashboard/production/in-house/stitching/return/create?id=${activeItem.id}`
                );
              }}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const target = activeItem;
                setOpenMenuId(null);
                setDeleteTarget(target);
              }}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          </div>,
          document.body
        )}

      <ViewStitchingReturnModal
        record={viewRecord}
        onClose={() => setViewRecord(null)}
      />

      <DeleteConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Stitching Return"
        itemLabel={deleteTarget?.sprNo}
        loading={Boolean(deleteTarget && deletingId === deleteTarget.id)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </DashboardLayout>
  );
}
