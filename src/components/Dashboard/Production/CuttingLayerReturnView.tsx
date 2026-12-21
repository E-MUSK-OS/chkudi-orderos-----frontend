"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  Calculator,
  Check,
  Columns3,
  FileText,
  Filter,
  Layers,
  MoreHorizontal,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import DateRangePicker from "@/components/ui/DateRangePicker";
import Pagination from "@/components/ui/Pagination";
import DeleteConfirmModal from "@/components/ui/DeleteConfirmModal";
import {
  CuttingLayerReturnRecord,
  cuttingLayerReturnService,
} from "./services/cuttingLayerReturn.service";

function fmtDate(val?: string | null): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "-";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`;
}

const COLS_LIST = [
  "CplrNo",
  "LotProduct",
  "Date",
  "Party",
  "WorksiteType",
  "PreparedBy",
  "NoOfBatch",
  "NoOfLayers",
  "NoOfPcs",
] as const;

type ColKey = (typeof COLS_LIST)[number];

const COL_LABELS: Record<ColKey, string> = {
  CplrNo: "CPLR No.",
  LotProduct: "Lot No. & Product SKU.",
  Date: "Date.",
  Party: "Party.",
  WorksiteType: "Worksite Type.",
  PreparedBy: "PreparedBy.",
  NoOfBatch: "No. of Batch.",
  NoOfLayers: "No. of Layers.",
  NoOfPcs: "No. of Pcs.",
};

export default function CuttingLayerReturnView() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [records, setRecords] = useState<CuttingLayerReturnRecord[]>([]);

  const [skuSearch, setSkuSearch] = useState("");
  const [lotSearch, setLotSearch] = useState("");
  const [partySearch, setPartySearch] = useState("");
  const [dateRange, setDateRange] = useState<{
    from?: Date;
    to?: Date;
  }>({});
  const [globalSearch, setGlobalSearch] = useState("");

  const [visibleCols, setVisibleCols] = useState<Record<ColKey, boolean>>({
    CplrNo: true,
    LotProduct: true,
    Date: true,
    Party: true,
    WorksiteType: true,
    PreparedBy: true,
    NoOfBatch: true,
    NoOfLayers: true,
    NoOfPcs: true,
  });
  const [colsMenuOpen, setColsMenuOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const colsRef = useRef<HTMLDivElement>(null);

  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number } | null>(
    null
  );
  const [deleteTarget, setDeleteTarget] = useState<CuttingLayerReturnRecord | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(20);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const data = await cuttingLayerReturnService.getAll();
      setRecords(data.records || []);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load Layer & Return records");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && !target.closest("[data-cplr-cols]")) {
        setColsMenuOpen(false);
      }
      setOpenMenuId(null);
      setMenuPos(null);
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const resetFilters = () => {
    setSkuSearch("");
    setLotSearch("");
    setPartySearch("");
    setDateRange({});
    setGlobalSearch("");
    setPage(1);
  };

  const filtered = useMemo(() => {
    const skuQ = skuSearch.trim().toLowerCase();
    const lotQ = lotSearch.trim().toLowerCase();
    const partyQ = partySearch.trim().toLowerCase();
    const globQ = globalSearch.trim().toLowerCase();

    return records.filter((rec) => {
      const lotsArr = Array.isArray(rec.lots) ? rec.lots : [];
      const allLotsText = [
        rec.lotNo,
        ...lotsArr.map((l) => l.lotNo || ""),
      ]
        .join(" ")
        .toLowerCase();
      const allSkusText = [
        rec.productSku,
        ...lotsArr.map((l) => l.productSku || ""),
      ]
        .join(" ")
        .toLowerCase();

      if (skuQ && !allSkusText.includes(skuQ)) return false;
      if (lotQ && !allLotsText.includes(lotQ)) return false;
      if (
        partyQ &&
        !(rec.partyName || "").toLowerCase().includes(partyQ)
      ) {
        return false;
      }

      if (dateRange.from || dateRange.to) {
        const d = rec.entryDate ? new Date(rec.entryDate) : null;
        if (!d || Number.isNaN(d.getTime())) return false;
        const dayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate());
        if (dateRange.from) {
          const fromD = new Date(
            dateRange.from.getFullYear(),
            dateRange.from.getMonth(),
            dateRange.from.getDate()
          );
          if (dayStart < fromD) return false;
        }
        if (dateRange.to) {
          const toD = new Date(
            dateRange.to.getFullYear(),
            dateRange.to.getMonth(),
            dateRange.to.getDate()
          );
          if (dayStart > toD) return false;
        }
      }

      if (globQ) {
        const hay = [
          rec.cplrNo,
          allLotsText,
          allSkusText,
          rec.partyName,
          rec.worksiteType,
          rec.preparedBy,
          rec.remarks,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(globQ)) return false;
      }

      return true;
    });
  }, [records, skuSearch, lotSearch, partySearch, dateRange, globalSearch]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / rowsPerPage));
  const safePage = Math.min(page, totalPages);
  const paginated = useMemo(() => {
    const start = (safePage - 1) * rowsPerPage;
    return filtered.slice(start, start + rowsPerPage);
  }, [filtered, safePage, rowsPerPage]);

  const sums = useMemo(() => {
    return filtered.reduce(
      (acc, r) => ({
        batch: acc.batch + (Number(r.noOfBatch) || 0),
        layers: acc.layers + (Number(r.noOfLayers) || 0),
        pcs: acc.pcs + (Number(r.noOfPcs) || 0),
      }),
      { batch: 0, layers: 0, pcs: 0 }
    );
  }, [filtered]);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeletingId(deleteTarget.id);
    try {
      await cuttingLayerReturnService.remove(deleteTarget.id);
      toast.success(`${deleteTarget.cplrNo} deleted.`);
      setDeleteTarget(null);
      loadData();
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete record");
    } finally {
      setDeletingId(null);
    }
  };

  const activeMenuRecord = openMenuId
    ? filtered.find((r) => r.id === openMenuId) || null
    : null;

  return (
    <DashboardLayout fitViewport title="Layer & Material Return [ Cutting ]">
      <div className="h-full min-h-0 flex flex-col gap-3 overflow-hidden font-sans min-w-0 w-full">
        {/* Header */}
        <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/40 shrink-0">
                <Layers className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
              </div>
              <div className="space-y-1.5 min-w-0">
                <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black tracking-tight text-[#0A0E1A] dark:text-white truncate">
                  Layer &amp; Material Return [ Cutting ]
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  Manage Cutting Layer and Return records.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                router.push(
                  "/dashboard/production/in-house/cutting/layer-return/create"
                )
              }
              className="inline-flex w-full md:w-auto min-h-[40px] min-[425px]:h-11 items-center justify-center gap-1.5 rounded-2xl border border-transparent bg-[#E8C16D] dark:bg-[#F5C451] px-3.5 sm:px-4 text-xs min-[425px]:text-sm font-bold text-[#0A0E1A] dark:text-[#080B11] transition-all shadow-xs hover:bg-[#d4af5a] dark:hover:bg-[#e0b040] active:scale-[0.98] cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4 stroke-[2.75]" />
              <span>Create</span>
            </button>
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
                  filtersOpen ||
                  Boolean(
                    skuSearch ||
                      lotSearch ||
                      partySearch ||
                      dateRange.from ||
                      dateRange.to
                  )
                    ? "border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D]"
                    : "border-[#E7E0D2] dark:border-white/[0.08] bg-[#FFF9EC]/60 dark:bg-[#1A160E]/60 text-[#B88728] dark:text-[#E8C16D]"
                }`}
              >
                <Filter className="w-4 h-4 shrink-0" />
                <span className="inline min-[375px]:hidden">Filters</span>
              </button>

              {/* Columns + Reset */}
              <div className="order-3 shrink-0 min-[375px]:w-full min-[425px]:order-2 min-[425px]:w-auto md:order-3 flex items-center gap-2">
                <div className="static sm:relative flex-1 min-[425px]:flex-none" data-cplr-cols>
                  <button
                    type="button"
                    onClick={() => setColsMenuOpen((o) => !o)}
                    title="Columns"
                    className="w-full min-[425px]:w-auto inline-flex items-center justify-center gap-1.5 h-10 sm:h-11 px-2.5 min-[375px]:px-3.5 min-[425px]:px-3 md:px-3.5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-xs font-semibold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer"
                  >
                    <Columns3 className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D] shrink-0" />
                    <span className="hidden min-[375px]:inline">Columns</span>
                  </button>

                  {colsMenuOpen && (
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
                          className="w-full flex items-center justify-between px-3 py-1.5 rounded-xl text-xs text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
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

                <button
                  type="button"
                  onClick={resetFilters}
                  title="Reset filters"
                  className="grid h-10 w-10 sm:h-11 sm:w-11 shrink-0 place-items-center rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-500/20 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {filtersOpen && (
              <div className="pt-2.5 border-t border-[#E7E0D2]/60 dark:border-white/[0.06] grid grid-cols-2 md:grid-cols-4 gap-2">
                <div className="relative min-w-0">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={skuSearch}
                    onChange={(e) => {
                      setSkuSearch(e.target.value);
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
                    value={lotSearch}
                    onChange={(e) => {
                      setLotSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder="LotNo"
                    className="h-10 sm:h-11 w-full pl-8 pr-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                  />
                </div>

                <div className="relative min-w-0">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={partySearch}
                    onChange={(e) => {
                      setPartySearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Party"
                    className="h-10 sm:h-11 w-full pl-8 pr-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                  />
                </div>

                <DateRangePicker
                  from={dateRange.from}
                  to={dateRange.to}
                  onChange={(r) => {
                    setDateRange(r);
                    setPage(1);
                  }}
                  onClear={() => {
                    setDateRange({});
                    setPage(1);
                  }}
                  placeholder="Select Date"
                  align="end"
                  className="w-full min-w-0 sm:min-w-0"
                  triggerClassName="h-10 sm:h-11 py-0 w-full min-w-0 sm:min-w-0 px-3 rounded-2xl text-xs border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
                />
              </div>
            )}
          </div>

          {/* Desktop (>= 1280px): Original Bar */}
          <div className="hidden xl:flex flex-wrap items-center gap-2">
            <div className="grid h-10 w-10 sm:h-11 sm:w-11 place-items-center rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] shrink-0">
              <Filter className="w-4 h-4" />
            </div>

            <div className="relative flex-1 min-w-[140px] xl:flex-none">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={skuSearch}
                onChange={(e) => {
                  setSkuSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Product SKU"
                className="h-10 sm:h-11 w-full xl:w-36 2xl:w-40 pl-8 pr-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
              />
            </div>

            <div className="relative flex-1 min-w-[110px] xl:flex-none">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={lotSearch}
                onChange={(e) => {
                  setLotSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="LotNo"
                className="h-10 sm:h-11 w-full xl:w-32 2xl:w-36 pl-8 pr-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
              />
            </div>

            <div className="relative flex-1 min-w-[110px] xl:flex-none">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={partySearch}
                onChange={(e) => {
                  setPartySearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Party"
                className="h-10 sm:h-11 w-full xl:w-32 2xl:w-36 pl-8 pr-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
              />
            </div>

            <div className="w-full sm:w-auto sm:flex-1 sm:min-w-[160px] xl:flex-none">
              <DateRangePicker
                from={dateRange.from}
                to={dateRange.to}
                onChange={(r) => {
                  setDateRange(r);
                  setPage(1);
                }}
                onClear={() => {
                  setDateRange({});
                  setPage(1);
                }}
                placeholder="Select Date"
                align="end"
                triggerClassName="h-10 sm:h-11 sm:h-10 sm:h-11 py-0 w-full xl:w-auto sm:min-w-0 xl:min-w-[165px] 2xl:min-w-[220px] px-3.5 rounded-2xl text-xs border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
              />
            </div>

            <div className="flex items-center gap-2 w-full xl:w-auto xl:ml-auto flex-wrap sm:flex-nowrap">
              <div className="relative w-full sm:w-auto sm:flex-1 xl:flex-none">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={globalSearch}
                  onChange={(e) => {
                    setGlobalSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Global search.."
                  className="h-10 sm:h-11 w-full xl:w-44 2xl:w-48 pl-8 pr-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                />
              </div>

              <div className="relative" data-cplr-cols>
                <button
                  type="button"
                  onClick={() => setColsMenuOpen((o) => !o)}
                  className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-3.5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-xs font-semibold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer"
                >
                  <Columns3 className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                  <span>Columns</span>
                </button>

                {colsMenuOpen && (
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
                        className="w-full flex items-center justify-between px-3 py-1.5 rounded-xl text-xs text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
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

              <button
                type="button"
                onClick={resetFilters}
                title="Reset filters"
                className="grid h-10 w-10 sm:h-11 sm:w-11 place-items-center rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-500/20 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </section>

        {/* Table */}
        <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 w-full overflow-auto custom-scrollbar">
            <table className="w-full text-left border-collapse min-w-[1040px] font-sans text-sm">
              <thead>
 <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] tracking-wider whitespace-nowrap">
 <th className="py-2.5 sm:py-3 px-3 text-left w-12">No.</th>
 {visibleCols.CplrNo && (
 <th className="py-2.5 sm:py-3 px-3 text-left">CPLR No.</th>
 )}
 {visibleCols.LotProduct && (
 <th className="py-2.5 sm:py-3 px-3 text-left">Lot No. &amp; Product SKU.</th>
 )}
 {visibleCols.Date && <th className="py-2.5 sm:py-3 px-3 text-left">Date.</th>}
 {visibleCols.Party && <th className="py-2.5 sm:py-3 px-3 text-left">Party.</th>}
 {visibleCols.WorksiteType && (
 <th className="py-2.5 sm:py-3 px-3 text-left">Worksite Type.</th>
 )}
 {visibleCols.PreparedBy && (
 <th className="py-2.5 sm:py-3 px-3 text-left">PreparedBy.</th>
 )}
 {visibleCols.NoOfBatch && (
 <th className="py-2.5 sm:py-3 px-3 text-left">
 <span className="inline-flex items-center gap-1 justify-start">
 <Calculator className="w-3 h-3" />
 No. of Batch.
 </span>
 </th>
 )}
 {visibleCols.NoOfLayers && (
 <th className="py-2.5 sm:py-3 px-3 text-left">
 <span className="inline-flex items-center gap-1 justify-start">
 <Calculator className="w-3 h-3" />
 No. of Layers.
 </span>
 </th>
 )}
 {visibleCols.NoOfPcs && (
 <th className="py-2.5 sm:py-3 px-3 text-left">
 <span className="inline-flex items-center gap-1 justify-start">
 <Calculator className="w-3 h-3" />
 No. of Pcs.
 </span>
 </th>
 )}
 <th className="py-2.5 sm:py-3 px-3 text-left w-16">Actions</th>
 </tr>
 </thead>

              <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.05] text-sm bg-white dark:bg-[#0F1626]">
                {loading ? (
                  <tr>
                    <td
                      colSpan={11}
                      className="py-16 text-center text-xs text-slate-400"
                    >
                      Loading Layer &amp; Return records...
                    </td>
                  </tr>
                ) : paginated.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="py-16 text-center">
                      <div className="flex flex-col items-center justify-center gap-2 text-slate-400">
                        <div className="grid h-11 w-11 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/30">
                          <Layers className="w-5 h-5" />
                        </div>
                        <p className="text-xs font-semibold">
                          No Layer &amp; Return records found
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  paginated.map((rec, idx) => {
                    const lotsList =
                      Array.isArray(rec.lots) && rec.lots.length > 0
                        ? rec.lots
                        : rec.lotNo || rec.productSku
                          ? [{ lotNo: rec.lotNo, productSku: rec.productSku }]
                          : [];

                    return (
                      <tr
                        key={rec.id}
                        className="hover:bg-[#FFFDF7] dark:hover:bg-white/[0.02] transition-colors"
                      >
                        <td className="py-3 px-3 text-left font-mono text-slate-400">
                          {(safePage - 1) * rowsPerPage + idx + 1}
                        </td>
                        {visibleCols.CplrNo && (
                          <td className="py-3 px-3 whitespace-nowrap text-left">
                            <button
                              type="button"
                              onClick={() =>
                                router.push(
                                  `/dashboard/production/in-house/cutting/layer-return/create?id=${rec.id}`
                                )
                              }
                              className="inline-flex items-center px-2.5 py-1 rounded-full border border-[#E8C16D]/50 bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] font-mono font-bold text-[11px] hover:bg-[#FFF3D6] dark:hover:bg-[#262014] cursor-pointer"
                            >
                              {rec.cplrNo}
                            </button>
                          </td>
                        )}
                        {visibleCols.LotProduct && (
                          <td className="py-3 px-3 text-left">
                            {lotsList.length === 0 ? (
                              <span className="text-slate-400">-</span>
                            ) : (
                              <div className="space-y-1">
                                {lotsList.map((l, i) => (
                                  <div key={i} className="leading-tight">
                                    <div className="flex items-center gap-1.5 font-mono font-bold text-[#0A0E1A] dark:text-white">
                                      <span className="w-1.5 h-1.5 rounded-full bg-[#E8C16D]" />
                                      <span>{l.lotNo || "-"}</span>
                                    </div>
                                    <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 pl-3 uppercase">
                                      {l.productSku || "-"}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </td>
                        )}
                        {visibleCols.Date && (
                          <td className="py-3 px-3 whitespace-nowrap font-mono text-[#0A0E1A] dark:text-slate-200 text-left">
                            {fmtDate(rec.entryDate)}
                          </td>
                        )}
                        {visibleCols.Party && (
                          <td className="py-3 px-3 font-semibold text-[#0A0E1A] dark:text-white text-left">
                            {rec.partyName || "-"}
                          </td>
                        )}
                        {visibleCols.WorksiteType && (
                          <td className="py-3 px-3 text-slate-600 dark:text-slate-300 text-left">
                            {rec.worksiteType || "In House"}
                          </td>
                        )}
                        {visibleCols.PreparedBy && (
                          <td className="py-3 px-3 text-slate-600 dark:text-slate-300 text-left">
                            {rec.preparedBy || "-"}
                          </td>
                        )}
                        {visibleCols.NoOfBatch && (
                          <td className="py-3 px-3 text-left font-mono font-bold text-[#0A0E1A] dark:text-white">
                            {Number(rec.noOfBatch || 0)}
                          </td>
                        )}
                        {visibleCols.NoOfLayers && (
                          <td className="py-3 px-3 text-left font-mono font-bold text-[#0A0E1A] dark:text-white">
                            {Number(rec.noOfLayers || 0)}
                          </td>
                        )}
                        {visibleCols.NoOfPcs && (
                          <td className="py-3 px-3 text-left font-mono font-bold text-[#B88728] dark:text-[#E8C16D]">
                            {Number(rec.noOfPcs || 0)}
                          </td>
                        )}
                        <td className="py-3 px-3 text-left">
                          <button
                            type="button"
                            onMouseDown={(e) => e.stopPropagation()}
                            onClick={(e) => {
                              const rect =
                                e.currentTarget.getBoundingClientRect();
                              setOpenMenuId(
                                openMenuId === rec.id ? null : rec.id
                              );
                              setMenuPos({
                                top: rect.bottom + 6,
                                left: Math.max(8, rect.right - 150),
                              });
                            }}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-[#0A0E1A] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>

              <tfoot>
                <tr className="bg-[#FEFAEE]/70 dark:bg-[#080B11] border-t border-[#E7E0D2] dark:border-white/[0.08] text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-white">
                  <td colSpan={7} className="py-3 sm:py-3.5.5 px-4">
                    Total. {filtered.length}
                  </td>
                  {visibleCols.NoOfBatch && (
                    <td className="py-3 sm:py-3.5.5 px-3 text-left font-mono">
                      <span className="text-slate-400 mr-1.5 font-sans font-semibold">
                        Sum.
                      </span>
                      {sums.batch.toLocaleString("en-IN", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </td>
                  )}
                  {visibleCols.NoOfLayers && (
                    <td className="py-3 sm:py-3.5.5 px-3 text-left font-mono">
                      <span className="text-slate-400 mr-1.5 font-sans font-semibold">
                        Sum.
                      </span>
                      {sums.layers.toLocaleString("en-IN", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </td>
                  )}
                  {visibleCols.NoOfPcs && (
                    <td className="py-3 sm:py-3.5.5 px-3 text-left font-mono text-[#B88728] dark:text-[#E8C16D]">
                      <span className="text-slate-400 mr-1.5 font-sans font-semibold">
                        Sum.
                      </span>
                      {sums.pcs.toLocaleString("en-IN", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </td>
                  )}
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>

          <Pagination
            page={safePage}
            totalPages={totalPages}
            totalRecords={filtered.length}
            pageSize={rowsPerPage}
            itemName="entries"
            variant="theme"
            onPageChange={setPage}
            onPageSizeChange={(n) => {
              setRowsPerPage(n);
              setPage(1);
            }}
            className="px-3 sm:px-6 py-3 border-t border-[#E7E0D2]/70 dark:border-white/[0.08] bg-[#FEFAEE]/40 dark:bg-[#080B11]/40"
          />
        </section>

        {activeMenuRecord &&
          menuPos &&
          typeof document !== "undefined" &&
          createPortal(
            <div
              onMouseDown={(e) => e.stopPropagation()}
              style={{ top: menuPos.top, left: menuPos.left }}
              className="fixed z-50 w-40 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] shadow-2xl p-1.5 text-xs"
            >
              <button
                type="button"
                onClick={() => {
                  const id = activeMenuRecord.id;
                  setOpenMenuId(null);
                  router.push(
                    `/dashboard/production/in-house/cutting/layer-return/create?id=${id}`
                  );
                }}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5 text-slate-400" />
                <span>Edit</span>
              </button>
            </div>,
            document.body
          )}
      </div>

      <DeleteConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Cutting Layer Return"
        itemLabel={deleteTarget?.cplrNo}
        loading={Boolean(deleteTarget && deletingId === deleteTarget.id)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </DashboardLayout>
  );
}
