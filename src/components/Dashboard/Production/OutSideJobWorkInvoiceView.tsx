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
  FileText,
  Filter,
  FilterX,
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
  outSideJobWorkInvoiceService,
  type OutSideJobWorkInvoiceRecord,
} from "./services/outSideJobWorkInvoice.service";

const panel =
  "rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm";

const ALL_COLUMNS = [
  "invoiceNo",
  "lotSku",
  "date",
  "party",
  "partyBillNo",
  "partyChallanNo",
  "invoiceType",
  "qty",
  "netAmount",
  "paid",
  "pending",
  "paymentStatus",
] as const;
type ColumnKey = (typeof ALL_COLUMNS)[number];

const COLUMN_LABELS: Record<ColumnKey, string> = {
  invoiceNo: "Invoice No.",
  lotSku: "Lot No. & Product SKU.",
  date: "Date.",
  party: "Party.",
  partyBillNo: "Party Bill No.",
  partyChallanNo: "Party Challan No.",
  invoiceType: "Invoice Type.",
  qty: "Qty.",
  netAmount: "Net Amount.",
  paid: "Paid.",
  pending: "Pending.",
  paymentStatus: "Payment Status.",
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
  return Math.max(0, Math.floor((Date.now() - ms) / (1000 * 60 * 60 * 24)));
}

