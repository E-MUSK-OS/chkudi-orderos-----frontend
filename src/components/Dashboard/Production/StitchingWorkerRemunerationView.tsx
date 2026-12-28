"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowUpDown,
  BadgeIndianRupee,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  Columns3,
  Edit3,
  Eye,
  Filter,
  Loader2,
  MoreHorizontal,
  PinOff,
  Plus,
  Printer,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import DeleteConfirmModal from "@/components/ui/DeleteConfirmModal";
import DatePicker from "@/components/ui/DatePicker";
import Pagination from "@/components/ui/Pagination";
import CreateStitchingWorkerRemunerationView from "./CreateStitchingWorkerRemunerationView";
import {
  StitchingWorkerRemunerationRecord,
  stitchingWorkerRemunerationService,
} from "./services/stitchingWorkerRemuneration.service";

type ColKey =
  | "wrNo"
  | "lotAndSku"
  | "rateMode"
  | "fromDate"
  | "toDate"
  | "amount"
  | "date"
  | "preparedBy";

const COLS_LIST: ColKey[] = [
  "wrNo",
  "lotAndSku",
  "rateMode",
  "fromDate",
  "toDate",
  "amount",
  "date",
  "preparedBy",
];

const COL_LABELS: Record<ColKey, string> = {
  wrNo: "WR No.",
  lotAndSku: "Lot No. & Product SKU.",
  rateMode: "Rate Mode",
  fromDate: "From Date.",
  toDate: "To Date.",
  amount: "Amount.",
  date: "Date.",
  preparedBy: "Prepared By.",
};

