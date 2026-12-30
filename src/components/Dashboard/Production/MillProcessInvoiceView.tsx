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
  FilePlus2,
  FileText,
  Filter,
  Pencil,
  Plus,
  Receipt,
  RotateCcw,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import DateRangePicker from "@/components/ui/DateRangePicker";
import Pagination from "@/components/ui/Pagination";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import {
  millProcessInvoiceService,
  type MillProcessInvoiceRecord,
} from "./services/millProcessInvoice.service";

const panel =
  "rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm";

const ALL_COLUMNS = [
  "invoiceNo",
  "date",
  "party",
  "partyBillNo",
  "partyChallanNo",
  "invoiceType",
  "qty",
  "netAmount",
  "debitNote",
  "paid",
  "pending",
  "paymentStatus",
  "dnStatus",
] as const;
type ColumnKey = (typeof ALL_COLUMNS)[number];

const COLUMN_LABELS: Record<ColumnKey, string> = {
  invoiceNo: "Invoice No.",
  date: "Date.",
  party: "Party.",
  partyBillNo: "Party Bill No.",
  partyChallanNo: "Party Challan No.",
  invoiceType: "Invoice Type.",
  qty: "Qty.",
  netAmount: "Net Amount.",
  debitNote: "Debit Note.",
  paid: "Paid.",
  pending: "Pending.",
  paymentStatus: "Payment Status.",
  dnStatus: "DN Status.",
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

function getAgeDays(dateStr?: string | null): number {
  if (!dateStr) return 0;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return 0;
  const diff = Math.floor((Date.now() - d.getTime()) / (1000 * 60 * 60 * 24));
  return Math.max(0, diff);
}

function getPaymentPillClass(status?: string | null): string {
  const s = String(status || "").trim().toLowerCase();
  if (s === "paid") {
    return "border-emerald-500/35 bg-emerald-500/15 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/20 dark:text-emerald-300";
  }
  if (s === "partial") {
    return "border-[#E8C16D]/45 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]";
  }
  return "border-slate-300 bg-slate-100 text-slate-700 dark:border-white/[0.15] dark:bg-white/[0.08] dark:text-slate-200";
}

function renderBullets(values: string[]) {
  if (values.length === 0) return "-";
  return (
    <div className="flex flex-col gap-0.5">
      {values.map((v, i) => (
        <span key={`${v}-${i}`} className="inline-flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-[#E8C16D] shrink-0" />
          <span className="truncate">{v}</span>
        </span>
      ))}
    </div>
  );
}

export default function MillProcessInvoiceView() {
  const router = useRouter();
  const [records, setRecords] = useState<MillProcessInvoiceRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [billNoFilter, setBillNoFilter] = useState("");
  const [challanFilter, setChallanFilter] = useState("");
  const [partyFilter, setPartyFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [dateRange, setDateRange] = useState<{
    start: Date | null;
    end: Date | null;
  }>({ start: null, end: null });
  const [search, setSearch] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [visible, setVisible] = useState<Record<ColumnKey, boolean>>({
    invoiceNo: true,
    date: true,
    party: true,
    partyBillNo: true,
    partyChallanNo: true,
    invoiceType: true,
    qty: true,
    netAmount: true,
    debitNote: true,
    paid: true,
    pending: true,
    paymentStatus: true,
    dnStatus: true,
  });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [openActionId, setOpenActionId] = useState<string | null>(null);
  const [actionMenuPos, setActionMenuPos] = useState({ top: 0, left: 0 });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await millProcessInvoiceService.getAll();
      setRecords(Array.isArray(data.records) ? data.records : []);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to load Mill Process Invoices."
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
        !event.target.closest("[data-mpi-actions]")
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
    const cf = challanFilter.trim().toLowerCase();
    const pf = partyFilter.trim().toLowerCase();
    const startMs = dateRange.start
      ? new Date(dateRange.start).setHours(0, 0, 0, 0)
      : null;
    const endMs = dateRange.end
      ? new Date(dateRange.end).setHours(23, 59, 59, 999)
      : null;

    return records.filter((r) => {
      if (bf && !String(r.partyBillNo || "").toLowerCase().includes(bf)) return false;
      if (cf && !String(r.partyChallanNos || "").toLowerCase().includes(cf)) return false;
      if (pf && !String(r.partyName || "").toLowerCase().includes(pf)) return false;
      if (typeFilter && r.invoiceType !== typeFilter) return false;
      if (statusFilter && r.paymentStatus !== statusFilter) return false;
      if (startMs !== null || endMs !== null) {
        const ms = new Date(r.invoiceDate).getTime();
        if (Number.isNaN(ms)) return false;
        if (startMs !== null && ms < startMs) return false;
        if (endMs !== null && ms > endMs) return false;
      }
      if (q) {
        const hay = `${r.invoiceNo} ${r.partyName} ${r.partyBillNo} ${r.partyChallanNos} ${r.invoiceType}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    records,
    billNoFilter,
    challanFilter,
    partyFilter,
    typeFilter,
    statusFilter,
    dateRange,
    search,
  ]);

  const totals = useMemo(
    () =>
      filtered.reduce(
        (acc, r) => ({
          qty: acc.qty + Number(r.qty || 0),
          netAmount: acc.netAmount + Number(r.netAmount || 0),
          pendingAmount: acc.pendingAmount + Number(r.pendingAmount || 0),
        }),
        { qty: 0, netAmount: 0, pendingAmount: 0 }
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
    setChallanFilter("");
    setPartyFilter("");
    setTypeFilter("");
    setStatusFilter("");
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
    const menuWidth = 185;
    const menuHeight = 136;
    const left = Math.max(12, Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 12));
    const top =
      rect.bottom + menuHeight > window.innerHeight - 12
        ? Math.max(12, rect.top - menuHeight - 6)
        : rect.bottom + 6;
    setActionMenuPos({ top, left });
    setOpenActionId(id);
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
    <DashboardLayout title="Invoice [ Mill Process ]">
      <div className="flex flex-col gap-4 h-[calc(100dvh-140px)] min-h-0">
        {/* Header */}
        <div
          className={`${panel} shrink-0 px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3`}
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center shrink-0">
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-tight">
                Invoice [ Mill Process ]
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Manage Mill Process invoice
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              router.push("/dashboard/production/out-side/mill-process/invoice/create")
            }
            className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-xl bg-[#F4D37C] dark:bg-[#F5C451] hover:bg-[#e9c461] dark:hover:bg-[#e0b040] text-[#111827] dark:text-[#080B11] text-xs font-semibold shadow-sm transition cursor-pointer self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            Create
          </button>
        </div>

        {/* Filter Bar */}
        <div className={`${panel} shrink-0 px-3 sm:px-4 py-3 flex flex-col items-stretch gap-2.5 xl:grid xl:grid-cols-[40px_repeat(5,minmax(0,1fr))] xl:items-center 2xl:flex 2xl:flex-row 2xl:flex-nowrap 2xl:justify-between 2xl:gap-2`}>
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

            <div className={`${filtersOpen ? "grid" : "hidden"} grid-cols-1 sm:grid sm:grid-cols-2 lg:grid-cols-3 xl:contents items-center gap-2.5 xl:gap-2 w-full sm:min-w-0 xl:flex-1 xl:min-w-0`}>
              <span className="hidden xl:flex w-10 h-10 shrink-0 rounded-full border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] items-center justify-center">
                <Filter className="w-4 h-4" />
              </span>

              <div className="relative w-full min-w-0 sm:w-full xl:flex-1 xl:min-w-[105px] 2xl:max-w-[165px]">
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

              <div className="relative w-full min-w-0 sm:w-full xl:flex-1 xl:min-w-[120px] 2xl:max-w-[175px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={challanFilter}
                  onChange={(e) => {
                    setChallanFilter(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Party Challan No"
                  className="h-11 pl-9 pr-3.5 w-full rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F4D37C]/40"
                />
              </div>

              <div className="relative w-full min-w-0 sm:w-full xl:flex-1 xl:min-w-[95px] 2xl:max-w-[155px]">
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
                className="w-full min-w-0 sm:w-full xl:w-full 2xl:w-[155px] 2xl:shrink-0"
                buttonClassName="h-11 sm:h-11 w-full justify-between rounded-full border-[#E7E0D2] bg-[#FAF8F3] px-3.5 text-xs font-semibold whitespace-nowrap dark:border-white/[0.1] dark:bg-[#0B0F1A] dark:text-white"
              />

              <ThemeSelectDropdown
                value={statusFilter}
                onChange={(v) => {
                  setStatusFilter(v);
                  setPage(1);
                }}
                options={[
                  { value: "", label: "Status" },
                  { value: "In-Grace", label: "In-Grace" },
                  { value: "Partial", label: "Partial" },
                  { value: "Paid", label: "Paid" },
                ]}
                usePortal
                className="w-full min-w-0 sm:w-full xl:w-full 2xl:w-[135px] 2xl:shrink-0"
                buttonClassName="h-11 sm:h-11 w-full justify-between rounded-full border-[#E7E0D2] bg-[#FAF8F3] px-3.5 text-xs font-semibold whitespace-nowrap dark:border-white/[0.1] dark:bg-[#0B0F1A] dark:text-white"
              />

              <div className="w-full min-w-0 sm:w-full xl:col-span-3 xl:max-w-none 2xl:flex-[1.15] 2xl:min-w-[135px] 2xl:max-w-[185px]">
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

            <div className="hidden sm:flex sm:w-full xl:col-start-4 xl:col-span-3 2xl:w-auto 2xl:ml-auto flex-wrap items-center justify-end gap-2 xl:gap-2 xl:flex-nowrap xl:shrink-0">
              <span className="hidden sm:flex xl:hidden w-10 h-10 shrink-0 rounded-full border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] items-center justify-center">
                <Filter className="w-4 h-4" />
              </span>
              <div className="relative xl:flex-1 2xl:flex-none">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Global search.."
                  className="h-11 pl-9 pr-3.5 w-44 sm:w-52 xl:w-full 2xl:w-[190px] rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F4D37C]/40"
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
            <table className="w-full min-w-[1440px] text-sm border-collapse">
              <thead className="sticky top-0 z-10">
                <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-xs sm:text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap">
                  <th className="py-3 px-3 text-left w-10">No.</th>
                  {visible.invoiceNo && <th className="py-3 px-3 text-left">Invoice No.</th>}
                  {visible.date && <th className="py-3 px-3 text-left">Date.</th>}
                  {visible.party && <th className="py-3 px-3 text-left">Party.</th>}
                  {visible.partyBillNo && <th className="py-3 px-3 text-left">Party Bill No.</th>}
                  {visible.partyChallanNo && (
                    <th className="py-3 px-3 text-left">Party Challan No.</th>
                  )}
                  {visible.invoiceType && <th className="py-3 px-3 text-left">Invoice Type.</th>}
                  {visible.qty && <th className="py-3 px-3 text-right">Qty.</th>}
                  {visible.netAmount && <th className="py-3 px-3 text-right">Net Amount.</th>}
                  {visible.debitNote && <th className="py-3 px-3 text-right">Debit Note.</th>}
                  {visible.paid && <th className="py-3 px-3 text-right">Paid.</th>}
                  {visible.pending && <th className="py-3 px-3 text-right">Pending.</th>}
                  {visible.paymentStatus && (
                    <th className="py-3 px-3 text-center">Payment Status.</th>
                  )}
                  {visible.dnStatus && <th className="py-3 px-3 text-center">DN Status.</th>}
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
                          No Mill Process Invoices found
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
                      {visible.invoiceNo && (
                        <td className="py-3 px-3 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                          {row.invoiceNo}
                        </td>
                      )}
                      {visible.date && (
                        <td className="py-3 px-3 whitespace-nowrap">
                          {fmtDate(row.invoiceDate)}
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
                      {visible.partyChallanNo && (
                        <td className="py-3 px-3">
                          {renderBullets(
                            String(row.partyChallanNos || "")
                              .split(",")
                              .map((s) => s.trim())
                              .filter(Boolean)
                          )}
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
                      {visible.debitNote && (
                        <td className="py-3 px-3 text-right tabular-nums">
                          ₹ {fmtMoney(row.debitNoteAmount)}
                        </td>
                      )}
                      {visible.paid && (
                        <td className="py-3 px-3 text-right tabular-nums">
                          ₹ {fmtMoney(row.paidAmount)}
                        </td>
                      )}
                      {visible.pending && (
                        <td className="py-3 px-3 text-right font-bold tabular-nums">
                          ₹ {fmtMoney(row.pendingAmount)}
                        </td>
                      )}
                      {visible.paymentStatus && (
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          <span
                            className={`inline-flex items-center justify-center px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${getPaymentPillClass(
                              row.paymentStatus
                            )}`}
                          >
                            {row.paymentStatus || "In-Grace"} [{getAgeDays(row.invoiceDate)}]
                          </span>
                        </td>
                      )}
                      {visible.dnStatus && (
                        <td className="py-3 px-3 text-center">
                          <span
                            title={row.dnStatus || "Pending"}
                            className={`inline-flex items-center justify-center w-7 h-7 rounded-lg border ${
                              String(row.dnStatus || "").toLowerCase() === "created"
                                ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
                                : "border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]"
                            }`}
                          >
                            <FileText className="w-3.5 h-3.5" />
                          </span>
                        </td>
                      )}
                      <td className="py-3 px-3 text-center">
                        <button
                          type="button"
                          data-mpi-actions
                          onClick={(e) => openMenu(e, row.id)}
                          className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200 dark:hover:bg-white/[0.12] inline-flex items-center justify-center text-slate-600 dark:text-slate-300 transition cursor-pointer"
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
                      (visible.invoiceNo ? 1 : 0) +
                      (visible.date ? 1 : 0) +
                      (visible.party ? 1 : 0) +
                      (visible.partyBillNo ? 1 : 0) +
                      (visible.partyChallanNo ? 1 : 0) +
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
                  {visible.debitNote && <td />}
                  {visible.paid && <td />}
                  {visible.pending && (
                    <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                      <span className="text-[10px] font-semibold text-slate-500 mr-1">
                        Sum.
                      </span>
                      {fmtMoney(totals.pendingAmount)}
                    </td>
                  )}
                  {visible.paymentStatus && <td />}
                  {visible.dnStatus && <td />}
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
            data-mpi-actions
            style={{ top: actionMenuPos.top, left: actionMenuPos.left }}
            className="fixed z-[9999] w-[185px] rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#111827] shadow-2xl p-1.5"
          >
            <button
              type="button"
              onClick={() => {
                const id = activeMenuRecord.id;
                setOpenActionId(null);
                router.push(
                  `/dashboard/production/out-side/mill-process/invoice/view/${encodeURIComponent(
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
                  `/dashboard/production/out-side/mill-process/invoice/create?edit=${encodeURIComponent(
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
                const id = activeMenuRecord.id;
                setOpenActionId(null);
                router.push(
                  `/dashboard/production/out-side/mill-process/debit-note/create?invoiceId=${encodeURIComponent(
                    id
                  )}`
                );
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer whitespace-nowrap"
            >
              <FilePlus2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              Create Debit Note
            </button>
          </div>,
          document.body
        )}
    </DashboardLayout>
  );
}
