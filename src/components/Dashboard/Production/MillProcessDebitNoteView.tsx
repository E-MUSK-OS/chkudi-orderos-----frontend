"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import type { MouseEvent as ReactMouseEvent } from "react";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import {
  Check,
  ClipboardList,
  Columns3,
  Ellipsis,
  Eye,
  FileMinus2,
  Filter,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import DateRangePicker from "@/components/ui/DateRangePicker";
import DeleteConfirmModal from "@/components/ui/DeleteConfirmModal";
import Pagination from "@/components/ui/Pagination";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import {
  millProcessDebitNoteService,
  type MillProcessDebitNoteRecord,
} from "./services/millProcessDebitNote.service";

const panel =
  "rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm";

const ALL_COLUMNS = [
  "dnNo",
  "date",
  "party",
  "partyBillNo",
  "invoiceType",
  "qty",
  "netAmount",
] as const;
type ColumnKey = (typeof ALL_COLUMNS)[number];

const COLUMN_LABELS: Record<ColumnKey, string> = {
  dnNo: "DN No.",
  date: "Date.",
  party: "Party.",
  partyBillNo: "Party Bill No.",
  invoiceType: "Invoice Type.",
  qty: "Qty.",
  netAmount: "Net Amount.",
};

function fmtDate(val?: string | null): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "-";
  return `${String(d.getDate()).padStart(2, "0")}-${String(d.getMonth() + 1).padStart(
    2,
    "0"
  )}-${d.getFullYear()}`;
}

