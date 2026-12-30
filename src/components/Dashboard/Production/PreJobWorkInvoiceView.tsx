"use client";

import React, { useEffect, useMemo, useState } from "react";
import type { MouseEvent as ReactMouseEvent } from "react";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import {
  Check,
  Columns3,
  Ellipsis,
  Eye,
  File,
  FileCheck2,
  FileText,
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
  preJobWorkInvoiceService,
  type PreJobWorkInvoiceRecord,
} from "./services/preJobWorkInvoice.service";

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
  const trimmed = String(val).trim();
  if (/^\d{2}-\d{2}-\d{4}$/.test(trimmed)) return trimmed;
  const ymd = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (ymd) return `${ymd[3]}-${ymd[2]}-${ymd[1]}`;
  const d = new Date(trimmed);
  if (Number.isNaN(d.getTime())) return trimmed;
  return `${String(d.getDate()).padStart(2, "0")}-${String(
    d.getMonth() + 1
  ).padStart(2, "0")}-${d.getFullYear()}`;
}

function parseDateMs(val?: string | null): number | null {
  if (!val) return null;
  const s = String(val).trim();
  const dmy = s.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (dmy) {
    return new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1])).getTime();
  }
  const ymd = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (ymd) {
    return new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3])).getTime();
  }
  const t = new Date(s).getTime();
  return Number.isNaN(t) ? null : t;
}

