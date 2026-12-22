"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  Calculator,
  Check,
  CheckSquare,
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
  PreFinishingReturnRecord,
  preFinishingReturnService,
} from "./services/preFinishingReturn.service";

function fmtDate(val?: string | null): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "-";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`;
}

const COLS_LIST = [
  "PfrNo", "LotProduct", "Date", "Party", "WorksiteType",
  "ProcessName", "ReturnQty", "ShortQty", "SourceType", "PreparedBy", "Status",
] as const;

type ColKey = (typeof COLS_LIST)[number];

const COL_LABELS: Record<ColKey, string> = {
  PfrNo: "PFR No.", LotProduct: "Lot No. & Product SKU.", Date: "Date.",
  Party: "Party.", WorksiteType: "Worksite Type.", ProcessName: "Worksite Type.",
  ReturnQty: "Return Qty.", ShortQty: "Short Qty.", SourceType: "Source Type.",
  PreparedBy: "PreparedBy.", Status: "Status.",
};

export default function PreFinishingReturnView() {
  const router = useRouter();
  const [records, setRecords] = useState<PreFinishingReturnRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [skuFilter, setSkuFilter] = useState("");
  const [lotFilter, setLotFilter] = useState("");
  const [partyFilter, setPartyFilter] = useState("");
  const [processFilter, setProcessFilter] = useState("");
  const [sourceTypeFilter, setSourceTypeFilter] = useState("");
  const [dateRange, setDateRange] = useState<{ start: Date | null; end: Date | null }>({ start: null, end: null });
  const [globalSearch, setGlobalSearch] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [visibleCols, setVisibleCols] = useState<Record<ColKey, boolean>>({
    PfrNo: true, LotProduct: true, Date: true, Party: true, WorksiteType: true,
    ProcessName: true, ReturnQty: true, ShortQty: true, SourceType: true,
    PreparedBy: true, Status: true,
  });
  const [colsOpen, setColsOpen] = useState(false);
  const colsBtnRef = useRef<HTMLButtonElement | null>(null);
  const colsMenuRef = useRef<HTMLDivElement | null>(null);

  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PreFinishingReturnRecord | null>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(20);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await preFinishingReturnService.getAll();
      setRecords(Array.isArray(data.returns) ? data.returns : []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load pre finishing returns");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (colsOpen && !target.closest("[data-pfr-cols]")) setColsOpen(false);
      if (openMenuId && !target.closest("[data-pfr-menu]")) setOpenMenuId(null);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [colsOpen, openMenuId]);

  const filtered = useMemo(() => {
    return records.filter((r) => {
      const lotsArr = Array.isArray(r.lots) ? r.lots : [];
      const lotText = [r.lotNo, ...lotsArr.map((l) => l.lotNo || "")].join(" ").toLowerCase();
      const skuText = [r.productSku, ...lotsArr.map((l) => l.productSku || "")].join(" ").toLowerCase();
      const partyText = String(r.partyName || "").toLowerCase();
      const processText = String(r.processName || "").toLowerCase();
      const sourceText = String(r.sourceType || "").toLowerCase();

      if (skuFilter.trim() && !skuText.includes(skuFilter.trim().toLowerCase())) return false;
      if (lotFilter.trim() && !lotText.includes(lotFilter.trim().toLowerCase())) return false;
      if (partyFilter.trim() && !partyText.includes(partyFilter.trim().toLowerCase())) return false;
      if (processFilter.trim() && !processText.includes(processFilter.trim().toLowerCase())) return false;
      if (sourceTypeFilter.trim() && !sourceText.includes(sourceTypeFilter.trim().toLowerCase())) return false;

      if (dateRange.start || dateRange.end) {
        const d = r.returnDate ? new Date(r.returnDate) : null;
        if (!d || Number.isNaN(d.getTime())) return false;
        if (dateRange.start) { const s = new Date(dateRange.start); s.setHours(0,0,0,0); if (d < s) return false; }
        if (dateRange.end) { const e = new Date(dateRange.end); e.setHours(23,59,59,999); if (d > e) return false; }
      }

      if (globalSearch.trim()) {
        const q = globalSearch.trim().toLowerCase();
        const hay = [r.pfrNo, lotText, skuText, partyText, r.worksiteType, processText, r.sourceType, r.preparedBy, r.status].join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [records, skuFilter, lotFilter, partyFilter, processFilter, sourceTypeFilter, dateRange, globalSearch]);

  useEffect(() => { setCurrentPage(1); }, [skuFilter, lotFilter, partyFilter, processFilter, sourceTypeFilter, dateRange, globalSearch]);

  const paginated = useMemo(() => {
    const start = (currentPage - 1) * rowsPerPage;
    return filtered.slice(start, start + rowsPerPage);
  }, [filtered, currentPage, rowsPerPage]);

  const allVisibleSelected = paginated.length > 0 && paginated.every((row) => selectedIds.includes(row.id));

  const totalReturnQty = useMemo(() => filtered.reduce((acc, r) => acc + (Number(r.returnQty) || 0), 0), [filtered]);
  const totalShortQty = useMemo(() => filtered.reduce((acc, r) => acc + (Number(r.shortQty) || 0), 0), [filtered]);

  const handleResetFilters = () => {
    setSkuFilter(""); setLotFilter(""); setPartyFilter(""); setProcessFilter("");
    setSourceTypeFilter(""); setDateRange({ start: null, end: null }); setGlobalSearch("");
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeletingId(deleteTarget.id);
    try {
      await preFinishingReturnService.remove(deleteTarget.id);
      toast.success(`Deleted ${deleteTarget.pfrNo}`);
      setRecords((prev) => prev.filter((r) => r.id !== deleteTarget.id));
      setSelectedIds((prev) => prev.filter((id) => id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete");
    } finally {
      setDeletingId(null);
    }
  };

  const toggleMenu = (e: React.MouseEvent<HTMLButtonElement>, id: string) => {
    e.stopPropagation();
    if (openMenuId === id) { setOpenMenuId(null); return; }
    const rect = e.currentTarget.getBoundingClientRect();
    setMenuPos({ top: rect.bottom + 6, left: Math.min(window.innerWidth - 176, Math.max(12, rect.right - 160)) });
    setOpenMenuId(id);
  };

  const activeMenuRow = useMemo(() => records.find((r) => r.id === openMenuId) || null, [records, openMenuId]);

  return (
    <DashboardLayout fitViewport title="Return [ Pre Finishing ]">
      <div className="h-full min-h-0 flex flex-col gap-3 overflow-hidden font-sans min-w-0 w-full">
        {/* Header */}
        <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[425px]:p-5 md:p-7 shadow-sm">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
              <div className="grid h-10 w-10 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/40 shrink-0">
                <FileText className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
              </div>
              <div className="space-y-1 min-w-0">
                <h1 className="text-base min-[425px]:text-xl md:text-[22px] lg:text-[24px] font-black text-[#0A0E1A] dark:text-white tracking-tight truncate">
                  Return [ Pre Finishing ]
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 truncate">
                  Manage Pre Finishing Return records.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 md:flex md:items-center gap-2 sm:gap-2.5 w-full md:w-auto shrink-0">
              <button
                type="button"
                onClick={() => router.push("/dashboard/production/in-house/pre-finishing/return/create?mode=scan")}
                className="inline-flex min-h-[40px] min-[425px]:h-11 items-center justify-center gap-1.5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] hover:border-[#E8C16D] px-3 sm:px-4 text-xs min-[425px]:text-sm font-semibold text-[#0A0E1A] dark:text-white cursor-pointer whitespace-nowrap"
              >
                <span>Create By</span>
                <QrCode className="w-4 h-4 text-[#B88728] dark:text-[#E8C16D] shrink-0" />
              </button>
              <button
                type="button"
                onClick={() => router.push("/dashboard/production/in-house/pre-finishing/return/create?mode=manual")}
                className="inline-flex min-h-[40px] min-[425px]:h-11 items-center justify-center gap-1.5 rounded-2xl bg-[#E8C16D] dark:bg-[#F5C451] hover:bg-[#d4af5a] px-3 sm:px-5 text-xs min-[425px]:text-sm font-bold text-[#0A0E1A] shadow-xs cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4 stroke-[2.75] shrink-0" />
                <span>Create By Manual</span>
              </button>
            </div>
          </div>
        </section>

        {/* Filter Bar */}
        <section className="relative shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3 sm:p-3.5 shadow-sm">
          <div className="xl:hidden space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative order-1 w-full min-[375px]:flex-1">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input type="text" value={globalSearch} onChange={(e) => setGlobalSearch(e.target.value)} placeholder="Global search..." className="h-10 sm:h-11 w-full pl-8 pr-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]" />
              </div>
              <button type="button" onClick={() => setFiltersOpen((o) => !o)} className={`order-2 inline-flex h-10 sm:h-11 w-10 items-center justify-center rounded-2xl border cursor-pointer shrink-0 ${filtersOpen ? "border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728]" : "border-[#E7E0D2] dark:border-white/[0.08] bg-[#FFF9EC]/60 dark:bg-[#1A160E]/60 text-[#B88728]"}`}>
                <Filter className="w-4 h-4" />
              </button>
              <div className="order-3 flex items-center gap-2">
                <div className="relative" data-pfr-cols>
                  <button type="button" onClick={() => setColsOpen((v) => !v)} className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-3 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-xs font-semibold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer">
                    <Columns3 className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" /><span>Columns</span>
                  </button>
                  {colsOpen && (
                    <div className="absolute right-0 mt-1.5 w-52 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] shadow-xl p-1.5 z-40 space-y-0.5">
                      {COLS_LIST.map((k) => (
                        <button key={k} type="button" onClick={() => setVisibleCols((p) => ({ ...p, [k]: !p[k] }))} className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] cursor-pointer">
                          <span>{COL_LABELS[k]}</span>
                          {visibleCols[k] && <Check className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <button type="button" onClick={() => { handleResetFilters(); loadData(); }} className="grid h-10 w-10 sm:h-11 sm:w-11 place-items-center rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:bg-rose-100 cursor-pointer">
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            {filtersOpen && (
              <div className="pt-2.5 border-t border-[#E7E0D2]/60 dark:border-white/[0.06] grid grid-cols-2 md:grid-cols-3 gap-2">
                {[{ val: skuFilter, set: setSkuFilter, ph: "Product SKU" }, { val: lotFilter, set: setLotFilter, ph: "Lot No" }, { val: partyFilter, set: setPartyFilter, ph: "Party" }, { val: processFilter, set: setProcessFilter, ph: "Process" }, { val: sourceTypeFilter, set: setSourceTypeFilter, ph: "Source Type" }].map(({ val, set, ph }) => (
                  <div key={ph} className="relative min-w-0">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input type="text" value={val} onChange={(e) => set(e.target.value)} placeholder={ph} className="h-10 w-full pl-8 pr-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]" />
                  </div>
                ))}
                <div className="col-span-2 md:col-span-1 min-w-0">
                  <DateRangePicker align="end" from={dateRange.start ?? undefined} to={dateRange.end ?? undefined} onChange={({ from, to }) => setDateRange({ start: from ?? null, end: to ?? null })} onClear={() => setDateRange({ start: null, end: null })} placeholder="Select Date" className="w-full min-w-0 sm:min-w-0" triggerClassName="h-10 py-0 w-full sm:w-full min-w-0 sm:min-w-0 px-3 rounded-2xl text-xs border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white" />
                </div>
              </div>
            )}
          </div>

          <div className="hidden xl:flex xl:flex-col 2xl:flex-row 2xl:flex-nowrap 2xl:items-center gap-2">
            <div className="flex items-center gap-2 w-full 2xl:contents">
              <div className="grid h-10 w-10 place-items-center rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] shrink-0">
                <Filter className="w-4 h-4" />
              </div>
              {[{ val: skuFilter, set: setSkuFilter, ph: "Product SKU" }, { val: lotFilter, set: setLotFilter, ph: "Lot No" }, { val: partyFilter, set: setPartyFilter, ph: "Party" }, { val: processFilter, set: setProcessFilter, ph: "Process" }].map(({ val, set, ph }) => (
                <div key={ph} className="relative flex-1 min-w-0 2xl:min-w-[105px] 2xl:max-w-[170px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input type="text" value={val} onChange={(e) => set(e.target.value)} placeholder={ph} className="h-10 w-full pl-8 pr-3 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]" />
                </div>
              ))}
            </div>
            <div className="flex items-center gap-2 w-full 2xl:contents">
              <div className="relative flex-1 min-w-0 2xl:min-w-[105px] 2xl:max-w-[170px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input type="text" value={sourceTypeFilter} onChange={(e) => setSourceTypeFilter(e.target.value)} placeholder="Source Type" className="h-10 w-full pl-8 pr-3 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]" />
              </div>
              <div className="flex-[1.2] min-w-0 2xl:min-w-[145px] 2xl:max-w-[200px]">
                <DateRangePicker from={dateRange.start ?? undefined} to={dateRange.end ?? undefined} onChange={({ from, to }) => setDateRange({ start: from ?? null, end: to ?? null })} onClear={() => setDateRange({ start: null, end: null })} placeholder="Select Date" className="w-full min-w-0 sm:min-w-0" triggerClassName="h-10 py-0 w-full sm:w-full min-w-0 sm:min-w-0 px-3.5 rounded-full text-xs border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white" />
              </div>
              <div className="flex items-center gap-2 ml-auto shrink-0">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input type="text" value={globalSearch} onChange={(e) => setGlobalSearch(e.target.value)} placeholder="Global search..." className="h-10 w-56 2xl:w-44 pl-8 pr-3 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]" />
                </div>
              <div className="relative" data-pfr-cols>
                <button ref={colsBtnRef} type="button" onClick={() => setColsOpen((v) => !v)} className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-xs font-semibold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer">
                  <Columns3 className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" /><span>Columns</span>
                </button>
                {colsOpen && (
                  <div ref={colsMenuRef} className="absolute right-0 mt-1.5 w-52 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] shadow-2xl z-40 p-1.5 space-y-0.5">
                    {COLS_LIST.map((k) => (
                      <button key={k} type="button" onClick={() => setVisibleCols((p) => ({ ...p, [k]: !p[k] }))} className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] cursor-pointer">
                        <span>{COL_LABELS[k]}</span>
                        {visibleCols[k] && <Check className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <button type="button" onClick={() => { handleResetFilters(); loadData(); }} className="w-10 h-10 rounded-full border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-100 flex items-center justify-center text-rose-500 cursor-pointer shrink-0">
                <RotateCcw className="w-4 h-4" />
              </button>
              </div>
            </div>
          </div>
        </section>

        {/* Table */}
        <section className="flex min-h-0 flex-1 flex-col rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden">
          <div className="min-h-0 flex-1 overflow-auto custom-scrollbar">
            <table className="w-full text-left border-collapse min-w-[1100px]">
              <thead>
                <tr className="sticky top-0 z-20 bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] uppercase tracking-wider whitespace-nowrap">
                  <th className="py-3 px-3.5 w-14">No.</th>
                  <th className="py-3 px-2 text-center w-10">
                    <input
                      type="checkbox"
                      aria-label="Select all return records on this page"
                      checked={allVisibleSelected}
                      onChange={(e) => {
                        const visibleIds = paginated.map((row) => row.id);
                        setSelectedIds((prev) => e.target.checked
                          ? Array.from(new Set([...prev, ...visibleIds]))
                          : prev.filter((id) => !visibleIds.includes(id))
                        );
                      }}
                      className="rounded border-slate-300 accent-[#E8C16D] cursor-pointer"
                    />
                  </th>
                  {visibleCols.PfrNo && <th className="py-3 px-3.5">PFR No.</th>}
                  {visibleCols.LotProduct && <th className="py-3 px-3.5">Lot No. & Product SKU.</th>}
                  {visibleCols.Date && <th className="py-3 px-3.5">Date.</th>}
                  {visibleCols.Party && <th className="py-3 px-3.5">Party.</th>}
                  {visibleCols.WorksiteType && <th className="py-3 px-3.5">Worksite Type.</th>}
                  {visibleCols.ProcessName && <th className="py-3 px-3.5">Worksite Type.</th>}
                  {visibleCols.ReturnQty && <th className="py-3 px-3.5 text-right"><span className="inline-flex items-center justify-end gap-1"><Calculator className="w-3 h-3" /><span>Return Qty.</span></span></th>}
                  {visibleCols.ShortQty && <th className="py-3 px-3.5 text-right"><span className="inline-flex items-center justify-end gap-1"><Calculator className="w-3 h-3" /><span>Short Qty.</span></span></th>}
                  {visibleCols.SourceType && <th className="py-3 px-3.5">Source Type.</th>}
                  {visibleCols.PreparedBy && <th className="py-3 px-3.5">PreparedBy.</th>}
                  {visibleCols.Status && <th className="py-3 px-3.5">Status.</th>}
                  <th className="py-3 px-3.5 text-center w-16">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05] text-xs">
                {loading ? (
                  <tr><td colSpan={14} className="py-16 text-center text-xs text-slate-400">Loading Pre Finishing Returns...</td></tr>
                ) : paginated.length === 0 ? (
                  <tr>
                    <td colSpan={14} className="py-16 text-center">
                      <div className="flex flex-col items-center gap-2 text-slate-400">
                        <div className="grid h-11 w-11 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/30">
                          <FileText className="w-5 h-5" />
                        </div>
                        <p className="text-xs font-semibold">No Pre Finishing Return records found</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  paginated.map((row, idx) => {
                    const rowNo = (currentPage - 1) * rowsPerPage + idx + 1;
                    const lotsArr = Array.isArray(row.lots) && row.lots.length > 0 ? row.lots : [{ lotNo: row.lotNo, productSku: row.productSku }];
                    const isChecked = selectedIds.includes(row.id);
                    return (
                      <tr key={row.id} className="hover:bg-[#FFF9EC]/45 dark:hover:bg-white/[0.02] transition-colors">
                        <td className="py-3 px-3.5 text-slate-500 dark:text-slate-400 font-medium">{rowNo}</td>
                        <td className="py-3 px-2 text-center">
                          <input
                            type="checkbox"
                            aria-label={`Select ${row.pfrNo}`}
                            checked={isChecked}
                            onChange={(e) => setSelectedIds((prev) => e.target.checked
                              ? (prev.includes(row.id) ? prev : [...prev, row.id])
                              : prev.filter((id) => id !== row.id)
                            )}
                            className="rounded border-slate-300 accent-[#E8C16D] cursor-pointer"
                          />
                        </td>
                        {visibleCols.PfrNo && (
                          <td className="py-3 px-3.5">
                            <button type="button" onClick={() => router.push(`/dashboard/production/in-house/pre-finishing/return/view/${row.id}`)} className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/40 hover:underline cursor-pointer">
                              {row.pfrNo}
                            </button>
                          </td>
                        )}
                        {visibleCols.LotProduct && (
                          <td className="py-3 px-3.5">
                            <div className="space-y-1">
                              {lotsArr.map((l, lIdx) => (
                                <div key={lIdx}>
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
                        {visibleCols.Date && <td className="py-3 px-3.5 text-slate-700 dark:text-slate-300 whitespace-nowrap">{fmtDate(row.returnDate)}</td>}
                        {visibleCols.Party && <td className="py-3 px-3.5 font-medium text-[#0A0E1A] dark:text-slate-200">{row.partyName || "-"}</td>}
                        {visibleCols.WorksiteType && (
                          <td className="py-3 px-3.5">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-slate-300">
                              {row.worksiteType || "In House"}
                            </span>
                          </td>
                        )}
                        {visibleCols.ProcessName && <td className="py-3 px-3.5 text-slate-700 dark:text-slate-300">{row.processName || "-"}</td>}
                        {visibleCols.ReturnQty && <td className="py-3 px-3.5 text-right font-semibold text-[#0A0E1A] dark:text-white tabular-nums">{Number(row.returnQty || 0).toLocaleString()}</td>}
                        {visibleCols.ShortQty && <td className="py-3 px-3.5 text-right font-semibold text-rose-600 dark:text-rose-400 tabular-nums">{Number(row.shortQty || 0)}</td>}
                        {visibleCols.SourceType && (
                          <td className="py-3 px-3.5">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300">
                              {row.sourceType || "By Manual"}
                            </span>
                          </td>
                        )}
                        {visibleCols.PreparedBy && <td className="py-3 px-3.5 text-slate-700 dark:text-slate-300">{row.preparedBy || "-"}</td>}
                        {visibleCols.Status && (
                          <td className="py-3 px-3.5 text-center">
                            <span title={row.status || "Open"} className="inline-flex items-center justify-center text-[#B88728] dark:text-[#E8C16D]">
                              <CheckSquare className="w-4 h-4" />
                            </span>
                          </td>
                        )}
                        <td className="py-3 px-3.5 text-center">
                          <button type="button" data-pfr-menu disabled={deletingId === row.id} onClick={(e) => toggleMenu(e, row.id)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/[0.06] text-slate-500 dark:text-slate-400 cursor-pointer">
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
                  <td colSpan={2 + (visibleCols.PfrNo ? 1 : 0) + (visibleCols.LotProduct ? 1 : 0)} className="py-2.5 px-4">Total. {filtered.length}</td>
                  {visibleCols.Date && <td />}
                  {visibleCols.Party && <td />}
                  {visibleCols.WorksiteType && <td />}
                  {visibleCols.ProcessName && <td />}
                  {visibleCols.ReturnQty && (
                    <td className="py-2.5 px-3 text-right font-mono text-[#B88728] dark:text-[#E8C16D]">
                      <span className="text-slate-400 mr-1.5 font-sans font-semibold">Sum.</span>
                      {totalReturnQty.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                  )}
                  {visibleCols.ShortQty && (
                    <td className="py-2.5 px-3 text-right font-mono">
                      <span className="text-slate-400 mr-1.5 font-sans font-semibold">Sum.</span>
                      {totalShortQty.toFixed(2)}
                    </td>
                  )}
                  {visibleCols.SourceType && <td />}
                  {visibleCols.PreparedBy && <td />}
                  {visibleCols.Status && <td />}
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
          <Pagination
            page={currentPage}
            totalPages={Math.max(1, Math.ceil(filtered.length / rowsPerPage))}
            totalRecords={filtered.length}
            pageSize={rowsPerPage}
            itemName="entries"
            variant="theme"
            onPageChange={setCurrentPage}
            onPageSizeChange={(n: number) => { setRowsPerPage(n); setCurrentPage(1); }}
            className="shrink-0 px-3 sm:px-6 py-3 border-t border-[#E7E0D2]/70 dark:border-white/[0.08] bg-[#FEFAEE]/40 dark:bg-[#080B11]/40"
          />
        </section>
      </div>

      {openMenuId && activeMenuRow && typeof document !== "undefined" &&
        createPortal(
          <div data-pfr-menu style={{ top: menuPos.top, left: menuPos.left }} className="fixed z-50 w-40 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] shadow-2xl p-1.5">
            <button type="button" onClick={() => { const id = activeMenuRow.id; setOpenMenuId(null); router.push(`/dashboard/production/in-house/pre-finishing/return/view/${id}`); }} className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] cursor-pointer">
              <Eye className="w-3.5 h-3.5" /><span>View</span>
            </button>
            <button type="button" onClick={() => { const id = activeMenuRow.id; setOpenMenuId(null); router.push(`/dashboard/production/in-house/pre-finishing/return/create?id=${id}`); }} className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] cursor-pointer">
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
        title="Delete Pre Finishing Return"
        itemLabel={deleteTarget?.pfrNo}
        loading={Boolean(deleteTarget && deletingId === deleteTarget.id)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </DashboardLayout>
  );
}
