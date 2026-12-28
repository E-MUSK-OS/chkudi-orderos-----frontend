"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Calculator, Check, Columns3, FileText, Filter, Plus, QrCode, RotateCcw, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import DateRangePicker from "@/components/ui/DateRangePicker";
import Pagination from "@/components/ui/Pagination";
import DeleteConfirmModal from "@/components/ui/DeleteConfirmModal";
import { finishingPcsIssueService, type FinishingPcsIssue } from "./services/finishingPcsIssue.service";

const panel = "rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm";
const COLS = ["FpiNo", "LotProduct", "Date", "PreviousProcess", "IssueFor", "Qty", "Party", "ExpDate", "SourceType", "PreparedBy"] as const;
type ColKey = (typeof COLS)[number];
const LABELS: Record<ColKey, string> = { FpiNo: "Issue No.", LotProduct: "Lot No. & Product SKU.", Date: "Date.", PreviousProcess: "Previous Process.", IssueFor: "Issue For.", Qty: "Issue Qty.", Party: "Party Name.", ExpDate: "Exp. Required Date.", SourceType: "Source Type.", PreparedBy: "Prepared By." };
const fmtDate = (value?: string | null) => { if (!value) return "-"; const date = new Date(value); return Number.isNaN(date.getTime()) ? "-" : `${String(date.getDate()).padStart(2,"0")}-${String(date.getMonth()+1).padStart(2,"0")}-${date.getFullYear()}`; };

