"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  ArrowUpDown,
  Check,
  Columns3,
  FileText,
  Filter,
  MoreHorizontal,
  Pencil,
  Plus,
  QrCode,
  RefreshCw,
  Scissors,
  Search,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import DateRangePicker from "@/components/ui/DateRangePicker";
import Pagination from "@/components/ui/Pagination";
import DeleteConfirmModal from "@/components/ui/DeleteConfirmModal";
import {
  StitchingIssueRecord,
  stitchingIssueService,
} from "./services/stitchingIssue.service";

function fmtDate(val?: string | null): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "-";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`;
}

const COLS_LIST = [
  "SpiNo",
  "LotProduct",
  "Date",
  "Party",
  "WorksiteType",
  "Qty",
  "BundleCount",
  "ExpDate",
  "Status",
  "PreparedBy",
] as const;

type ColKey = (typeof COLS_LIST)[number];

const COL_LABELS: Record<ColKey, string> = {
  SpiNo: "SPI No.",
  LotProduct: "Lot No. & Product SKU.",
  Date: "Date.",
  Party: "Party.",
  WorksiteType: "Worksite Type.",
  Qty: "Total Qty.",
  BundleCount: "Bundles.",
  ExpDate: "Exp. Date.",
  Status: "Status.",
  PreparedBy: "Prepared By.",
};

function statusBadgeClass(status: string): string {
  switch ((status || "").toLowerCase()) {
    case "accepted":
    case "completed":
      return "border-emerald-500/40 bg-emerald-500/10 text-emerald-500";
    case "open":
    case "pending":
      return "border-amber-500/40 bg-amber-500/10 text-amber-500";
    case "closed":
      return "border-rose-500/40 bg-rose-500/10 text-rose-500";
    default:
      return "border-slate-300 dark:border-white/[0.12] bg-slate-100 dark:bg-white/[0.05] text-slate-600 dark:text-slate-300";
  }
}

export default function StitchingIssueView() {
  const router = useRouter();
  const [issues, setIssues] = useState<StitchingIssueRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Filters
  const [productSkuFilter, setProductSkuFilter] = useState("");
  const [lotNoFilter, setLotNoFilter] = useState("");
  const [partyFilter, setPartyFilter] = useState("");
  const [dateRange, setDateRange] = useState<{
    start: Date | null;
    end: Date | null;
  }>({ start: null, end: null });
  const [globalSearch, setGlobalSearch] = useState("");

  // Sorting & Menus
  const [sortConfig, setSortConfig] = useState<{
    key: ColKey;
    dir: "asc" | "desc";
  } | null>(null);
  const [colsOpen, setColsOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const colsRef = useRef<HTMLDivElement>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsRef = useRef<HTMLDivElement>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<(typeof issues)[number] | null>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number }>({
    top: 0,
    left: 0,
  });

  // Pagination
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const [visibleCols, setVisibleCols] = useState<Record<ColKey, boolean>>({
    SpiNo: true,
    LotProduct: true,
    Date: true,
    Party: true,
    WorksiteType: true,
    Qty: true,
    BundleCount: true,
    ExpDate: true,
    Status: true,
    PreparedBy: true,
  });

  const loadIssues = useCallback(async () => {
    try {
      setLoading(true);
      const data = await stitchingIssueService.getAll();
      setIssues(data.issues || []);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load Stitching Issues");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadIssues();
  }, [loadIssues]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest("[data-spi-cols]")) {
        setColsOpen(false);
      }
      if (!target.closest("[data-spi-settings]")) {
        setSettingsOpen(false);
      }
      if (
        !(e.target as HTMLElement)?.closest?.("[data-spi-action-menu]") &&
        !(e.target as HTMLElement)?.closest?.("[data-spi-action-btn]")
      ) {
        setOpenMenuId(null);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const toggleSort = (key: ColKey) => {
    setSortConfig((prev) => {
      if (!prev || prev.key !== key) return { key, dir: "asc" };
      if (prev.dir === "asc") return { key, dir: "desc" };
      return null;
    });
  };

  const hasActiveFilters = Boolean(
    productSkuFilter.trim() ||
      lotNoFilter.trim() ||
      partyFilter.trim() ||
      dateRange.start ||
      dateRange.end ||
      globalSearch.trim()
  );

  const filteredIssues = useMemo(() => {
    const skuQ = productSkuFilter.trim().toLowerCase();
    const lotQ = lotNoFilter.trim().toLowerCase();
    const partyQ = partyFilter.trim().toLowerCase();
    const gQ = globalSearch.trim().toLowerCase();

    const base = issues.filter((item) => {
      if (skuQ && !(item.productSku || "").toLowerCase().includes(skuQ))
        return false;
      if (lotQ && !(item.lotNo || "").toLowerCase().includes(lotQ))
        return false;
      if (partyQ && !(item.partyName || "").toLowerCase().includes(partyQ))
        return false;

      if (dateRange.start || dateRange.end) {
        const d = new Date(item.issueDate);
        if (Number.isNaN(d.getTime())) return false;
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

      if (gQ) {
        const hay = [
          item.spiNo,
          item.lotNo,
          item.productSku,
          item.partyName,
          item.worksiteType,
          item.status,
          item.preparedBy,
          fmtDate(item.issueDate),
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(gQ)) return false;
      }
      return true;
    });

    if (!sortConfig) return base;
    const { key, dir } = sortConfig;
    const mul = dir === "asc" ? 1 : -1;
    return [...base].sort((a, b) => {
      switch (key) {
        case "SpiNo":
          return (a.spiNo || "").localeCompare(b.spiNo || "") * mul;
        case "LotProduct":
          return (a.lotNo || "").localeCompare(b.lotNo || "") * mul;
        case "Date":
          return (
            (new Date(a.issueDate || 0).getTime() -
              new Date(b.issueDate || 0).getTime()) *
            mul
          );
        case "ExpDate":
          return (
            (new Date(a.expDate || 0).getTime() -
              new Date(b.expDate || 0).getTime()) *
            mul
          );
        case "Party":
          return (a.partyName || "").localeCompare(b.partyName || "") * mul;
        case "WorksiteType":
          return (
            (a.worksiteType || "").localeCompare(b.worksiteType || "") * mul
          );
        case "Qty":
          return (Number(a.qty || 0) - Number(b.qty || 0)) * mul;
        case "BundleCount":
          return (Number(a.bundleCount || 0) - Number(b.bundleCount || 0)) * mul;
        case "Status":
          return (a.status || "").localeCompare(b.status || "") * mul;
        case "PreparedBy":
          return (a.preparedBy || "").localeCompare(b.preparedBy || "") * mul;
        default:
          return 0;
      }
    });
  }, [
    issues,
    productSkuFilter,
    lotNoFilter,
    partyFilter,
    dateRange,
    globalSearch,
    sortConfig,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredIssues.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedIssues = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredIssues.slice(start, start + pageSize);
  }, [filteredIssues, safePage, pageSize]);

  const totals = useMemo(() => {
    return filteredIssues.reduce(
      (acc, item) => ({
        qty: acc.qty + Number(item.qty || 0),
        bundleCount: acc.bundleCount + Number(item.bundleCount || 0),
      }),
      { qty: 0, bundleCount: 0 }
    );
  }, [filteredIssues]);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setDeletingId(deleteTarget.id);
      await stitchingIssueService.remove(deleteTarget.id);
      setIssues((prev) => prev.filter((i) => i.id !== deleteTarget.id));
      toast.success("Stitching issue deleted.");
      setDeleteTarget(null);
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete Stitching Issue");
    } finally {
      setDeletingId(null);
    }
  };

  const resetAllFilters = () => {
    setProductSkuFilter("");
    setLotNoFilter("");
    setPartyFilter("");
    setDateRange({ start: null, end: null });
    setGlobalSearch("");
    setPage(1);
  };

  return (
    <DashboardLayout fitViewport title="Issue [ Stitching ]">
      <div className="h-full min-h-0 flex flex-col gap-3 overflow-hidden font-sans min-w-0 w-full">
        {/* Header */}
        <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
              <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/40 shrink-0">
                <Scissors className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
              </div>
              <div className="space-y-1 min-w-0">
                <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black text-[#0A0E1A] dark:text-white tracking-tight truncate">
                  Issue [ Stitching ]
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 truncate">
                  Manage Stitching Process Issue
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 md:flex md:items-center gap-2 sm:gap-2.5 w-full md:w-auto shrink-0">
              <button
                type="button"
                onClick={() =>
                  router.push(
                    "/dashboard/production/in-house/stitching/issue/create?mode=scan"
                  )
                }
                className="inline-flex min-h-[40px] min-[425px]:h-11 items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-xs min-[425px]:text-sm font-bold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer transition-all whitespace-nowrap"
              >
                <span>Create By</span>
                <QrCode className="w-4 h-4 text-[#B88728] dark:text-[#E8C16D] shrink-0" />
              </button>

              <button
                type="button"
                onClick={() =>
                  router.push(
                    "/dashboard/production/in-house/stitching/issue/create"
                  )
                }
                className="inline-flex min-h-[40px] min-[425px]:h-11 items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-5 rounded-2xl bg-[#E8C16D] dark:bg-[#F5C451] hover:bg-[#dfb558] dark:hover:bg-[#e0b040] text-xs min-[425px]:text-sm font-bold text-[#0A0E1A] dark:text-[#080B11] shadow-xs cursor-pointer transition-all whitespace-nowrap"
              >
                <Plus className="w-4 h-4 stroke-[2.75] shrink-0" />
                <span>Create By Manual</span>
              </button>
            </div>
          </div>
        </section>

        {/* Filter Bar */}
        <section className="relative rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3 sm:p-3.5 shadow-sm">
          {/* Mobile, Tablet & Laptop (< 1280px) */}
          <div className="xl:hidden space-y-2.5">
            <div className="relative flex flex-wrap items-center gap-2">
              {/* Global Search */}
              <div className="relative order-1 w-full min-[375px]:flex-1 min-[375px]:w-auto min-[425px]:min-w-[110px] md:order-2">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={globalSearch}
                  onChange={(e) => {
                    setGlobalSearch(e.target.value);
                    setPage(1);
                  }}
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
                  filtersOpen || hasActiveFilters
                    ? "border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D]"
                    : "border-[#E7E0D2] dark:border-white/[0.08] bg-[#FFF9EC]/60 dark:bg-[#1A160E]/60 text-[#B88728] dark:text-[#E8C16D]"
                }`}
              >
                <Filter className="w-4 h-4 shrink-0" />
                <span className="inline min-[375px]:hidden">Filters</span>
              </button>

              {/* Columns + Settings + Reset */}
              <div className="order-3 shrink-0 min-[375px]:w-full min-[425px]:order-2 min-[425px]:w-auto md:order-3 flex items-center gap-2">
                <div className="static sm:relative flex-1 min-[425px]:flex-none" data-spi-cols>
                  <button
                    type="button"
                    onClick={() => {
                      setColsOpen((o) => !o);
                      setSettingsOpen(false);
                    }}
                    title="Columns"
                    className="w-full min-[425px]:w-auto inline-flex items-center justify-center gap-1.5 h-10 sm:h-11 px-2.5 min-[375px]:px-3.5 min-[425px]:px-3 md:px-3.5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-xs font-semibold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer whitespace-nowrap"
                  >
                    <Columns3 className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D] shrink-0" />
                    <span className="hidden min-[375px]:inline">Columns</span>
                  </button>

                  {colsOpen && (
                    <div className="absolute left-0 right-0 top-full sm:left-auto sm:right-0 sm:top-auto mt-1.5 w-auto sm:w-52 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] shadow-xl p-1.5 z-30">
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

                <div className="static sm:relative shrink-0" data-spi-settings>
                  <button
                    type="button"
                    onClick={() => {
                      setSettingsOpen((o) => !o);
                      setColsOpen(false);
                    }}
                    title="Table Settings"
                    className={`grid h-10 w-10 sm:h-11 sm:w-11 place-items-center rounded-2xl border cursor-pointer ${
                      settingsOpen
                        ? "border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D]"
                        : "border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#B88728] dark:text-[#F5C451] hover:border-[#E8C16D]"
                    }`}
                  >
                    <SlidersHorizontal className="w-4 h-4" />
                  </button>

                  {settingsOpen && (
                    <div className="absolute left-0 right-0 top-full sm:left-auto sm:right-0 sm:top-auto mt-1.5 w-auto sm:w-52 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] shadow-xl overflow-hidden z-30">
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
                            resetAllFilters();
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
                  onClick={loadIssues}
                  title="Refresh"
                  className="grid h-10 w-10 sm:h-11 sm:w-11 place-items-center rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-rose-500 hover:bg-rose-100 dark:hover:bg-rose-500/20 cursor-pointer shrink-0"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}
                  />
                </button>
              </div>
            </div>

            {filtersOpen && (
              <div className="pt-2.5 border-t border-[#E7E0D2]/60 dark:border-white/[0.06] grid grid-cols-2 md:grid-cols-4 gap-2">
                <div className="relative min-w-0">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={productSkuFilter}
                    onChange={(e) => {
                      setProductSkuFilter(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Product SKU"
                    className="h-10 sm:h-11 w-full pl-8 pr-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                  />
                </div>

                <div className="relative min-w-0">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={lotNoFilter}
                    onChange={(e) => {
                      setLotNoFilter(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Lot No"
                    className="h-10 sm:h-11 w-full pl-8 pr-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                  />
                </div>

                <div className="relative min-w-0">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={partyFilter}
                    onChange={(e) => {
                      setPartyFilter(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Party"
                    className="h-10 sm:h-11 w-full pl-8 pr-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                  />
                </div>

                <div className="min-w-0">
                  <DateRangePicker
                    align="end"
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
                    placeholder="Select Date"
                    className="w-full min-w-0 sm:min-w-0"
                    triggerClassName="h-10 sm:h-11 py-0 w-full sm:w-full min-w-0 sm:min-w-0 px-3 rounded-2xl text-xs sm:text-xs border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Desktop (>= 1280px) */}
          <div className="hidden xl:flex flex-wrap items-center gap-2">
            <div className="grid h-10 w-9 place-items-center rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] shrink-0">
              <Filter className="w-4 h-4" />
            </div>

            <div className="relative flex-1 min-w-[115px] sm:basis-0 sm:min-w-[90px] xl:flex-none xl:basis-auto">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={productSkuFilter}
                onChange={(e) => {
                  setProductSkuFilter(e.target.value);
                  setPage(1);
                }}
                placeholder="Product SKU"
                className="h-10 w-full xl:w-36 pl-8 pr-3 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
              />
            </div>

            <div className="relative flex-1 min-w-[100px] sm:basis-0 sm:min-w-[85px] xl:flex-none xl:basis-auto">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={lotNoFilter}
                onChange={(e) => {
                  setLotNoFilter(e.target.value);
                  setPage(1);
                }}
                placeholder="Lot No"
                className="h-10 w-full xl:w-28 pl-8 pr-3 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
              />
            </div>

            <div className="relative flex-1 min-w-[110px] sm:basis-0 sm:min-w-[85px] xl:flex-none xl:basis-auto">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={partyFilter}
                onChange={(e) => {
                  setPartyFilter(e.target.value);
                  setPage(1);
                }}
                placeholder="Party"
                className="h-10 w-full xl:w-32 pl-8 pr-3 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
              />
            </div>

            <div className="flex-1 min-w-[130px] sm:basis-0 sm:min-w-[115px] xl:flex-none xl:basis-auto xl:w-40">
              <DateRangePicker
                from={dateRange.start ?? undefined}
                to={dateRange.end ?? undefined}
                onChange={({ from, to }) => {
                  setDateRange({ start: from ?? null, end: to ?? null });
                  setPage(1);
                }}
                placeholder="Select Date"
              />
            </div>

            <div className="contents xl:flex xl:items-center xl:gap-2 xl:ml-auto">
              <div className="relative flex-1 min-w-[120px] sm:basis-0 sm:min-w-[100px] xl:flex-none xl:basis-auto">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={globalSearch}
                  onChange={(e) => {
                    setGlobalSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Global search.."
                  className="h-10 w-full xl:w-44 pl-8 pr-3 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                />
              </div>

              <div className="relative shrink-0" ref={colsRef} data-spi-cols>
                <button
                  type="button"
                  onClick={() => setColsOpen((o) => !o)}
                  className="inline-flex items-center gap-1.5 h-10 px-3 rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-xs font-semibold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer whitespace-nowrap"
                >
                  <Columns3 className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                  <span>Columns</span>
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

              <div className="relative shrink-0" ref={settingsRef} data-spi-settings>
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
                          resetAllFilters();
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
                onClick={loadIssues}
                title="Refresh"
                className="grid h-10 w-9 place-items-center rounded-full border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-rose-500 hover:bg-rose-100 dark:hover:bg-rose-500/20 cursor-pointer shrink-0"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}
                />
              </button>
            </div>
          </div>
        </section>

        {/* Table */}
        <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 overflow-auto">
            <table className="w-full text-left border-collapse min-w-[1150px] text-sm">
              <thead>
                <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] uppercase tracking-wider whitespace-nowrap">
                  <th className="py-3 px-3.5 w-12">No.</th>
                  {visibleCols.SpiNo && (
                    <th
                      onClick={() => toggleSort("SpiNo")}
                      className="py-3 px-3 cursor-pointer select-none"
                    >
                      SPI No.
                    </th>
                  )}
                  {visibleCols.LotProduct && (
                    <th
                      onClick={() => toggleSort("LotProduct")}
                      className="py-3 px-3 cursor-pointer select-none"
                    >
                      Lot No. & Product SKU.
                    </th>
                  )}
                  {visibleCols.Date && (
                    <th
                      onClick={() => toggleSort("Date")}
                      className="py-3 px-3 cursor-pointer select-none"
                    >
                      Date.
                    </th>
                  )}
                  {visibleCols.Party && (
                    <th
                      onClick={() => toggleSort("Party")}
                      className="py-3 px-3 cursor-pointer select-none"
                    >
                      Party.
                    </th>
                  )}
                  {visibleCols.WorksiteType && (
                    <th
                      onClick={() => toggleSort("WorksiteType")}
                      className="py-3 px-3 cursor-pointer select-none"
                    >
                      Worksite Type.
                    </th>
                  )}
                  {visibleCols.Qty && (
                    <th
                      onClick={() => toggleSort("Qty")}
                      className="py-3 px-3 text-right cursor-pointer select-none"
                    >
                      Total Qty.
                    </th>
                  )}
                  {visibleCols.BundleCount && (
                    <th
                      onClick={() => toggleSort("BundleCount")}
                      className="py-3 px-3 text-right cursor-pointer select-none"
                    >
                      Bundles.
                    </th>
                  )}
                  {visibleCols.ExpDate && (
                    <th
                      onClick={() => toggleSort("ExpDate")}
                      className="py-3 px-3 cursor-pointer select-none"
                    >
                      Exp. Date.
                    </th>
                  )}
                  {visibleCols.Status && (
                    <th
                      onClick={() => toggleSort("Status")}
                      className="py-3 px-3 cursor-pointer select-none"
                    >
                      Status.
                    </th>
                  )}
                  {visibleCols.PreparedBy && (
                    <th
                      onClick={() => toggleSort("PreparedBy")}
                      className="py-3 px-3 cursor-pointer select-none"
                    >
                      Prepared By.
                    </th>
                  )}
                  <th className="py-3 px-3 text-center w-16">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#E7E0D2]/70 dark:divide-white/[0.06] text-xs">
                {loading ? (
                  <tr>
                    <td colSpan={12} className="py-12 text-center text-slate-400">
                      Loading Stitching Issues...
                    </td>
                  </tr>
                ) : pagedIssues.length === 0 ? (
                  <tr>
                    <td colSpan={12} className="py-12 text-center text-slate-400">
                      No Stitching Issues found. Click &quot;Create By Manual&quot;
                      to create one.
                    </td>
                  </tr>
                ) : (
                  pagedIssues.map((item, idx) => {
                    const rowNo = (safePage - 1) * pageSize + idx + 1;
                    const lotEntries =
                      Array.isArray(item.lots) && item.lots.length > 0
                        ? item.lots
                        : item.lotNo
                        ? [
                            {
                              lotNo: item.lotNo,
                              productSku: item.productSku,
                            },
                          ]
                        : [];

                    return (
                      <tr
                        key={item.id}
                        className="hover:bg-[#FEFAEE]/60 dark:hover:bg-white/[0.02] transition-colors"
                      >
                        <td className="py-2.5 px-3.5 text-slate-400 font-medium">
                          {rowNo}
                        </td>
                        {visibleCols.SpiNo && (
                          <td className="py-3 px-3 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() =>
                                router.push(
                                  `/dashboard/production/in-house/stitching/issue/view/${item.id}`
                                )
                              }
                              className="inline-flex items-center px-3 py-1 rounded-full border border-[#E8C16D]/50 bg-[#FFF9EC] dark:bg-[#1A160E] text-[11px] font-mono font-bold text-[#B88728] dark:text-[#E8C16D] hover:border-[#E8C16D] cursor-pointer transition-colors"
                            >
                              {item.spiNo}
                            </button>
                          </td>
                        )}
                        {visibleCols.LotProduct && (
                          <td className="py-2.5 px-3">
                            <div className="space-y-1">
                              {lotEntries.length === 0 ? (
                                <span className="text-slate-400">-</span>
                              ) : (
                                lotEntries.map((l, i) => (
                                  <div key={`${l.lotNo}-${i}`}>
                                    <div className="font-mono font-bold text-[#0A0E1A] dark:text-white flex items-center gap-1.5">
                                      <span className="h-1.5 w-1.5 rounded-full bg-[#E8C16D]" />
                                      <span>{l.lotNo}</span>
                                    </div>
                                    <div className="text-[11px] text-slate-400 pl-3">
                                      {l.productSku || "-"}
                                    </div>
                                  </div>
                                ))
                              )}
                            </div>
                          </td>
                        )}
                        {visibleCols.Date && (
                          <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {fmtDate(item.issueDate)}
                          </td>
                        )}
                        {visibleCols.Party && (
                          <td className="py-2.5 px-3 font-semibold text-[#0A0E1A] dark:text-white whitespace-nowrap">
                            {item.partyName || "-"}
                          </td>
                        )}
                        {visibleCols.WorksiteType && (
                          <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {item.worksiteType || "In House"}
                          </td>
                        )}
                        {visibleCols.Qty && (
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-[#0A0E1A] dark:text-white">
                            {Number(item.qty || 0).toLocaleString()}
                          </td>
                        )}
                        {visibleCols.BundleCount && (
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-[#0A0E1A] dark:text-white">
                            {Number(item.bundleCount || 0).toLocaleString()}
                          </td>
                        )}
                        {visibleCols.ExpDate && (
                          <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {fmtDate(item.expDate)}
                          </td>
                        )}
                        {visibleCols.Status && (
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${statusBadgeClass(
                                item.status
                              )}`}
                            >
                              {item.status || "Accepted"}
                            </span>
                          </td>
                        )}
                        {visibleCols.PreparedBy && (
                          <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {item.preparedBy || "-"}
                          </td>
                        )}
                        <td className="py-2.5 px-3 text-center">
                          <button
                            type="button"
                            data-spi-action-btn
                            onClick={(e) => {
                              if (openMenuId === item.id) {
                                setOpenMenuId(null);
                                return;
                              }
                              const rect = (
                                e.currentTarget as HTMLButtonElement
                              ).getBoundingClientRect();
                              const spaceBelow = window.innerHeight - rect.bottom;
                              const top =
                                spaceBelow < 150 ? rect.top - 125 : rect.bottom + 6;
                              const left = Math.max(8, rect.right - 150);
                              setMenuPos({ top, left });
                              setOpenMenuId(item.id);
                            }}
                            className="h-7 w-7 inline-flex items-center justify-center rounded-lg hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] text-slate-500 cursor-pointer"
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>

              {!loading && filteredIssues.length > 0 && (
                <tfoot>
                  <tr className="border-t border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/60 dark:bg-[#0B101C] text-xs font-bold">
                    <td className="py-3 px-3.5 text-[#0A0E1A] dark:text-white whitespace-nowrap">
                      Total. {filteredIssues.length}
                    </td>
                    {visibleCols.SpiNo && <td />}
                    {visibleCols.LotProduct && <td />}
                    {visibleCols.Date && <td />}
                    {visibleCols.Party && <td />}
                    {visibleCols.WorksiteType && <td />}
                    {visibleCols.Qty && (
                      <td className="py-3 px-3 text-right font-mono text-[#0A0E1A] dark:text-white whitespace-nowrap">
                        <span className="text-[11px] font-sans font-semibold text-slate-400 mr-2">
                          Sum.
                        </span>
                        {totals.qty.toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </td>
                    )}
                    {visibleCols.BundleCount && (
                      <td className="py-3 px-3 text-right font-mono text-[#0A0E1A] dark:text-white whitespace-nowrap">
                        <span className="text-[11px] font-sans font-semibold text-slate-400 mr-2">
                          Sum.
                        </span>
                        {totals.bundleCount.toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </td>
                    )}
                    {visibleCols.ExpDate && <td />}
                    {visibleCols.Status && <td />}
                    {visibleCols.PreparedBy && <td />}
                    <td />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>

          <Pagination
            page={safePage}
            totalPages={totalPages}
            totalRecords={filteredIssues.length}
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
        typeof document !== "undefined" &&
        (() => {
          const activeItem = issues.find((x) => x.id === openMenuId);
          if (!activeItem) return null;
          return createPortal(
            <div
              data-spi-action-menu
              style={{ top: menuPos.top, left: menuPos.left }}
              className="fixed z-50 w-40 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] shadow-2xl p-1.5 text-left"
            >
              <button
                type="button"
                onClick={() => {
                  setOpenMenuId(null);
                  router.push(
                    `/dashboard/production/in-house/stitching/issue/view/${activeItem.id}`
                  );
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                <span>View</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpenMenuId(null);
                  router.push(
                    `/dashboard/production/in-house/stitching/issue/create?id=${activeItem.id}`
                  );
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                <span>Edit</span>
              </button>
              <div className="my-1 border-t border-[#E7E0D2]/70 dark:border-white/[0.08]" />
              <button
                type="button"
                disabled={deletingId === activeItem.id}
                onClick={() => {
                  const target = activeItem;
                  setOpenMenuId(null);
                  setDeleteTarget(target);
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-semibold text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            </div>,
            document.body
          );
        })()}

      <DeleteConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Stitching Issue"
        itemLabel={deleteTarget?.spiNo}
        loading={Boolean(deleteTarget && deletingId === deleteTarget.id)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </DashboardLayout>
  );
}
