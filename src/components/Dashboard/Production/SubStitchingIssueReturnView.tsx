"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  ArrowUpDown,
  Check,
  ClipboardList,
  Columns3,
  FileText,
  Filter,
  MoreHorizontal,
  Pencil,
  Plus,
  RefreshCw,
  Repeat,
  Search,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import DateRangePicker from "@/components/ui/DateRangePicker";
import Pagination from "@/components/ui/Pagination";
import DeleteConfirmModal from "@/components/ui/DeleteConfirmModal";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import {
  SubStitchingIssueReturnRecord,
  subStitchingIssueReturnService,
} from "./services/subStitchingIssueReturn.service";

function fmtDate(val?: string | null): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "-";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`;
}

const COLS_LIST = [
  "SrNo",
  "LotProduct",
  "Date",
  "Master",
  "Worker",
  "Process",
  "Type",
  "IssueQty",
  "ReceivedQty",
  "ShortQty",
] as const;

type ColKey = (typeof COLS_LIST)[number];

const COL_LABELS: Record<ColKey, string> = {
  SrNo: "Sr. No.",
  LotProduct: "Lot No. & Product SKU.",
  Date: "Date.",
  Master: "Master.",
  Worker: "Worker.",
  Process: "Process.",
  Type: "Type.",
  IssueQty: "Issue Qty.",
  ReceivedQty: "Received Qty.",
  ShortQty: "Short Qty.",
};

const PROCESS_FILTER_OPTIONS = [
  { value: "", label: "All Process" },
  { value: "Sub Stitching", label: "Sub Stitching" },
  { value: "Kaj", label: "Kaj" },
  { value: "Button", label: "Button" },
  { value: "Overlock", label: "Overlock" },
  { value: "Bar Tack", label: "Bar Tack" },
  { value: "Thread Cutting", label: "Thread Cutting" },
];

const TYPE_FILTER_OPTIONS = [
  { value: "", label: "All Type" },
  { value: "Issue", label: "Issue" },
  { value: "Return", label: "Return" },
  { value: "Return & Issue", label: "Return & Issue" },
];

function typeBadgeClass(t: string): string {
  switch ((t || "").toLowerCase()) {
    case "issue":
      return "border-sky-500/40 bg-sky-500/10 text-sky-500";
    case "return":
      return "border-emerald-500/40 bg-emerald-500/10 text-emerald-500";
    case "return & issue":
      return "border-amber-500/40 bg-amber-500/10 text-amber-500";
    default:
      return "border-slate-300 dark:border-white/[0.12] bg-slate-100 dark:bg-white/[0.05] text-slate-600 dark:text-slate-300";
  }
}

export default function SubStitchingIssueReturnView() {
  const router = useRouter();
  const [records, setRecords] = useState<SubStitchingIssueReturnRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Filters
  const [skuFilter, setSkuFilter] = useState("");
  const [lotFilter, setLotFilter] = useState("");
  const [masterFilter, setMasterFilter] = useState("");
  const [workerFilter, setWorkerFilter] = useState("");
  const [processFilter, setProcessFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [dateRange, setDateRange] = useState<{
    start: Date | null;
    end: Date | null;
  }>({ start: null, end: null });
  const [globalSearch, setGlobalSearch] = useState("");

  // Sort & Menus
  const [sortConfig, setSortConfig] = useState<{
    key: ColKey;
    dir: "asc" | "desc";
  } | null>(null);
  const [colsOpen, setColsOpen] = useState(false);
  const colsRef = useRef<HTMLDivElement>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsRef = useRef<HTMLDivElement>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<(typeof records)[number] | null>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number }>({
    top: 0,
    left: 0,
  });

  // Pagination
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const [visibleCols, setVisibleCols] = useState<Record<ColKey, boolean>>({
    SrNo: true,
    LotProduct: true,
    Date: true,
    Master: true,
    Worker: true,
    Process: true,
    Type: true,
    IssueQty: true,
    ReceivedQty: true,
    ShortQty: true,
  });

  const loadRecords = useCallback(async () => {
    try {
      setLoading(true);
      const data = await subStitchingIssueReturnService.getAll();
      setRecords(data.records || []);
    } catch (err: any) {
      toast.error(
        err?.message || "Failed to load Sub Stitching Issue & Return records"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (colsRef.current && !colsRef.current.contains(e.target as Node)) {
        setColsOpen(false);
      }
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
      }
      if (
        !(e.target as HTMLElement)?.closest?.("[data-ssir-action-menu]") &&
        !(e.target as HTMLElement)?.closest?.("[data-ssir-action-btn]")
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
    skuFilter.trim() ||
      lotFilter.trim() ||
      masterFilter.trim() ||
      workerFilter.trim() ||
      processFilter ||
      typeFilter ||
      dateRange.start ||
      dateRange.end ||
      globalSearch.trim()
  );

  const filteredRecords = useMemo(() => {
    const skuQ = skuFilter.trim().toLowerCase();
    const lotQ = lotFilter.trim().toLowerCase();
    const mQ = masterFilter.trim().toLowerCase();
    const wQ = workerFilter.trim().toLowerCase();
    const gQ = globalSearch.trim().toLowerCase();

    const base = records.filter((r) => {
      if (skuQ && !(r.productSku || "").toLowerCase().includes(skuQ))
        return false;
      if (lotQ && !(r.lotNo || "").toLowerCase().includes(lotQ)) return false;
      if (mQ && !(r.masterName || "").toLowerCase().includes(mQ)) return false;
      if (wQ && !(r.workerName || "").toLowerCase().includes(wQ)) return false;
      if (processFilter && r.processName !== processFilter) return false;
      if (typeFilter && r.recordType !== typeFilter) return false;

      if (dateRange.start || dateRange.end) {
        const d = new Date(r.entryDate);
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
          r.srNo,
          r.lotNo,
          r.productSku,
          r.masterName,
          r.workerName,
          r.processName,
          r.recordType,
          fmtDate(r.entryDate),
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
        case "SrNo":
          return (a.srNo || "").localeCompare(b.srNo || "") * mul;
        case "LotProduct":
          return (a.lotNo || "").localeCompare(b.lotNo || "") * mul;
        case "Date":
          return (
            (new Date(a.entryDate || 0).getTime() -
              new Date(b.entryDate || 0).getTime()) *
            mul
          );
        case "Master":
          return (a.masterName || "").localeCompare(b.masterName || "") * mul;
        case "Worker":
          return (a.workerName || "").localeCompare(b.workerName || "") * mul;
        case "Process":
          return (a.processName || "").localeCompare(b.processName || "") * mul;
        case "Type":
          return (a.recordType || "").localeCompare(b.recordType || "") * mul;
        case "IssueQty":
          return (Number(a.issueQty || 0) - Number(b.issueQty || 0)) * mul;
        case "ReceivedQty":
          return (
            (Number(a.receivedQty || 0) - Number(b.receivedQty || 0)) * mul
          );
        case "ShortQty":
          return (Number(a.shortQty || 0) - Number(b.shortQty || 0)) * mul;
        default:
          return 0;
      }
    });
  }, [
    records,
    skuFilter,
    lotFilter,
    masterFilter,
    workerFilter,
    processFilter,
    typeFilter,
    dateRange,
    globalSearch,
    sortConfig,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedRecords = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredRecords.slice(start, start + pageSize);
  }, [filteredRecords, safePage, pageSize]);

  const totals = useMemo(() => {
    return filteredRecords.reduce(
      (acc, r) => ({
        issueQty: acc.issueQty + Number(r.issueQty || 0),
        receivedQty: acc.receivedQty + Number(r.receivedQty || 0),
        shortQty: acc.shortQty + Number(r.shortQty || 0),
      }),
      { issueQty: 0, receivedQty: 0, shortQty: 0 }
    );
  }, [filteredRecords]);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setDeletingId(deleteTarget.id);
      await subStitchingIssueReturnService.remove(deleteTarget.id);
      setRecords((prev) => prev.filter((r) => r.id !== deleteTarget.id));
      toast.success("Record deleted.");
      setDeleteTarget(null);
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete record");
    } finally {
      setDeletingId(null);
    }
  };

  const resetAllFilters = () => {
    setSkuFilter("");
    setLotFilter("");
    setMasterFilter("");
    setWorkerFilter("");
    setProcessFilter("");
    setTypeFilter("");
    setDateRange({ start: null, end: null });
    setGlobalSearch("");
    setPage(1);
  };

  return (
    <DashboardLayout fitViewport title="ISSUE & RETURN [ Sub Stitching ]">
      <div className="h-full min-h-0 flex flex-col gap-3 overflow-hidden font-sans min-w-0 w-full">
        {/* Header */}
        <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="grid h-10 w-10 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/40 shrink-0">
                <Repeat className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h1 className="text-base sm:text-xl font-black text-[#0A0E1A] dark:text-white tracking-tight">
                  ISSUE &amp; RETURN [ Sub Stitching ]
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Sub Stitching
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                router.push(
                  "/dashboard/production/in-house/stitching/sub-stitching/issue-return/create"
                )
              }
              className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl bg-[#E8C16D] dark:bg-[#F5C451] hover:bg-[#dfb558] dark:hover:bg-[#e0b040] text-xs font-bold text-[#0A0E1A] dark:text-[#080B11] shadow-xs cursor-pointer transition-all whitespace-nowrap ml-auto"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create</span>
            </button>
          </div>
        </section>

        {/* Filter Bar */}
        <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3 sm:p-3.5 shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
            <div className="grid h-10 w-9 place-items-center rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] shrink-0">
              <Filter className="w-4 h-4" />
            </div>

            <div className="relative flex-1 min-w-[115px] sm:basis-0 sm:min-w-[85px] xl:flex-none xl:basis-auto">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={skuFilter}
                onChange={(e) => {
                  setSkuFilter(e.target.value);
                  setPage(1);
                }}
                placeholder="Product SKU."
                className="h-10 w-full xl:w-36 pl-8 pr-3 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
              />
            </div>

            <div className="relative flex-1 min-w-[100px] sm:basis-0 sm:min-w-[80px] xl:flex-none xl:basis-auto">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={lotFilter}
                onChange={(e) => {
                  setLotFilter(e.target.value);
                  setPage(1);
                }}
                placeholder="Lot No."
                className="h-10 w-full xl:w-32 pl-8 pr-3 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
              />
            </div>

            <div className="relative flex-1 min-w-[100px] sm:basis-0 sm:min-w-[80px] xl:flex-none xl:basis-auto">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={masterFilter}
                onChange={(e) => {
                  setMasterFilter(e.target.value);
                  setPage(1);
                }}
                placeholder="Master"
                className="h-10 w-full xl:w-32 pl-8 pr-3 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
              />
            </div>

            <div className="relative flex-1 min-w-[100px] sm:basis-0 sm:min-w-[80px] xl:flex-none xl:basis-auto">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={workerFilter}
                onChange={(e) => {
                  setWorkerFilter(e.target.value);
                  setPage(1);
                }}
                placeholder="Worker"
                className="h-10 w-full xl:w-32 pl-8 pr-3 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
              />
            </div>

            <div className="flex-1 min-w-[110px] sm:basis-0 sm:min-w-[95px] xl:flex-none xl:basis-auto xl:w-36">
              <ThemeSelectDropdown
                value={processFilter}
                onChange={(v) => {
                  setProcessFilter(v);
                  setPage(1);
                }}
                options={PROCESS_FILTER_OPTIONS}
                placeholder="Process"
                usePortal
                className="w-full"
                buttonClassName="w-full justify-between !h-10 !min-h-0 !py-0 px-3 text-xs rounded-full border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11]"
              />
            </div>

            <div className="flex-1 min-w-[105px] sm:basis-0 sm:min-w-[90px] xl:flex-none xl:basis-auto xl:w-32">
              <ThemeSelectDropdown
                value={typeFilter}
                onChange={(v) => {
                  setTypeFilter(v);
                  setPage(1);
                }}
                options={TYPE_FILTER_OPTIONS}
                placeholder="Type"
                usePortal
                className="w-full"
                buttonClassName="w-full justify-between !h-10 !min-h-0 !py-0 px-3 text-xs rounded-full border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11]"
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
                triggerClassName="!h-10 !min-h-0 !py-0"
              />
            </div>

            <div className="contents xl:flex xl:items-center xl:gap-2 xl:ml-auto">
              <div className="relative flex-1 min-w-[120px] sm:basis-0 sm:min-w-[95px] xl:flex-none xl:basis-auto">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={globalSearch}
                  onChange={(e) => {
                    setGlobalSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Global search..."
                  className="h-10 w-full xl:w-44 pl-8 pr-3 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                />
              </div>

              <div className="relative shrink-0" ref={colsRef}>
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

              <div className="relative shrink-0" ref={settingsRef}>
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
                onClick={loadRecords}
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
                  {visibleCols.SrNo && (
                    <th
                      onClick={() => toggleSort("SrNo")}
                      className="py-3 px-3 cursor-pointer select-none"
                    >
                      Sr. No.
                    </th>
                  )}
                  {visibleCols.LotProduct && (
                    <th
                      onClick={() => toggleSort("LotProduct")}
                      className="py-3 px-3 cursor-pointer select-none"
                    >
                      Lot No. &amp; Product SKU.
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
                  {visibleCols.Master && (
                    <th
                      onClick={() => toggleSort("Master")}
                      className="py-3 px-3 cursor-pointer select-none"
                    >
                      Master.
                    </th>
                  )}
                  {visibleCols.Worker && (
                    <th
                      onClick={() => toggleSort("Worker")}
                      className="py-3 px-3 cursor-pointer select-none"
                    >
                      Worker.
                    </th>
                  )}
                  {visibleCols.Process && (
                    <th
                      onClick={() => toggleSort("Process")}
                      className="py-3 px-3 cursor-pointer select-none"
                    >
                      Process.
                    </th>
                  )}
                  {visibleCols.Type && (
                    <th
                      onClick={() => toggleSort("Type")}
                      className="py-3 px-3 cursor-pointer select-none"
                    >
                      Type.
                    </th>
                  )}
                  {visibleCols.IssueQty && (
                    <th
                      onClick={() => toggleSort("IssueQty")}
                      className="py-3 px-3 text-right cursor-pointer select-none"
                    >
                      Issue Qty.
                    </th>
                  )}
                  {visibleCols.ReceivedQty && (
                    <th
                      onClick={() => toggleSort("ReceivedQty")}
                      className="py-3 px-3 text-right cursor-pointer select-none"
                    >
                      Received Qty.
                    </th>
                  )}
                  {visibleCols.ShortQty && (
                    <th
                      onClick={() => toggleSort("ShortQty")}
                      className="py-3 px-3 text-right cursor-pointer select-none"
                    >
                      Short Qty.
                    </th>
                  )}
                  <th className="py-3 px-3 text-center w-16">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#E7E0D2]/70 dark:divide-white/[0.06] text-xs">
                {loading ? (
                  <tr>
                    <td colSpan={12} className="py-12 text-center text-slate-400">
                      Loading Sub Stitching records...
                    </td>
                  </tr>
                ) : pagedRecords.length === 0 ? (
                  <tr>
                    <td colSpan={12} className="py-14 text-center">
                      <div className="flex flex-col items-center justify-center gap-2 text-slate-400">
                        <div className="grid h-11 w-11 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/30">
                          <ClipboardList className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-semibold">
                          No data available
                        </span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  pagedRecords.map((item, idx) => {
                    const rowNo = (safePage - 1) * pageSize + idx + 1;
                    const lotEntries =
                      Array.isArray(item.lots) && item.lots.length > 0
                        ? item.lots
                        : item.lotNo
                        ? [{ lotNo: item.lotNo, productSku: item.productSku }]
                        : [];

                    return (
                      <tr
                        key={item.id}
                        className="hover:bg-[#FEFAEE]/60 dark:hover:bg-white/[0.02] transition-colors"
                      >
                        <td className="py-3 px-3.5 text-slate-400 font-medium">
                          {rowNo}
                        </td>
                        {visibleCols.SrNo && (
                          <td className="py-3 px-3 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() =>
                                router.push(
                                  `/dashboard/production/in-house/stitching/sub-stitching/issue-return/view/${item.id}`
                                )
                              }
                              className="inline-flex items-center px-3 py-1 rounded-full border border-[#E8C16D]/50 bg-[#FFF9EC] dark:bg-[#1A160E] text-[11px] font-mono font-bold text-[#B88728] dark:text-[#E8C16D] hover:border-[#E8C16D] cursor-pointer transition-colors"
                            >
                              {item.srNo}
                            </button>
                          </td>
                        )}
                        {visibleCols.LotProduct && (
                          <td className="py-3 px-3">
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
                          <td className="py-3 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {fmtDate(item.entryDate)}
                          </td>
                        )}
                        {visibleCols.Master && (
                          <td className="py-3 px-3 font-semibold text-[#0A0E1A] dark:text-white whitespace-nowrap">
                            {item.masterName || "-"}
                          </td>
                        )}
                        {visibleCols.Worker && (
                          <td className="py-3 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {item.workerName || "-"}
                          </td>
                        )}
                        {visibleCols.Process && (
                          <td className="py-3 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {item.processName || "Sub Stitching"}
                          </td>
                        )}
                        {visibleCols.Type && (
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${typeBadgeClass(
                                item.recordType
                              )}`}
                            >
                              {item.recordType || "Issue"}
                            </span>
                          </td>
                        )}
                        {visibleCols.IssueQty && (
                          <td className="py-3 px-3 text-right font-mono font-bold text-[#0A0E1A] dark:text-white">
                            {Number(item.issueQty || 0).toFixed(2)}
                          </td>
                        )}
                        {visibleCols.ReceivedQty && (
                          <td className="py-3 px-3 text-right font-mono font-bold text-emerald-500">
                            {Number(item.receivedQty || 0).toFixed(2)}
                          </td>
                        )}
                        {visibleCols.ShortQty && (
                          <td className="py-3 px-3 text-right font-mono font-bold text-rose-500">
                            {Number(item.shortQty || 0).toFixed(2)}
                          </td>
                        )}
                        <td className="py-3 px-3 text-center">
                          <button
                            type="button"
                            data-ssir-action-btn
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

              <tfoot>
                <tr className="border-t border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/60 dark:bg-[#0B101C] text-xs font-bold">
                  <td className="py-3 px-3.5 text-[#0A0E1A] dark:text-white whitespace-nowrap">
                    Total. {filteredRecords.length}
                  </td>
                  {visibleCols.SrNo && <td />}
                  {visibleCols.LotProduct && <td />}
                  {visibleCols.Date && <td />}
                  {visibleCols.Master && <td />}
                  {visibleCols.Worker && <td />}
                  {visibleCols.Process && <td />}
                  {visibleCols.Type && <td />}
                  {visibleCols.IssueQty && (
                    <td className="py-3 px-3 text-right font-mono text-[#0A0E1A] dark:text-white whitespace-nowrap">
                      <span className="text-[11px] font-sans font-semibold text-slate-400 mr-2">
                        Sum.
                      </span>
                      {totals.issueQty.toFixed(2)}
                    </td>
                  )}
                  {visibleCols.ReceivedQty && (
                    <td className="py-3 px-3 text-right font-mono text-[#0A0E1A] dark:text-white whitespace-nowrap">
                      <span className="text-[11px] font-sans font-semibold text-slate-400 mr-2">
                        Sum.
                      </span>
                      {totals.receivedQty.toFixed(2)}
                    </td>
                  )}
                  {visibleCols.ShortQty && (
                    <td className="py-3 px-3 text-right font-mono text-[#0A0E1A] dark:text-white whitespace-nowrap">
                      <span className="text-[11px] font-sans font-semibold text-slate-400 mr-2">
                        Sum.
                      </span>
                      {totals.shortQty.toFixed(2)}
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
        typeof document !== "undefined" &&
        (() => {
          const activeItem = records.find((x) => x.id === openMenuId);
          if (!activeItem) return null;
          return createPortal(
            <div
              data-ssir-action-menu
              style={{ top: menuPos.top, left: menuPos.left }}
              className="fixed z-50 w-40 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] shadow-2xl p-1.5 text-left"
            >
              <button
                type="button"
                onClick={() => {
                  setOpenMenuId(null);
                  router.push(
                    `/dashboard/production/in-house/stitching/sub-stitching/issue-return/view/${activeItem.id}`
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
                    `/dashboard/production/in-house/stitching/sub-stitching/issue-return/create?id=${activeItem.id}`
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
        title="Delete Sub Stitching Issue & Return"
        itemLabel={deleteTarget?.srNo}
        loading={Boolean(deleteTarget && deletingId === deleteTarget.id)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </DashboardLayout>
  );
}
