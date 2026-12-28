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
  Search,
  SlidersHorizontal,
  Trash2,
  Truck,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import Pagination from "@/components/ui/Pagination";
import DeleteConfirmModal from "@/components/ui/DeleteConfirmModal";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import {
  SubStitchingReadyToReturnRecord,
  subStitchingReadyToReturnService,
} from "./services/subStitchingReadyToReturn.service";

function fmtDate(val?: string | null): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "-";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`;
}

const COLS_LIST = [
  "Date",
  "LotProduct",
  "Process",
  "BundleNo",
  "ReceivedQty",
  "ShortQty",
  "Status",
] as const;

type ColKey = (typeof COLS_LIST)[number];

const COL_LABELS: Record<ColKey, string> = {
  Date: "Date.",
  LotProduct: "Lot No. & Product SKU.",
  Process: "Process.",
  BundleNo: "Bundle No.",
  ReceivedQty: "Received Qty.",
  ShortQty: "Short Qty.",
  Status: "Status.",
};

const PROCESS_FILTER_OPTIONS = [
  { value: "", label: "Process" },
  { value: "Sub Stitching", label: "Sub Stitching" },
  { value: "Kaj", label: "Kaj" },
  { value: "Button", label: "Button" },
  { value: "Overlock", label: "Overlock" },
  { value: "Bar Tack", label: "Bar Tack" },
  { value: "Thread Cutting", label: "Thread Cutting" },
];

function statusBadgeClass(s: string): string {
  switch ((s || "").toLowerCase()) {
    case "ready":
    case "completed":
      return "border-emerald-500/40 bg-emerald-500/10 text-emerald-500";
    case "open":
    case "pending":
      return "border-amber-500/40 bg-amber-500/10 text-amber-500";
    default:
      return "border-slate-300 dark:border-white/[0.12] bg-slate-100 dark:bg-white/[0.05] text-slate-600 dark:text-slate-300";
  }
}

export default function SubStitchingReadyToReturnView() {
  const router = useRouter();
  const [records, setRecords] = useState<SubStitchingReadyToReturnRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [lotFilter, setLotFilter] = useState("");
  const [processFilter, setProcessFilter] = useState("");
  const [globalSearch, setGlobalSearch] = useState("");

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

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const [visibleCols, setVisibleCols] = useState<Record<ColKey, boolean>>({
    Date: true,
    LotProduct: true,
    Process: true,
    BundleNo: true,
    ReceivedQty: true,
    ShortQty: true,
    Status: true,
  });

  const loadRecords = useCallback(async () => {
    try {
      setLoading(true);
      const data = await subStitchingReadyToReturnService.getAll();
      setRecords(data.records || []);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load Ready To Return records");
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
        !(e.target as HTMLElement)?.closest?.("[data-ssrtr-action-menu]") &&
        !(e.target as HTMLElement)?.closest?.("[data-ssrtr-action-btn]")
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
    lotFilter.trim() || processFilter || globalSearch.trim()
  );

  const filteredRecords = useMemo(() => {
    const lotQ = lotFilter.trim().toLowerCase();
    const gQ = globalSearch.trim().toLowerCase();

    const base = records.filter((r) => {
      if (lotQ && !(r.lotNo || "").toLowerCase().includes(lotQ)) return false;
      if (processFilter && r.processName !== processFilter) return false;
      if (gQ) {
        const bundleText = (r.bundles || []).map((b) => b.bundleNo).join(" ");
        const hay = [
          r.srNo,
          r.lotNo,
          r.productSku,
          r.processName,
          r.status,
          bundleText,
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
        case "Date":
          return (
            (new Date(a.entryDate || 0).getTime() -
              new Date(b.entryDate || 0).getTime()) *
            mul
          );
        case "LotProduct":
          return (a.lotNo || "").localeCompare(b.lotNo || "") * mul;
        case "Process":
          return (a.processName || "").localeCompare(b.processName || "") * mul;
        case "ReceivedQty":
          return (
            (Number(a.receivedQty || 0) - Number(b.receivedQty || 0)) * mul
          );
        case "ShortQty":
          return (Number(a.shortQty || 0) - Number(b.shortQty || 0)) * mul;
        case "Status":
          return (a.status || "").localeCompare(b.status || "") * mul;
        default:
          return 0;
      }
    });
  }, [records, lotFilter, processFilter, globalSearch, sortConfig]);

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedRecords = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredRecords.slice(start, start + pageSize);
  }, [filteredRecords, safePage, pageSize]);

  const totals = useMemo(() => {
    return filteredRecords.reduce(
      (acc, r) => ({
        receivedQty: acc.receivedQty + Number(r.receivedQty || 0),
        shortQty: acc.shortQty + Number(r.shortQty || 0),
      }),
      { receivedQty: 0, shortQty: 0 }
    );
  }, [filteredRecords]);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setDeletingId(deleteTarget.id);
      await subStitchingReadyToReturnService.remove(deleteTarget.id);
      setRecords((prev) => prev.filter((r) => r.id !== deleteTarget.id));
      toast.success("Record deleted.");
      setDeleteTarget(null);
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete record");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <DashboardLayout fitViewport title="Ready To Return [ Sub Stitching ]">
      <div className="h-full min-h-0 flex flex-col gap-3 overflow-hidden font-sans min-w-0 w-full">
        {/* Header */}
        <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="grid h-10 w-10 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/40 shrink-0">
                <Truck className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h1 className="text-base sm:text-xl font-black text-[#0A0E1A] dark:text-white tracking-tight">
                  Ready To Return [ Sub Stitching ]
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Ready To Return - Sub Stitching
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                router.push(
                  "/dashboard/production/in-house/stitching/sub-stitching/ready-to-return/create"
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

            <div className="relative flex-1 min-w-[115px] sm:basis-0 sm:min-w-[100px] xl:flex-none xl:basis-auto xl:w-[260px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={lotFilter}
                onChange={(e) => {
                  setLotFilter(e.target.value);
                  setPage(1);
                }}
                placeholder="Lot No."
                className="h-10 w-full pl-8 pr-3 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
              />
            </div>

            <div className="flex-1 min-w-[120px] sm:basis-0 sm:min-w-[105px] xl:flex-none xl:basis-auto xl:w-[260px]">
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

            <div className="contents xl:flex xl:items-center xl:gap-2 xl:ml-auto">
              <div className="relative flex-1 min-w-[130px] sm:basis-0 sm:min-w-[110px] xl:flex-none xl:basis-auto">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={globalSearch}
                  onChange={(e) => {
                    setGlobalSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Global search..."
                  className="h-10 w-full xl:w-48 pl-8 pr-3 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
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
                          setLotFilter("");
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
            <table className="w-full text-left border-collapse min-w-[960px] text-sm">
              <thead>
                <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] uppercase tracking-wider whitespace-nowrap">
                  <th className="py-3 px-3.5 w-12">No.</th>
                  {visibleCols.Date && (
                    <th
                      onClick={() => toggleSort("Date")}
                      className="py-3 px-3 cursor-pointer select-none"
                    >
                      Date.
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
                  {visibleCols.Process && (
                    <th
                      onClick={() => toggleSort("Process")}
                      className="py-3 px-3 cursor-pointer select-none"
                    >
                      Process.
                    </th>
                  )}
                  {visibleCols.BundleNo && (
                    <th className="py-3 px-3">Bundle No.</th>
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
                  {visibleCols.Status && (
                    <th
                      onClick={() => toggleSort("Status")}
                      className="py-3 px-3 cursor-pointer select-none"
                    >
                      Status.
                    </th>
                  )}
                  <th className="py-3 px-3 text-center w-16">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#E7E0D2]/70 dark:divide-white/[0.06] text-xs">
                {loading ? (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-slate-400">
                      Loading Ready To Return records...
                    </td>
                  </tr>
                ) : pagedRecords.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-14 text-center">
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
                    const bundleNos = (item.bundles || [])
                      .map((b) => b.bundleNo)
                      .filter(Boolean)
                      .join(", ");

                    return (
                      <tr
                        key={item.id}
                        className="hover:bg-[#FEFAEE]/60 dark:hover:bg-white/[0.02] transition-colors"
                      >
                        <td className="py-3 px-3.5 text-slate-400 font-medium">
                          {rowNo}
                        </td>
                        {visibleCols.Date && (
                          <td className="py-3 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {fmtDate(item.entryDate)}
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
                        {visibleCols.Process && (
                          <td className="py-3 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {item.processName || "Sub Stitching"}
                          </td>
                        )}
                        {visibleCols.BundleNo && (
                          <td className="py-3 px-3 font-mono text-slate-700 dark:text-slate-300">
                            {bundleNos || "-"}
                          </td>
                        )}
                        {visibleCols.ReceivedQty && (
                          <td className="py-3 px-3 text-right font-mono font-bold text-[#0A0E1A] dark:text-white">
                            {Number(item.receivedQty || 0).toFixed(2)}
                          </td>
                        )}
                        {visibleCols.ShortQty && (
                          <td className="py-3 px-3 text-right font-mono font-bold text-[#0A0E1A] dark:text-white">
                            {Number(item.shortQty || 0).toFixed(2)}
                          </td>
                        )}
                        {visibleCols.Status && (
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${statusBadgeClass(
                                item.status
                              )}`}
                            >
                              {item.status || "Ready"}
                            </span>
                          </td>
                        )}
                        <td className="py-3 px-3 text-center">
                          <button
                            type="button"
                            data-ssrtr-action-btn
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
                  {visibleCols.Date && <td />}
                  {visibleCols.LotProduct && <td />}
                  {visibleCols.Process && <td />}
                  {visibleCols.BundleNo && <td />}
                  {visibleCols.ReceivedQty && (
                    <td className="py-3 px-3 text-right font-mono text-[#0A0E1A] dark:text-white whitespace-nowrap">
                      <span className="text-[11px] font-sans font-semibold text-slate-400 mr-2">
                        Sum.
                      </span>
                      {totals.receivedQty.toFixed(2)}
                    </td>
                  )}
                  {visibleCols.ShortQty && <td />}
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
        typeof document !== "undefined" &&
        (() => {
          const activeItem = records.find((x) => x.id === openMenuId);
          if (!activeItem) return null;
          return createPortal(
            <div
              data-ssrtr-action-menu
              style={{ top: menuPos.top, left: menuPos.left }}
              className="fixed z-50 w-40 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] shadow-2xl p-1.5 text-left"
            >
              <button
                type="button"
                onClick={() => {
                  setOpenMenuId(null);
                  router.push(
                    `/dashboard/production/in-house/stitching/sub-stitching/ready-to-return/view/${activeItem.id}`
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
                    `/dashboard/production/in-house/stitching/sub-stitching/ready-to-return/create?id=${activeItem.id}`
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
        title="Delete Sub Stitching Ready To Return"
        itemLabel={deleteTarget?.srNo}
        loading={Boolean(deleteTarget && deletingId === deleteTarget.id)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </DashboardLayout>
  );
}