function fmtDate(val?: string | null): string {
  if (!val) return "-";
  const str = String(val);
  const ymd = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (ymd) return `${ymd[3]}-${ymd[2]}-${ymd[1]}`;
  const d = new Date(str);
  if (Number.isNaN(d.getTime())) return "-";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`;
}

function toInputDate(val?: string | null): string {
  if (!val) return "";
  const str = String(val);
  const ymd = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (ymd) return `${ymd[1]}-${ymd[2]}-${ymd[3]}`;
  const d = new Date(str);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

function fmtMoney(n?: number | null): string {
  const v = Number(n || 0);
  return `₹ ${v.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function fmtNum(n?: number | null): string {
  const v = Number(n || 0);
  return Number.isInteger(v) ? String(v) : v.toFixed(2).replace(/\.?0+$/, "");
}

function defaultMonthRange() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const today = now.toISOString().slice(0, 10);
  return { start: `${y}-${m}-01`, end: today, today };
}

export default function StitchingWorkerRemunerationView() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [autoGenerating, setAutoGenerating] = useState(false);

  const [records, setRecords] = useState<StitchingWorkerRemunerationRecord[]>([]);
  const [availableLots, setAvailableLots] = useState<
    { lotNo: string; productSku: string; partyName: string }[]
  >([]);

  const [mode, setMode] = useState<"list" | "form">("list");
  const [editingRecord, setEditingRecord] = useState<StitchingWorkerRemunerationRecord | null>(
    null
  );
  const [viewRecord, setViewRecord] = useState<StitchingWorkerRemunerationRecord | null>(null);
  const [autoModalOpen, setAutoModalOpen] = useState(false);

  // Filters
  const [skuFilter, setSkuFilter] = useState("");
  const [lotFilter, setLotFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [globalSearch, setGlobalSearch] = useState("");

  // Table Controls
  const [colsOpen, setColsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<StitchingWorkerRemunerationRecord | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionMenu, setActionMenu] = useState<{
    id: string;
    top: number;
    right: number;
    record: StitchingWorkerRemunerationRecord;
  } | null>(null);
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [pinnedCols, setPinnedCols] = useState<Partial<Record<ColKey, boolean>>>({});
  const hasPinnedCols = Object.values(pinnedCols).some(Boolean);
  const [visibleCols, setVisibleCols] = useState<Record<ColKey, boolean>>({
    wrNo: true,
    lotAndSku: true,
    rateMode: true,
    fromDate: true,
    toDate: true,
    amount: true,
    date: true,
    preparedBy: true,
  });
  const [sortConfig, setSortConfig] = useState<{
    key: "remunerationNo" | "netPayable" | "entryDate";
    dir: "asc" | "desc";
  } | null>(null);

  // Pagination
  const [pageSize, setPageSize] = useState(20);
  const [currentPage, setCurrentPage] = useState(1);

  const colsRef = useRef<HTMLDivElement>(null);
  const settingsRef = useRef<HTMLDivElement>(null);

  // Form defaults & Auto Remuneration Modal state
  const defaults = useMemo(() => defaultMonthRange(), []);
  const [autoStartDate, setAutoStartDate] = useState(defaults.start);
  const [autoEndDate, setAutoEndDate] = useState(defaults.end);
  const [autoRemunerationDate, setAutoRemunerationDate] = useState(defaults.today);
  const [autoSelectedLots, setAutoSelectedLots] = useState<string[]>([]);
  const [autoLotDropdownOpen, setAutoLotDropdownOpen] = useState(false);
  const [autoLotSearch, setAutoLotSearch] = useState("");
  const autoLotRef = useRef<HTMLDivElement>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [listData, workMeta] = await Promise.all([
        stitchingWorkerRemunerationService.getAll(),
        stitchingWorkerRemunerationService.getWorkSummary({}),
      ]);
      setRecords(Array.isArray(listData?.records) ? listData.records : []);
      setAvailableLots(Array.isArray(workMeta?.lots) ? workMeta.lots : []);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load Worker Remuneration");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (colsRef.current && !colsRef.current.contains(e.target as Node)) {
        setColsOpen(false);
      }
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
      }
      const target = e.target as HTMLElement | null;
      if (target && !target.closest("[data-action-menu]")) {
        setActionMenu(null);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const hasActiveFilters = Boolean(skuFilter || lotFilter || dateFilter || globalSearch);

  const filteredRecords = useMemo(() => {
    const sq = skuFilter.trim().toLowerCase();
    const lq = lotFilter.trim().toLowerCase();
    const dq = dateFilter.trim();
    const gq = globalSearch.trim().toLowerCase();

    const list = records.filter((r) => {
      const lotText = (r.lotNo || r.items?.[0]?.lotNo || "").toLowerCase();
      const skuText = (r.productSku || r.items?.[0]?.productSku || "").toLowerCase();
      if (sq && !skuText.includes(sq)) return false;
      if (lq && !lotText.includes(lq)) return false;
      if (dq && toInputDate(r.entryDate) !== dq) return false;
      if (gq) {
        const hay = [
          r.remunerationNo,
          lotText,
          skuText,
          r.rateMode,
          r.partyName,
          r.preparedBy,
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
      if (sortConfig.key === "netPayable") {
        return ((Number(a.netPayable) || 0) - (Number(b.netPayable) || 0)) * mult;
      }
      return String(a[sortConfig.key] || "").localeCompare(String(b[sortConfig.key] || "")) * mult;
    });
  }, [records, skuFilter, lotFilter, dateFilter, globalSearch, sortConfig]);

  useEffect(() => {
    setCurrentPage(1);
  }, [skuFilter, lotFilter, dateFilter, globalSearch, pageSize]);

  const totalEntries = filteredRecords.length;
  const totalPages = Math.max(1, Math.ceil(totalEntries / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const pagedRecords = useMemo(
    () => filteredRecords.slice(startIdx, startIdx + pageSize),
    [filteredRecords, startIdx, pageSize]
  );

  const allPageSelected =
    pagedRecords.length > 0 && pagedRecords.every((r) => Boolean(selectedIds[r.id]));

  const toggleSelectAllPage = () => {
    setSelectedIds((prev) => {
      const next = { ...prev };
      if (allPageSelected) {
        pagedRecords.forEach((r) => {
          delete next[r.id];
        });
      } else {
        pagedRecords.forEach((r) => {
          next[r.id] = true;
        });
      }
      return next;
    });
  };

  const openCreate = () => {
    setEditingRecord(null);
    setMode("form");
  };

  const openEdit = (r: StitchingWorkerRemunerationRecord) => {
    setEditingRecord(r);
    setMode("form");
  };

  const handleAutoGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!autoStartDate || !autoEndDate || !autoRemunerationDate) {
      toast.error("Please select Period From, Period To, and Remuneration Date.");
      return;
    }
    if (autoSelectedLots.length === 0) {
      toast.error("Please select at least one Lot No.");
      return;
    }
    setAutoGenerating(true);
    try {
      const res = await stitchingWorkerRemunerationService.autoGenerate({
        lotNos: autoSelectedLots,
        startDate: autoStartDate,
        endDate: autoEndDate,
        remunerationDate: autoRemunerationDate,
      });
      toast.success(`Generated ${res.createdCount} worker remuneration record(s).`);
      setAutoModalOpen(false);
      await loadAll();
    } catch (err: any) {
      toast.error(err?.message || "Failed to auto-generate remuneration");
    } finally {
      setAutoGenerating(false);
    }
  };

  const handleMarkPaid = async (r: StitchingWorkerRemunerationRecord) => {
    try {
      await stitchingWorkerRemunerationService.update(r.id, {
        paidAmount: r.netPayable,
        paymentDate: new Date().toISOString().slice(0, 10),
        status: "Paid",
      });
      toast.success(`Marked ${r.remunerationNo} as Paid.`);
      setActionMenu(null);
      await loadAll();
    } catch (err: any) {
      toast.error(err?.message || "Failed to update payment status");
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeletingId(deleteTarget.id);
    try {
      await stitchingWorkerRemunerationService.remove(deleteTarget.id);
      toast.success(`Deleted ${deleteTarget.remunerationNo}.`);
      setDeleteTarget(null);
      await loadAll();
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete record");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <DashboardLayout fitViewport={mode === "list"} title="Remuneration [ Stitching ]">
      {mode === "form" ? (
        <CreateStitchingWorkerRemunerationView
          editingRecord={editingRecord}
          onBack={() => {
            setEditingRecord(null);
            setMode("list");
          }}
          onSaved={async () => {
            setEditingRecord(null);
            setMode("list");
            await loadAll();
          }}
        />
      ) : (
      <div className="h-full min-h-0 flex flex-col gap-3 overflow-hidden">
        {/* Header */}
        <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-5 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] flex items-center justify-center shrink-0">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-[#0A0E1A] dark:text-white">
                Remuneration [ Stitching ]
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Manage account ledger&apos;s information
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={() => setAutoModalOpen(true)}
              className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF7F2] dark:bg-[#080B11] text-xs font-semibold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
              <span>Auto Remuneration</span>
            </button>
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-[#E8C16D] dark:bg-[#F5C451] text-[#0A0E1A] dark:text-[#080B11] text-xs font-extrabold hover:bg-[#dfb355] dark:hover:bg-[#e0b040] cursor-pointer shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create</span>
            </button>
          </div>
        </section>

        <>
            {/* Filter Bar */}
            <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3 sm:p-3.5 shadow-sm">
              <div className="flex flex-wrap items-center gap-2">
                <div className="grid h-10 w-9 place-items-center rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] shrink-0">
                  <Filter className="w-4 h-4" />
                </div>

                <div className="relative flex-1 min-w-[130px] xl:flex-none">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={skuFilter}
                    onChange={(e) => setSkuFilter(e.target.value)}
                    placeholder="Product SKU"
                    className="h-10 w-full xl:w-44 pl-8 pr-3 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                  />
                </div>

                <div className="relative flex-1 min-w-[120px] xl:flex-none">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={lotFilter}
                    onChange={(e) => setLotFilter(e.target.value)}
                    placeholder="Lot No"
                    className="h-10 w-full xl:w-36 pl-8 pr-3 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                  />
                </div>

                <div className="relative flex-1 min-w-[140px] xl:flex-none">
                  <DatePicker
                    align="start"
                    value={dateFilter}
                    onChange={(_, str) => setDateFilter(str || "")}
                    placeholder="Select Date"
                    className="w-full xl:w-44"
                    buttonClassName="!h-10 rounded-full border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white text-xs"
                  />
                </div>

                <div className="contents xl:flex xl:items-center xl:gap-2 xl:ml-auto">
                  <div className="relative flex-1 min-w-[150px] xl:flex-none">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={globalSearch}
                      onChange={(e) => setGlobalSearch(e.target.value)}
                      placeholder="Global search..."
                      className="h-10 w-full xl:w-48 pl-8 pr-3 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                    />
                  </div>

                  <div className="flex items-center gap-2 ml-auto shrink-0">
                    <div className="relative shrink-0" ref={colsRef}>
                    <button
                      type="button"
                      onClick={() => setColsOpen((o) => !o)}
                      className="inline-flex items-center gap-1.5 h-10 px-3 rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-xs font-semibold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer whitespace-nowrap"
                    >
                      <Columns3 className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                      <span>Columns</span>
                      <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                    </button>

                    {colsOpen && (
                      <div className="absolute right-0 mt-1.5 w-52 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] shadow-xl p-1.5 z-30">
                        {COLS_LIST.map((key) => (
                          <button
                            key={key}
                            type="button"
                            onClick={() =>
                              setVisibleCols((prev) => ({ ...prev, [key]: !prev[key] }))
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
                                : "text-slate-400 cursor-not-allowed"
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
                              setDateFilter("");
                              setGlobalSearch("");
                              setSettingsOpen(false);
                            }}
                            className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs ${
                              hasActiveFilters
                                ? "text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
                                : "text-slate-400 cursor-not-allowed"
                            }`}
                          >
                            <Filter className="w-3.5 h-3.5 shrink-0" />
                            <span>Clear All Filters</span>
                          </button>
                        </div>
                        <div className="px-3.5 py-2.5 text-xs font-bold text-[#0A0E1A] dark:text-white border-t border-b border-[#E7E0D2]/70 dark:border-white/[0.08]">
                          Column Pinning
                        </div>
                        <div className="p-1.5">
                          <button
                            type="button"
                            disabled={!hasPinnedCols}
                            onClick={() => {
                              setPinnedCols({});
                              setSettingsOpen(false);
                            }}
                            className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs ${
                              hasPinnedCols
                                ? "text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
                                : "text-slate-400 cursor-not-allowed"
                            }`}
                          >
                            <PinOff className="w-3.5 h-3.5 shrink-0" />
                            <span>Reset All Pinning</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={loadAll}
                    title="Refresh"
                    className="grid h-10 w-9 place-items-center rounded-full border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-rose-500 hover:bg-rose-100 dark:hover:bg-rose-500/20 cursor-pointer shrink-0"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
                  </button>
                  </div>
                </div>
              </div>
            </section>

            {/* Table */}
            <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden flex min-h-0 flex-1 flex-col">
              <div className="min-h-0 flex-1 overflow-auto">
                <table className="w-full text-left border-collapse min-w-[1050px] text-sm">
                  <thead>
                    <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap">
                      <th className="py-3 px-3.5 w-12">No.</th>
                      <th className="py-3 px-2 w-10">
                        <input
                          type="checkbox"
                          checked={allPageSelected}
                          onChange={toggleSelectAllPage}
                          className="w-3.5 h-3.5 rounded border-slate-400 accent-[#E8C16D] cursor-pointer"
                        />
                      </th>
                      {visibleCols.wrNo && <th className="py-3 px-3">WR No.</th>}
                      {visibleCols.lotAndSku && <th className="py-3 px-3">Lot No. &amp; Product SKU.</th>}
                      {visibleCols.rateMode && <th className="py-3 px-3">Rate Mode</th>}
                      {visibleCols.fromDate && <th className="py-3 px-3">From Date.</th>}
                      {visibleCols.toDate && <th className="py-3 px-3">To Date.</th>}
                      {visibleCols.amount && <th className="py-3 px-3">Amount.</th>}
                      {visibleCols.date && <th className="py-3 px-3">Date.</th>}
                      {visibleCols.preparedBy && <th className="py-3 px-3">Prepared By.</th>}
                      <th className="py-3 px-3 text-center w-20">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05] text-sm">
                    {loading ? (
                      <tr>
                        <td colSpan={11} className="py-16 text-center text-slate-400">
                          Loading remuneration records...
                        </td>
                      </tr>
                    ) : pagedRecords.length === 0 ? (
                      <tr>
                        <td colSpan={11} className="py-16 text-center text-slate-400">
                          No remuneration records found.
                        </td>
                      </tr>
                    ) : (
                      pagedRecords.map((r, idx) => {
                        const lotNo = r.lotNo || r.items?.[0]?.lotNo || "—";
                        const productSku = r.productSku || r.items?.[0]?.productSku || r.partyName || "—";
                        const isFull = r.rateMode === "Full Rate";
                        return (
                          <tr
                            key={r.id}
                            className="hover:bg-[#FFF9EC]/45 dark:hover:bg-white/[0.02]"
                          >
                            <td className="py-2.5 px-3.5 text-slate-500">{startIdx + idx + 1}</td>
                            <td className="py-2.5 px-2">
                              <input
                                type="checkbox"
                                checked={Boolean(selectedIds[r.id])}
                                onChange={(e) =>
                                  setSelectedIds((prev) => ({ ...prev, [r.id]: e.target.checked }))
                                }
                                className="w-3.5 h-3.5 rounded border-slate-400 accent-[#E8C16D] cursor-pointer"
                              />
                            </td>
                            {visibleCols.wrNo && (
                              <td className="py-2.5 px-3 font-bold text-[#0A0E1A] dark:text-white whitespace-nowrap">
                                {r.remunerationNo}
                              </td>
                            )}
                            {visibleCols.lotAndSku && (
                              <td className="py-2 px-3">
                                <div className="font-bold text-[#0A0E1A] dark:text-white flex items-center gap-1.5">
                                  <span className="text-[10px] text-slate-400">•</span>
                                  <span>{lotNo}</span>
                                </div>
                                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 uppercase pl-3">
                                  {productSku}
                                </div>
                              </td>
                            )}
                            {visibleCols.rateMode && (
                              <td className="py-2.5 px-3 whitespace-nowrap">
                                <span className="inline-flex items-center gap-1.5 font-semibold text-[#0A0E1A] dark:text-slate-200">
                                  <span
                                    className={`w-4 h-4 rounded text-[10px] font-extrabold text-white flex items-center justify-center ${
                                      isFull ? "bg-emerald-600" : "bg-blue-600"
                                    }`}
                                  >
                                    {isFull ? "F" : "P"}
                                  </span>
                                  <span>{isFull ? "Full Rate" : "Part Rate"}</span>
                                </span>
                              </td>
                            )}
                            {visibleCols.fromDate && (
                              <td className="py-2.5 px-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                                {fmtDate(r.periodStart)}
                              </td>
                            )}
                            {visibleCols.toDate && (
                              <td className="py-2.5 px-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                                {fmtDate(r.periodEnd)}
                              </td>
                            )}
                            {visibleCols.amount && (
                              <td className="py-2.5 px-3 font-mono font-bold text-[#0A0E1A] dark:text-white whitespace-nowrap">
                                {fmtMoney(r.netPayable)}
                              </td>
                            )}
                            {visibleCols.date && (
                              <td className="py-2.5 px-3 whitespace-nowrap">{fmtDate(r.entryDate)}</td>
                            )}
                            {visibleCols.preparedBy && (
                              <td className="py-2.5 px-3 whitespace-nowrap text-slate-700 dark:text-slate-300">
                                {r.preparedBy || "—"}
                              </td>
                            )}
                            <td className="py-2.5 px-3 text-center" data-action-menu>
                              <button
                                type="button"
                                onClick={(e) => {
                                  if (actionMenu?.id === r.id) {
                                    setActionMenu(null);
                                    return;
                                  }
                                  const rect = e.currentTarget.getBoundingClientRect();
                                  const spaceBelow = window.innerHeight - rect.bottom;
                                  const menuH = 116;
                                  const top =
                                    spaceBelow < menuH && rect.top > menuH
                                      ? rect.top - menuH - 6
                                      : rect.bottom + 6;
                                  setActionMenu({
                                    id: r.id,
                                    top,
                                    right: Math.max(8, window.innerWidth - rect.right),
                                    record: r,
                                  });
                                }}
                                className="inline-flex items-center justify-center w-7 h-7 rounded-lg hover:bg-[#FAF7F2] dark:hover:bg-white/[0.06] text-slate-500 dark:text-slate-300 cursor-pointer"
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
                        Total. {totalEntries}
                      </td>
                      <td />
                      {visibleCols.wrNo && <td />}
                      {visibleCols.lotAndSku && <td />}
                      {visibleCols.rateMode && <td />}
                      {visibleCols.fromDate && <td />}
                      {visibleCols.toDate && <td />}
                      {visibleCols.amount && (
                        <td className="py-3 px-3 font-mono whitespace-nowrap">
                          <span className="text-[11px] font-sans font-semibold text-slate-400 mr-2">
                            Sum.
                          </span>
                          {filteredRecords
                            .reduce((s, r) => s + Number(r.netPayable || 0), 0)
                            .toFixed(2)}
                        </td>
                      )}
                      {visibleCols.date && <td />}
                      {visibleCols.preparedBy && <td />}
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>

              <Pagination
                page={safePage}
                totalPages={totalPages}
                totalRecords={totalEntries}
                pageSize={pageSize}
                itemName="entries"
                variant="theme"
                onPageChange={setCurrentPage}
                onPageSizeChange={(n) => {
                  setPageSize(n);
                  setCurrentPage(1);
                }}
                className="px-3 sm:px-6 py-3 border-t border-[#E7E0D2]/70 dark:border-white/[0.08] bg-[#FEFAEE]/40 dark:bg-[#080B11]/40"
              />
            </section>
          </>
      </div>
      )}

      {actionMenu &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            data-action-menu
            style={{ position: "fixed", top: actionMenu.top, right: actionMenu.right }}
            className="w-36 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] shadow-2xl p-1.5 z-50 text-left"
          >
            <button
              type="button"
              onClick={() => {
                const targetId = actionMenu.record.id;
                setActionMenu(null);
                router.push(
                  `/dashboard/production/in-house/stitching/worker-remuneration/view/${targetId}`
                );
              }}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>View</span>
            </button>
            <button
              type="button"
              onClick={() => {
                openEdit(actionMenu.record);
                setActionMenu(null);
              }}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const target = actionMenu.record;
                setActionMenu(null);
                setDeleteTarget(target);
              }}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-rose-500 hover:bg-rose-500/10 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          </div>,
          document.body
        )}

      {/* Auto Remuneration Modal */}
      {autoModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => {
            setAutoLotDropdownOpen(false);
            setAutoModalOpen(false);
          }}
        >
          <form
            onSubmit={handleAutoGenerate}
            onClick={(e) => {
              e.stopPropagation();
              if (autoLotRef.current && !autoLotRef.current.contains(e.target as Node)) {
                setAutoLotDropdownOpen(false);
              }
            }}
            className="w-full max-w-md rounded-3xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold text-[#0A0E1A] dark:text-white">
                  Auto Remuneration
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Select a lot and date range to automatically create remuneration.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAutoModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#0A0E1A] dark:text-slate-200 mb-1.5">
                    Period From <span className="text-rose-500">*</span>
                  </label>
                  <DatePicker
                    value={autoStartDate}
                    onChange={(_, str) => setAutoStartDate(str || "")}
                    placeholder="Select Date"
                    buttonClassName="!h-9 rounded-xl border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF7F2] dark:bg-[#080B11] text-xs"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#0A0E1A] dark:text-slate-200 mb-1.5">
                    Period To <span className="text-rose-500">*</span>
                  </label>
                  <DatePicker
                    value={autoEndDate}
                    onChange={(_, str) => setAutoEndDate(str || "")}
                    placeholder="Select Date"
                    buttonClassName="!h-9 rounded-xl border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF7F2] dark:bg-[#080B11] text-xs"
                  />
                </div>
              </div>

              <div className="relative" ref={autoLotRef}>
                <label className="block font-bold text-[#0A0E1A] dark:text-slate-200 mb-1.5">
                  Lot No <span className="text-rose-500">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => setAutoLotDropdownOpen((o) => !o)}
                  className="h-9 w-full px-3 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF7F2] dark:bg-[#080B11] text-left flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="truncate font-semibold text-[#0A0E1A] dark:text-white">
                    {autoSelectedLots.length > 0
                      ? autoSelectedLots.join(", ")
                      : "Select Lot No."}
                  </span>
                  <ChevronsUpDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </button>

                {autoLotDropdownOpen && (
                  <div className="absolute left-0 right-0 mt-1.5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] shadow-xl p-2 z-50 space-y-1.5">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={autoLotSearch}
                        onChange={(e) => setAutoLotSearch(e.target.value)}
                        placeholder="Search lot or SKU..."
                        className="h-8 flex-1 px-2.5 text-xs rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF7F2] dark:bg-[#080B11] outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (autoSelectedLots.length === availableLots.length) {
                            setAutoSelectedLots([]);
                          } else {
                            setAutoSelectedLots(availableLots.map((l) => l.lotNo));
                          }
                        }}
                        className="h-8 px-2.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] text-[11px] font-bold hover:border-[#E8C16D] cursor-pointer whitespace-nowrap"
                      >
                        {autoSelectedLots.length === availableLots.length ? "Clear" : "Select All"}
                      </button>
                    </div>
                    <div className="max-h-44 overflow-y-auto divide-y divide-slate-100 dark:divide-white/[0.05]">
                      {availableLots
                        .filter((l) => {
                          const q = autoLotSearch.trim().toLowerCase();
                          if (!q) return true;
                          return (
                            l.lotNo.toLowerCase().includes(q) ||
                            l.productSku.toLowerCase().includes(q)
                          );
                        })
                        .map((l) => {
                          const checked = autoSelectedLots.includes(l.lotNo);
                          return (
                            <button
                              key={l.lotNo}
                              type="button"
                              onClick={() =>
                                setAutoSelectedLots((prev) =>
                                  checked
                                    ? prev.filter((x) => x !== l.lotNo)
                                    : [...prev, l.lotNo]
                                )
                              }
                              className="w-full flex items-center justify-between px-2.5 py-1.5 text-left hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
                            >
                              <div className="min-w-0">
                                <div className="font-bold text-[#0A0E1A] dark:text-white">
                                  {l.lotNo}
                                </div>
                                {l.productSku && (
                                  <div className="text-[10px] text-slate-400 truncate">
                                    {l.productSku}
                                  </div>
                                )}
                              </div>
                              {checked && (
                                <Check className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D] shrink-0" />
                              )}
                            </button>
                          );
                        })}
                      {availableLots.length === 0 && (
                        <div className="py-4 text-center text-slate-400">
                          No lots available
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block font-bold text-[#0A0E1A] dark:text-slate-200 mb-1.5">
                  Remuneration Date <span className="text-rose-500">*</span>
                </label>
                <DatePicker
                  value={autoRemunerationDate}
                  onChange={(_, str) => setAutoRemunerationDate(str || "")}
                  placeholder="Select Date"
                  buttonClassName="!h-9 rounded-xl border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF7F2] dark:bg-[#080B11] text-xs"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAutoModalOpen(false)}
                className="h-9 px-4 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={autoGenerating}
                className="h-9 px-4 rounded-xl bg-[#E8C16D] text-[#0A0E1A] text-xs font-extrabold hover:bg-[#dfb355] disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
              >
                {autoGenerating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Generate Remuneration</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {actionMenu &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            data-action-menu
            style={{ position: "fixed", top: actionMenu.top, right: actionMenu.right }}
            className="w-36 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] shadow-2xl p-1.5 z-50 text-left"
          >
            <button
              type="button"
              onClick={() => {
                const targetId = actionMenu.record.id;
                setActionMenu(null);
                router.push(
                  `/dashboard/production/in-house/stitching/worker-remuneration/view/${targetId}`
                );
              }}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>View</span>
            </button>
            <button
              type="button"
              onClick={() => {
                openEdit(actionMenu.record);
                setActionMenu(null);
              }}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const target = actionMenu.record;
                setActionMenu(null);
                setDeleteTarget(target);
              }}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-rose-500 hover:bg-rose-500/10 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          </div>,
          document.body
        )}

      {/* View / Print Voucher Modal */}
      {viewRecord && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setViewRecord(null)}
        >
          <div
            className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-3xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#E7E0D2] dark:border-white/[0.08] pb-3">
              <div>
                <h2 className="text-base font-extrabold text-[#0A0E1A] dark:text-white">
                  Remuneration Voucher — {viewRecord.remunerationNo}
                </h2>
                <p className="text-xs text-slate-500">
                  Worker: <span className="font-bold text-[#0A0E1A] dark:text-white">{viewRecord.partyName}</span>{" "}
                  | Rate Mode: {viewRecord.rateMode || "Part Rate"} | Date: {fmtDate(viewRecord.entryDate)}
                </p>
              </div>
              <div className="flex items-center gap-2 print:hidden">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] text-xs font-bold cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewRecord(null)}
                  className="p-1.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E7E0D2] dark:border-white/[0.08] text-slate-500">
                    <th className="py-2 px-2">Lot No.</th>
                    <th className="py-2 px-2">SKU</th>
                    <th className="py-2 px-2">Source</th>
                    <th className="py-2 px-2 text-right">Returned Qty</th>
                    <th className="py-2 px-2 text-right">Rate</th>
                    <th className="py-2 px-2 text-right">Earning</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                  {(viewRecord.items || []).map((it, i) => (
                    <tr key={i}>
                      <td className="py-2 px-2 font-bold">{it.lotNo}</td>
                      <td className="py-2 px-2">{it.productSku}</td>
                      <td className="py-2 px-2">{it.source || "Return"}</td>
                      <td className="py-2 px-2 text-right font-mono">{fmtNum(it.returnedQty)}</td>
                      <td className="py-2 px-2 text-right font-mono">{fmtMoney(it.rate)}</td>
                      <td className="py-2 px-2 text-right font-mono font-bold">
                        {fmtMoney(it.earning)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="rounded-2xl bg-[#FAF7F2] dark:bg-[#080B11] p-4 grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <div className="text-slate-500">Gross Earning</div>
                <div className="font-bold">{fmtMoney(viewRecord.grossEarning)}</div>
              </div>
              <div>
                <div className="text-slate-500">Bonus</div>
                <div className="font-bold text-emerald-600">{fmtMoney(viewRecord.bonusAmount)}</div>
              </div>
              <div>
                <div className="text-slate-500">Deduction &amp; Advance</div>
                <div className="font-bold text-rose-500">
                  {fmtMoney(viewRecord.deductionAmount + viewRecord.advanceAmount)}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Net Payable</div>
                <div className="font-extrabold text-[#B88728] dark:text-[#E8C16D]">
                  {fmtMoney(viewRecord.netPayable)}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Paid ({viewRecord.paymentMode})</div>
                <div className="font-bold text-emerald-600">{fmtMoney(viewRecord.paidAmount)}</div>
              </div>
              <div>
                <div className="text-slate-500">Balance Due</div>
                <div className="font-bold text-rose-500">
                  {fmtMoney(Math.max(0, viewRecord.netPayable - viewRecord.paidAmount))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {actionMenu &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            data-action-menu
            style={{ position: "fixed", top: actionMenu.top, right: actionMenu.right }}
            className="w-36 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] shadow-2xl p-1.5 z-50 text-left"
          >
            <button
              type="button"
              onClick={() => {
                const targetId = actionMenu.record.id;
                setActionMenu(null);
                router.push(
                  `/dashboard/production/in-house/stitching/worker-remuneration/view/${targetId}`
                );
              }}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>View</span>
            </button>
            <button
              type="button"
              onClick={() => {
                openEdit(actionMenu.record);
                setActionMenu(null);
              }}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const target = actionMenu.record;
                setActionMenu(null);
                setDeleteTarget(target);
              }}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-rose-500 hover:bg-rose-500/10 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          </div>,
          document.body
        )}

      <DeleteConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Worker Remuneration"
        itemLabel={deleteTarget?.remunerationNo}
        loading={Boolean(deleteTarget && deletingId === deleteTarget.id)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </DashboardLayout>
  );
}