export default function OutSideJobWorkInvoiceView() {
  const router = useRouter();
  const [records, setRecords] = useState<OutSideJobWorkInvoiceRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [skuFilter, setSkuFilter] = useState("");
  const [lotFilter, setLotFilter] = useState("");
  const [partyFilter, setPartyFilter] = useState("");
  const [billFilter, setBillFilter] = useState("");
  const [challanFilter, setChallanFilter] = useState("");
  const [invoiceTypeFilter, setInvoiceTypeFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [dateFrom, setDateFrom] = useState<Date | undefined>(undefined);
  const [dateTo, setDateTo] = useState<Date | undefined>(undefined);
  const [globalSearch, setGlobalSearch] = useState("");

  const [visibleCols, setVisibleCols] = useState<Record<ColumnKey, boolean>>({
    invoiceNo: true,
    lotSku: true,
    date: true,
    party: true,
    partyBillNo: true,
    partyChallanNo: true,
    invoiceType: true,
    qty: true,
    netAmount: true,
    paid: true,
    pending: true,
    paymentStatus: true,
  });
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const [menuState, setMenuState] = useState<{
    id: string;
    top: number;
    left: number;
  } | null>(null);

  const [deleteTarget, setDeleteTarget] =
    useState<OutSideJobWorkInvoiceRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await outSideJobWorkInvoiceService.getAll();
        if (active) {
          setRecords(Array.isArray(data.invoices) ? data.invoices : []);
        }
      } catch (err) {
        if (active) {
          toast.error(
            err instanceof Error
              ? err.message
              : "Failed to load Job Work Invoices"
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
    const skuQ = skuFilter.trim().toLowerCase();
    const lotQ = lotFilter.trim().toLowerCase();
    const partyQ = partyFilter.trim().toLowerCase();
    const billQ = billFilter.trim().toLowerCase();
    const challanQ = challanFilter.trim().toLowerCase();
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
      const skus = (rec.items || []).map((i) => i.productSku).filter(Boolean);
      const lots = (rec.items || []).map((i) => i.lotNo).filter(Boolean);

      if (skuQ && !skus.some((s) => s.toLowerCase().includes(skuQ))) {
        return false;
      }
      if (lotQ && !lots.some((l) => l.toLowerCase().includes(lotQ))) {
        return false;
      }
      if (partyQ && !(rec.partyName || "").toLowerCase().includes(partyQ)) {
        return false;
      }
      if (billQ && !(rec.partyBillNo || "").toLowerCase().includes(billQ)) {
        return false;
      }
      if (
        challanQ &&
        !(rec.partyChallanNos || "").toLowerCase().includes(challanQ)
      ) {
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
          ...skus,
          ...lots,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(globalQ)) return false;
      }
      return true;
    });
  }, [
    records,
    skuFilter,
    lotFilter,
    partyFilter,
    billFilter,
    challanFilter,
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

  const totals = useMemo(() => {
    return filtered.reduce(
      (acc, r) => {
        acc.qty += Number(r.totalQty || 0);
        acc.net += Number(r.netAmount || 0);
        acc.paid += Number(r.paidAmount || 0);
        return acc;
      },
      { qty: 0, net: 0, paid: 0 }
    );
  }, [filtered]);

  const hasActiveFilters = Boolean(
    skuFilter.trim() ||
      lotFilter.trim() ||
      partyFilter.trim() ||
      billFilter.trim() ||
      challanFilter.trim() ||
      invoiceTypeFilter !== "All" ||
      statusFilter !== "All" ||
      dateFrom ||
      dateTo ||
      globalSearch.trim()
  );

  const handleReset = () => {
    setSkuFilter("");
    setLotFilter("");
    setPartyFilter("");
    setBillFilter("");
    setChallanFilter("");
    setInvoiceTypeFilter("All");
    setStatusFilter("All");
    setDateFrom(undefined);
    setDateTo(undefined);
    setGlobalSearch("");
    setPage(1);
  };

  const renderTextFilter = (value: string, onChange: (value: string) => void, placeholder: string, className: string) => (
    <label className={`relative block min-w-0 ${className}`}>
      <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF]" />
      <input value={value} onChange={(event) => { onChange(event.target.value); setPage(1); }} placeholder={placeholder} className="h-10 w-full min-w-0 rounded-full border border-[#E7E0D2] bg-[#FAF8F3] pl-8 pr-3 text-xs text-[#111827] outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#0B0F1A] dark:text-white" />
    </label>
  );

  const renderInvoiceTypeFilter = (className: string) => (
    <div className={`min-w-0 ${className}`}>
      <ThemeSelectDropdown value={invoiceTypeFilter} onChange={(value) => { setInvoiceTypeFilter(value); setPage(1); }} options={[{ value: "All", label: "Invoice Type" }, { value: "Tax Invoice", label: "Tax Invoice" }, { value: "Retail Invoice", label: "Retail Invoice" }, { value: "URD Tax Invoice", label: "URD Tax Invoice" }]} usePortal className="w-full" buttonClassName="h-10 w-full justify-between rounded-full border-[#E7E0D2] bg-[#FAF8F3] px-3 text-xs dark:border-white/[0.1] dark:bg-[#0B0F1A]" />
    </div>
  );

  const renderStatusFilter = (className: string) => (
    <div className={`min-w-0 ${className}`}>
      <ThemeSelectDropdown value={statusFilter} onChange={(value) => { setStatusFilter(value); setPage(1); }} options={[{ value: "All", label: "Status" }, { value: "Due", label: "Due" }, { value: "Close", label: "Close" }]} usePortal className="w-full" buttonClassName="h-10 w-full justify-between rounded-full border-[#E7E0D2] bg-[#FAF8F3] px-3 text-xs dark:border-white/[0.1] dark:bg-[#0B0F1A]" />
    </div>
  );

  const renderDateFilter = (className: string) => (
    <div className={`min-w-0 ${className}`}>
      <DateRangePicker from={dateFrom} to={dateTo} placeholder="Select Date" onChange={({ from, to }) => { setDateFrom(from); setDateTo(to); setPage(1); }} onClear={() => { setDateFrom(undefined); setDateTo(undefined); setPage(1); }} triggerClassName="h-10 w-full min-w-0 sm:w-full sm:min-w-0 rounded-full border-[#E7E0D2] bg-[#FAF8F3] text-xs dark:border-white/[0.1] dark:bg-[#0B0F1A]" />
    </div>
  );

  const renderColumnsControl = (iconOnly = false) => (
    <div className="relative shrink-0">
      <button type="button" onClick={() => setColumnsOpen((open) => !open)} aria-label="Columns" title="Columns" className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-[#E7E0D2] bg-[#FAF8F3] text-xs font-medium text-[#111827] dark:border-white/[0.1] dark:bg-[#0B0F1A] dark:text-white ${iconOnly ? "w-10" : "px-3.5"}`}>
        <Columns3 className="h-3.5 w-3.5 shrink-0 text-[#B88728] dark:text-[#E8C16D]" />{!iconOnly && <span>Columns</span>}
      </button>
      {columnsOpen && <div className="absolute right-0 z-50 mt-1.5 w-52 rounded-2xl border border-[#E7E0D2] bg-white p-2 shadow-xl dark:border-white/[0.12] dark:bg-[#131B2E]">{ALL_COLUMNS.map((col) => <button key={col} type="button" onClick={() => setVisibleCols((prev) => ({ ...prev, [col]: !prev[col] }))} className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-[#111827] hover:bg-[#FAF7F0] dark:text-white dark:hover:bg-white/[0.06]"><span>{COLUMN_LABELS[col]}</span>{visibleCols[col] && <Check className="h-3.5 w-3.5 text-[#B88728] dark:text-[#E8C16D]" />}</button>)}</div>}
    </div>
  );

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
      await outSideJobWorkInvoiceService.remove(deleteTarget.id);
      setRecords((prev) => prev.filter((r) => r.id !== deleteTarget.id));
      toast.success(`Deleted ${deleteTarget.invoiceNo}`);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Failed to delete Job Work Invoice"
      );
    } finally {
      setDeleting(false);
    }
  };

  const activeMenuRecord = menuState
    ? records.find((r) => r.id === menuState.id) || null
    : null;

  return (
    <DashboardLayout title="Invoice [ Job Work ]">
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
                Invoice [ Job Work ]
              </h1>
              <p className="text-xs sm:text-sm text-[#6B7280] dark:text-[#9CA3AF]">
                Manage job work invoices
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              router.push(
                "/dashboard/production/out-side/job-work/invoice/create"
              )
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#F4D37C] dark:bg-[#F5C451] hover:bg-[#e9c461] dark:hover:bg-[#e0b040] text-[#111827] dark:text-[#080B11] px-4 py-2 text-xs sm:text-sm font-semibold shadow-sm transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create</span>
          </button>
        </div>

        {/* Responsive Filter Bar */}
        <div className={panel + " shrink-0 min-w-0 p-3 sm:p-3.5"}>
          <div className="lg:hidden space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <label className="relative order-1 w-full min-[375px]:flex-1 min-[375px]:w-auto">
                <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF]" />
                <input value={globalSearch} onChange={(event) => { setGlobalSearch(event.target.value); setPage(1); }} placeholder="Global search..." className="h-10 w-full rounded-full border border-[#E7E0D2] bg-[#FAF8F3] pl-8 pr-3 text-xs text-[#111827] outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#0B0F1A] dark:text-white" />
              </label>
              <button type="button" onClick={() => setFiltersOpen((open) => !open)} aria-expanded={filtersOpen} className="order-2 inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-[#E8C16D] bg-[#FFF9EC] px-3 text-xs font-semibold text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]"><Filter className="h-3.5 w-3.5" /><span>Filters</span></button>
              <div className="order-3">{renderColumnsControl(true)}</div>
              <button type="button" onClick={handleReset} aria-label="Reset filters" title="Reset filters" className="order-4 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-rose-500/35 bg-rose-500/10 text-rose-500"><RotateCcw className="h-3.5 w-3.5" /></button>
            </div>
            {filtersOpen && <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-2">
              {renderTextFilter(skuFilter, setSkuFilter, "Product SKU", "")}
              {renderTextFilter(lotFilter, setLotFilter, "Lot No", "")}
              {renderTextFilter(partyFilter, setPartyFilter, "Party", "")}
              {renderTextFilter(billFilter, setBillFilter, "Party Bill No", "")}
              {renderTextFilter(challanFilter, setChallanFilter, "Party Challan No", "")}
              {renderInvoiceTypeFilter("")}
              {renderStatusFilter("")}
              {renderDateFilter("")}
              {hasActiveFilters && <button type="button" onClick={handleReset} className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-[#E7E0D2] bg-[#FAF8F3] px-3 text-xs text-[#6B7280] dark:border-white/[0.1] dark:bg-[#0B0F1A] dark:text-[#9CA3AF]"><FilterX className="h-3.5 w-3.5" /><span>Clear Filters</span></button>}
            </div>}
          </div>

          <div className="hidden lg:block 2xl:hidden">
            <div className="flex min-w-0 items-center gap-2">
              <span aria-hidden="true" className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]"><Filter className="h-4 w-4" /></span>
              {renderTextFilter(skuFilter, setSkuFilter, "Product SKU", "flex-1")}
              {renderTextFilter(lotFilter, setLotFilter, "Lot No", "flex-1")}
              {renderTextFilter(partyFilter, setPartyFilter, "Party", "flex-1")}
              <label className="relative min-w-[150px] flex-[1.2]">
                <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF]" />
                <input value={globalSearch} onChange={(event) => { setGlobalSearch(event.target.value); setPage(1); }} placeholder="Global search..." className="h-10 w-full rounded-full border border-[#E7E0D2] bg-[#FAF8F3] pl-8 pr-3 text-xs text-[#111827] outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#0B0F1A] dark:text-white" />
              </label>
              {renderColumnsControl()}
              <button type="button" onClick={handleReset} title="Reset filters" aria-label="Reset filters" className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-rose-500/35 bg-rose-500/10 text-rose-500"><RotateCcw className="h-3.5 w-3.5" /></button>
            </div>
            <div className="mt-2 flex min-w-0 items-center gap-2">
              {renderTextFilter(billFilter, setBillFilter, "Party Bill No", "flex-1")}
              {renderTextFilter(challanFilter, setChallanFilter, "Party Challan No", "flex-1")}
              {renderInvoiceTypeFilter("flex-1")}
              {renderStatusFilter("flex-1")}
              {renderDateFilter("min-w-[145px] flex-1")}
            </div>
          </div>

          <div className="hidden 2xl:flex min-w-0 items-center gap-1.5">
            <span aria-hidden="true" className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]"><Filter className="h-4 w-4" /></span>
            {renderTextFilter(skuFilter, setSkuFilter, "Product SKU", "flex-1")}
            {renderTextFilter(lotFilter, setLotFilter, "Lot No", "flex-1")}
            {renderTextFilter(partyFilter, setPartyFilter, "Party", "flex-1")}
            {renderTextFilter(billFilter, setBillFilter, "Party Bill No", "flex-1")}
            {renderTextFilter(challanFilter, setChallanFilter, "Party Challan No", "flex-1")}
            {renderInvoiceTypeFilter("flex-1")}
            {renderStatusFilter("flex-1")}
            {renderDateFilter("flex-1")}
            <label className="relative min-w-0 flex-1">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF]" />
              <input value={globalSearch} onChange={(event) => { setGlobalSearch(event.target.value); setPage(1); }} placeholder="Global search..." className="h-10 w-full rounded-full border border-[#E7E0D2] bg-[#FAF8F3] pl-8 pr-3 text-xs text-[#111827] outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#0B0F1A] dark:text-white" />
            </label>
            {renderColumnsControl()}
            <button type="button" onClick={handleReset} aria-label="Reset filters" title="Reset filters" className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-rose-500/35 bg-rose-500/10 text-rose-500"><RotateCcw className="h-3.5 w-3.5" /></button>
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
                  {visibleCols.lotSku && (
                    <th className="px-3 py-3 text-left font-bold">
                      Lot No. &amp; Product SKU.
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
                  <th className="px-3 py-3 text-center font-bold w-16">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06]">
                {loading ? (
                  <tr>
                    <td
                      colSpan={14}
                      className="px-4 py-16 text-center text-[#6B7280] dark:text-[#9CA3AF]"
                    >
                      Loading Job Work Invoices...
                    </td>
                  </tr>
                ) : paged.length === 0 ? (
                  <tr>
                    <td colSpan={14} className="px-4 py-16 text-center">
                      <div className="flex flex-col items-center justify-center gap-2.5">
                        <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/35 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center">
                          <FileText className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF]">
                          No data available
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
                        {visibleCols.lotSku && (
                          <td className="px-3 py-2.5">
                            {(rec.items || []).length > 0 ? (
                              <ul className="space-y-0.5">
                                {(rec.items || []).map((it, i) => (
                                  <li key={`${it.id}-${i}`}>
                                    <span className="font-medium text-[#111827] dark:text-white">
                                      {it.productSku}
                                    </span>{" "}
                                    {it.lotNo && (
                                      <span className="text-[10px] text-[#6B7280] dark:text-[#9CA3AF]">
                                        ({it.lotNo})
                                      </span>
                                    )}
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              "-"
                            )}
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
                            {challans.length > 0 ? challans.join(", ") : "-"}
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
                  {visibleCols.lotSku && <td />}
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
                      {fmtQty(totals.qty)}
                    </td>
                  )}
                  {visibleCols.netAmount && (
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      <span className="text-[10px] text-[#6B7280] dark:text-[#9CA3AF] font-semibold mr-1">
                        Sum.
                      </span>
                      {fmtQty(totals.net)}
                    </td>
                  )}
                  {visibleCols.paid && (
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      <span className="text-[10px] text-[#6B7280] dark:text-[#9CA3AF] font-semibold mr-1">
                        Sum.
                      </span>
                      {fmtQty(totals.paid)}
                    </td>
                  )}
                  {visibleCols.pending && <td />}
                  {visibleCols.paymentStatus && <td />}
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
                  `/dashboard/production/out-side/job-work/invoice/view/${activeMenuRecord.id}`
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
                  `/dashboard/production/out-side/job-work/invoice/create?id=${activeMenuRecord.id}`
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
        title="Delete Job Work Invoice"
        itemLabel={deleteTarget?.invoiceNo}
        loading={deleting}
      />
    </DashboardLayout>
  );
}
