"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  ArrowUpDown,
  Check,
  ClipboardList,
  Columns3,
  Filter,
  LayoutGrid,
  Megaphone,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Table2,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import Pagination from "@/components/ui/Pagination";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import {
  SubStitchingStatusRecord,
  subStitchingStatusService,
} from "./services/subStitchingStatus.service";

const PROCESS_BASE_OPTIONS = [
  "Sub Stitching",
  "Thread Cutting",
  "Kaj / Button",
  "Button Hole",
  "Overlock",
  "Bartack",
  "Labeling",
  "Checking",
  "Press / Iron",
];

type ColKey =
  | "LotSku"
  | "Master"
  | "Worker"
  | "Process"
  | "IssueQty"
  | "ReceivedQty"
  | "ShortQty"
  | "PendingQty";

const COLS_LIST: ColKey[] = [
  "LotSku",
  "Master",
  "Worker",
  "Process",
  "IssueQty",
  "ReceivedQty",
  "ShortQty",
  "PendingQty",
];

const COL_LABELS: Record<ColKey, string> = {
  LotSku: "Lot No. & Product SKU.",
  Master: "Master.",
  Worker: "Worker.",
  Process: "Process.",
  IssueQty: "Issue Qty.",
  ReceivedQty: "Received Qty.",
  ShortQty: "Short Qty.",
  PendingQty: "Pending Qty.",
};

