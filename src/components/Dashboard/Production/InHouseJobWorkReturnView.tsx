"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import type { MouseEvent as ReactMouseEvent } from "react";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import {
  Calculator,
  Check,
  ChevronDown,
  ChevronRight,
  Columns3,
  Ellipsis,
  Eye,
  Filter,
  PackageX,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import DateRangePicker from "@/components/ui/DateRangePicker";
import DeleteConfirmModal from "@/components/ui/DeleteConfirmModal";
import Pagination from "@/components/ui/Pagination";
import {
  inHouseJobWorkReturnService,
  type InHouseJobWorkReturnRecord,
} from "./services/inHouseJobWorkReturn.service";

const panel =
  "rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm";

const ALL_COLUMNS = [
  "returnNo",
  "orderSku",
  "date",
  "party",
  "items",
  "returnQty",
  "shortQty",
  "preparedBy",
] as const;
type ColumnKey = (typeof ALL_COLUMNS)[number];

const COLUMN_LABELS: Record<ColumnKey, string> = {
  returnNo: "IHJWR No.",
  orderSku: "Order No. & Design SKU.",
  date: "Date.",
  party: "Party.",
  items: "No. of Items.",
  returnQty: "Return Qty.",
  shortQty: "Short Qty.",
  preparedBy: "PreparedBy.",
};

type AggColKey = "date" | "items" | "returnQty" | "shortQty";
type AggFnKey = "sum" | "avg" | "min" | "max" | "count" | "unique" | "median";

const AGG_COLUMNS: Array<{ key: AggColKey; label: string; numeric: boolean }> = [
  { key: "date", label: "Date", numeric: false },
  { key: "items", label: "ItemCount", numeric: true },
  { key: "returnQty", label: "ReceiveQty", numeric: true },
  { key: "shortQty", label: "ShortQty", numeric: true },
];

const AGG_FUNCTIONS: Array<{
  key: AggFnKey;
  label: string;
  shortLabel: string;
  desc: string;
  numericOnly?: boolean;
}> = [
  { key: "sum", label: "Sum", shortLabel: "Sum.", desc: "Total of all values", numericOnly: true },
  { key: "avg", label: "Average", shortLabel: "Avg.", desc: "Mean value", numericOnly: true },
  { key: "min", label: "Minimum", shortLabel: "Min.", desc: "Smallest value" },
  { key: "max", label: "Maximum", shortLabel: "Max.", desc: "Largest value" },
  { key: "count", label: "Count", shortLabel: "Count.", desc: "Number of rows" },
  { key: "unique", label: "Unique", shortLabel: "Unique.", desc: "Count of distinct values" },
  { key: "median", label: "Median", shortLabel: "Median.", desc: "Middle value", numericOnly: true },
];

function computeNumericAgg(values: number[], fn: AggFnKey): number {
  if (fn === "count") return values.length;
  if (fn === "unique") return new Set(values).size;
  if (values.length === 0) return 0;
  if (fn === "sum") return values.reduce((s, v) => s + v, 0);
  if (fn === "avg") return values.reduce((s, v) => s + v, 0) / values.length;
  if (fn === "min") return Math.min(...values);
  if (fn === "max") return Math.max(...values);
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function computeDateAgg(dates: string[], fn: AggFnKey): string {
  const valid = dates.filter((d) => d && d !== "-");
  if (fn === "count") return String(valid.length);
  if (fn === "unique") return String(new Set(valid).size);
  if (valid.length === 0) return "-";
  const sorted = [...valid].sort((a, b) => {
    const [ad, am, ay] = a.split("-").map(Number);
    const [bd, bm, by] = b.split("-").map(Number);
    return new Date(ay, am - 1, ad).getTime() - new Date(by, bm - 1, bd).getTime();
  });
  return fn === "min" ? sorted[0] : sorted[sorted.length - 1];
}

function fmtDate(val?: string | null): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "-";
  return `${String(d.getDate()).padStart(2, "0")}-${String(d.getMonth() + 1).padStart(
    2,
    "0"
  )}-${d.getFullYear()}`;
}