function fmtMoney(n: number | undefined | null): string {
  return Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function MillProcessDebitNoteView() {
  const router = useRouter();
  const [records, setRecords] = useState<MillProcessDebitNoteRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [billNoFilter, setBillNoFilter] = useState("");
  const [partyFilter, setPartyFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [dateRange, setDateRange] = useState<{
    start: Date | null;
    end: Date | null;
  }>({ start: null, end: null });
  const [search, setSearch] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [visible, setVisible] = useState<Record<ColumnKey, boolean>>({
    dnNo: true,
    date: true,
    party: true,
    partyBillNo: true,
    invoiceType: true,
    qty: true,
    netAmount: true,
  });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [openActionId, setOpenActionId] = useState<string | null>(null);
  const [actionMenuPos, setActionMenuPos] = useState({ top: 0, left: 0 });
  const [deleteTarget, setDeleteTarget] =
    useState<MillProcessDebitNoteRecord | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await millProcessDebitNoteService.getAll();
      setRecords(Array.isArray(data.records) ? data.records : []);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to load Mill Process Debit Notes."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Load records on mount.
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (!openActionId) return;
    const onOutside = (event: MouseEvent) => {
      if (
        !(event.target instanceof Element) ||
        !event.target.closest("[data-mpdn-actions]")
      ) {
        setOpenActionId(null);
      }
    };
    const onClose = () => setOpenActionId(null);
    document.addEventListener("mousedown", onOutside);
    window.addEventListener("scroll", onClose, true);
    window.addEventListener("resize", onClose);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      window.removeEventListener("scroll", onClose, true);
      window.removeEventListener("resize", onClose);
    };
  }, [openActionId]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const bf = billNoFilter.trim().toLowerCase();
    const pf = partyFilter.trim().toLowerCase();
    const startMs = dateRange.start
      ? new Date(dateRange.start).setHours(0, 0, 0, 0)
      : null;
    const endMs = dateRange.end
      ? new Date(dateRange.end).setHours(23, 59, 59, 999)
      : null;

    return records.filter((r) => {
      if (bf && !String(r.partyBillNo || "").toLowerCase().includes(bf)) return false;
      if (pf && !String(r.partyName || "").toLowerCase().includes(pf)) return false;
      if (typeFilter && r.invoiceType !== typeFilter) return false;
      if (startMs !== null || endMs !== null) {
        const ms = new Date(r.dnDate).getTime();
        if (Number.isNaN(ms)) return false;
        if (startMs !== null && ms < startMs) return false;
        if (endMs !== null && ms > endMs) return false;
      }
      if (q) {
        const hay = `${r.dnNo} ${r.partyName} ${r.partyBillNo} ${r.invoiceNo} ${r.invoiceType}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [records, billNoFilter, partyFilter, typeFilter, dateRange, search]);

  const totals = useMemo(
    () =>
      filtered.reduce(
        (acc, r) => ({
          qty: acc.qty + Number(r.qty || 0),
          netAmount: acc.netAmount + Number(r.netAmount || 0),
        }),
        { qty: 0, netAmount: 0 }
      ),
    [filtered]
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = useMemo(
    () => filtered.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filtered, safePage, pageSize]
  );

  const handleReset = () => {
    setBillNoFilter("");
    setPartyFilter("");
    setTypeFilter("");
    setDateRange({ start: null, end: null });
    setSearch("");
    setPage(1);
    void loadData();
  };

  const openMenu = (e: ReactMouseEvent<HTMLButtonElement>, id: string) => {
    e.stopPropagation();
    if (openActionId === id) {
      setOpenActionId(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const menuWidth = 152;
    const menuHeight = 132;
    const left = Math.max(12, Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 12));
    const top =
      rect.bottom + menuHeight > window.innerHeight - 12
        ? Math.max(12, rect.top - menuHeight - 6)
        : rect.bottom + 6;
    setActionMenuPos({ top, left });
    setOpenActionId(id);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeletingId(deleteTarget.id);
    try {
      await millProcessDebitNoteService.remove(deleteTarget.id);
      toast.success("Mill Process Debit Note deleted.");
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete debit note.");
    } finally {
      setDeletingId(null);
    }
  };

  const activeMenuRecord = useMemo(
    () => records.find((r) => r.id === openActionId) || null,
    [records, openActionId]
  );

  const visibleCount = useMemo(
    () => ALL_COLUMNS.filter((c) => visible[c]).length + 2,
    [visible]
  );

  return (
    <DashboardLayout title="Debit Note [ Mill Process ]">
      <div className="flex flex-col gap-4 h-[calc(100dvh-140px)] min-h-0">
        {/* Header */}
        <div
          className={`${panel} shrink-0 px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3`}
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center shrink-0">
              <FileMinus2 className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-tight">
                Debit Note [ Mill Process ]
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Manage Mill Process debit Note
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              router.push("/dashboard/production/out-side/mill-process/debit-note/create")
            }
            className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-xl bg-[#F4D37C] dark:bg-[#F5C451] hover:bg-[#e9c461] dark:hover:bg-[#e0b040] text-[#111827] dark:text-[#080B11] text-xs font-semibold shadow-sm transition cursor-pointer self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            Create
          </button>
        </div>

        {/* Filter Bar */}
        <div className={`${panel} shrink-0 px-3 sm:px-4 py-3 flex flex-wrap items-center justify-between gap-2.5 sm:flex-col sm:items-stretch xl:flex-row xl:flex-nowrap xl:items-center xl:justify-between xl:gap-1.5`}>
            <div className="flex sm:hidden w-full flex-wrap items-center gap-2">
              <div className="relative order-1 basis-full w-full min-w-0">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                  placeholder="Global search.."
                  className="h-10 pl-9 pr-3.5 w-full rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F4D37C]/40"
                />
              </div>
              <button
                type="button"
                onClick={() => setFiltersOpen((open) => !open)}
                aria-expanded={filtersOpen}
                aria-label="Toggle filters"
                className={`order-2 h-10 shrink-0 rounded-full border flex items-center justify-center gap-1.5 px-3 min-[375px]:w-10 min-[375px]:px-0 transition cursor-pointer ${filtersOpen ? "border-[#E8C16D] bg-[#1A160E] text-[#E8C16D]" : "border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-[#E8C16D]"}`}
              >
                <Filter className="w-4 h-4" />
                <span className="text-xs font-semibold min-[375px]:hidden">Filters</span>
              </button>
              <div className="relative order-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setColumnsOpen((open) => !open)}
                  aria-label="Toggle columns"
                  className="h-10 w-10 min-[375px]:w-auto min-[375px]:px-3 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-1.5 hover:bg-[#FFF3D6] dark:hover:bg-[#262014] transition cursor-pointer"
                ><Columns3 className="w-3.5 h-3.5 text-[#E8C16D]" /><span className="hidden min-[375px]:inline">Columns</span></button>
                {columnsOpen && (
                  <div className="absolute left-0 mt-2 w-48 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#111827] shadow-xl p-2 z-30">
                    {ALL_COLUMNS.map((col) => (
                      <button key={col} type="button" onClick={() => setVisible((prev) => ({ ...prev, [col]: !prev[col] }))} className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer">
                        <span>{COLUMN_LABELS[col]}</span>{visible[col] && <Check className="w-3.5 h-3.5 text-[#E8C16D]" />}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <button type="button" onClick={handleReset} title="Reset filters & refresh" aria-label="Reset filters and refresh" className="order-4 w-10 h-10 shrink-0 rounded-full border border-rose-500/40 bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 flex items-center justify-center transition cursor-pointer">
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className={`${filtersOpen ? "grid" : "hidden"} grid-cols-1 sm:grid sm:grid-cols-2 lg:grid-cols-4 xl:flex xl:flex-nowrap items-center gap-2.5 xl:gap-1.5 w-full sm:min-w-0 xl:w-auto xl:flex-none xl:min-w-0`}>
              <span className="hidden xl:flex w-10 h-10 shrink-0 rounded-full border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] items-center justify-center">
                <Filter className="w-4 h-4" />
              </span>

              <div className="relative w-full min-w-0 sm:w-full xl:w-[145px] 2xl:w-[190px] xl:shrink-0">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={billNoFilter}
                  onChange={(e) => {
                    setBillNoFilter(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Party Bill No"
                  className="h-11 pl-9 pr-3.5 w-full rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F4D37C]/40"
                />
              </div>

              <div className="relative w-full min-w-0 sm:w-full xl:w-[125px] 2xl:w-[170px] xl:shrink-0">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={partyFilter}
                  onChange={(e) => {
                    setPartyFilter(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Party"
                  className="h-11 pl-9 pr-3.5 w-full rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F4D37C]/40"
                />
              </div>

              <ThemeSelectDropdown
                value={typeFilter}
                onChange={(v) => {
                  setTypeFilter(v);
                  setPage(1);
                }}
                options={[
                  { value: "", label: "Invoice Type" },
                  { value: "Tax Invoice", label: "Tax Invoice" },
                  { value: "Bill of Supply", label: "Bill of Supply" },
                  { value: "Other", label: "Other" },
                ]}
                usePortal
                className="w-full min-w-0 sm:w-full xl:w-[160px] 2xl:w-[210px] xl:shrink-0"
                buttonClassName="h-11 sm:h-11 w-full justify-between rounded-full border-[#E7E0D2] bg-[#FAF8F3] px-3.5 text-xs font-semibold whitespace-nowrap dark:border-white/[0.1] dark:bg-[#0B0F1A] dark:text-white"
              />

              <div className="w-full min-w-0 sm:w-full xl:w-[180px] 2xl:w-[245px] xl:shrink-0">
                <DateRangePicker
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
                  triggerClassName="h-11 sm:h-11 w-full sm:w-full min-w-0 sm:min-w-0 rounded-full px-3.5 py-0 text-xs border-[#E7E0D2] bg-[#FAF8F3] dark:border-white/[0.1] dark:bg-[#0B0F1A]"
                />
              </div>
            </div>

            <div className="hidden sm:flex sm:w-full xl:w-auto flex-wrap items-center justify-end gap-2 xl:gap-1.5 xl:flex-nowrap xl:shrink-0">
              <span className="hidden sm:flex xl:hidden w-10 h-10 shrink-0 rounded-full border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] items-center justify-center">
                <Filter className="w-4 h-4" />
              </span>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Global search.."
                  className="h-11 pl-9 pr-3.5 w-44 sm:w-52 xl:w-[150px] 2xl:w-[190px] rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F4D37C]/40"
                />
              </div>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setColumnsOpen((o) => !o)}
                  className="h-11 px-4 xl:px-3 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 hover:bg-[#FFF3D6] dark:hover:bg-[#262014] transition cursor-pointer"
                >
                  <Columns3 className="w-3.5 h-3.5 text-[#E8C16D]" />
                  Columns
                </button>
                {columnsOpen && (
                  <div className="absolute right-0 mt-2 w-48 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#111827] shadow-xl p-2 z-30">
                    {ALL_COLUMNS.map((col) => (
                      <button
                        key={col}
                        type="button"
                        onClick={() =>
                          setVisible((prev) => ({ ...prev, [col]: !prev[col] }))
                        }
                        className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
                      >
                        <span>{COLUMN_LABELS[col]}</span>
                        {visible[col] && (
                          <Check className="w-3.5 h-3.5 text-[#E8C16D]" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleReset}
                title="Reset filters & refresh"
                className="w-11 h-11 rounded-full border border-rose-500/40 bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 flex items-center justify-center transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
        </div>

        {/* Table Card */}
        <div className={`${panel} flex-1 min-h-0 flex flex-col overflow-hidden`}>
          <div className="flex-1 min-h-0 overflow-auto">
            <table className="w-full min-w-[1100px] text-sm border-collapse">
              <thead className="sticky top-0 z-10">
                <tr className="bg-[#FAF7F0] dark:bg-[#080B11] border-b border-[#E7E0D2] dark:border-white/[0.08] text-xs sm:text-sm font-bold text-[#B88728] dark:text-[#E8C16D] whitespace-nowrap">
                  <th className="py-3 px-3 text-left w-12">No.</th>
                  {visible.dnNo && <th className="py-3 px-3 text-left w-40">DN No.</th>}
                  {visible.date && <th className="py-3 px-3 text-left w-28">Date.</th>}
                  {visible.party && (
                    <th className="py-3 px-3 text-left w-[280px] min-w-[260px]">Party.</th>
                  )}
                  {visible.partyBillNo && (
                    <th className="py-3 px-3 text-left w-36">Party Bill No.</th>
                  )}
                  {visible.invoiceType && (
                    <th className="py-3 px-3 text-left w-32">Invoice Type.</th>
                  )}
                  {visible.qty && <th className="py-3 px-3 text-right w-36">Qty.</th>}
                  {visible.netAmount && (
                    <th className="py-3 px-3 text-right w-40">Net Amount.</th>
                  )}
                  <th className="py-3 px-3 text-center w-16">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEAE0] dark:divide-white/[0.05]">
                {loading ? (
                  <tr>
                    <td colSpan={visibleCount} className="py-16 text-center text-slate-500">
                      Loading records...
                    </td>
                  </tr>
                ) : paginated.length === 0 ? (
                  <tr>
                    <td colSpan={visibleCount} className="py-20 text-center">
                      <div className="flex flex-col items-center gap-2 text-slate-500 dark:text-slate-400">
                        <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center">
                          <ClipboardList className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-medium">
                          No Mill Process Debit Notes found
                        </span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  paginated.map((row, idx) => (
                    <tr
                      key={row.id}
                      className="hover:bg-[#FAF8F3]/70 dark:hover:bg-white/[0.03] transition"
                    >
                      <td className="py-3 px-3 text-slate-500">
                        {(safePage - 1) * pageSize + idx + 1}
                      </td>
                      {visible.dnNo && (
                        <td className="py-3 px-3 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                          {row.dnNo}
                        </td>
                      )}
                      {visible.date && (
                        <td className="py-3 px-3 whitespace-nowrap">
                          {fmtDate(row.dnDate)}
                        </td>
                      )}
                      {visible.party && (
                        <td className="py-3 px-3 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                          {row.partyName || "-"}
                        </td>
                      )}
                      {visible.partyBillNo && (
                        <td className="py-3 px-3 whitespace-nowrap">
                          {row.partyBillNo || "-"}
                        </td>
                      )}
                      {visible.invoiceType && (
                        <td className="py-3 px-3 whitespace-nowrap">
                          {row.invoiceType || "Tax Invoice"}
                        </td>
                      )}
                      {visible.qty && (
                        <td className="py-3 px-3 text-right font-bold tabular-nums">
                          {fmtMoney(row.qty)}
                        </td>
                      )}
                      {visible.netAmount && (
                        <td className="py-3 px-3 text-right font-bold tabular-nums">
                          ₹ {fmtMoney(row.netAmount)}
                        </td>
                      )}
                      <td className="py-3 px-3 text-center">
                        <button
                          type="button"
                          data-mpdn-actions
                          disabled={deletingId === row.id}
                          onClick={(e) => openMenu(e, row.id)}
                          className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200 dark:hover:bg-white/[0.12] inline-flex items-center justify-center text-slate-600 dark:text-slate-300 transition cursor-pointer disabled:opacity-50"
                        >
                          <Ellipsis className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot className="sticky bottom-0 z-10">
                <tr className="bg-[#FAF7F0] dark:bg-[#080B11] border-t border-[#E7E0D2] dark:border-white/[0.08] font-bold text-slate-900 dark:text-white">
                  <td
                    colSpan={
                      1 +
                      (visible.dnNo ? 1 : 0) +
                      (visible.date ? 1 : 0) +
                      (visible.party ? 1 : 0) +
                      (visible.partyBillNo ? 1 : 0) +
                      (visible.invoiceType ? 1 : 0)
                    }
                    className="py-2.5 px-3"
                  >
                    Total. {filtered.length}
                  </td>
                  {visible.qty && (
                    <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                      <span className="text-[10px] font-semibold text-slate-500 mr-1">
                        Sum.
                      </span>
                      {fmtMoney(totals.qty)}
                    </td>
                  )}
                  {visible.netAmount && (
                    <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                      <span className="text-[10px] font-semibold text-slate-500 mr-1">
                        Sum.
                      </span>
                      {fmtMoney(totals.netAmount)}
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
            pageSize={pageSize}
            itemName="entries"
            variant="theme"
            onPageChange={setPage}
            onPageSizeChange={(n: number) => {
              setPageSize(n);
              setPage(1);
            }}
            className="shrink-0 border-t border-[#E7E0D2] dark:border-white/[0.08] px-4 py-3"
          />
        </div>
      </div>

      {/* Portal Action Menu */}
      {openActionId &&
        activeMenuRecord &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            data-mpdn-actions
            style={{ top: actionMenuPos.top, left: actionMenuPos.left }}
            className="fixed z-[9999] w-[152px] rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#111827] shadow-2xl p-1.5"
          >
            <button
              type="button"
              onClick={() => {
                const id = activeMenuRecord.id;
                setOpenActionId(null);
                router.push(
                  `/dashboard/production/out-side/mill-process/debit-note/view/${encodeURIComponent(
                    id
                  )}`
                );
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-slate-400" />
              View
            </button>
            <button
              type="button"
              onClick={() => {
                const id = activeMenuRecord.id;
                setOpenActionId(null);
                router.push(
                  `/dashboard/production/out-side/mill-process/debit-note/create?edit=${encodeURIComponent(
                    id
                  )}`
                );
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5 text-slate-400" />
              Edit
            </button>
            <button
              type="button"
              onClick={() => {
                const target = activeMenuRecord;
                setOpenActionId(null);
                setDeleteTarget(target);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete
            </button>
          </div>,
          document.body
        )}

      <DeleteConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Mill Process Debit Note"
        itemLabel={deleteTarget?.dnNo}
        loading={Boolean(deleteTarget && deletingId === deleteTarget.id)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </DashboardLayout>
  );
}