export default function FinishingPcsIssueView() {
  const router = useRouter();
  const [issues, setIssues] = useState<FinishingPcsIssue[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<FinishingPcsIssue | null>(null);
  const [productSku, setProductSku] = useState("");
  const [party, setParty] = useState("");
  const [lotNo, setLotNo] = useState("");
  const [process, setProcess] = useState("");
  const [sourceType, setSourceType] = useState("");
  const [dateRange, setDateRange] = useState<{start: Date | null; end: Date | null}>({start:null,end:null});
  const [globalSearch, setGlobalSearch] = useState("");
  const [visibleCols, setVisibleCols] = useState<Record<ColKey, boolean>>({ FpiNo:true, LotProduct:true, Date:true, PreviousProcess:true, IssueFor:true, Qty:true, Party:true, ExpDate:true, SourceType:true, PreparedBy:true });
  const [colsOpen, setColsOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const colsRef = useRef<HTMLDivElement>(null);
  const load = useCallback(async () => {
    setLoading(true);
    try { const data = await finishingPcsIssueService.getAll(); setIssues(Array.isArray(data.issues) ? data.issues : []); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Could not load finishing pcs issues"); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load synchronizes the list with API data.
    void load();
  }, [load]);
  useEffect(() => {
    const close = (event: MouseEvent) => { if (colsOpen && !colsRef.current?.contains(event.target as Node)) setColsOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [colsOpen]);

  const filtered = useMemo(() => issues.filter((row) => {
    const sku = `${row.productSku} ${(row as FinishingPcsIssue & {lots?: Array<{productSku?: string}>}).lots?.map((lot) => lot.productSku).join(" ") || ""}`.toLowerCase();
    if (productSku.trim() && !sku.includes(productSku.trim().toLowerCase())) return false;
    if (party.trim() && !String(row.partyName || "").toLowerCase().includes(party.trim().toLowerCase())) return false;
    if (lotNo.trim() && !String(row.lotNo || "").toLowerCase().includes(lotNo.trim().toLowerCase())) return false;
    if (process.trim() && !String(row.processName || "").toLowerCase().includes(process.trim().toLowerCase())) return false;
    if (sourceType.trim() && !String(row.sourceType || "").toLowerCase().includes(sourceType.trim().toLowerCase())) return false;
    if (dateRange.start || dateRange.end) {
      const date = row.issueDate ? new Date(row.issueDate) : null;
      if (!date || Number.isNaN(date.getTime())) return false;
      if (dateRange.start && date < new Date(new Date(dateRange.start).setHours(0,0,0,0))) return false;
      if (dateRange.end && date > new Date(new Date(dateRange.end).setHours(23,59,59,999))) return false;
    }
    const query = globalSearch.trim().toLowerCase();
    return !query || [row.fpiNo,row.lotNo,row.productSku,row.partyName,row.processName,row.previousProcess,row.sourceType,row.preparedBy,row.remarks].join(" ").toLowerCase().includes(query);
  }), [issues, productSku, party, lotNo, process, sourceType, dateRange, globalSearch]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset pagination when the visible result set changes.
    setCurrentPage(1);
  }, [productSku, party, lotNo, process, sourceType, dateRange, globalSearch]);
  const pageRows = filtered.slice((currentPage - 1) * rowsPerPage, currentPage * rowsPerPage);
  const totalQty = filtered.reduce((sum, row) => sum + (Number(row.qty) || 0), 0);
  const reset = () => { setProductSku(""); setParty(""); setLotNo(""); setProcess(""); setSourceType(""); setDateRange({start:null,end:null}); setGlobalSearch(""); void load(); };
  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeletingId(deleteTarget.id);
    try { await finishingPcsIssueService.remove(deleteTarget.id); setIssues((current) => current.filter((item) => item.id !== deleteTarget.id)); toast.success(`Deleted ${deleteTarget.fpiNo}`); setDeleteTarget(null); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Could not delete issue"); }
    finally { setDeletingId(null); }
  };
  const filterItems = [
    { value: productSku, set: setProductSku, placeholder: "Product SKU" },
    { value: party, set: setParty, placeholder: "Party" },
    { value: lotNo, set: setLotNo, placeholder: "Lot No." },
    { value: process, set: setProcess, placeholder: "Process" },
    { value: sourceType, set: setSourceType, placeholder: "Source Type" },
  ];
  const filterInput = (item: (typeof filterItems)[number]) => (
    <div key={item.placeholder} className="relative min-w-0 w-full lg:flex-1 lg:min-w-[135px] xl:flex-none xl:min-w-0 xl:w-28 2xl:w-32 xl:shrink-0">
      <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 pointer-events-none" />
      <input
        value={item.value}
        onChange={(event) => item.set(event.target.value)}
        placeholder={item.placeholder}
        className="h-9 sm:h-10 w-full rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] pl-8 pr-2.5 text-xs text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
      />
    </div>
  );

  return <DashboardLayout title="Pcs Issue [ Finishing ]" fitViewport><div className="h-full min-h-0 w-full min-w-0 flex flex-col gap-3 overflow-hidden font-sans">
    <section className={`${panel} shrink-0 p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7`}>
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex min-w-0 items-center gap-3"><div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]"><FileText className="h-5 w-5"/></div><div className="min-w-0"><h1 className="truncate text-lg font-black tracking-tight text-[#0A0E1A] dark:text-white min-[425px]:text-xl">Pcs Issue [ Finishing ]</h1><p className="truncate text-xs text-slate-500 dark:text-slate-400 sm:text-sm">Manage finishing process piece issues</p></div></div>
        <div className="grid w-full shrink-0 grid-cols-2 gap-2 md:flex md:w-auto"><button type="button" onClick={()=>router.push("/dashboard/production/in-house/finishing/issue/pcs-wise/create?mode=scan")} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-[#E8C16D] dark:border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] px-3 text-xs font-bold text-[#0A0E1A] dark:text-[#E8C16D] hover:bg-[#FFF3D6] dark:hover:bg-[#262014]"><span>Create By</span><QrCode className="h-4 w-4"/></button><button type="button" onClick={()=>router.push("/dashboard/production/in-house/finishing/issue/pcs-wise/create?mode=manual")} className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-[#E8C16D] dark:bg-[#F5C451] px-3 text-xs font-bold text-[#0A0E1A] dark:text-[#080B11] shadow-sm hover:bg-[#d4af5a] dark:hover:bg-[#e0b040] min-[425px]:px-4 min-[425px]:text-sm"><Plus className="h-4 w-4"/>Create By Manual</button></div>
      </div>
    </section>

    <section className={`${panel} min-w-0 shrink-0 p-3 sm:p-3.5`}>
      {/* Mobile, Tablet & Laptop (< 1280px) */}
      <div className="flex flex-col gap-2 xl:hidden">
        {/* Top/Left: Global search (top on <lg, inline first on lg) + 6 Filters */}
        <div className="flex flex-col gap-2 lg:flex-row lg:flex-wrap lg:items-center lg:gap-2">
          <label className="relative w-full lg:w-44 lg:shrink-0">
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              value={globalSearch}
              onChange={(event) => setGlobalSearch(event.target.value)}
              placeholder="Global search..."
              className="h-9 sm:h-10 w-full rounded-full border border-[#E7E0D2] bg-white pl-8 pr-3 text-xs text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white"
            />
          </label>

          <div
            className={`${
              filtersOpen ? "grid" : "hidden"
            } grid-cols-1 gap-2 sm:grid sm:grid-cols-2 lg:contents`}
          >
            {filterItems.map(filterInput)}
            <div className="min-w-0 w-full lg:flex-1 lg:min-w-[155px]">
              <DateRangePicker
                from={dateRange.start ?? undefined}
                to={dateRange.end ?? undefined}
                onChange={({ from, to }) => setDateRange({ start: from ?? null, end: to ?? null })}
                onClear={() => setDateRange({ start: null, end: null })}
                placeholder="Order Date"
                triggerClassName="h-9 sm:h-10 w-full sm:w-full min-w-0 sm:min-w-0 rounded-full px-3 py-0 text-xs border-[#E7E0D2] bg-white dark:border-white/[0.08] dark:bg-[#080B11]"
              />
            </div>
          </div>
        </div>

        {/* Bottom/Right Controls: Filters toggle + Columns + Reset */}
        <div className="flex w-full items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => setFiltersOpen((o) => !o)}
            title="Filters"
            className="inline-flex h-9 flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-full border border-[#E8C16D] bg-[#E8C16D] px-4 text-xs font-bold text-[#0A0E1A] shadow-sm transition hover:bg-[#d4af5a] sm:border-[#E8C16D]/60 sm:bg-[#FFF9EC] sm:text-[#B88728] sm:dark:bg-[#1A160E] sm:dark:text-[#E8C16D] cursor-pointer"
          >
            <Filter className="h-3.5 w-3.5" />
            <span>Filters</span>
          </button>

          <div className="relative shrink-0" ref={colsRef}>
            <button
              type="button"
              onClick={() => setColsOpen((open) => !open)}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#E7E0D2] bg-white px-3 text-xs font-semibold text-[#0A0E1A] hover:border-[#E8C16D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white cursor-pointer"
            >
              <Columns3 className="h-3.5 w-3.5 text-[#B88728] dark:text-[#E8C16D]" />
              <span className="hidden sm:inline">Columns</span>
            </button>
            {colsOpen && (
              <div className="absolute right-0 z-40 mt-1.5 w-56 rounded-2xl border border-[#E7E0D2] bg-white p-1.5 shadow-2xl dark:border-white/[0.1] dark:bg-[#121620]">
                {COLS.map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setVisibleCols((old) => ({ ...old, [key]: !old[key] }))}
                    className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-[#0A0E1A] hover:bg-[#FFF9EC] dark:text-white dark:hover:bg-white/[0.06]"
                  >
                    <span>{LABELS[key]}</span>
                    {visibleCols[key] && (
                      <Check className="h-3.5 w-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={reset}
            title="Reset & Refresh"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-rose-200 bg-rose-50 text-rose-500 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:hover:bg-rose-500/20 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Desktop (>= 1280px): 2 rows on xl, 1 row on 2xl */}
      <div className="hidden xl:flex xl:flex-col 2xl:flex-row 2xl:flex-nowrap 2xl:items-center gap-2">
        <div className="flex items-center gap-2 w-full 2xl:contents">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-[#E8C16D]/60 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]">
            <Filter className="h-4 w-4" />
          </div>
          {filterItems.slice(0, 4).map((item) => (
            <div key={item.placeholder} className="relative flex-1 min-w-0 2xl:min-w-[100px] 2xl:max-w-[160px]">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                value={item.value}
                onChange={(event) => item.set(event.target.value)}
                placeholder={item.placeholder}
                className="h-11 w-full rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] pl-8 pr-3 text-xs text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
              />
            </div>
          ))}
        </div>

        <div className="flex items-center gap-2 w-full 2xl:contents">
          {filterItems.slice(4).map((item) => (
            <div key={item.placeholder} className="relative flex-1 min-w-0 2xl:min-w-[105px] 2xl:max-w-[160px]">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                value={item.value}
                onChange={(event) => item.set(event.target.value)}
                placeholder={item.placeholder}
                className="h-11 w-full rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] pl-8 pr-3 text-xs text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
              />
            </div>
          ))}

          <div className="flex-[1.2] min-w-0 2xl:min-w-[140px] 2xl:max-w-[190px]">
            <DateRangePicker
              from={dateRange.start ?? undefined}
              to={dateRange.end ?? undefined}
              onChange={({ from, to }) => setDateRange({ start: from ?? null, end: to ?? null })}
              onClear={() => setDateRange({ start: null, end: null })}
              placeholder="Order Date"
              className="w-full min-w-0 sm:w-full sm:min-w-0"
              triggerClassName="h-11 sm:h-11 w-full sm:w-full min-w-0 sm:min-w-0 rounded-full px-3.5 py-0 text-xs border-[#E7E0D2] bg-white dark:border-white/[0.08] dark:bg-[#080B11]"
            />
          </div>

          <div className="flex items-center gap-2 ml-auto shrink-0">
            <label className="relative">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                value={globalSearch}
                onChange={(event) => setGlobalSearch(event.target.value)}
                placeholder="Global search..."
                className="h-11 w-56 2xl:w-44 rounded-full border border-[#E7E0D2] bg-white pl-8 pr-3 text-xs text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white"
              />
            </label>

            <div className="relative shrink-0" ref={colsRef}>
              <button
                type="button"
                onClick={() => setColsOpen((open) => !open)}
                className="inline-flex h-11 items-center gap-1.5 rounded-full border border-[#E7E0D2] bg-white px-3.5 text-xs font-semibold text-[#0A0E1A] hover:border-[#E8C16D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white cursor-pointer"
              >
                <Columns3 className="h-3.5 w-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                <span>Columns</span>
              </button>
              {colsOpen && (
                <div className="absolute right-0 z-40 mt-1.5 w-56 rounded-2xl border border-[#E7E0D2] bg-white p-1.5 shadow-2xl dark:border-white/[0.1] dark:bg-[#121620]">
                  {COLS.map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setVisibleCols((old) => ({ ...old, [key]: !old[key] }))}
                      className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-[#0A0E1A] hover:bg-[#FFF9EC] dark:text-white dark:hover:bg-white/[0.06]"
                    >
                      <span>{LABELS[key]}</span>
                      {visibleCols[key] && (
                        <Check className="h-3.5 w-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={reset}
              title="Reset & Refresh"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-rose-200 bg-rose-50 text-rose-500 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:hover:bg-rose-500/20 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </section>

    <section className={`${panel} flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden`}>
      <div className="custom-scrollbar min-h-0 flex-1 overflow-auto"><table className="w-full min-w-[1050px] border-collapse text-left">
        <thead><tr className="whitespace-nowrap border-b border-[#F5E6BE] bg-[#FEFAEE] text-xs sm:text-sm font-bold uppercase tracking-wider text-[#6A4D1D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-[#E8C16D]"><th className="w-14 px-3.5 py-3">No.</th>{COLS.map((key)=>visibleCols[key]&&<th key={key} className={`px-3.5 py-3 ${key==="Qty"?"text-right":""}`}>{key==="Qty"?<span className="inline-flex items-center gap-1"><Calculator className="h-3 w-3"/>{LABELS[key]}</span>:LABELS[key]}</th>)}<th className="w-16 px-3.5 py-3 text-center">Actions</th></tr></thead>
        <tbody className="divide-y divide-slate-100 text-xs dark:divide-white/[0.05]">{loading?<tr><td colSpan={12} className="py-16 text-center text-xs text-slate-400">Loading finishing pcs issues…</td></tr>:pageRows.length===0?<tr><td colSpan={12} className="py-16 text-center"><div className="flex flex-col items-center justify-center gap-2 text-slate-400"><div className="grid h-11 w-11 place-items-center rounded-2xl border border-[#E8C16D]/30 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]"><FileText className="h-5 w-5"/></div><p className="text-xs font-semibold">No Pcs Issue records found</p></div></td></tr>:pageRows.map((row,index)=><tr key={row.id} className="transition-colors hover:bg-[#FFF9EC]/45 dark:hover:bg-white/[0.02]"><td className="px-3.5 py-3 font-medium text-slate-500">{(currentPage-1)*rowsPerPage+index+1}</td>{visibleCols.FpiNo&&<td className="px-3.5 py-3"><span className="inline-flex rounded-full border border-[#E8C16D]/40 bg-[#FFF9EC] px-2.5 py-1 text-xs font-semibold text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]">{row.fpiNo}</span></td>}{visibleCols.LotProduct&&<td className="px-3.5 py-3"><div className="font-semibold text-[#0A0E1A] dark:text-white">{row.lotNo||"-"}</div><div className="text-[11px] uppercase text-slate-500">{row.productSku||"-"}</div></td>}{visibleCols.Date&&<td className="whitespace-nowrap px-3.5 py-3 text-slate-700 dark:text-slate-300">{fmtDate(row.issueDate)}</td>}{visibleCols.PreviousProcess&&<td className="px-3.5 py-3 text-slate-700 dark:text-slate-300">{row.previousProcess||"-"}</td>}{visibleCols.IssueFor&&<td className="px-3.5 py-3"><span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 dark:bg-white/[0.06] dark:text-slate-300">{row.processName||"Finishing"}</span></td>}{visibleCols.Qty&&<td className="px-3.5 py-3 text-right font-semibold tabular-nums text-[#0A0E1A] dark:text-white">{Number(row.qty||0).toLocaleString()}</td>}{visibleCols.Party&&<td className="px-3.5 py-3 font-medium text-[#0A0E1A] dark:text-slate-200">{row.partyName||"-"}</td>}{visibleCols.ExpDate&&<td className="whitespace-nowrap px-3.5 py-3 text-slate-700 dark:text-slate-300">{fmtDate(row.expDate)}</td>}{visibleCols.SourceType&&<td className="px-3.5 py-3"><span className="inline-flex rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700 dark:bg-blue-500/10 dark:text-blue-300">{row.sourceType||"Manual"}</span></td>}{visibleCols.PreparedBy&&<td className="px-3.5 py-3 text-slate-700 dark:text-slate-300">{row.preparedBy||"-"}</td>}<td className="px-3.5 py-3 text-center"><button type="button" disabled={deletingId===row.id} title="Delete issue" onClick={()=>setDeleteTarget(row)} className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-500 disabled:opacity-50 dark:text-slate-400 dark:hover:bg-rose-500/10"><Trash2 className="h-4 w-4"/></button></td></tr>)}</tbody>
        <tfoot><tr className="border-t border-[#E7E0D2] bg-[#FEFAEE]/70 text-xs font-bold text-[#0A0E1A] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white"><td colSpan={1+Number(visibleCols.FpiNo)+Number(visibleCols.LotProduct)} className="px-4 py-2.5">Total. {filtered.length}</td>{visibleCols.Date&&<td/>}{visibleCols.PreviousProcess&&<td/>}{visibleCols.IssueFor&&<td/>}{visibleCols.Qty&&<td className="px-3 py-2.5 text-right font-mono text-[#B88728] dark:text-[#E8C16D]"><span className="mr-1.5 font-sans font-semibold text-slate-400">Sum.</span>{totalQty.toLocaleString("en-IN",{minimumFractionDigits:2,maximumFractionDigits:2})}</td>}{visibleCols.Party&&<td/>}{visibleCols.ExpDate&&<td/>}{visibleCols.SourceType&&<td/>}{visibleCols.PreparedBy&&<td/>}<td/></tr></tfoot>
      </table></div>
      <Pagination page={currentPage} totalPages={Math.max(1,Math.ceil(filtered.length/rowsPerPage))} totalRecords={filtered.length} pageSize={rowsPerPage} itemName="entries" variant="theme" onPageChange={setCurrentPage} onPageSizeChange={(size:number)=>{setRowsPerPage(size);setCurrentPage(1);}} className="shrink-0 border-t border-[#E7E0D2]/70 bg-[#FEFAEE]/40 px-3 py-3 dark:border-white/[0.08] dark:bg-[#080B11]/40 sm:px-6"/>
    </section>
  </div>
  <DeleteConfirmModal
    open={Boolean(deleteTarget)}
    title="Delete Finishing Pcs Issue"
    itemLabel={deleteTarget?.fpiNo}
    loading={Boolean(deleteTarget && deletingId === deleteTarget.id)}
    onCancel={() => setDeleteTarget(null)}
    onConfirm={() => void confirmDelete()}
  />
  </DashboardLayout>;
}