function fmtQty(n: number | undefined | null): string {
  return Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function InHouseJobWorkReturnView() {
  const router = useRouter();
  const [records, setRecords] = useState<InHouseJobWorkReturnRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [skuFilter, setSkuFilter] = useState("");
  const [orderFilter, setOrderFilter] = useState("");
  const [partyFilter, setPartyFilter] = useState("");
  const [dateRange, setDateRange] = useState<{ start: Date | null; end: Date | null }>({
    start: null,
    end: null,
  });
  const [search, setSearch] = useState("");
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [aggOpen, setAggOpen] = useState(false);
  const [hoveredAggCol, setHoveredAggCol] = useState<AggColKey | null>(null);
  const [aggConfig, setAggConfig] = useState<Record<AggColKey, AggFnKey | null>>({
    date: null,
    items: "sum",
    returnQty: "sum",
    shortQty: "sum",
  });
  const [visible, setVisible] = useState<Record<ColumnKey, boolean>>({
    returnNo: true,
    orderSku: true,
    date: true,
    party: true,
    items: true,
    returnQty: true,
    shortQty: true,
    preparedBy: true,
  });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [openActionId, setOpenActionId] = useState<string | null>(null);
  const [actionMenuPos, setActionMenuPos] = useState({ top: 0, left: 0 });
  const [viewRecord, setViewRecord] = useState<InHouseJobWorkReturnRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<InHouseJobWorkReturnRecord | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await inHouseJobWorkReturnService.getAll();
      setRecords(Array.isArray(data.records) ? data.records : []);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to load Job Work Return records."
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
        !event.target.closest("[data-ihjwr-actions]")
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
    const sf = skuFilter.trim().toLowerCase();
    const of = orderFilter.trim().toLowerCase();
    const pf = partyFilter.trim().toLowerCase();
    const startMs = dateRange.start
      ? new Date(dateRange.start).setHours(0, 0, 0, 0)
      : null;
    const endMs = dateRange.end
      ? new Date(dateRange.end).setHours(23, 59, 59, 999)
      : null;

    return records.filter((r) => {
      if (sf && !String(r.designSku || "").toLowerCase().includes(sf)) return false;
      if (of && !String(r.orderNo || "").toLowerCase().includes(of)) return false;
      if (pf && !String(r.partyName || "").toLowerCase().includes(pf)) return false;
      if (startMs !== null || endMs !== null) {
        const ms = new Date(r.returnDate).getTime();
        if (Number.isNaN(ms)) return false;
        if (startMs !== null && ms < startMs) return false;
        if (endMs !== null && ms > endMs) return false;
      }
      if (q) {
        const hay = [
          r.returnNo,
          r.orderNo,
          r.designSku,
          r.partyName,
          r.preparedBy,
          r.checkedBy,
          r.remarks,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [records, skuFilter, orderFilter, partyFilter, dateRange, search]);

  useEffect(() => {
    if (!aggOpen && !columnsOpen) return;
    const onOutside = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return;
      if (aggOpen && !event.target.closest("[data-ihjwr-agg]")) {
        setAggOpen(false);
        setHoveredAggCol(null);
      }
      if (columnsOpen && !event.target.closest("[data-ihjwr-cols]")) {
        setColumnsOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, [aggOpen, columnsOpen]);

  const aggResults = useMemo(() => {
    const itemsArr = filtered.map((r) => Number(r.totalItems || 0));
    const returnArr = filtered.map((r) => Number(r.totalReturnQty || 0));
    const shortArr = filtered.map((r) => Number(r.totalShortQty || 0));
    const dateArr = filtered.map((r) => fmtDate(r.returnDate));
    const getShort = (fn: AggFnKey | null) =>
      AGG_FUNCTIONS.find((f) => f.key === fn)?.shortLabel || "";

    return {
      date: aggConfig.date
        ? { label: getShort(aggConfig.date), value: computeDateAgg(dateArr, aggConfig.date) }
        : null,
      items: aggConfig.items
        ? {
            label: getShort(aggConfig.items),
            value: fmtQty(computeNumericAgg(itemsArr, aggConfig.items)),
          }
        : null,
      returnQty: aggConfig.returnQty
        ? {
            label: getShort(aggConfig.returnQty),
            value: fmtQty(computeNumericAgg(returnArr, aggConfig.returnQty)),
          }
        : null,
      shortQty: aggConfig.shortQty
        ? {
            label: getShort(aggConfig.shortQty),
            value: fmtQty(computeNumericAgg(shortArr, aggConfig.shortQty)),
          }
        : null,
    };
  }, [filtered, aggConfig]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = useMemo(
    () => filtered.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filtered, safePage, pageSize]
  );

  const handleReset = () => {
    setSkuFilter("");
    setOrderFilter("");
    setPartyFilter("");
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

  const handleDelete = (id: string) => {
    setOpenActionId(null);
    const target = records.find((r) => r.id === id) || null;
    setDeleteTarget(target);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeletingId(deleteTarget.id);
    try {
      await inHouseJobWorkReturnService.remove(deleteTarget.id);
      toast.success("Job Work Return deleted.");
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete record.");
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
    <DashboardLayout title="Return [ Job Work - In House ]" fitViewport>
      <div className="h-full min-h-0 flex flex-col gap-3 overflow-hidden">
        {/* Header */}
        <div
          className={`${panel} shrink-0 px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3`}
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center shrink-0">
              <PackageX className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-tight">
                Return [ Job Work - In House ]
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Manage job work return records.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              router.push("/dashboard/production/in-house/job-work/return/create")
            }
            className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-xl bg-[#F4D37C] dark:bg-[#F5C451] hover:bg-[#e9c461] dark:hover:bg-[#e0b040] text-[#111827] dark:text-[#080B11] text-xs font-semibold shadow-sm transition cursor-pointer self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            Create
          </button>
        </div>

        {/* Main Panel */}
        <section className={`${panel} min-w-0 shrink-0`}>
          {/* Filter Bar */}
          <div className="px-3 sm:px-4 py-3 flex flex-col gap-2.5 xl:flex-row xl:items-center xl:justify-between xl:gap-2">
            <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:flex-1 lg:min-w-0">
              <div className="relative w-full lg:w-36 lg:shrink-0 xl:order-2 xl:ml-auto xl:w-36 2xl:w-44">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Global search.."
                  className="h-10 pl-8 pr-3 w-full rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F4D37C]/40"
                />
              </div>

              <div
                className={`${
                  filtersOpen ? "flex flex-col" : "hidden"
                } gap-2 sm:grid sm:grid-cols-2 lg:flex lg:flex-row lg:flex-1 lg:min-w-0 lg:items-center lg:gap-2 xl:order-1`}
              >
                <span className="hidden xl:flex shrink-0 w-10 h-10 rounded-full border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] items-center justify-center">
                  <Filter className="w-4 h-4" />
                </span>

                <div className="relative w-full lg:flex-1 lg:min-w-0 xl:min-w-[90px] 2xl:flex-none 2xl:w-36">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={skuFilter}
                    onChange={(e) => {
                      setSkuFilter(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Design SKU"
                    className="h-10 pl-8 pr-3 w-full rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F4D37C]/40"
                  />
                </div>

                <div className="relative w-full lg:flex-1 lg:min-w-0 xl:min-w-[90px] 2xl:flex-none 2xl:w-36">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={orderFilter}
                    onChange={(e) => {
                      setOrderFilter(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Order No"
                    className="h-10 pl-8 pr-3 w-full rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F4D37C]/40"
                  />
                </div>

                <div className="relative w-full lg:flex-1 lg:min-w-0 xl:min-w-[90px] 2xl:flex-none 2xl:w-36">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={partyFilter}
                    onChange={(e) => {
                      setPartyFilter(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Party"
                    className="h-10 pl-8 pr-3 w-full rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F4D37C]/40"
                  />
                </div>

                <div className="w-full lg:flex-[1.2] lg:min-w-0 xl:min-w-[125px] 2xl:flex-none 2xl:w-44">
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
                    triggerClassName="h-10 sm:h-10 w-full sm:w-full sm:min-w-0 rounded-full px-3.5 py-0 text-xs border-[#E7E0D2] bg-[#FAF8F3] dark:border-white/[0.1] dark:bg-[#0B0F1A]"
                  />
                </div>
              </div>
            </div>

            <div className="flex w-full items-center justify-end gap-2 xl:w-auto xl:shrink-0">
              <button
                type="button"
                onClick={() => setFiltersOpen((o) => !o)}
                className={`inline-flex xl:hidden flex-1 sm:flex-none items-center justify-center gap-1.5 h-10 px-4 rounded-full border text-xs font-medium transition cursor-pointer ${
                  filtersOpen
                    ? "border-[#E8C16D]/60 bg-[#FFF3D6] text-[#B88728] dark:bg-[#262014] dark:text-[#F4D37C]"
                    : "border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] hover:bg-[#FFF3D6] dark:hover:bg-[#262014]"
                }`}
              >
                <Filter className="w-3.5 h-3.5" />
                <span>Filters</span>
              </button>

              {/* Aggregations Dropdown */}
              <div className="relative shrink-0" data-ihjwr-agg>
                <button
                  type="button"
                  aria-label="Aggregations"
                  onClick={() => {
                    setAggOpen((o) => !o);
                    setColumnsOpen(false);
                    setHoveredAggCol(null);
                  }}
                  className="h-10 px-3 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 hover:bg-[#FFF3D6] dark:hover:bg-[#262014] transition cursor-pointer"
                >
                  <Calculator className="w-3.5 h-3.5 text-[#B8860B] dark:text-[#F4D37C]" />
                  <span className="hidden sm:inline">Aggregations</span>
                  <ChevronDown className="hidden sm:inline w-3.5 h-3.5 text-slate-400" />
                </button>

                {aggOpen && (
                  <div className="absolute right-0 mt-2 w-60 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#11151E] shadow-2xl p-2 z-40">
                    <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-[#E7E0D2] dark:border-white/[0.08] mb-1">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        Column Aggregations
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setAggConfig({
                            date: null,
                            items: null,
                            returnQty: null,
                            shortQty: null,
                          })
                        }
                        className="text-[11px] font-semibold text-[#8C6D1F] dark:text-[#F4D37C] hover:underline cursor-pointer"
                      >
                        Clear All
                      </button>
                    </div>

                    <div className="space-y-0.5">
                      {AGG_COLUMNS.map((col) => {
                        const activeFn = aggConfig[col.key];
                        const isOpenSub = hoveredAggCol === col.key;
                        return (
                          <div
                            key={col.key}
                            className="relative"
                            onMouseEnter={() => setHoveredAggCol(col.key)}
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setAggConfig((prev) => ({
                                  ...prev,
                                  [col.key]: prev[col.key]
                                    ? null
                                    : col.numeric
                                      ? "sum"
                                      : "count",
                                }))
                              }
                              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs transition cursor-pointer ${
                                isOpenSub
                                  ? "bg-slate-100 dark:bg-white/[0.07]"
                                  : "hover:bg-slate-100 dark:hover:bg-white/[0.05]"
                              }`}
                            >
                              <span className="flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-100">
                                <span
                                  className={`w-4 h-4 rounded border flex items-center justify-center ${
                                    activeFn
                                      ? "bg-[#F4D37C] border-[#F4D37C] text-[#111827]"
                                      : "border-slate-300 dark:border-white/[0.2]"
                                  }`}
                                >
                                  {activeFn && <Check className="w-3 h-3 stroke-[3]" />}
                                </span>
                                {col.label}
                              </span>
                              <span className="flex items-center gap-1.5 text-slate-400">
                                {activeFn && (
                                  <span className="w-1.5 h-1.5 rounded-full bg-slate-900 dark:bg-white" />
                                )}
                                <ChevronRight className="w-3.5 h-3.5" />
                              </span>
                            </button>

                            {isOpenSub && (
                              <div className="absolute right-full top-0 mr-1.5 w-52 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#11151E] shadow-2xl p-2 z-50">
                                <div className="px-2.5 py-1 text-[11px] font-semibold text-slate-400 border-b border-[#E7E0D2] dark:border-white/[0.08] mb-1">
                                  Select Functions
                                </div>
                                {AGG_FUNCTIONS.filter(
                                  (fn) => col.numeric || !fn.numericOnly
                                ).map((fn) => {
                                  const selected = activeFn === fn.key;
                                  return (
                                    <button
                                      key={fn.key}
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setAggConfig((prev) => ({
                                          ...prev,
                                          [col.key]: fn.key,
                                        }));
                                      }}
                                      className="w-full flex items-start gap-2 px-2.5 py-1.5 rounded-xl text-left hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
                                    >
                                      <span className="w-3.5 pt-0.5 shrink-0">
                                        {selected && (
                                          <Check className="w-3.5 h-3.5 text-[#8C6D1F] dark:text-[#F4D37C]" />
                                        )}
                                      </span>
                                      <span className="flex flex-col">
                                        <span className="text-xs font-semibold text-slate-900 dark:text-white leading-tight">
                                          {fn.label}
                                        </span>
                                        <span className="text-[10px] text-slate-500 dark:text-slate-400">
                                          {fn.desc}
                                        </span>
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="relative shrink-0" data-ihjwr-cols>
                <button
                  type="button"
                  aria-label="Columns"
                  onClick={() => {
                    setColumnsOpen((o) => !o);
                    setAggOpen(false);
                    setHoveredAggCol(null);
                  }}
                  className="h-10 px-3 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 hover:bg-[#FFF3D6] dark:hover:bg-[#262014] transition cursor-pointer"
                >
                  <Columns3 className="w-3.5 h-3.5 text-[#B8860B] dark:text-[#F4D37C]" />
                  <span className="hidden sm:inline">Columns</span>
                </button>
                {columnsOpen && (
                  <div className="absolute right-0 mt-2 w-52 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#111827] shadow-xl p-2 z-30">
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
                          <Check className="w-3.5 h-3.5 text-[#B8860B] dark:text-[#F4D37C]" />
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
                className="shrink-0 w-10 h-10 rounded-full border border-rose-500/40 bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 flex items-center justify-center transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

        </section>

        <section className={`${panel} min-h-0 min-w-0 flex flex-1 flex-col overflow-hidden`}>
          {/* Table */}
          <div className="min-h-0 flex-1 overflow-auto">
            <table className="w-full min-w-[980px] text-xs border-collapse">
              <thead>
                <tr className="bg-[#FAF7F0] dark:bg-[#080B11] border-b border-[#E7E0D2] dark:border-white/[0.08] text-sm font-bold uppercase tracking-wider text-[#B88728] dark:text-[#E8C16D] whitespace-nowrap">
                  <th className="py-3 px-3 text-left w-12">No.</th>
                  {visible.returnNo && <th className="py-3 px-3 text-left">IHJWR No.</th>}
                  {visible.orderSku && (
                    <th className="py-3 px-3 text-left">Order No. &amp; Design SKU.</th>
                  )}
                  {visible.date && <th className="py-3 px-3 text-left">Date.</th>}
                  {visible.party && <th className="py-3 px-3 text-left">Party.</th>}
                  {visible.items && (
                    <th className="py-3 px-3 text-right">No. of Items.</th>
                  )}
                  {visible.returnQty && (
                    <th className="py-3 px-3 text-right">Return Qty.</th>
                  )}
                  {visible.shortQty && (
                    <th className="py-3 px-3 text-right">Short Qty.</th>
                  )}
                  {visible.preparedBy && (
                    <th className="py-3 px-3 text-left">PreparedBy.</th>
                  )}
                  <th className="py-3 px-3 text-center w-20">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEAE0] dark:divide-white/[0.05]">
                {loading ? (
                  <tr>
                    <td
                      colSpan={visibleCount}
                      className="py-16 text-center text-slate-500 dark:text-slate-400"
                    >
                      Loading records...
                    </td>
                  </tr>
                ) : paginated.length === 0 ? (
                  <tr>
                    <td colSpan={visibleCount} className="py-16 text-center">
                      <div className="flex flex-col items-center gap-2 text-slate-500 dark:text-slate-400">
                        <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center">
                          <PackageX className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-medium">
                          No Job Work Return records found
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
                      <td className="py-3 px-3 text-slate-500 dark:text-slate-400">
                        {(safePage - 1) * pageSize + idx + 1}
                      </td>
                      {visible.returnNo && (
                        <td className="py-3 px-3 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                          {row.returnNo}
                        </td>
                      )}
                      {visible.orderSku && (
                        <td className="py-3 px-3 text-slate-700 dark:text-slate-300">
                          <div className="flex flex-col gap-0.5">
                            {row.orderNo && (
                              <span className="inline-flex items-center gap-1.5">
                                <span className="w-1.5 h-1.5 rounded-full bg-[#F4D37C]" />
                                {row.orderNo}
                              </span>
                            )}
                            {row.designSku && (
                              <span className="text-[11px] text-slate-500 pl-3">
                                {row.designSku}
                              </span>
                            )}
                            {!row.orderNo && !row.designSku && "-"}
                          </div>
                        </td>
                      )}
                      {visible.date && (
                        <td className="py-3 px-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {fmtDate(row.returnDate)}
                        </td>
                      )}
                      {visible.party && (
                        <td className="py-3 px-3 font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                          {row.partyName || "-"}
                        </td>
                      )}
                      {visible.items && (
                        <td className="py-3 px-3 text-right font-semibold tabular-nums">
                          {Number(row.totalItems || 0)}
                        </td>
                      )}
                      {visible.returnQty && (
                        <td className="py-3 px-3 text-right font-bold text-slate-900 dark:text-[#F4D37C] tabular-nums">
                          {Number(row.totalReturnQty || 0).toLocaleString("en-IN")}
                        </td>
                      )}
                      {visible.shortQty && (
                        <td className="py-3 px-3 text-right font-semibold text-rose-500 tabular-nums">
                          {Number(row.totalShortQty || 0)}
                        </td>
                      )}
                      {visible.preparedBy && (
                        <td className="py-3 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {row.preparedBy || "-"}
                        </td>
                      )}
                      <td className="py-3 px-3 text-center">
                        <button
                          type="button"
                          data-ihjwr-actions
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
              <tfoot>
                <tr className="bg-[#FAF8F3] dark:bg-[#0B0F1A] border-t border-[#E7E0D2] dark:border-white/[0.08] font-bold text-slate-900 dark:text-white">
                  <td
                    colSpan={1 + (visible.returnNo ? 1 : 0) + (visible.orderSku ? 1 : 0)}
                    className="py-2.5 px-3"
                  >
                    Total. {filtered.length}
                  </td>
                  {visible.date && (
                    <td className="py-2.5 px-3 whitespace-nowrap text-xs">
                      {aggResults.date ? (
                        <>
                          <span className="text-[10px] font-semibold text-slate-500 mr-1.5">
                            {aggResults.date.label}
                          </span>
                          {aggResults.date.value}
                        </>
                      ) : null}
                    </td>
                  )}
                  {visible.party && <td />}
                  {visible.items && (
                    <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                      {aggResults.items ? (
                        <>
                          <span className="text-[10px] font-semibold text-slate-500 mr-1.5">
                            {aggResults.items.label}
                          </span>
                          {aggResults.items.value}
                        </>
                      ) : null}
                    </td>
                  )}
                  {visible.returnQty && (
                    <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                      {aggResults.returnQty ? (
                        <>
                          <span className="text-[10px] font-semibold text-slate-500 mr-1.5">
                            {aggResults.returnQty.label}
                          </span>
                          {aggResults.returnQty.value}
                        </>
                      ) : null}
                    </td>
                  )}
                  {visible.shortQty && (
                    <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                      {aggResults.shortQty ? (
                        <>
                          <span className="text-[10px] font-semibold text-slate-500 mr-1.5">
                            {aggResults.shortQty.label}
                          </span>
                          {aggResults.shortQty.value}
                        </>
                      ) : null}
                    </td>
                  )}
                  {visible.preparedBy && <td />}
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
        </section>
      </div>

      {/* Portal Action Menu */}
      {openActionId &&
        activeMenuRecord &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            data-ihjwr-actions
            style={{ top: actionMenuPos.top, left: actionMenuPos.left }}
            className="fixed z-[9999] w-[152px] rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#111827] shadow-2xl p-1.5"
          >
            <button
              type="button"
              onClick={() => {
                setViewRecord(activeMenuRecord);
                setOpenActionId(null);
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
                  `/dashboard/production/in-house/job-work/return/create?edit=${encodeURIComponent(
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
              onClick={() => void handleDelete(activeMenuRecord.id)}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete
            </button>
          </div>,
          document.body
        )}

      {/* View Modal */}
      {viewRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-4xl max-h-[88vh] overflow-y-auto rounded-3xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] shadow-2xl">
            <div className="sticky top-0 flex items-center justify-between px-5 py-4 border-b border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626]">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {viewRecord.returnNo}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Order: {viewRecord.orderNo || "-"} • Date: {fmtDate(viewRecord.returnDate)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewRecord(null)}
                className="w-8 h-8 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] p-3">
                  <div className="text-[10px] uppercase text-slate-500 font-semibold">Party</div>
                  <div className="font-bold text-slate-900 dark:text-white mt-0.5">
                    {viewRecord.partyName || "-"}
                  </div>
                  <div className="text-slate-500 mt-0.5">{viewRecord.partyMobile || "-"}</div>
                </div>
                <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] p-3">
                  <div className="text-[10px] uppercase text-slate-500 font-semibold">
                    Design SKU
                  </div>
                  <div className="font-bold text-slate-900 dark:text-white mt-0.5">
                    {viewRecord.designSku || "-"}
                  </div>
                </div>
                <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] p-3">
                  <div className="text-[10px] uppercase text-slate-500 font-semibold">
                    Prepared / Checked By
                  </div>
                  <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                    {viewRecord.preparedBy || "-"} / {viewRecord.checkedBy || "-"}
                  </div>
                </div>
              </div>

              <div>
                <h3 className="font-bold text-slate-900 dark:text-white mb-2">
                  Return Details ({viewRecord.items?.length || 0})
                </h3>
                <div className="overflow-x-auto rounded-xl border border-[#E7E0D2] dark:border-white/[0.08]">
                  <table className="w-full min-w-[680px] text-xs">
                    <thead className="bg-[#FAF8F3] dark:bg-[#0B0F1A] text-[10px] uppercase text-[#8C6D1F] dark:text-[#F4D37C]">
                      <tr>
                        <th className="py-2 px-3 text-left">Size</th>
                        <th className="py-2 px-3 text-right">Order Qty</th>
                        <th className="py-2 px-3 text-right">Pending</th>
                        <th className="py-2 px-3 text-right">Items</th>
                        <th className="py-2 px-3 text-right">Received</th>
                        <th className="py-2 px-3 text-right">Short</th>
                        <th className="py-2 px-3 text-right">Rate</th>
                        <th className="py-2 px-3 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFEAE0] dark:divide-white/[0.05]">
                      {(viewRecord.items || []).length === 0 ? (
                        <tr>
                          <td colSpan={8} className="py-6 text-center text-slate-500">
                            No items
                          </td>
                        </tr>
                      ) : (
                        viewRecord.items.map((it) => (
                          <tr key={it.id}>
                            <td className="py-2 px-3 font-medium">{it.size || "-"}</td>
                            <td className="py-2 px-3 text-right">{it.orderQty}</td>
                            <td className="py-2 px-3 text-right">{it.pendingQty}</td>
                            <td className="py-2 px-3 text-right">{it.noOfItems}</td>
                            <td className="py-2 px-3 text-right font-bold">{it.receivedQty}</td>
                            <td className="py-2 px-3 text-right text-rose-500">{it.shortQty}</td>
                            <td className="py-2 px-3 text-right">{it.rate}</td>
                            <td className="py-2 px-3 text-right font-semibold">
                              ₹ {fmtQty(it.amount)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {viewRecord.remarks && (
                <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] p-3">
                  <div className="text-[10px] uppercase text-slate-500 font-semibold">Remarks</div>
                  <div className="text-slate-700 dark:text-slate-200 mt-0.5">
                    {viewRecord.remarks}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      <DeleteConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Job Work Return"
        itemLabel={deleteTarget?.returnNo}
        loading={Boolean(deleteTarget && deletingId === deleteTarget.id)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </DashboardLayout>
  );
}
