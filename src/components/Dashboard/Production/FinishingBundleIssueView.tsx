"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  Calculator,
  Check,
  Columns3,
  Eye,
  FileText,
  Filter,
  MoreHorizontal,
  Pencil,
  Plus,
  QrCode,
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
  FinishingBundleIssueRecord,
  finishingBundleIssueService,
} from "./services/finishingBundleIssue.service";

function fmtDate(val?: string | null): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "-";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`;
}

const COLS_LIST = [
  "FpiNo",
  "LotProduct",
  "Date",
  "IssueFor",
  "Qty",
  "Party",
  "ExpDate",
  "SourceType",
  "PreparedBy",
] as const;

type ColKey = (typeof COLS_LIST)[number];

const COL_LABELS: Record<ColKey, string> = {
  FpiNo: "Issue No.",
  LotProduct: "Lot No. & Product SKU.",
  Date: "Date.",
  Party: "Party Name.",
  IssueFor: "Issue For.",
  Qty: "Issue Qty.",
  ExpDate: "Exp. Required Date.",
  SourceType: "Source Type.",
  PreparedBy: "Prepared By.",
};

export default function FinishingBundleIssueView() {
  const router = useRouter();
  const [issues, setIssues] = useState<FinishingBundleIssueRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Filters
  const [productSkuFilter, setProductSkuFilter] = useState("");
  const [lotNoFilter, setLotNoFilter] = useState("");
  const [partyFilter, setPartyFilter] = useState("");
  const [processFilter, setProcessFilter] = useState("");
  const [sourceTypeFilter, setSourceTypeFilter] = useState("");
  const [dateRange, setDateRange] = useState<{ start: Date | null; end: Date | null }>({
    start: null,
    end: null,
  });
  const [globalSearch, setGlobalSearch] = useState("");

  // Columns visibility
  const [visibleCols, setVisibleCols] = useState<Record<ColKey, boolean>>({
    FpiNo: true,
    LotProduct: true,
    Date: true,
    Party: true,
    IssueFor: true,
    Qty: true,
    ExpDate: true,
    SourceType: true,
    PreparedBy: true,
  });
  const [colsOpen, setColsOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const colsBtnRef = useRef<HTMLButtonElement | null>(null);
  const colsMenuRef = useRef<HTMLDivElement | null>(null);

  // Row Actions menu
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<FinishingBundleIssueRecord | null>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(20);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await finishingBundleIssueService.getAll();
      setIssues(Array.isArray(data.issues) ? data.issues : []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load Finishing Bundle Issues");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loadData synchronizes the list with API data.
    loadData();
  }, [loadData]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (colsOpen && !target.closest("[data-pfi-cols]")) setColsOpen(false);
      if (openMenuId && !target.closest("[data-pfi-action-menu]")) setOpenMenuId(null);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [colsOpen, openMenuId]);

  const filteredIssues = useMemo(() => {
    return issues.filter((row) => {
      const lotsArr = Array.isArray(row.lots) ? row.lots : [];
      const lotText = [row.lotNo, ...lotsArr.map((l) => l.lotNo || "")].join(" ").toLowerCase();
      const skuText = [row.productSku, ...lotsArr.map((l) => l.productSku || "")].join(" ").toLowerCase();
      const partyText = String(row.partyName || "").toLowerCase();
      const processText = String(row.processName || "").toLowerCase();
      const sourceText = String(row.sourceType || "").toLowerCase();

      if (productSkuFilter.trim() && !skuText.includes(productSkuFilter.trim().toLowerCase())) return false;
      if (lotNoFilter.trim() && !lotText.includes(lotNoFilter.trim().toLowerCase())) return false;
      if (partyFilter.trim() && !partyText.includes(partyFilter.trim().toLowerCase())) return false;
      if (processFilter.trim() && !processText.includes(processFilter.trim().toLowerCase())) return false;
      if (sourceTypeFilter.trim() && !sourceText.includes(sourceTypeFilter.trim().toLowerCase())) return false;

      if (dateRange.start || dateRange.end) {
        const d = row.issueDate ? new Date(row.issueDate) : null;
        if (!d || Number.isNaN(d.getTime())) return false;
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

      if (globalSearch.trim()) {
        const q = globalSearch.trim().toLowerCase();
        const hay = [row.fpiNo, lotText, skuText, partyText, row.worksiteType, processText, row.sourceType, row.preparedBy, row.remarks]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [issues, productSkuFilter, lotNoFilter, partyFilter, processFilter, sourceTypeFilter, dateRange, globalSearch]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- keep pagination at the first page after filters change.
    setCurrentPage(1);
  }, [productSkuFilter, lotNoFilter, partyFilter, processFilter, sourceTypeFilter, dateRange, globalSearch]);

  const paginatedIssues = useMemo(() => {
    const start = (currentPage - 1) * rowsPerPage;
    return filteredIssues.slice(start, start + rowsPerPage);
  }, [filteredIssues, currentPage, rowsPerPage]);

  const totalQty = useMemo(
    () => filteredIssues.reduce((acc, r) => acc + (Number(r.qty) || 0), 0),
    [filteredIssues]
  );

  const handleResetFilters = () => {
    setProductSkuFilter("");
    setLotNoFilter("");
    setPartyFilter("");
    setProcessFilter("");
    setSourceTypeFilter("");
    setDateRange({ start: null, end: null });
    setGlobalSearch("");
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeletingId(deleteTarget.id);
    try {
      await finishingBundleIssueService.remove(deleteTarget.id);
      toast.success(`Deleted ${deleteTarget.fpiNo}`);
      setIssues((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete issue");
    } finally {
      setDeletingId(null);
    }
  };

  const toggleMenu = (e: React.MouseEvent<HTMLButtonElement>, id: string) => {
    e.stopPropagation();
    if (openMenuId === id) {
      setOpenMenuId(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    setMenuPos({
      top: rect.bottom + 6,
      left: Math.min(window.innerWidth - 176, Math.max(12, rect.right - 160)),
    });
    setOpenMenuId(id);
  };

  const activeMenuRow = useMemo(
    () => issues.find((r) => r.id === openMenuId) || null,
    [issues, openMenuId]
  );

  return (
    <DashboardLayout title="Bundle Issue [ Finishing ]" fitViewport>
      <div className="h-full min-h-0 flex flex-col gap-3 font-sans min-w-0 w-full overflow-hidden">
        {/* Header Card */}
        <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
              <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/40 shrink-0">
                <FileText className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
              </div>
              <div className="space-y-1 min-w-0">
                <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black text-[#0A0E1A] dark:text-white tracking-tight truncate">
                  Bundle Issue [ Finishing ]
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 truncate">
                  Manage Finishing Bundle Issue records.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 md:flex md:items-center gap-2 sm:gap-2.5 w-full md:w-auto shrink-0">
              <button
                type="button"
                onClick={() => router.push("/dashboard/production/in-house/finishing/issue/bundle-wise/create?mode=scan")}
                className="inline-flex min-h-[40px] min-[425px]:h-11 items-center justify-center gap-1.5 sm:gap-2 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] hover:border-[#E8C16D] px-3 sm:px-4 text-xs min-[425px]:text-sm font-semibold text-[#0A0E1A] dark:text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Create By</span>
                <QrCode className="w-4 h-4 text-[#B88728] dark:text-[#E8C16D] shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => router.push("/dashboard/production/in-house/finishing/issue/bundle-wise/create?mode=manual")}
                className="inline-flex min-h-[40px] min-[425px]:h-11 items-center justify-center gap-1.5 sm:gap-2 rounded-2xl bg-[#E8C16D] dark:bg-[#F5C451] hover:bg-[#d4af5a] dark:hover:bg-[#e0b040] px-3 sm:px-5 text-xs min-[425px]:text-sm font-bold text-[#0A0E1A] dark:text-[#080B11] shadow-xs transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4 stroke-[2.75] shrink-0" />
                <span>Create By Manual</span>
              </button>
            </div>
          </div>
        </section>

        {/* Filter Card */}
        <section className="relative shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3 sm:p-3.5 shadow-sm">
          {/* Mobile / Tablet (< 1280px) */}
          <div className="xl:hidden space-y-2.5">
            <div className="relative flex flex-wrap items-center gap-2">
              <div className="relative order-1 w-full min-[375px]:flex-1 min-[375px]:w-auto">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input type="text" value={globalSearch} onChange={(e) => setGlobalSearch(e.target.value)} placeholder="Global search.." className="h-10 sm:h-11 w-full pl-8 pr-3 text-sm rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]" />
              </div>

              <button type="button" onClick={() => setFiltersOpen((o) => !o)} className={`order-2 flex-1 min-[375px]:flex-none min-[375px]:w-10 inline-flex h-10 sm:h-11 items-center justify-center gap-1.5 px-3 min-[375px]:px-0 rounded-2xl border text-sm font-bold transition-all cursor-pointer shrink-0 ${filtersOpen || Boolean(productSkuFilter || lotNoFilter || partyFilter || processFilter || sourceTypeFilter || dateRange.start || dateRange.end) ? "border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D]" : "border-[#E7E0D2] dark:border-white/[0.08] bg-[#FFF9EC]/60 dark:bg-[#1A160E]/60 text-[#B88728] dark:text-[#E8C16D]"}`}>
                <Filter className="w-4 h-4 shrink-0" />
                <span className="inline min-[375px]:hidden">Filters</span>
              </button>

              <div className="order-3 shrink-0 min-[375px]:w-full min-[425px]:order-2 min-[425px]:w-auto flex items-center gap-2">
                <div className="static sm:relative flex-1 min-[425px]:flex-none" data-pfi-cols>
                  <button type="button" onClick={() => setColsOpen((v) => !v)} className="w-full min-[425px]:w-auto inline-flex items-center justify-center gap-1.5 h-10 sm:h-11 px-2.5 min-[375px]:px-3.5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-sm font-semibold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer">
                    <Columns3 className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D] shrink-0" />
                    <span className="hidden min-[375px]:inline">Columns</span>
                  </button>
                  {colsOpen && (
                    <div className="absolute left-0 right-0 top-full sm:left-auto sm:right-0 sm:top-auto mt-1.5 w-auto sm:w-56 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] shadow-xl p-1.5 z-40 space-y-0.5">
                      {COLS_LIST.map((colKey) => (
                        <button key={colKey} type="button" onClick={() => setVisibleCols((prev) => ({ ...prev, [colKey]: !prev[colKey] }))} className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] cursor-pointer">
                          <span>{COL_LABELS[colKey]}</span>
                          {visibleCols[colKey] && <Check className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <button type="button" onClick={() => { handleResetFilters(); loadData(); }} title="Reset & Refresh" className="grid h-10 w-10 sm:h-11 sm:w-11 shrink-0 place-items-center rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-500/20 cursor-pointer">
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {filtersOpen && (
              <div className="pt-2.5 border-t border-[#E7E0D2]/60 dark:border-white/[0.06] grid grid-cols-2 md:grid-cols-3 gap-2">
                {[
                  { val: productSkuFilter, set: setProductSkuFilter, ph: "Product SKU" },
                  { val: partyFilter, set: setPartyFilter, ph: "Party" },
                  { val: lotNoFilter, set: setLotNoFilter, ph: "Lot No" },
                  { val: processFilter, set: setProcessFilter, ph: "Process" },
                  { val: sourceTypeFilter, set: setSourceTypeFilter, ph: "Source Type" },
                ].map(({ val, set, ph }) => (
                  <div key={ph} className="relative min-w-0">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input type="text" value={val} onChange={(e) => set(e.target.value)} placeholder={ph} className="h-10 sm:h-11 w-full pl-8 pr-3 text-sm rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]" />
                  </div>
                ))}
                <div className="col-span-2 md:col-span-1 min-w-0">
                  <DateRangePicker align="end" from={dateRange.start ?? undefined} to={dateRange.end ?? undefined} onChange={({ from, to }) => setDateRange({ start: from ?? null, end: to ?? null })} onClear={() => setDateRange({ start: null, end: null })} placeholder="Order Date" className="w-full min-w-0" triggerClassName="h-10 sm:h-11 py-0 w-full px-3 rounded-2xl text-sm border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white" />
                </div>
              </div>
            )}
          </div>

          {/* Desktop (>= 1280px) */}
          <div className="hidden xl:flex xl:flex-col 2xl:flex-row 2xl:flex-nowrap 2xl:items-center gap-2">
            <div className="flex items-center gap-2 w-full 2xl:contents">
              <div className="grid h-11 w-11 place-items-center rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] shrink-0">
                <Filter className="w-4 h-4" />
              </div>

              {[
                { val: productSkuFilter, set: setProductSkuFilter, ph: "Product SKU", w: "2xl:min-w-[115px] 2xl:max-w-[165px]" },
                { val: partyFilter, set: setPartyFilter, ph: "Party", w: "2xl:min-w-[95px] 2xl:max-w-[150px]" },
                { val: lotNoFilter, set: setLotNoFilter, ph: "Lot No", w: "2xl:min-w-[95px] 2xl:max-w-[150px]" },
                { val: processFilter, set: setProcessFilter, ph: "Process", w: "2xl:min-w-[95px] 2xl:max-w-[150px]" },
              ].map(({ val, set, ph, w }) => (
                <div key={ph} className={`relative flex-1 min-w-0 ${w}`}>
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input type="text" value={val} onChange={(e) => set(e.target.value)} placeholder={ph} className="h-11 w-full pl-8 pr-3 text-sm rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 outline-none focus:border-[#E8C16D]" />
                </div>
              ))}
            </div>

            <div className="flex items-center gap-2 w-full 2xl:contents">
              <div className="relative flex-1 min-w-0 2xl:min-w-[110px] 2xl:max-w-[165px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input type="text" value={sourceTypeFilter} onChange={(e) => setSourceTypeFilter(e.target.value)} placeholder="Source Type" className="h-11 w-full pl-8 pr-3 text-sm rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 outline-none focus:border-[#E8C16D]" />
              </div>

              <div className="flex-[1.2] min-w-0 2xl:min-w-[145px] 2xl:max-w-[195px]">
                <DateRangePicker from={dateRange.start ?? undefined} to={dateRange.end ?? undefined} onChange={({ from, to }) => setDateRange({ start: from ?? null, end: to ?? null })} onClear={() => setDateRange({ start: null, end: null })} placeholder="Order Date" className="w-full min-w-0 sm:w-full sm:min-w-0" triggerClassName="h-11 sm:h-11 py-0 w-full sm:w-full min-w-0 sm:min-w-0 px-3.5 rounded-full text-sm border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white" />
              </div>

              <div className="flex items-center gap-2 ml-auto shrink-0">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input type="text" value={globalSearch} onChange={(e) => setGlobalSearch(e.target.value)} placeholder="Global search.." className="h-11 w-56 2xl:w-44 pl-8 pr-3 text-sm rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 outline-none focus:border-[#E8C16D]" />
                </div>

                <div className="relative" data-pfi-cols>
                  <button ref={colsBtnRef} type="button" onClick={() => setColsOpen((v) => !v)} className="inline-flex items-center gap-1.5 h-11 px-3.5 rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-sm font-semibold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer">
                    <Columns3 className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                    <span>Columns</span>
                  </button>
                  {colsOpen && (
                    <div ref={colsMenuRef} className="absolute right-0 mt-1.5 w-56 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] shadow-2xl z-40 p-1.5 space-y-0.5">
                      {COLS_LIST.map((colKey) => (
                        <button key={colKey} type="button" onClick={() => setVisibleCols((prev) => ({ ...prev, [colKey]: !prev[colKey] }))} className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] cursor-pointer">
                          <span>{COL_LABELS[colKey]}</span>
                          {visibleCols[colKey] && <Check className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <button type="button" onClick={() => { handleResetFilters(); loadData(); }} title="Reset & Refresh" className="w-11 h-11 rounded-full border border-rose-200 dark:border-rose-500/30 bg-rose-50/70 dark:bg-rose-500/10 hover:bg-rose-100 dark:hover:bg-rose-500/20 flex items-center justify-center text-rose-500 transition-colors cursor-pointer shrink-0">
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Table Card */}
        <section className="flex-1 min-h-0 flex flex-col rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden">
          <div className="flex-1 min-h-0 overflow-auto custom-scrollbar">
            <table className="w-full text-left border-collapse min-w-[1100px]">
              <thead>
                <tr className="sticky top-0 z-20 bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] uppercase tracking-wider whitespace-nowrap">
                  <th className="py-3 px-3.5 w-14">No.</th>
                  {visibleCols.FpiNo && <th className="py-3 px-3.5">Issue No.</th>}
                  {visibleCols.LotProduct && <th className="py-3 px-3.5">Lot No. & Product SKU.</th>}
                  {visibleCols.Date && <th className="py-3 px-3.5">Date.</th>}
                  {visibleCols.IssueFor && <th className="py-3 px-3.5">Issue For.</th>}
                  {visibleCols.Qty && (
                    <th className="py-3 px-3.5 text-right">
                      <span className="inline-flex items-center justify-end gap-1"><Calculator className="w-3 h-3" /><span>Issue Qty.</span></span>
                    </th>
                  )}
                  {visibleCols.Party && <th className="py-3 px-3.5">Party Name.</th>}
                  {visibleCols.ExpDate && <th className="py-3 px-3.5">Exp. Required Date.</th>}
                  {visibleCols.SourceType && <th className="py-3 px-3.5">Source Type.</th>}
                  {visibleCols.PreparedBy && <th className="py-3 px-3.5">Prepared By.</th>}
                  <th className="py-3 px-3.5 text-center w-16">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05] text-xs">
                {loading ? (
                  <tr>
                    <td colSpan={11} className="py-16 text-center text-xs text-slate-400">
                      Loading Finishing Bundle Issues...
                    </td>
                  </tr>
                ) : paginatedIssues.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="py-16 text-center">
                      <div className="flex flex-col items-center justify-center gap-2 text-slate-400">
                        <div className="grid h-11 w-11 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/30">
                          <FileText className="w-5 h-5" />
                        </div>
                        <p className="text-xs font-semibold">No Finishing Bundle Issue records found</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  paginatedIssues.map((row, idx) => {
                    const rowNo = (currentPage - 1) * rowsPerPage + idx + 1;
                    const lotsArr =
                      Array.isArray(row.lots) && row.lots.length > 0
                        ? row.lots
                        : [{ lotNo: row.lotNo, productSku: row.productSku }];
                    return (
                      <tr key={row.id} className="hover:bg-[#FFF9EC]/45 dark:hover:bg-white/[0.02] transition-colors">
                        <td className="py-3 px-3.5 text-slate-500 dark:text-slate-400 font-medium">{rowNo}</td>

                        {visibleCols.FpiNo && (
                          <td className="py-3 px-3.5">
                            <button type="button" onClick={() => router.push(`/dashboard/production/in-house/finishing/issue/bundle-wise/view/${row.id}`)} className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/40 hover:underline cursor-pointer">
                              {row.fpiNo}
                            </button>
                          </td>
                        )}

                        {visibleCols.LotProduct && (
                          <td className="py-3 px-3.5">
                            <div className="space-y-1">
                              {lotsArr.map((l, lIdx) => (
                                <div key={`${row.id}-lot-${lIdx}`}>
                                  <div className="flex items-center gap-1.5 font-semibold text-[#0A0E1A] dark:text-white text-xs">
                                    <span className={`w-1.5 h-1.5 rounded-full ${row.status === "Closed" ? "bg-emerald-500" : "bg-rose-500"}`} />
                                    <span>{l.lotNo || "-"}</span>
                                  </div>
                                  <div className="text-[11px] text-slate-500 dark:text-slate-400 uppercase pl-3">{l.productSku || "-"}</div>
                                </div>
                              ))}
                            </div>
                          </td>
                        )}

                        {visibleCols.Date && <td className="py-3 px-3.5 text-slate-700 dark:text-slate-300 whitespace-nowrap">{fmtDate(row.issueDate)}</td>}
                        {visibleCols.IssueFor && (
                          <td className="py-3 px-3.5">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-slate-300">
                              Finishing
                            </span>
                          </td>
                        )}
                        {visibleCols.Qty && <td className="py-3 px-3.5 text-right font-semibold text-[#0A0E1A] dark:text-white tabular-nums">{Number(row.qty || 0).toLocaleString()}</td>}
                        {visibleCols.Party && <td className="py-3 px-3.5 font-medium text-[#0A0E1A] dark:text-slate-200">{row.partyName || "-"}</td>}
                        {visibleCols.ExpDate && <td className="py-3 px-3.5 text-slate-700 dark:text-slate-300 whitespace-nowrap">{fmtDate(row.expDate)}</td>}
                        {visibleCols.SourceType && (
                          <td className="py-3 px-3.5">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300">
                              {row.sourceType || "By Scan"}
                            </span>
                          </td>
                        )}
                        {visibleCols.PreparedBy && <td className="py-3 px-3.5 text-slate-700 dark:text-slate-300">{row.preparedBy || "-"}</td>}

                        <td className="py-3 px-3.5 text-center">
                          <button type="button" data-pfi-action-menu disabled={deletingId === row.id} onClick={(e) => toggleMenu(e, row.id)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/[0.06] text-slate-500 dark:text-slate-400 cursor-pointer">
                            <MoreHorizontal className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>

              <tfoot>
                <tr className="bg-[#FEFAEE]/70 dark:bg-[#080B11] border-t border-[#E7E0D2] dark:border-white/[0.08] text-xs font-bold text-[#0A0E1A] dark:text-white">
                  <td colSpan={1 + (visibleCols.FpiNo ? 1 : 0) + (visibleCols.LotProduct ? 1 : 0)} className="py-2.5 px-4">
                    Total. {filteredIssues.length}
                  </td>
                  {visibleCols.Date && <td />}
                  {visibleCols.IssueFor && <td />}
                  {visibleCols.Qty && (
                    <td className="py-2.5 px-3 text-right font-mono text-[#B88728] dark:text-[#E8C16D]">
                      <span className="text-slate-400 mr-1.5 font-sans font-semibold">Sum.</span>
                      {totalQty.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                  )}
                  {visibleCols.Party && <td />}
                  {visibleCols.ExpDate && <td />}
                  {visibleCols.SourceType && <td />}
                  {visibleCols.PreparedBy && <td />}
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>

          <Pagination
            page={currentPage}
            totalPages={Math.max(1, Math.ceil(filteredIssues.length / rowsPerPage))}
            totalRecords={filteredIssues.length}
            pageSize={rowsPerPage}
            itemName="entries"
            variant="theme"
            onPageChange={setCurrentPage}
            onPageSizeChange={(n: number) => { setRowsPerPage(n); setCurrentPage(1); }}
            className="shrink-0 px-3 sm:px-6 py-3 border-t border-[#E7E0D2]/70 dark:border-white/[0.08] bg-[#FEFAEE]/40 dark:bg-[#080B11]/40"
          />
        </section>
      </div>

      {/* Portal Action Menu */}
      {openMenuId && activeMenuRow && typeof document !== "undefined" &&
        createPortal(
          <div data-pfi-action-menu style={{ top: menuPos.top, left: menuPos.left }} className="fixed z-50 w-40 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] shadow-2xl p-1.5">
            <button type="button" onClick={() => { const id = activeMenuRow.id; setOpenMenuId(null); router.push(`/dashboard/production/in-house/finishing/issue/bundle-wise/view/${id}`); }} className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] cursor-pointer">
              <Eye className="w-3.5 h-3.5" /><span>View</span>
            </button>
            <button type="button" onClick={() => { const id = activeMenuRow.id; setOpenMenuId(null); router.push(`/dashboard/production/in-house/finishing/issue/bundle-wise/create?id=${id}`); }} className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] cursor-pointer">
              <Pencil className="w-3.5 h-3.5" /><span>Edit</span>
            </button>
            <button type="button" onClick={() => { const target = activeMenuRow; setOpenMenuId(null); setDeleteTarget(target); }} className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer">
              <Trash2 className="w-3.5 h-3.5" /><span>Delete</span>
            </button>
          </div>,
          document.body
        )}

      <DeleteConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Finishing Bundle Issue"
        itemLabel={deleteTarget?.fpiNo}
        loading={Boolean(deleteTarget && deletingId === deleteTarget.id)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </DashboardLayout>
  );
}