export default function SubStitchingStatusView() {
  const [loading, setLoading] = useState(true);
  const [records, setRecords] = useState<SubStitchingStatusRecord[]>([]);

  const [lotSearch, setLotSearch] = useState("");
  const [skuSearch, setSkuSearch] = useState("");
  const [masterSearch, setMasterSearch] = useState("");
  const [workerSearch, setWorkerSearch] = useState("");
  const [processFilter, setProcessFilter] = useState("");
  const [globalSearch, setGlobalSearch] = useState("");
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");

  const [colsOpen, setColsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const colsRef = useRef<HTMLDivElement>(null);
  const settingsRef = useRef<HTMLDivElement>(null);

  const [visibleCols, setVisibleCols] = useState<Record<ColKey, boolean>>({
    LotSku: true,
    Master: true,
    Worker: true,
    Process: true,
    IssueQty: true,
    ReceivedQty: true,
    ShortQty: true,
    PendingQty: true,
  });

  const [sortConfig, setSortConfig] = useState<{
    key: "lotNo" | "masterName" | "workerName" | "processName" | "issueQty" | "receivedQty" | "shortQty" | "pendingQty";
    dir: "asc" | "desc";
  } | null>(null);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    try {
      const res = await subStitchingStatusService.getAll();
      setRecords(Array.isArray(res?.records) ? res.records : []);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load Sub Stitching status");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (colsRef.current && !colsRef.current.contains(e.target as Node)) {
        setColsOpen(false);
      }
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const processOptions = useMemo(() => {
    const set = new Set<string>(PROCESS_BASE_OPTIONS);
    records.forEach((r) => {
      if (r.processName) set.add(r.processName);
    });
    return [
      { value: "", label: "All Process" },
      ...Array.from(set).map((p) => ({ value: p, label: p })),
    ];
  }, [records]);

  const hasActiveFilters = Boolean(
    lotSearch || skuSearch || masterSearch || workerSearch || processFilter || globalSearch
  );

  const filteredRecords = useMemo(() => {
    const lq = lotSearch.trim().toLowerCase();
    const sq = skuSearch.trim().toLowerCase();
    const mq = masterSearch.trim().toLowerCase();
    const wq = workerSearch.trim().toLowerCase();
    const pq = processFilter.trim().toLowerCase();
    const gq = globalSearch.trim().toLowerCase();

    const list = records.filter((r) => {
      if (lq && !r.lotNo.toLowerCase().includes(lq)) return false;
      if (sq && !(r.productSku || "").toLowerCase().includes(sq)) return false;
      if (mq && !(r.masterName || "").toLowerCase().includes(mq)) return false;
      if (wq && !(r.workerName || "").toLowerCase().includes(wq)) return false;
      if (pq && (r.processName || "").toLowerCase() !== pq) return false;
      if (gq) {
        const hay = [r.lotNo, r.productSku, r.masterName, r.workerName, r.processName]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(gq)) return false;
      }
      return true;
    });

    if (!sortConfig) return list;

    return [...list].sort((a, b) => {
      const { key, dir } = sortConfig;
      const mult = dir === "asc" ? 1 : -1;
      if (
        key === "issueQty" ||
        key === "receivedQty" ||
        key === "shortQty" ||
        key === "pendingQty"
      ) {
        return ((Number(a[key]) || 0) - (Number(b[key]) || 0)) * mult;
      }
      return String(a[key] || "").localeCompare(String(b[key] || "")) * mult;
    });
  }, [
    records,
    lotSearch,
    skuSearch,
    masterSearch,
    workerSearch,
    processFilter,
    globalSearch,
    sortConfig,
  ]);

  useEffect(() => {
    setPage(1);
  }, [lotSearch, skuSearch, masterSearch, workerSearch, processFilter, globalSearch]);

  const toggleSort = (
    key: NonNullable<typeof sortConfig>["key"]
  ) => {
    setSortConfig((prev) =>
      prev && prev.key === key
        ? prev.dir === "asc"
          ? { key, dir: "desc" }
          : null
        : { key, dir: "asc" }
    );
  };

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedRecords = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredRecords.slice(start, start + pageSize);
  }, [filteredRecords, safePage, pageSize]);

  const sums = useMemo(
    () =>
      filteredRecords.reduce(
        (acc, r) => {
          acc.issue += Number(r.issueQty || 0);
          acc.received += Number(r.receivedQty || 0);
          acc.short += Number(r.shortQty || 0);
          acc.pending += Number(r.pendingQty || 0);
          return acc;
        },
        { issue: 0, received: 0, short: 0, pending: 0 }
      ),
    [filteredRecords]
  );

  const leftColsCount =
    1 +
    (visibleCols.LotSku ? 1 : 0) +
    (visibleCols.Master ? 1 : 0) +
    (visibleCols.Worker ? 1 : 0) +
    (visibleCols.Process ? 1 : 0);

  const visibleColCount =
    leftColsCount +
    (visibleCols.IssueQty ? 1 : 0) +
    (visibleCols.ReceivedQty ? 1 : 0) +
    (visibleCols.ShortQty ? 1 : 0) +
    (visibleCols.PendingQty ? 1 : 0);

  return (
    <DashboardLayout fitViewport title="Status [ Sub Stitching ]">
      <div className="h-full min-h-0 flex flex-col gap-3 overflow-hidden">
        {/* Top Header Card */}
        <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] flex items-center justify-center shrink-0">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-extrabold tracking-tight uppercase text-[#0A0E1A] dark:text-white">
                Status [ Sub Stitching ]
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Track Sub Stitching lot-wise, master-wise, and worker-wise status.
              </p>
            </div>
          </div>
        </section>

        {/* Filter Bar — OrderOS List Template */}
        <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3 sm:p-3.5 shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
            <div className="grid h-10 w-9 place-items-center rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] shrink-0">
              <Filter className="w-4 h-4" />
            </div>

            <div className="relative flex-1 min-w-[110px] xl:flex-none">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={lotSearch}
                onChange={(e) => setLotSearch(e.target.value)}
                placeholder="Lot No."
                className="h-10 w-full xl:w-32 pl-8 pr-3 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
              />
            </div>

            <div className="relative flex-1 min-w-[110px] xl:flex-none">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={skuSearch}
                onChange={(e) => setSkuSearch(e.target.value)}
                placeholder="Product SKU."
                className="h-10 w-full xl:w-32 pl-8 pr-3 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
              />
            </div>

            <div className="relative flex-1 min-w-[110px] xl:flex-none">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={masterSearch}
                onChange={(e) => setMasterSearch(e.target.value)}
                placeholder="Master."
                className="h-10 w-full xl:w-32 pl-8 pr-3 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
              />
            </div>

            <div className="relative flex-1 min-w-[110px] xl:flex-none">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={workerSearch}
                onChange={(e) => setWorkerSearch(e.target.value)}
                placeholder="Worker."
                className="h-10 w-full xl:w-32 pl-8 pr-3 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
              />
            </div>

            <div className="flex-1 min-w-[125px] xl:flex-none xl:w-36">
              <ThemeSelectDropdown
                value={processFilter}
                onChange={setProcessFilter}
                options={processOptions}
                placeholder="All Process"
                usePortal
                className="w-full"
                buttonClassName="w-full justify-between !h-10 !min-h-0 !py-0 px-3 text-xs rounded-full border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11]"
              />
            </div>

            <div className="contents xl:flex xl:items-center xl:gap-2 xl:ml-auto">
              <div className="relative flex-1 min-w-[130px] xl:flex-none">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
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
                          setLotSearch("");
                          setSkuSearch("");
                          setMasterSearch("");
                          setWorkerSearch("");
                          setProcessFilter("");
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
                onClick={loadStatus}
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

        {/* Table / Grid Card */}
        <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden flex min-h-0 flex-1 flex-col">
          {loading ? (
            <div className="py-20 text-center text-xs text-slate-500 dark:text-slate-400">
              Loading Sub Stitching status...
            </div>
          ) : viewMode === "table" ? (
            <div className="min-h-0 flex-1 overflow-auto">
              <table className="w-full text-left border-collapse min-w-[960px] text-sm">
                <thead>
                  <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] uppercase tracking-wider whitespace-nowrap">
                    <th className="py-3 px-3.5 w-12">No.</th>
                    {visibleCols.LotSku && (
                      <th
                        onClick={() => toggleSort("lotNo")}
                        className="py-3 px-3.5 cursor-pointer hover:text-[#0A0E1A] dark:hover:text-white"
                      >
                        Lot No. &amp; Product SKU.
                      </th>
                    )}
                    {visibleCols.Master && (
                      <th
                        onClick={() => toggleSort("masterName")}
                        className="py-3 px-3.5 cursor-pointer hover:text-[#0A0E1A] dark:hover:text-white"
                      >
                        Master.
                      </th>
                    )}
                    {visibleCols.Worker && (
                      <th
                        onClick={() => toggleSort("workerName")}
                        className="py-3 px-3.5 cursor-pointer hover:text-[#0A0E1A] dark:hover:text-white"
                      >
                        Worker.
                      </th>
                    )}
                    {visibleCols.Process && (
                      <th
                        onClick={() => toggleSort("processName")}
                        className="py-3 px-3.5 cursor-pointer hover:text-[#0A0E1A] dark:hover:text-white"
                      >
                        Process.
                      </th>
                    )}
                    {visibleCols.IssueQty && (
                      <th
                        onClick={() => toggleSort("issueQty")}
                        className="py-3 px-3.5 text-right cursor-pointer hover:text-[#0A0E1A] dark:hover:text-white"
                      >
                        Issue Qty.
                      </th>
                    )}
                    {visibleCols.ReceivedQty && (
                      <th
                        onClick={() => toggleSort("receivedQty")}
                        className="py-3 px-3.5 text-right cursor-pointer hover:text-[#0A0E1A] dark:hover:text-white"
                      >
                        Received Qty.
                      </th>
                    )}
                    {visibleCols.ShortQty && (
                      <th
                        onClick={() => toggleSort("shortQty")}
                        className="py-3 px-3.5 text-right cursor-pointer hover:text-[#0A0E1A] dark:hover:text-white"
                      >
                        Short Qty.
                      </th>
                    )}
                    {visibleCols.PendingQty && (
                      <th
                        onClick={() => toggleSort("pendingQty")}
                        className="py-3 px-3.5 text-right cursor-pointer hover:text-[#0A0E1A] dark:hover:text-white"
                      >
                        Pending Qty.
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05] text-sm">
                  {pagedRecords.length === 0 ? (
                    <tr>
                      <td
                        colSpan={Math.max(1, visibleColCount)}
                        className="py-20 text-center"
                      >
                        <div className="flex flex-col items-center gap-2 text-slate-400">
                          <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/30 bg-[#FFF9EC] dark:bg-[#1A160E] text-[#E8C16D] flex items-center justify-center">
                            <ClipboardList className="w-5 h-5" />
                          </div>
                          <span className="text-xs font-medium">
                            No data available
                          </span>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    pagedRecords.map((row, idx) => (
                      <tr
                        key={row.id || row.rowKey}
                        className="hover:bg-[#FFF9EC]/45 dark:hover:bg-white/[0.02] transition-colors"
                      >
                        <td className="py-2.5 px-3.5 text-slate-500 dark:text-slate-400">
                          {(safePage - 1) * pageSize + idx + 1}
                        </td>
                        {visibleCols.LotSku && (
                          <td className="py-2.5 px-3.5">
                            <div className="font-bold text-[#0A0E1A] dark:text-white">
                              {row.lotNo}
                            </div>
                            {row.productSku && (
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                {row.productSku}
                              </div>
                            )}
                          </td>
                        )}
                        {visibleCols.Master && (
                          <td className="py-2.5 px-3.5 font-medium text-slate-800 dark:text-slate-200">
                            {row.masterName || "—"}
                          </td>
                        )}
                        {visibleCols.Worker && (
                          <td className="py-2.5 px-3.5 font-medium text-slate-800 dark:text-slate-200">
                            {row.workerName || "—"}
                          </td>
                        )}
                        {visibleCols.Process && (
                          <td className="py-2.5 px-3.5">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D]">
                              {row.processName || "Sub Stitching"}
                            </span>
                          </td>
                        )}
                        {visibleCols.IssueQty && (
                          <td className="py-2.5 px-3.5 text-right font-mono font-semibold text-[#0A0E1A] dark:text-white">
                            {Number(row.issueQty || 0).toFixed(2)}
                          </td>
                        )}
                        {visibleCols.ReceivedQty && (
                          <td className="py-2.5 px-3.5 text-right font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                            {Number(row.receivedQty || 0).toFixed(2)}
                          </td>
                        )}
                        {visibleCols.ShortQty && (
                          <td className="py-2.5 px-3.5 text-right font-mono font-semibold text-rose-600 dark:text-rose-400">
                            {Number(row.shortQty || 0).toFixed(2)}
                          </td>
                        )}
                        {visibleCols.PendingQty && (
                          <td className="py-2.5 px-3.5 text-right font-mono font-bold text-[#B88728] dark:text-[#E8C16D]">
                            {Number(row.pendingQty || 0).toFixed(2)}
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
                <tfoot>
                  <tr className="border-t border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/60 dark:bg-[#0B101C] text-xs font-bold">
                    <td colSpan={leftColsCount} className="py-3 px-3.5 text-[#0A0E1A] dark:text-white whitespace-nowrap">
                      Total. {filteredRecords.length}
                    </td>
                    {visibleCols.IssueQty && (
                      <td className="py-3 px-3.5 text-right font-mono text-[#0A0E1A] dark:text-white whitespace-nowrap">
                        <span className="text-[11px] font-sans font-semibold text-slate-400 mr-2">
                          Sum.
                        </span>
                        {sums.issue.toFixed(2)}
                      </td>
                    )}
                    {visibleCols.ReceivedQty && (
                      <td className="py-3 px-3.5 text-right font-mono text-[#0A0E1A] dark:text-white whitespace-nowrap">
                        <span className="text-[11px] font-sans font-semibold text-slate-400 mr-2">
                          Sum.
                        </span>
                        {sums.received.toFixed(2)}
                      </td>
                    )}
                    {visibleCols.ShortQty && (
                      <td className="py-3 px-3.5 text-right font-mono text-[#0A0E1A] dark:text-white whitespace-nowrap">
                        <span className="text-[11px] font-sans font-semibold text-slate-400 mr-2">
                          Sum.
                        </span>
                        {sums.short.toFixed(2)}
                      </td>
                    )}
                    {visibleCols.PendingQty && (
                      <td className="py-3 px-3.5 text-right font-mono text-[#0A0E1A] dark:text-white whitespace-nowrap">
                        <span className="text-[11px] font-sans font-semibold text-slate-400 mr-2">
                          Sum.
                        </span>
                        {sums.pending.toFixed(2)}
                      </td>
                    )}
                  </tr>
                </tfoot>
              </table>
            </div>
          ) : pagedRecords.length === 0 ? (
            <div className="py-20 text-center">
              <div className="flex flex-col items-center gap-2 text-slate-400">
                <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/30 bg-[#FFF9EC] dark:bg-[#1A160E] text-[#E8C16D] flex items-center justify-center">
                  <ClipboardList className="w-5 h-5" />
                </div>
                <span className="text-xs font-medium">No data available</span>
              </div>
            </div>
          ) : (
            <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
              {pagedRecords.map((row) => (
                <div
                  key={row.id || row.rowKey}
                  className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF7F2]/60 dark:bg-[#080B11] p-3.5 space-y-3 hover:border-[#E8C16D]/60 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-extrabold text-[#0A0E1A] dark:text-white truncate">
                        {row.lotNo}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {row.productSku || "—"}
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold border border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] shrink-0">
                      {row.processName || "Sub Stitching"}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.06] bg-white dark:bg-[#0F1626] px-2.5 py-1.5">
                      <div className="text-[10px] text-slate-400">Master</div>
                      <div className="font-semibold text-[#0A0E1A] dark:text-white truncate">
                        {row.masterName || "—"}
                      </div>
                    </div>
                    <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.06] bg-white dark:bg-[#0F1626] px-2.5 py-1.5">
                      <div className="text-[10px] text-slate-400">Worker</div>
                      <div className="font-semibold text-[#0A0E1A] dark:text-white truncate">
                        {row.workerName || "—"}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5 text-center">
                    <div className="rounded-xl bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.06] py-1.5 px-1">
                      <div className="text-[9px] text-slate-400">Issue</div>
                      <div className="text-xs font-bold text-[#0A0E1A] dark:text-white">
                        {row.issueQty}
                      </div>
                    </div>
                    <div className="rounded-xl bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.06] py-1.5 px-1">
                      <div className="text-[9px] text-slate-400">Recv</div>
                      <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                        {row.receivedQty}
                      </div>
                    </div>
                    <div className="rounded-xl bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.06] py-1.5 px-1">
                      <div className="text-[9px] text-slate-400">Short</div>
                      <div className="text-xs font-bold text-rose-600 dark:text-rose-400">
                        {row.shortQty}
                      </div>
                    </div>
                    <div className="rounded-xl bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.06] py-1.5 px-1">
                      <div className="text-[9px] text-slate-400">Pending</div>
                      <div className="text-xs font-bold text-[#B88728] dark:text-[#E8C16D]">
                        {row.pendingQty}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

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

        {/* Bottom Info & View Toggle Bar */}
        <section className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] px-4 py-2.5 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-rose-500 dark:text-rose-400">
            <Megaphone className="w-3.5 h-3.5 shrink-0" />
            <span>SHOWING LOTS CURRENTLY IN THE SUB-STITCHING DEPARTMENT.</span>
          </div>

          <div className="inline-flex items-center rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF7F2] dark:bg-[#080B11] p-0.5 ml-auto">
            <button
              type="button"
              onClick={() => setViewMode("table")}
              title="Table View"
              className={`w-8 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                viewMode === "table"
                  ? "bg-[#E8C16D] text-[#0A0E1A]"
                  : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              title="Grid View"
              className={`w-8 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                viewMode === "grid"
                  ? "bg-[#E8C16D] text-[#0A0E1A]"
                  : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>
      </div>
    </DashboardLayout>
  );
}