function fmtMoney(n: number | undefined | null): string {
  return `₹ ${Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function fmtQty(n: number | undefined | null): string {
  return Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function dueDays(dateStr?: string | null): number {
  const ms = parseDateMs(dateStr);
  if (ms === null) return 0;
  const diff = Math.floor((Date.now() - ms) / (1000 * 60 * 60 * 24));
  return Math.max(0, diff);
}

export default function PreJobWorkInvoiceView() {
  const router = useRouter();
  const [records, setRecords] = useState<PreJobWorkInvoiceRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [billFilter, setBillFilter] = useState("");
  const [challanFilter, setChallanFilter] = useState("");
  const [partyFilter, setPartyFilter] = useState("");
  const [invoiceTypeFilter, setInvoiceTypeFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [dateFrom, setDateFrom] = useState<Date | undefined>(undefined);
  const [dateTo, setDateTo] = useState<Date | undefined>(undefined);
  const [globalSearch, setGlobalSearch] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [visibleCols, setVisibleCols] = useState<Record<ColumnKey, boolean>>({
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
  const [columnsOpen, setColumnsOpen] = useState(false);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const [menuState, setMenuState] = useState<{
    id: string;
    top: number;
    left: number;
  } | null>(null);

  const [deleteTarget, setDeleteTarget] =
    useState<PreJobWorkInvoiceRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await preJobWorkInvoiceService.getAll();
        if (active) {
          setRecords(Array.isArray(data.invoices) ? data.invoices : []);
        }
      } catch (err) {
        if (active) {
          toast.error(
            err instanceof Error
              ? err.message
              : "Failed to load Pre Job Work Invoices"
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!menuState) return;
    const close = () => setMenuState(null);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    window.addEventListener("click", close);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
      window.removeEventListener("click", close);
    };
  }, [menuState]);

  const filtered = useMemo(() => {
    const billQ = billFilter.trim().toLowerCase();
    const challanQ = challanFilter.trim().toLowerCase();
    const partyQ = partyFilter.trim().toLowerCase();
    const globalQ = globalSearch.trim().toLowerCase();
    const dFrom = dateFrom
      ? new Date(
          dateFrom.getFullYear(),
          dateFrom.getMonth(),
          dateFrom.getDate()
        ).getTime()
      : null;
    const dTo = dateTo
      ? new Date(
          dateTo.getFullYear(),
          dateTo.getMonth(),
          dateTo.getDate(),
          23,
          59,
          59,
          999
        ).getTime()
      : null;

    return records.filter((rec) => {
      if (billQ && !(rec.partyBillNo || "").toLowerCase().includes(billQ)) {
        return false;
      }
      if (
        challanQ &&
        !(rec.partyChallanNos || "").toLowerCase().includes(challanQ)
      ) {
        return false;
      }
      if (partyQ && !(rec.partyName || "").toLowerCase().includes(partyQ)) {
        return false;
      }
      if (
        invoiceTypeFilter !== "All" &&
        (rec.invoiceType || "").toLowerCase() !==
          invoiceTypeFilter.toLowerCase()
      ) {
        return false;
      }
      if (
        statusFilter !== "All" &&
        (rec.paymentStatus || "").toLowerCase() !== statusFilter.toLowerCase()
      ) {
        return false;
      }
      if (dFrom !== null || dTo !== null) {
        const ms = parseDateMs(rec.invoiceDate);
        if (ms === null) return false;
        if (dFrom !== null && ms < dFrom) return false;
        if (dTo !== null && ms > dTo) return false;
      }
      if (globalQ) {
        const hay = [
          rec.invoiceNo,
          rec.partyName,
          rec.partyBillNo,
          rec.partyChallanNos,
          rec.invoiceType,
          rec.paymentStatus,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(globalQ)) return false;
      }
      return true;
    });
  }, [
    records,
    billFilter,
    challanFilter,
    partyFilter,
    invoiceTypeFilter,
    statusFilter,
    dateFrom,
    dateTo,
    globalSearch,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, safePage, pageSize]);

  const totalQtySum = useMemo(
    () => filtered.reduce((s, r) => s + Number(r.totalQty || 0), 0),
    [filtered]
  );

  const handleReset = () => {
    setBillFilter("");
    setChallanFilter("");
    setPartyFilter("");
    setInvoiceTypeFilter("All");
    setStatusFilter("All");
    setDateFrom(undefined);
    setDateTo(undefined);
    setGlobalSearch("");
    setPage(1);
  };

  const handleOpenMenu = (
    e: ReactMouseEvent<HTMLButtonElement>,
    id: string
  ) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    setMenuState((prev) =>
      prev?.id === id
        ? null
        : {
            id,
            top: rect.bottom + 6,
            left: Math.min(
              window.innerWidth - 170,
              Math.max(12, rect.right - 150)
            ),
          }
    );
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await preJobWorkInvoiceService.remove(deleteTarget.id);
      setRecords((prev) => prev.filter((r) => r.id !== deleteTarget.id));
      toast.success(`Deleted ${deleteTarget.invoiceNo}`);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Failed to delete Pre Job Work Invoice"
      );
    } finally {
      setDeleting(false);
    }
  };

  const activeMenuRecord = menuState
    ? records.find((r) => r.id === menuState.id) || null
    : null;

  const renderTextFilter = (
    value: string,
    update: (value: string) => void,
    placeholder: string,
    wrapperClass: string,
    inputHeight = "h-10 sm:h-11"
  ) => (
    <div className={`relative min-w-0 ${wrapperClass}`}>
      <Search className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
      <input
        type="text"
        value={value}
        onChange={(event) => {
          update(event.target.value);
          setPage(1);
        }}
        placeholder={placeholder}
        className={`${inputHeight} w-full min-w-0 pl-8 pr-3 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-[#111827] dark:text-white placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#E8C16D]`}
      />
    </div>
  );

  const renderInvoiceTypeFilter = (
    wrapperClass: string,
    heightClass = "h-10 sm:h-11"
  ) => (
    <div className={`min-w-0 ${wrapperClass}`}>
      <ThemeSelectDropdown
        value={invoiceTypeFilter}
        onChange={(value) => {
          setInvoiceTypeFilter(value);
          setPage(1);
        }}
        options={[
          { value: "All", label: "Invoice Type" },
          { value: "Tax Invoice", label: "Tax Invoice" },
          { value: "Retail Invoice", label: "Retail Invoice" },
          { value: "URD Tax Invoice", label: "URD Tax Invoice" },
        ]}
        usePortal
        className="w-full"
        buttonClassName={`${heightClass} w-full justify-between rounded-full border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs px-3.5`}
      />
    </div>
  );

  const renderStatusFilter = (
    wrapperClass: string,
    heightClass = "h-10 sm:h-11"
  ) => (
    <div className={`min-w-0 ${wrapperClass}`}>
      <ThemeSelectDropdown
        value={statusFilter}
        onChange={(value) => {
          setStatusFilter(value);
          setPage(1);
        }}
        options={[
          { value: "All", label: "Status" },
          { value: "Due", label: "Due" },
          { value: "Close", label: "Close" },
        ]}
        usePortal
        className="w-full"
        buttonClassName={`${heightClass} w-full justify-between rounded-full border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs px-3.5`}
      />
    </div>
  );

  const renderDateFilter = (
    wrapperClass: string,
    heightClass = "h-10 sm:h-11",
    roundedClass = "rounded-full"
  ) => (
    <div className={`min-w-0 ${wrapperClass}`}>
      <DateRangePicker
        from={dateFrom}
        to={dateTo}
        placeholder="Select Date"
        onChange={({ from, to }) => {
          setDateFrom(from);
          setDateTo(to);
          setPage(1);
        }}
        onClear={() => {
          setDateFrom(undefined);
          setDateTo(undefined);
          setPage(1);
        }}
        className="w-full min-w-0"
        triggerClassName={`${heightClass} w-full sm:w-full min-w-0 sm:min-w-0 ${roundedClass} border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs`}
      />
    </div>
  );

  const renderColumnsControl = (buttonClass: string, showLabel = true) => (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={() => setColumnsOpen((open) => !open)}
        title="Columns"
        aria-label="Columns"
        className={buttonClass}
      >
        <Columns3 className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
        {showLabel && <span>Columns</span>}
      </button>
      {columnsOpen && (
        <div className="absolute right-0 mt-1.5 w-48 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#131B2E] shadow-xl p-2 z-50 space-y-1">
          {ALL_COLUMNS.map((col) => (
            <button
              key={col}
              type="button"
              onClick={() =>
                setVisibleCols((prev) => ({ ...prev, [col]: !prev[col] }))
              }
              className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-[#111827] dark:text-white hover:bg-[#FAF7F0] dark:hover:bg-white/[0.06] cursor-pointer"
            >
              <span>{COLUMN_LABELS[col]}</span>
              {visibleCols[col] && (
                <Check className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <DashboardLayout title="Invoice [ Pre Job Work ]">
      <div className="flex h-[calc(100dvh-140px)] min-h-0 flex-col gap-3 overflow-hidden">
        {/* Header */}
        <div
          className={`${panel} shrink-0 px-5 py-4 flex flex-wrap items-center justify-between gap-3`}
        >
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-[#111827] dark:text-white">
                Invoice [ Pre Job Work ]
              </h1>
              <p className="text-xs sm:text-sm text-[#6B7280] dark:text-[#9CA3AF]">
                Manage Pre Job Work invoice
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              router.push(
                "/dashboard/production/out-side/pre-job-work/invoice/create"
              )
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#F4D37C] dark:bg-[#F5C451] hover:bg-[#e9c461] dark:hover:bg-[#e0b040] text-[#111827] dark:text-[#080B11] px-4 py-2 text-xs sm:text-sm font-semibold shadow-sm transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create</span>
          </button>
        </div>

        {/* Filter Bar */}
        <div className={`${panel} shrink-0 min-w-0 p-3 sm:p-3.5`}>
          {/* Mobile and tablet toolbar */}
          <div className="lg:hidden space-y-2.5">
            <div className="relative flex flex-wrap items-center gap-2">
              <div className="relative order-1 w-full min-[375px]:flex-1 min-[375px]:w-auto md:order-2 md:flex-1 md:w-auto">
                <Search className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={globalSearch}
                  onChange={(event) => {
                    setGlobalSearch(event.target.value);
                    setPage(1);
                  }}
                  placeholder="Global search..."
                  aria-label="Global search"
                  className="h-10 sm:h-11 w-full pl-8 pr-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#111827] dark:text-white outline-none focus:border-[#E8C16D]"
                />
              </div>

              <button
                type="button"
                onClick={() => setFiltersOpen((open) => !open)}
                aria-expanded={filtersOpen}
                title="Filters"
                className={`order-2 flex-1 min-[375px]:flex-none min-[375px]:w-10 md:order-1 md:w-11 inline-flex h-10 sm:h-11 items-center justify-center gap-1.5 px-3 min-[375px]:px-0 rounded-2xl border text-xs font-bold transition cursor-pointer shrink-0 ${filtersOpen || billFilter || challanFilter || partyFilter || invoiceTypeFilter !== "All" || statusFilter !== "All" || dateFrom || dateTo ? "border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D]" : "border-[#E7E0D2] dark:border-white/[0.08] bg-[#FFF9EC]/60 dark:bg-[#1A160E]/60 text-[#B88728] dark:text-[#E8C16D]"}`}
              >
                <Filter className="w-4 h-4 shrink-0" />
                <span className="inline min-[375px]:hidden">Filters</span>
              </button>

              <div className="order-3 ml-auto flex shrink-0 items-center gap-2">
                {renderColumnsControl("inline-flex h-10 sm:h-11 w-10 sm:w-11 items-center justify-center rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-xs font-semibold text-[#111827] dark:text-white hover:border-[#E8C16D] cursor-pointer", false)}
                <button type="button" onClick={handleReset} title="Reset filters" aria-label="Reset filters" className="inline-flex h-10 sm:h-11 w-10 sm:w-11 items-center justify-center rounded-2xl border border-rose-500/35 bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 cursor-pointer">
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {filtersOpen && (
              <div className="grid grid-cols-1 min-[375px]:grid-cols-2 gap-2 border-t border-[#E7E0D2]/60 dark:border-white/[0.06] pt-2.5 md:grid-cols-2">
                {renderTextFilter(billFilter, setBillFilter, "Party Bill No", "w-full")}
                {renderTextFilter(challanFilter, setChallanFilter, "Party Challan No", "w-full")}
                {renderTextFilter(partyFilter, setPartyFilter, "Party", "w-full")}
                {renderInvoiceTypeFilter("w-full")}
                {renderStatusFilter("w-full")}
                {renderDateFilter("w-full")}
              </div>
            )}
          </div>

          {/* Responsive 1024-1535px: fields and actions use two rows */}
          <div className="hidden lg:grid 2xl:hidden w-full min-w-0 grid-cols-12 items-center gap-2">
            {renderTextFilter(billFilter, setBillFilter, "Party Bill No", "lg:col-start-2 lg:col-span-3 lg:row-start-1", "h-9 sm:h-11")}
            {renderTextFilter(challanFilter, setChallanFilter, "Party Challan No", "lg:col-start-5 lg:col-span-3 lg:row-start-1", "h-9 sm:h-11")}
            {renderTextFilter(partyFilter, setPartyFilter, "Party", "lg:col-start-8 lg:col-span-2 lg:row-start-1", "h-9 sm:h-11")}
            {renderInvoiceTypeFilter("lg:col-start-10 lg:col-span-3 lg:row-start-1", "h-9 sm:h-11")}
            {renderStatusFilter("lg:col-start-1 lg:col-span-3 lg:row-start-2", "h-9 sm:h-11")}
            {renderDateFilter("lg:col-start-4 lg:col-span-3 lg:row-start-2", "h-9 sm:h-11")}
            <span aria-hidden="true" className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] lg:col-start-1 lg:row-start-1">
              <Filter className="w-3.5 h-3.5" />
            </span>
            <div className="flex items-center justify-end gap-2 lg:col-start-7 lg:col-span-6 lg:row-start-2">
              <div className="relative min-w-[140px] flex-1">
                <Search className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input type="text" value={globalSearch} onChange={(event) => { setGlobalSearch(event.target.value); setPage(1); }} placeholder="Global search..." className="h-9 sm:h-11 w-full min-w-0 pl-8 pr-2 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-[#111827] dark:text-white placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#E8C16D]" />
              </div>
              {renderColumnsControl("inline-flex h-9 sm:h-11 w-[104px] items-center justify-center gap-1 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] px-2.5 text-xs font-medium text-[#111827] dark:text-white cursor-pointer")}
              <button type="button" onClick={handleReset} title="Reset filters" aria-label="Reset filters" className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-rose-500/35 bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 cursor-pointer">
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Wide desktop 1536px+: single-row filter bar */}
          <div className="hidden 2xl:flex w-full min-w-0 items-center gap-1.5">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]">
              <Filter className="w-4 h-4" />
            </span>
            {renderTextFilter(billFilter, setBillFilter, "Party Bill No", "flex-[1.05]", "h-9 sm:h-11")}
            {renderTextFilter(challanFilter, setChallanFilter, "Party Challan No", "flex-[1.25]", "h-9 sm:h-11")}
            {renderTextFilter(partyFilter, setPartyFilter, "Party", "flex-[0.9]", "h-9 sm:h-11")}
            {renderInvoiceTypeFilter("flex-[1.1]", "h-9 sm:h-11")}
            {renderStatusFilter("flex-[0.9]", "h-9 sm:h-11")}
            {renderDateFilter("flex-[1.1]", "h-9 sm:h-11")}
            {renderTextFilter(globalSearch, setGlobalSearch, "Global search...", "flex-[1.1]", "h-9 sm:h-11")}
            {renderColumnsControl("inline-flex items-center gap-1.5 h-9 sm:h-11 px-2.5 xl:px-3.5 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs font-medium text-[#111827] dark:text-white hover:border-[#E8C16D] cursor-pointer")}
            <button type="button" onClick={handleReset} title="Reset filters" aria-label="Reset filters" className="inline-flex items-center justify-center w-9 h-9 shrink-0 rounded-full border border-rose-500/35 bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 cursor-pointer">
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Table Card */}
        <div className={`${panel} flex min-h-0 flex-1 flex-col overflow-hidden`}>
          <div className="min-h-0 flex-1 overflow-auto rounded-t-2xl sm:rounded-t-3xl">
            <table className="w-full min-w-[1220px] text-sm border-collapse">
              <thead className="sticky top-0 z-10">
                <tr className="bg-[#FEFAEE] dark:bg-[#080B11] text-xs lg:text-sm font-bold uppercase tracking-wider text-[#6A4D1D] dark:text-[#E8C16D] border-b border-[#F5E6BE] dark:border-white/[0.08]">
                  <th className="px-3 py-3 text-center font-bold w-12">
                    No.
                  </th>
                  {visibleCols.invoiceNo && (
                    <th className="px-3 py-3 text-left font-bold">
                      Invoice No.
                    </th>
                  )}
                  {visibleCols.date && (
                    <th className="px-3 py-3 text-left font-bold">Date.</th>
                  )}
                  {visibleCols.party && (
                    <th className="px-3 py-3 text-left font-bold">Party.</th>
                  )}
                  {visibleCols.partyBillNo && (
                    <th className="px-3 py-3 text-left font-bold">
                      Party Bill No.
                    </th>
                  )}
                  {visibleCols.partyChallanNo && (
                    <th className="px-3 py-3 text-left font-bold">
                      Party Challan No.
                    </th>
                  )}
                  {visibleCols.invoiceType && (
                    <th className="px-3 py-3 text-left font-bold">
                      Invoice Type.
                    </th>
                  )}
                  {visibleCols.qty && (
                    <th className="px-3 py-3 text-right font-bold">Qty.</th>
                  )}
                  {visibleCols.netAmount && (
                    <th className="px-3 py-3 text-right font-bold">
                      Net Amount.
                    </th>
                  )}
                  {visibleCols.debitNote && (
                    <th className="px-3 py-3 text-right font-bold">
                      Debit Note.
                    </th>
                  )}
                  {visibleCols.paid && (
                    <th className="px-3 py-3 text-right font-bold">Paid.</th>
                  )}
                  {visibleCols.pending && (
                    <th className="px-3 py-3 text-right font-bold">
                      Pending.
                    </th>
                  )}
                  {visibleCols.paymentStatus && (
                    <th className="px-3 py-3 text-center font-bold">
                      Payment Status.
                    </th>
                  )}
                  {visibleCols.dnStatus && (
                    <th className="px-3 py-3 text-center font-bold">
                      DN Status.
                    </th>
                  )}
                  <th className="px-3 py-3 text-center font-bold w-16">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06]">
                {loading ? (
                  <tr>
                    <td
                      colSpan={15}
                      className="px-4 py-16 text-center text-[#6B7280] dark:text-[#9CA3AF]"
                    >
                      Loading Pre Job Work Invoices...
                    </td>
                  </tr>
                ) : paged.length === 0 ? (
                  <tr>
                    <td colSpan={15} className="px-4 py-16 text-center">
                      <div className="flex flex-col items-center justify-center gap-2.5">
                        <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/35 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center">
                          <FileText className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF]">
                          No Pre Job Work Invoices found
                        </span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  paged.map((rec, idx) => {
                    const challans = String(rec.partyChallanNos || "")
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean);
                    const rowNo = (safePage - 1) * pageSize + idx + 1;
                    const isClose =
                      String(rec.paymentStatus || "").toLowerCase() ===
                        "close" || Number(rec.pendingAmount || 0) <= 0;

                    return (
                      <tr
                        key={rec.id}
                        className="hover:bg-[#FAF7F0]/60 dark:hover:bg-white/[0.02] transition-colors"
                      >
                        <td className="px-3 py-2.5 text-center text-[#6B7280] dark:text-[#9CA3AF] font-medium">
                          {rowNo}
                        </td>
                        {visibleCols.invoiceNo && (
                          <td className="px-3 py-2.5 font-semibold text-[#111827] dark:text-white whitespace-nowrap">
                            {rec.invoiceNo}
                          </td>
                        )}
                        {visibleCols.date && (
                          <td className="px-3 py-2.5 text-[#374151] dark:text-[#D1D5DB] whitespace-nowrap">
                            {fmtDate(rec.invoiceDate)}
                          </td>
                        )}
                        {visibleCols.party && (
                          <td className="px-3 py-2.5 font-medium text-[#111827] dark:text-white">
                            {rec.partyName || "-"}
                          </td>
                        )}
                        {visibleCols.partyBillNo && (
                          <td className="px-3 py-2.5 text-[#374151] dark:text-[#D1D5DB] whitespace-nowrap">
                            {rec.partyBillNo || "-"}
                          </td>
                        )}
                        {visibleCols.partyChallanNo && (
                          <td className="px-3 py-2.5 text-[#374151] dark:text-[#D1D5DB]">
                            {challans.length > 0 ? (
                              <ul className="space-y-0.5">
                                {challans.map((c, i) => (
                                  <li
                                    key={`${c}-${i}`}
                                    className="flex items-center gap-1.5"
                                  >
                                    <span className="w-1 h-1 rounded-full bg-[#9CA3AF] shrink-0" />
                                    <span>{c}</span>
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              "-"
                            )}
                          </td>
                        )}
                        {visibleCols.invoiceType && (
                          <td className="px-3 py-2.5 text-[#374151] dark:text-[#D1D5DB] whitespace-nowrap">
                            {rec.invoiceType || "Tax Invoice"}
                          </td>
                        )}
                        {visibleCols.qty && (
                          <td className="px-3 py-2.5 text-right font-semibold text-[#111827] dark:text-white whitespace-nowrap">
                            {fmtQty(rec.totalQty)}
                          </td>
                        )}
                        {visibleCols.netAmount && (
                          <td className="px-3 py-2.5 text-right font-semibold text-[#111827] dark:text-white whitespace-nowrap">
                            {fmtMoney(rec.netAmount)}
                          </td>
                        )}
                        {visibleCols.debitNote && (
                          <td className="px-3 py-2.5 text-right text-[#374151] dark:text-[#D1D5DB] whitespace-nowrap">
                            {fmtMoney(rec.debitNoteAmount)}
                          </td>
                        )}
                        {visibleCols.paid && (
                          <td className="px-3 py-2.5 text-right text-[#374151] dark:text-[#D1D5DB] whitespace-nowrap">
                            {fmtMoney(rec.paidAmount)}
                          </td>
                        )}
                        {visibleCols.pending && (
                          <td className="px-3 py-2.5 text-right font-semibold text-[#111827] dark:text-white whitespace-nowrap">
                            {fmtMoney(rec.pendingAmount)}
                          </td>
                        )}
                        {visibleCols.paymentStatus && (
                          <td className="px-3 py-2.5 text-center">
                            {isClose ? (
                              <span className="inline-flex items-center justify-center rounded-md border border-slate-300 bg-slate-100 text-slate-700 dark:border-white/[0.15] dark:bg-white/[0.08] dark:text-slate-200 px-2.5 py-0.5 text-[11px] font-semibold">
                                Close
                              </span>
                            ) : (
                              <span className="inline-flex items-center justify-center rounded-md border border-rose-500/40 bg-rose-500/15 text-rose-600 dark:text-rose-400 px-2.5 py-0.5 text-[11px] font-semibold">
                                Due [{dueDays(rec.invoiceDate)}]
                              </span>
                            )}
                          </td>
                        )}
                        {visibleCols.dnStatus && (
                          <td className="px-3 py-2.5 text-center">
                            {String(rec.dnStatus || "").toLowerCase() ===
                            "complete" ? (
                              <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg border border-emerald-500/35 bg-emerald-500/15 text-emerald-500">
                                <FileCheck2 className="w-3.5 h-3.5" />
                              </span>
                            ) : (
                              <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-slate-400">
                                <File className="w-3.5 h-3.5" />
                              </span>
                            )}
                          </td>
                        )}
                        <td className="px-3 py-2.5 text-center">
                          <button
                            type="button"
                            onClick={(e) => handleOpenMenu(e, rec.id)}
                            className="inline-flex items-center justify-center w-7 h-7 rounded-lg text-[#6B7280] dark:text-[#9CA3AF] hover:bg-[#FAF7F0] dark:hover:bg-white/[0.08] hover:text-[#111827] dark:hover:text-white cursor-pointer"
                          >
                            <Ellipsis className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              <tfoot className="sticky bottom-0 z-10">
                <tr className="bg-[#FAF7F0] dark:bg-[#080B11] border-t border-[#E7E0D2] dark:border-white/[0.08] font-bold text-[#111827] dark:text-white">
                  <td className="px-3 py-2.5 text-left" colSpan={2}>
                    Total. {filtered.length}
                  </td>
                  {visibleCols.date && <td />}
                  {visibleCols.party && <td />}
                  {visibleCols.partyBillNo && <td />}
                  {visibleCols.partyChallanNo && <td />}
                  {visibleCols.invoiceType && <td />}
                  {visibleCols.qty && (
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      <span className="text-[10px] text-[#6B7280] dark:text-[#9CA3AF] font-semibold mr-1">
                        Sum.
                      </span>
                      {fmtQty(totalQtySum)}
                    </td>
                  )}
                  {visibleCols.netAmount && <td />}
                  {visibleCols.debitNote && <td />}
                  {visibleCols.paid && <td />}
                  {visibleCols.pending && <td />}
                  {visibleCols.paymentStatus && <td />}
                  {visibleCols.dnStatus && <td />}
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
            onPageChange={(p) => setPage(p)}
            onPageSizeChange={(n: number) => {
              setPageSize(n);
              setPage(1);
            }}
            variant="theme"
            className="shrink-0 border-t border-[#E7E0D2] dark:border-white/[0.08] px-4 py-3"
          />
        </div>
      </div>

      {menuState &&
        activeMenuRecord &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            style={{ top: menuState.top, left: menuState.left }}
            onClick={(e) => e.stopPropagation()}
            className="fixed z-[9999] w-[152px] rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#111827] shadow-2xl p-1.5"
          >
            <button
              type="button"
              onClick={() => {
                setMenuState(null);
                router.push(
                  `/dashboard/production/out-side/pre-job-work/invoice/view/${activeMenuRecord.id}`
                );
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-slate-400" />
              <span>View</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuState(null);
                router.push(
                  `/dashboard/production/out-side/pre-job-work/invoice/create?id=${activeMenuRecord.id}`
                );
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5 text-slate-400" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuState(null);
                setDeleteTarget(activeMenuRecord);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          </div>,
          document.body
        )}

      <DeleteConfirmModal
        open={Boolean(deleteTarget)}
        onCancel={() => !deleting && setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title="Delete Pre Job Work Invoice"
        itemLabel={deleteTarget?.invoiceNo}
        loading={deleting}
      />
    </DashboardLayout>
  );
}
