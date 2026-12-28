"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { MouseEvent as ReactMouseEvent } from "react";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import { Check, Columns3, Ellipsis, Eye, FileText, Filter, Pencil, Plus, QrCode, RotateCcw, Search, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import DateRangePicker from "@/components/ui/DateRangePicker";
import Pagination from "@/components/ui/Pagination";
import DeleteConfirmModal from "@/components/ui/DeleteConfirmModal";
import { finishingReturnService, type FinishingReturnRecord } from "./services/finishingReturn.service";

const panel = "rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm";
const columns = ["fprNo", "lotNo", "productSkuParty", "date", "party", "worksite", "process", "returnQty", "shortQty", "stockInQty", "preparedBy", "sourceType"] as const;
type Column = (typeof columns)[number];
const labels: Record<Column, string> = { fprNo: "FPR No.", lotNo: "Lot No.", productSkuParty: "Product SKU & Ref. Party", date: "Date.", party: "Party.", worksite: "Worksite.", process: "Process.", returnQty: "Return Qty.", shortQty: "Short Qty.", stockInQty: "Stock In Qty.", preparedBy: "Prepared By.", sourceType: "Type." };
const dateText = (value?: string | null) => { if (!value) return "-"; const date = new Date(value); return Number.isNaN(date.getTime()) ? "-" : `${String(date.getDate()).padStart(2,"0")}-${String(date.getMonth()+1).padStart(2,"0")}-${date.getFullYear()}`; };
const qty = (value: number) => Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });

export default function FinishingReturnView() {
  const router = useRouter();
  const [records, setRecords] = useState<FinishingReturnRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [activeRecord, setActiveRecord] = useState<FinishingReturnRecord | null>(null);
  const [openActionId, setOpenActionId] = useState<string | null>(null);
  const [actionMenuPosition, setActionMenuPosition] = useState({ top: 0, left: 0 });
  const [sku, setSku] = useState("");
  const [lot, setLot] = useState("");
  const [party, setParty] = useState("");
  const [process, setProcess] = useState("");
  const [type, setType] = useState("");
  const [dateRange, setDateRange] = useState<{ start: Date | null; end: Date | null }>({ start: null, end: null });
  const [search, setSearch] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<FinishingReturnRecord | null>(null);
  const [visible, setVisible] = useState<Record<Column, boolean>>({ fprNo:true, lotNo:true, productSkuParty:true, date:true, party:true, worksite:true, process:true, returnQty:true, shortQty:true, stockInQty:true, preparedBy:true, sourceType:true });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await finishingReturnService.getAll();
      setRecords(Array.isArray(data.returns) ? data.returns : []);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load finishing returns.");
    } finally { setLoading(false); }
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Load the list from the API after mounting.
    void load();
  }, [load]);

  const filtered = useMemo(() => records.filter((row) => {
    if (sku && !String(row.productSku || "").toLowerCase().includes(sku.toLowerCase())) return false;
    if (lot && !String(row.lotNo || "").toLowerCase().includes(lot.toLowerCase())) return false;
    if (party && !String(row.partyName || "").toLowerCase().includes(party.toLowerCase())) return false;
    if (process && !String(row.processName || "").toLowerCase().includes(process.toLowerCase())) return false;
    if (type && !String(row.sourceType || "").toLowerCase().includes(type.toLowerCase())) return false;
    if (dateRange.start || dateRange.end) {
      const value = row.returnDate ? new Date(row.returnDate) : null;
      if (!value || Number.isNaN(value.getTime())) return false;
      if (dateRange.start && value < new Date(new Date(dateRange.start).setHours(0,0,0,0))) return false;
      if (dateRange.end && value > new Date(new Date(dateRange.end).setHours(23,59,59,999))) return false;
    }
    const query = search.trim().toLowerCase();
    return !query || [row.fprNo,row.issueNo,row.lotNo,row.productSku,row.partyName,row.worksiteType,row.processName,row.sourceType,row.preparedBy].join(" ").toLowerCase().includes(query);
  }), [records, sku, lot, party, process, type, dateRange, search]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Reset the current page when filters change.
    setPage(1);
  }, [sku, lot, party, process, type, dateRange, search]);
  useEffect(() => {
    if (!openActionId) return;
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (!(event.target instanceof Element) || !event.target.closest("[data-finishing-return-actions]")) setOpenActionId(null);
    };
    document.addEventListener("mousedown", closeOnOutsideClick);
    return () => document.removeEventListener("mousedown", closeOnOutsideClick);
  }, [openActionId]);
  const toggleActionMenu = (event: ReactMouseEvent<HTMLButtonElement>, id: string) => {
    event.stopPropagation();
    if (openActionId === id) {
      setOpenActionId(null);
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const menuHeight = 78;
    const top = rect.bottom + menuHeight + 6 <= window.innerHeight - 8
      ? rect.bottom + 6
      : Math.max(8, rect.top - menuHeight - 6);
    setActionMenuPosition({ top, left: Math.min(window.innerWidth - 176, Math.max(12, rect.right - 160)) });
    setOpenActionId(id);
  };
  const activeActionRow = useMemo(() => records.find((row) => row.id === openActionId) || null, [records, openActionId]);
  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);
  const returnTotal = filtered.reduce((sum, row) => sum + Number(row.returnQty || 0), 0);
  const shortTotal = filtered.reduce((sum, row) => sum + Number(row.shortQty || 0), 0);
  const stockTotal = filtered.reduce((sum, row) => sum + Number(row.stockInQty || 0), 0);
  const reset = () => { setSku(""); setLot(""); setParty(""); setProcess(""); setType(""); setDateRange({ start:null,end:null }); setSearch(""); void load(); };
  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeletingId(deleteTarget.id);
    try { await finishingReturnService.remove(deleteTarget.id); setRecords((current) => current.filter((item) => item.id !== deleteTarget.id)); toast.success(`Deleted ${deleteTarget.fprNo}`); setDeleteTarget(null); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Could not delete finishing return."); }
    finally { setDeletingId(null); }
  };
  const filters = [{ value:sku, set:setSku, placeholder:"Product SKU" },{ value:lot, set:setLot, placeholder:"Lot No." },{ value:party, set:setParty, placeholder:"Party" },{ value:process, set:setProcess, placeholder:"Process" },{ value:type, set:setType, placeholder:"Source Type" }];
  const filterInput = (item: typeof filters[number]) => (
    <label key={item.placeholder} className="relative min-w-0 w-full lg:flex-1 lg:min-w-[135px] xl:min-w-[90px] 2xl:flex-none 2xl:w-32 2xl:shrink-0">
      <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 pointer-events-none" />
      <input
        value={item.value}
        onChange={(event) => item.set(event.target.value)}
        placeholder={item.placeholder}
        className="h-9 sm:h-10 w-full rounded-full border border-[#E7E0D2] bg-white pl-8 pr-2.5 text-xs text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white"
      />
    </label>
  );

  return <DashboardLayout title="Return [ Finishing ]" fitViewport><div className="h-full min-h-0 w-full min-w-0 flex flex-col gap-3 overflow-hidden font-sans">
    <section className={`${panel} shrink-0 p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7`}>
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex min-w-0 items-center gap-3"><div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]"><FileText className="h-5 w-5"/></div><div className="min-w-0"><h1 className="truncate text-lg font-black tracking-tight text-[#0A0E1A] dark:text-white min-[425px]:text-xl">Return [ Finishing ]</h1><p className="truncate text-xs text-slate-500 dark:text-slate-400 sm:text-sm">Manage Finishing Process Return</p></div></div>
        <div className="grid w-full shrink-0 grid-cols-2 gap-2 md:flex md:w-auto"><button type="button" onClick={()=>router.push("/dashboard/production/in-house/finishing/return/create?mode=scan")} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-[#E8C16D] bg-[#FFF9EC] px-3 text-xs font-bold text-[#0A0E1A] hover:bg-[#FFF3D6] dark:border-[#E8C16D]/40 dark:bg-[#1A160E] dark:text-[#E8C16D] dark:hover:border-[#E8C16D]/40 dark:hover:bg-[#1A160E] dark:hover:text-[#E8C16D]"><span>Create By</span><QrCode className="h-4 w-4"/></button><button type="button" onClick={()=>router.push("/dashboard/production/in-house/finishing/return/create?mode=manual")} className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-[#E8C16D] dark:bg-[#F5C451] px-3 text-xs font-bold text-[#0A0E1A] dark:text-[#080B11] shadow-sm hover:bg-[#d4af5a] dark:hover:bg-[#e0b040] min-[425px]:px-4 min-[425px]:text-sm"><Plus className="h-4 w-4"/>Create By Manual</button></div>
      </div>
    </section>

    <section className={`${panel} min-w-0 shrink-0 p-3 sm:p-3.5`}>
      {/* Mobile, Tablet & Laptop (< 1280px) */}
      <div className="flex flex-col gap-2 xl:hidden">
        <div className="flex flex-col gap-2 lg:flex-row lg:flex-wrap lg:items-center lg:gap-2">
          <label className="relative w-full lg:w-44 lg:shrink-0">
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Global search..."
              className="h-9 sm:h-10 w-full rounded-full border border-[#E7E0D2] bg-white pl-8 pr-3 text-xs text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white"
            />
          </label>

          <div
            className={`${
              filtersOpen ? "grid" : "hidden"
            } grid-cols-1 gap-2 sm:grid sm:grid-cols-2 lg:contents`}
          >
            {filters.map(filterInput)}
            <div className="min-w-0 w-full lg:flex-1 lg:min-w-[155px]">
              <DateRangePicker
                from={dateRange.start ?? undefined}
                to={dateRange.end ?? undefined}
                onChange={({ from, to }) => setDateRange({ start: from ?? null, end: to ?? null })}
                onClear={() => setDateRange({ start: null, end: null })}
                placeholder="Select Date"
                triggerClassName="h-9 sm:h-10 w-full sm:w-full min-w-0 sm:min-w-0 rounded-full px-3.5 py-0 text-xs border-[#E7E0D2] bg-white dark:border-white/[0.08] dark:bg-[#080B11]"
              />
            </div>
          </div>
        </div>

        <div className="flex w-full items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => setFiltersOpen((value) => !value)}
            title="Filters"
            className="inline-flex h-9 flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-full border border-[#E8C16D] bg-[#E8C16D] px-4 text-xs font-bold text-[#0A0E1A] shadow-sm transition hover:bg-[#d4af5a] sm:border-[#E8C16D]/60 sm:bg-[#FFF9EC] sm:text-[#B88728] sm:dark:bg-[#1A160E] sm:dark:text-[#E8C16D] cursor-pointer"
          >
            <Filter className="h-3.5 w-3.5" />
            <span>Filters</span>
          </button>

          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setColumnsOpen((open) => !open)}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#E7E0D2] bg-white px-3 text-xs font-semibold text-[#0A0E1A] hover:border-[#E8C16D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white cursor-pointer"
            >
              <Columns3 className="h-3.5 w-3.5 text-[#B88728] dark:text-[#E8C16D]" />
              <span className="hidden sm:inline">Columns</span>
            </button>
            {columnsOpen && (
              <div className="absolute right-0 z-40 mt-1.5 w-56 rounded-2xl border border-[#E7E0D2] bg-white p-1.5 shadow-2xl dark:border-white/[0.1] dark:bg-[#121620]">
                {columns.map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setVisible((old) => ({ ...old, [key]: !old[key] }))}
                    className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-[#0A0E1A] hover:bg-[#FFF9EC] dark:text-white dark:hover:bg-white/[0.06]"
                  >
                    <span>{labels[key]}</span>
                    {visible[key] && <Check className="h-3.5 w-3.5 text-[#B88728] dark:text-[#E8C16D]" />}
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
          {filters.slice(0, 4).map((item) => (
            <label key={item.placeholder} className="relative flex-1 min-w-0 2xl:min-w-[100px] 2xl:max-w-[160px]">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                value={item.value}
                onChange={(event) => item.set(event.target.value)}
                placeholder={item.placeholder}
                className="h-11 w-full rounded-full border border-[#E7E0D2] bg-white pl-8 pr-3 text-xs text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white"
              />
            </label>
          ))}
        </div>

        <div className="flex items-center gap-2 w-full 2xl:contents">
          {filters.slice(4).map((item) => (
            <label key={item.placeholder} className="relative flex-1 min-w-0 2xl:min-w-[105px] 2xl:max-w-[160px]">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                value={item.value}
                onChange={(event) => item.set(event.target.value)}
                placeholder={item.placeholder}
                className="h-11 w-full rounded-full border border-[#E7E0D2] bg-white pl-8 pr-3 text-xs text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white"
              />
            </label>
          ))}

          <div className="flex-[1.2] min-w-0 2xl:min-w-[140px] 2xl:max-w-[190px]">
            <DateRangePicker
              from={dateRange.start ?? undefined}
              to={dateRange.end ?? undefined}
              onChange={({ from, to }) => setDateRange({ start: from ?? null, end: to ?? null })}
              onClear={() => setDateRange({ start: null, end: null })}
              placeholder="Select Date"
              className="w-full min-w-0 sm:w-full sm:min-w-0"
              triggerClassName="h-11 sm:h-11 w-full sm:w-full min-w-0 sm:min-w-0 rounded-full px-3.5 py-0 text-xs border-[#E7E0D2] bg-white dark:border-white/[0.08] dark:bg-[#080B11]"
            />
          </div>

          <div className="flex items-center gap-2 ml-auto shrink-0">
            <label className="relative">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Global search..."
                className="h-11 w-56 2xl:w-44 rounded-full border border-[#E7E0D2] bg-white pl-8 pr-3 text-xs text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white"
              />
            </label>

            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setColumnsOpen((open) => !open)}
                className="inline-flex h-11 items-center gap-1.5 rounded-full border border-[#E7E0D2] bg-white px-3.5 text-xs font-semibold text-[#0A0E1A] hover:border-[#E8C16D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white cursor-pointer"
              >
                <Columns3 className="h-3.5 w-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                <span>Columns</span>
              </button>
              {columnsOpen && (
                <div className="absolute right-0 z-40 mt-1.5 w-56 rounded-2xl border border-[#E7E0D2] bg-white p-1.5 shadow-2xl dark:border-white/[0.1] dark:bg-[#121620]">
                  {columns.map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setVisible((old) => ({ ...old, [key]: !old[key] }))}
                      className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-[#0A0E1A] hover:bg-[#FFF9EC] dark:text-white dark:hover:bg-white/[0.06]"
                    >
                      <span>{labels[key]}</span>
                      {visible[key] && <Check className="h-3.5 w-3.5 text-[#B88728] dark:text-[#E8C16D]" />}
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

    <section className={`${panel} flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden`}><div className="custom-scrollbar min-h-0 flex-1 overflow-auto"><table className="w-full min-w-[1350px] border-collapse text-left">
      <thead><tr className="whitespace-nowrap border-b border-[#F5E6BE] bg-[#FEFAEE] text-sm font-bold uppercase tracking-wider text-[#6A4D1D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-[#E8C16D]"><th className="w-14 px-3.5 py-3">No.</th>{columns.map((key)=>visible[key]&&<th key={key} className={`px-3.5 py-3 ${["returnQty","shortQty","stockInQty"].includes(key)?"text-right":""}`}>{labels[key]}</th>)}<th className="w-24 px-3 py-3 text-center">Actions</th></tr></thead>
      <tbody className="divide-y divide-slate-100 text-xs dark:divide-white/[0.05]">{loading?<tr><td colSpan={14} className="py-16 text-center text-slate-400">Loading finishing returns…</td></tr>:pageRows.length===0?<tr><td colSpan={14} className="py-16 text-center"><div className="flex flex-col items-center justify-center gap-2 text-slate-400"><div className="grid h-11 w-11 place-items-center rounded-2xl border border-[#E8C16D]/30 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]"><FileText className="h-5 w-5"/></div><p className="text-xs font-semibold">No Finishing Return records found</p></div></td></tr>:pageRows.map((row,index)=><tr key={row.id} className="transition-colors hover:bg-[#FFF9EC]/45 dark:hover:bg-white/[0.02]"><td className="px-3.5 py-3 font-medium text-slate-500">{(page-1)*pageSize+index+1}</td>{visible.fprNo&&<td className="px-3.5 py-3"><span className="inline-flex rounded-full border border-[#E8C16D]/40 bg-[#FFF9EC] px-2.5 py-1 text-xs font-semibold text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]">{row.fprNo}</span></td>}{visible.lotNo&&<td className="px-3.5 py-3 font-semibold text-[#0A0E1A] dark:text-white">{row.lotNo||"-"}</td>}{visible.productSkuParty&&<td className="px-3.5 py-3"><div className="font-semibold text-[#0A0E1A] dark:text-white">{row.productSku||"-"}</div><div className="text-[11px] text-slate-500">{row.partyName||"-"}</div></td>}{visible.date&&<td className="whitespace-nowrap px-3.5 py-3 text-slate-700 dark:text-slate-300">{dateText(row.returnDate)}</td>}{visible.party&&<td className="px-3.5 py-3 font-semibold text-[#0A0E1A] dark:text-slate-200">{row.partyName||"-"}</td>}{visible.worksite&&<td className="px-3.5 py-3 text-slate-600 dark:text-slate-300">{row.worksiteType||"In House"}</td>}{visible.process&&<td className="px-3.5 py-3 font-medium text-slate-700 dark:text-slate-300">{row.processName||"Finishing"}</td>}{visible.returnQty&&<td className="px-3.5 py-3 text-right font-semibold tabular-nums">{qty(row.returnQty)}</td>}{visible.shortQty&&<td className="px-3.5 py-3 text-right font-semibold tabular-nums">{qty(row.shortQty)}</td>}{visible.stockInQty&&<td className="px-3.5 py-3 text-right font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">{qty(row.stockInQty)}</td>}{visible.preparedBy&&<td className="px-3.5 py-3 text-slate-700 dark:text-slate-300">{row.preparedBy||"-"}</td>}{visible.sourceType&&<td className="px-3.5 py-3"><span className="inline-flex rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700 dark:bg-blue-500/10 dark:text-blue-300">{row.sourceType||"Manual"}</span></td>}<td className="px-3 py-2 text-center"><button type="button" data-finishing-return-actions title="Actions" aria-label={`Actions for ${row.fprNo}`} aria-expanded={openActionId===row.id} onClick={(event)=>toggleActionMenu(event,row.id)} className="grid h-8 w-8 place-items-center rounded-lg text-slate-500 transition-colors hover:bg-[#FFF9EC] hover:text-[#B88728] dark:text-slate-400 dark:hover:bg-white/[0.06]"><Ellipsis className="h-4 w-4"/></button></td></tr>)}</tbody>
      <tfoot><tr className="border-t border-[#E7E0D2] bg-[#FEFAEE]/70 text-xs font-bold text-[#0A0E1A] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white"><td colSpan={1+Number(visible.fprNo)+Number(visible.lotNo)+Number(visible.productSkuParty)+Number(visible.date)+Number(visible.party)+Number(visible.worksite)+Number(visible.process)} className="px-4 py-2.5">Total. {filtered.length}</td>{visible.returnQty&&<td className="px-3 py-2.5 text-right font-mono"><span className="mr-1.5 font-sans text-slate-400">Sum.</span>{qty(returnTotal)}</td>}{visible.shortQty&&<td className="px-3 py-2.5 text-right font-mono"><span className="mr-1.5 font-sans text-slate-400">Sum.</span>{qty(shortTotal)}</td>}{visible.stockInQty&&<td className="px-3 py-2.5 text-right font-mono"><span className="mr-1.5 font-sans text-slate-400">Sum.</span>{qty(stockTotal)}</td>}{visible.preparedBy&&<td/>}{visible.sourceType&&<td/>}<td/></tr></tfoot>
    </table></div><Pagination page={page} totalPages={Math.max(1,Math.ceil(filtered.length/pageSize))} totalRecords={filtered.length} pageSize={pageSize} itemName="entries" variant="theme" onPageChange={setPage} onPageSizeChange={(size:number)=>{setPageSize(size);setPage(1);}} className="shrink-0 border-t border-[#E7E0D2]/70 bg-[#FEFAEE]/40 px-3 py-3 dark:border-white/[0.08] dark:bg-[#080B11]/40 sm:px-6"/></section>
  </div>
  {activeRecord&&<div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/45 p-4" onMouseDown={(event)=>{if(event.target===event.currentTarget)setActiveRecord(null);}}><section className="max-h-[85vh] w-full max-w-3xl overflow-hidden rounded-2xl border border-[#E7E0D2] bg-white shadow-2xl dark:border-white/[0.1] dark:bg-[#0F1626]"><header className="flex items-center justify-between border-b border-[#E7E0D2] p-4 dark:border-white/[0.08]"><div><h2 className="font-bold text-[#0A0E1A] dark:text-white">Finishing Return · {activeRecord.fprNo}</h2><p className="mt-1 text-xs text-slate-500">Issue {activeRecord.issueNo||"Manual"} · {dateText(activeRecord.returnDate)}</p></div><button type="button" onClick={()=>setActiveRecord(null)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-white/[0.06]" aria-label="Close details"><X className="h-4 w-4"/></button></header><div className="max-h-[65vh] overflow-auto p-4"><div className="mb-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">{[["Party",activeRecord.partyName],["Lot No.",activeRecord.lotNo],["Product SKU",activeRecord.productSku],["Process",activeRecord.processName],["Return Qty.",qty(activeRecord.returnQty)],["Short Qty.",qty(activeRecord.shortQty)],["Stock In Qty.",qty(activeRecord.stockInQty)],["Prepared By",activeRecord.preparedBy],["Issue By",activeRecord.issueBy],["Checked By",activeRecord.checkedBy],["Exp. Required Date",dateText(activeRecord.expectedRequiredDate)]].map(([label,value])=><div key={label} className="rounded-xl border border-[#E7E0D2] bg-[#FEFAEE]/60 p-3 dark:border-white/[0.08] dark:bg-white/[0.03]"><p className="text-[11px] text-slate-500">{label}</p><p className="mt-1 font-semibold text-[#0A0E1A] dark:text-white">{value||"-"}</p></div>)}</div><div className="overflow-x-auto rounded-xl border border-[#E7E0D2] dark:border-white/[0.08]"><table className="w-full min-w-[540px] text-left text-xs"><thead className="bg-[#FEFAEE] text-[#6A4D1D] dark:bg-[#080B11] dark:text-[#E8C16D]"><tr>{["Size","Issued Qty.","Return Qty.","Short Qty.","Remark"].map((label)=><th key={label} className="px-3 py-2.5">{label}</th>)}</tr></thead><tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">{activeRecord.pcsDetails.map((detail,index)=><tr key={`${detail.sourceDetailId}-${index}`}><td className="px-3 py-2.5">{detail.size}</td><td className="px-3 py-2.5">{qty(detail.issuedQty)}</td><td className="px-3 py-2.5">{qty(detail.returnQty)}</td><td className="px-3 py-2.5">{qty(detail.shortQty)}</td><td className="px-3 py-2.5">{detail.remarks||"-"}</td></tr>)}</tbody></table></div>{activeRecord.remarks&&<p className="mt-3 text-sm text-slate-600 dark:text-slate-300">Remarks: {activeRecord.remarks}</p>}</div></section></div>}
      {openActionId && activeActionRow && typeof document !== "undefined" && createPortal(
        <div data-finishing-return-actions style={{ top: actionMenuPosition.top, left: actionMenuPosition.left }} className="fixed z-50 w-40 rounded-2xl border border-[#E7E0D2] bg-white p-1.5 shadow-2xl dark:border-white/[0.1] dark:bg-[#121620]">
          <button type="button" onClick={() => { const id = activeActionRow.id; setOpenActionId(null); router.push(`/dashboard/production/in-house/finishing/return/view/${encodeURIComponent(id)}`); }} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-[#0A0E1A] hover:bg-[#FFF9EC] dark:text-white dark:hover:bg-white/[0.06]"><Eye className="h-3.5 w-3.5 text-slate-500"/><span>View</span></button>
          <button type="button" onClick={() => { const id = activeActionRow.id; setOpenActionId(null); router.push(`/dashboard/production/in-house/finishing/return/create?id=${encodeURIComponent(id)}`); }} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-[#0A0E1A] hover:bg-[#FFF9EC] dark:text-white dark:hover:bg-white/[0.06]"><Pencil className="h-3.5 w-3.5 text-slate-500"/><span>Edit</span></button>
          <button type="button" disabled={deletingId === activeActionRow.id} onClick={() => { const target = activeActionRow; setOpenActionId(null); setDeleteTarget(target); }} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50 dark:text-rose-300 dark:hover:bg-rose-500/10"><Trash2 className="h-3.5 w-3.5"/><span>Delete</span></button>
        </div>,
        document.body
      )}
      <DeleteConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Finishing Return"
        itemLabel={deleteTarget?.fprNo}
        loading={Boolean(deleteTarget && deletingId === deleteTarget.id)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </DashboardLayout>;
}
