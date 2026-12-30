"use client";

import React, {
  type MouseEvent as ReactMouseEvent,
  useEffect,
  useMemo,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  Check,
  ClipboardList,
  Columns3,
  Eye,
  Filter,
  FilterX,
  MoreVertical,
  Pencil,
  Plus,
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
  outSideJobWorkChallanService,
  type OutSideJobWorkChallanRecord,
} from "./services/outSideJobWorkChallan.service";

const panel =
  "rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm";

type ColKey =
  | "challanNo"
  | "lotSku"
  | "date"
  | "party"
  | "contactNo"
  | "partyChallanNo"
  | "totalQty"
  | "preparedBy"
  | "status";

const COL_LABELS: Record<ColKey, string> = {
  challanNo: "Challan No.",
  lotSku: "Lot No. & Product SKU.",
  date: "Date.",
  party: "Party.",
  contactNo: "Contact No.",
  partyChallanNo: "Party Challan No.",
  totalQty: "Total Qty.",
  preparedBy: "Prepared By.",
  status: "Status.",
};

const ALL_COLUMNS: ColKey[] = [
  "challanNo",
  "lotSku",
  "date",
  "party",
  "contactNo",
  "partyChallanNo",
  "totalQty",
  "preparedBy",
  "status",
];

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

function fmtNum(n: number | undefined | null): string {
  return Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function statusPill(status: string): string {
  const s = (status || "").toLowerCase();
  if (s === "completed" || s === "invoiced" || s === "billed") {
    return "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30";
  }
  return "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30";
}

export default function OutSideJobWorkChallanView() {
  const router = useRouter();
  const [records, setRecords] = useState<OutSideJobWorkChallanRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [skuFilter, setSkuFilter] = useState("");
  const [lotFilter, setLotFilter] = useState("");
  const [partyFilter, setPartyFilter] = useState("");
  const [partyChallanFilter, setPartyChallanFilter] = useState("");
  const [dateFrom, setDateFrom] = useState<Date | undefined>(undefined);
  const [dateTo, setDateTo] = useState<Date | undefined>(undefined);
  const [globalSearch, setGlobalSearch] = useState("");

  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [visibleCols, setVisibleCols] = useState<Record<ColKey, boolean>>({
    challanNo: true,
    lotSku: true,
    date: true,
    party: true,
    contactNo: true,
    partyChallanNo: true,
    totalQty: true,
    preparedBy: true,
    status: true,
  });

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const [menuState, setMenuState] = useState<{
    id: string;
    top: number;
    left: number;
  } | null>(null);
  const [deleteTarget, setDeleteTarget] =
    useState<OutSideJobWorkChallanRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await outSideJobWorkChallanService.getAll();
        if (!active) return;
        setRecords(Array.isArray(res.challans) ? res.challans : []);
      } catch (err) {
        if (active) {
          toast.error(
            err instanceof Error
              ? err.message
              : "Failed to load Job Work Challans"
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
    window.addEventListener("click", close);
    window.addEventListener("scroll", close, true);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [menuState]);

  const filtered = useMemo(() => {
    const sQ = skuFilter.trim().toLowerCase();
    const lQ = lotFilter.trim().toLowerCase();
    const pQ = partyFilter.trim().toLowerCase();
    const pcQ = partyChallanFilter.trim().toLowerCase();
    const gQ = globalSearch.trim().toLowerCase();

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
      const skus = (rec.items || [])
        .map((i) => i.productSku)
        .filter(Boolean);
      const lots = (rec.items || []).map((i) => i.lotNo).filter(Boolean);

      if (sQ && !skus.some((s) => s.toLowerCase().includes(sQ))) return false;
      if (lQ && !lots.some((l) => l.toLowerCase().includes(lQ))) return false;
      if (pQ && !(rec.partyName || "").toLowerCase().includes(pQ))
        return false;
      if (pcQ && !(rec.partyChallanNo || "").toLowerCase().includes(pcQ))
        return false;
      if (dFrom !== null || dTo !== null) {
        const ms = parseDateMs(rec.challanDate);
        if (ms === null) return false;
        if (dFrom !== null && ms < dFrom) return false;
        if (dTo !== null && ms > dTo) return false;
      }
      if (gQ) {
        const hay = [
          rec.challanNo,
          rec.partyName,
          rec.partyMobile,
          rec.partyChallanNo,
          rec.preparedBy,
          rec.status,
          ...skus,
          ...lots,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(gQ)) return false;
      }
      return true;
    });
  }, [
    records,
    skuFilter,
    lotFilter,
    partyFilter,
    partyChallanFilter,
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
    () => filtered.reduce((acc, r) => acc + Number(r.totalQty || 0), 0),
    [filtered]
  );

  const hasActiveFilters = Boolean(
    skuFilter.trim() ||
      lotFilter.trim() ||
      partyFilter.trim() ||
      partyChallanFilter.trim() ||
      dateFrom ||
      dateTo ||
      globalSearch.trim()
  );

  const handleReset = () => {
    setSkuFilter("");
    setLotFilter("");
    setPartyFilter("");
    setPartyChallanFilter("");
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
      {columnsOpen && <div className="absolute right-0 z-50 mt-1.5 w-52 rounded-2xl border border-[#E7E0D2] bg-white p-2 shadow-xl dark:border-white/[0.12] dark:bg-[#131B2E]">{ALL_COLUMNS.map((col) => <button key={col} type="button" onClick={() => setVisibleCols((prev) => ({ ...prev, [col]: !prev[col] }))} className="flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-xs text-[#111827] hover:bg-[#FAF8F3] dark:text-white dark:hover:bg-white/[0.06]"><span>{COL_LABELS[col]}</span>{visibleCols[col] && <Check className="h-3.5 w-3.5 text-[#B88728] dark:text-[#E8C16D]" />}</button>)}</div>}
    </div>
  );

  const allOnPageSelected =
    paged.length > 0 && paged.every((r) => Boolean(selectedIds[r.id]));

  const toggleSelectAll = () => {
    if (allOnPageSelected) {
      setSelectedIds((prev) => {
        const next = { ...prev };
        paged.forEach((r) => {
          delete next[r.id];
        });
        return next;
      });
    } else {
      setSelectedIds((prev) => {
        const next = { ...prev };
        paged.forEach((r) => {
          next[r.id] = true;
        });
        return next;
      });
    }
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
      await outSideJobWorkChallanService.remove(deleteTarget.id);
      setRecords((prev) => prev.filter((r) => r.id !== deleteTarget.id));
      toast.success(`Deleted ${deleteTarget.challanNo}`);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Failed to delete Job Work Challan"
      );
    } finally {
      setDeleting(false);
    }
  };

  const activeMenuRecord = menuState
    ? records.find((r) => r.id === menuState.id) || null
    : null;

  return (
    <DashboardLayout title="Challan [ Job Work ]">
      <div className="flex h-[calc(100dvh-140px)] min-h-0 flex-col gap-3 overflow-hidden">
        {/* Header */}
        <div
          className={`${panel} shrink-0 px-5 py-4 flex flex-wrap items-center justify-between gap-3`}
        >
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center shrink-0">
              <ClipboardList className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-[#111827] dark:text-white">
                Challan [ Job Work ]
              </h1>
              <p className="text-xs sm:text-sm text-[#6B7280] dark:text-[#9CA3AF]">
                Manage job work challans
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              router.push(
                "/dashboard/production/out-side/job-work/challan/create"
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
              <button type="button" onClick={handleReset} aria-label="Reset filters" title="Reset filters" className="order-4 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-rose-500/30 bg-rose-500/10 text-rose-500"><RotateCcw className="h-3.5 w-3.5" /></button>
            </div>
            {filtersOpen && <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-2">
              {renderTextFilter(skuFilter, setSkuFilter, "Product SKU", "")}
              {renderTextFilter(lotFilter, setLotFilter, "Lot No", "")}
              {renderTextFilter(partyFilter, setPartyFilter, "Party", "")}
              {renderTextFilter(partyChallanFilter, setPartyChallanFilter, "Party Challan No", "")}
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
              {renderTextFilter(partyChallanFilter, setPartyChallanFilter, "Party Challan No", "flex-1")}
            </div>
            <div className="mt-2 flex min-w-0 items-center gap-2">
              {renderDateFilter("min-w-[160px] flex-1")}
              <label className="relative min-w-[150px] flex-[1.2]">
                <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF]" />
                <input value={globalSearch} onChange={(event) => { setGlobalSearch(event.target.value); setPage(1); }} placeholder="Global search..." className="h-10 w-full rounded-full border border-[#E7E0D2] bg-[#FAF8F3] pl-8 pr-3 text-xs text-[#111827] outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#0B0F1A] dark:text-white" />
              </label>
              {renderColumnsControl()}
              <button type="button" onClick={handleReset} title="Reset filters" aria-label="Reset filters" className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-rose-500/30 bg-rose-500/10 text-rose-500"><RotateCcw className="h-3.5 w-3.5" /></button>
            </div>
          </div>

          <div className="hidden 2xl:flex min-w-0 items-center gap-2">
            <span aria-hidden="true" className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]"><Filter className="h-4 w-4" /></span>
            {renderTextFilter(skuFilter, setSkuFilter, "Product SKU", "flex-1")}
            {renderTextFilter(lotFilter, setLotFilter, "Lot No", "flex-1")}
            {renderTextFilter(partyFilter, setPartyFilter, "Party", "flex-1")}
            {renderTextFilter(partyChallanFilter, setPartyChallanFilter, "Party Challan No", "flex-1")}
            {renderDateFilter("flex-1")}
            <label className="relative min-w-0 flex-1">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF]" />
              <input value={globalSearch} onChange={(event) => { setGlobalSearch(event.target.value); setPage(1); }} placeholder="Global search..." className="h-10 w-full rounded-full border border-[#E7E0D2] bg-[#FAF8F3] pl-8 pr-3 text-xs text-[#111827] outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#0B0F1A] dark:text-white" />
            </label>
            {renderColumnsControl()}
            <button type="button" onClick={handleReset} aria-label="Reset filters" title="Reset filters" className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-rose-500/30 bg-rose-500/10 text-rose-500"><RotateCcw className="h-3.5 w-3.5" /></button>
          </div>
        </div>
        {/* Table */}
        <div className={`${panel} flex min-h-0 flex-1 flex-col overflow-hidden`}>
          <div className="min-h-0 flex-1 overflow-auto">
            <table className="w-full min-w-[1160px] text-sm border-collapse">
              <thead className="sticky top-0 z-10">
                <tr className="bg-[#FEFAEE] dark:bg-[#080B11] text-xs lg:text-sm uppercase tracking-wider font-bold text-[#6A4D1D] dark:text-[#E8C16D] border-b border-[#F5E6BE] dark:border-white/[0.08]">
                  <th className="px-3 py-3 text-left w-10">No.</th>
                  <th className="px-2 py-3 text-center w-9">
                    <input
                      type="checkbox"
                      checked={allOnPageSelected}
                      onChange={toggleSelectAll}
                      className="rounded border-[#D1D5DB] dark:border-white/20 cursor-pointer"
                    />
                  </th>
                  {visibleCols.challanNo && (
                    <th className="px-3 py-3 text-left">Challan No.</th>
                  )}
                  {visibleCols.lotSku && (
                    <th className="px-3 py-3 text-left">
                      Lot No. & Product SKU.
                    </th>
                  )}
                  {visibleCols.date && (
                    <th className="px-3 py-3 text-left">Date.</th>
                  )}
                  {visibleCols.party && (
                    <th className="px-3 py-3 text-left">Party.</th>
                  )}
                  {visibleCols.contactNo && (
                    <th className="px-3 py-3 text-left">Contact No.</th>
                  )}
                  {visibleCols.partyChallanNo && (
                    <th className="px-3 py-3 text-left">Party Challan No.</th>
                  )}
                  {visibleCols.totalQty && (
                    <th className="px-3 py-3 text-right">Total Qty.</th>
                  )}
                  {visibleCols.preparedBy && (
                    <th className="px-3 py-3 text-left">Prepared By.</th>
                  )}
                  {visibleCols.status && (
                    <th className="px-3 py-3 text-center">Status.</th>
                  )}
                  <th className="px-3 py-3 text-center w-12"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE9DC] dark:divide-white/[0.05]">
                {loading ? (
                  <tr>
                    <td
                      colSpan={12}
                      className="py-14 text-center text-xs text-[#6B7280] dark:text-[#9CA3AF]"
                    >
                      Loading job work challans...
                    </td>
                  </tr>
                ) : paged.length === 0 ? (
                  <tr>
                    <td colSpan={12} className="py-16 text-center">
                      <div className="flex flex-col items-center gap-2 text-[#6B7280] dark:text-[#9CA3AF]">
                        <ClipboardList className="w-8 h-8 opacity-40" />
                        <span className="text-xs font-medium">
                          No data available
                        </span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  paged.map((rec, idx) => {
                    const rowNo = (safePage - 1) * pageSize + idx + 1;
                    const firstItem = (rec.items || [])[0];
                    const extraCount = Math.max(0, (rec.items || []).length - 1);
                    return (
                      <tr
                        key={rec.id}
                        className="hover:bg-[#FAF8F3]/70 dark:hover:bg-white/[0.02] transition"
                      >
                        <td className="px-3 py-2.5 text-[#6B7280] dark:text-[#9CA3AF]">
                          {rowNo}
                        </td>
                        <td className="px-2 py-2.5 text-center">
                          <input
                            type="checkbox"
                            checked={Boolean(selectedIds[rec.id])}
                            onChange={() =>
                              setSelectedIds((prev) => ({
                                ...prev,
                                [rec.id]: !prev[rec.id],
                              }))
                            }
                            className="rounded border-[#D1D5DB] dark:border-white/20 cursor-pointer"
                          />
                        </td>
                        {visibleCols.challanNo && (
                          <td className="px-3 py-2.5 font-semibold text-[#111827] dark:text-white whitespace-nowrap">
                            {rec.challanNo}
                          </td>
                        )}
                        {visibleCols.lotSku && (
                          <td className="px-3 py-2.5 text-[#374151] dark:text-[#D1D5DB]">
                            {firstItem ? (
                              <div className="flex flex-col">
                                <span className="font-medium text-[#111827] dark:text-white">
                                  {firstItem.lotNo || "-"}
                                </span>
                                <span className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
                                  {firstItem.productSku || "-"}
                                  {extraCount > 0 ? ` (+${extraCount})` : ""}
                                </span>
                              </div>
                            ) : (
                              "-"
                            )}
                          </td>
                        )}
                        {visibleCols.date && (
                          <td className="px-3 py-2.5 text-[#4B5563] dark:text-[#D1D5DB] whitespace-nowrap">
                            {fmtDate(rec.challanDate)}
                          </td>
                        )}
                        {visibleCols.party && (
                          <td className="px-3 py-2.5 font-medium text-[#111827] dark:text-white">
                            {rec.partyName || "-"}
                          </td>
                        )}
                        {visibleCols.contactNo && (
                          <td className="px-3 py-2.5 text-[#4B5563] dark:text-[#D1D5DB] whitespace-nowrap">
                            {rec.partyMobile || "-"}
                          </td>
                        )}
                        {visibleCols.partyChallanNo && (
                          <td className="px-3 py-2.5 text-[#4B5563] dark:text-[#D1D5DB]">
                            {rec.partyChallanNo || "-"}
                          </td>
                        )}
                        {visibleCols.totalQty && (
                          <td className="px-3 py-2.5 text-right font-semibold text-[#111827] dark:text-white whitespace-nowrap">
                            {fmtNum(rec.totalQty)}
                          </td>
                        )}
                        {visibleCols.preparedBy && (
                          <td className="px-3 py-2.5 text-[#4B5563] dark:text-[#D1D5DB]">
                            {rec.preparedBy || "-"}
                          </td>
                        )}
                        {visibleCols.status && (
                          <td className="px-3 py-2.5 text-center">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${statusPill(
                                rec.status
                              )}`}
                            >
                              {rec.status || "Pending"}
                            </span>
                          </td>
                        )}
                        <td className="px-3 py-2.5 text-center">
                          <button
                            type="button"
                            onClick={(e) => handleOpenMenu(e, rec.id)}
                            className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-[#6B7280] dark:text-[#9CA3AF] cursor-pointer"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              <tfoot className="sticky bottom-0 z-10">
                <tr className="bg-[#FAF7F0] dark:bg-[#080B11] border-t border-[#E7E0D2] dark:border-white/[0.08] text-xs font-bold text-[#111827] dark:text-white">
                  <td colSpan={2} className="px-3 py-2.5">
                    Total. {filtered.length}
                  </td>
                  {visibleCols.challanNo && <td className="px-3 py-2.5"></td>}
                  {visibleCols.lotSku && <td className="px-3 py-2.5"></td>}
                  {visibleCols.date && <td className="px-3 py-2.5"></td>}
                  {visibleCols.party && <td className="px-3 py-2.5"></td>}
                  {visibleCols.contactNo && <td className="px-3 py-2.5"></td>}
                  {visibleCols.partyChallanNo && (
                    <td className="px-3 py-2.5"></td>
                  )}
                  {visibleCols.totalQty && (
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      Sum. {fmtNum(totalQtySum)}
                    </td>
                  )}
                  {visibleCols.preparedBy && <td className="px-3 py-2.5"></td>}
                  {visibleCols.status && <td className="px-3 py-2.5"></td>}
                  <td className="px-3 py-2.5"></td>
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

      {/* Action Menu Portal */}
      {menuState &&
        activeMenuRecord &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            style={{ top: menuState.top, left: menuState.left }}
            onClick={(e) => e.stopPropagation()}
            className="fixed z-50 w-40 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#131B2E] shadow-2xl p-1.5 space-y-0.5"
          >
            <button
              type="button"
              onClick={() => {
                setMenuState(null);
                router.push(
                  `/dashboard/production/out-side/job-work/challan/view/${activeMenuRecord.id}`
                );
              }}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-[#111827] dark:text-white hover:bg-[#FAF8F3] dark:hover:bg-white/[0.06] cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
              <span>View</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuState(null);
                router.push(
                  `/dashboard/production/out-side/job-work/challan/create?id=${encodeURIComponent(
                    activeMenuRecord.id
                  )}`
                );
              }}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-[#111827] dark:text-white hover:bg-[#FAF8F3] dark:hover:bg-white/[0.06] cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5 text-sky-500" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuState(null);
                setDeleteTarget(activeMenuRecord);
              }}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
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
        onConfirm={() => void confirmDelete()}
        title="Delete Job Work Challan"
        description={`Are you sure you want to delete ${
          deleteTarget?.challanNo || "this challan"
        }?`}
        loading={deleting}
      />
    </DashboardLayout>
  );
}
