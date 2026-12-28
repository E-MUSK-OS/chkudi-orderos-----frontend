"use client";

import React, { useEffect, useMemo, useState } from "react";
import type { MouseEvent as ReactMouseEvent } from "react";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import {
  Check,
  CheckCircle2,
  Columns3,
  Ellipsis,
  Eye,
  Filter,
  Layers,
  Pencil,
  Plus,
  RotateCcw,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import DateRangePicker from "@/components/ui/DateRangePicker";
import Pagination from "@/components/ui/Pagination";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import {
  preJobWorkOrderService,
  type PreJobWorkOrderRecord,
} from "./services/preJobWorkOrder.service";

const panel =
  "rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm";

const ALL_COLUMNS = [
  "orderNo",
  "date",
  "designSku",
  "colors",
  "orderQty",
  "returnQty",
  "shortQty",
  "partyName",
  "expRequiredDate",
  "preparedBy",
  "status",
] as const;
type ColumnKey = (typeof ALL_COLUMNS)[number];

const COLUMN_LABELS: Record<ColumnKey, string> = {
  orderNo: "Order No.",
  date: "Date.",
  designSku: "Design SKU.",
  colors: "Color's.",
  orderQty: "Order Qty.",
  returnQty: "Return Qty.",
  shortQty: "Short Qty.",
  partyName: "Party Name.",
  expRequiredDate: "Exp. Required Date.",
  preparedBy: "Prepared By.",
  status: "Status",
};

function fmtDate(val?: string | null): string {
  if (!val) return "-";
  const trimmed = String(val).trim();
  if (/^\d{2}-\d{2}-\d{4}$/.test(trimmed)) return trimmed;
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

function fmtQty(n: number | undefined | null): string {
  return Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function getStatusPillClass(raw?: string | null): string {
  const s = String(raw || "").trim().toLowerCase();
  if (s === "complete" || s === "completed") {
    return "border-emerald-500/35 bg-emerald-500/15 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/20 dark:text-emerald-300";
  }
  if (s === "partial") {
    return "border-[#E8C16D]/45 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]";
  }
  if (s === "open") {
    return "border-sky-500/35 bg-sky-500/15 text-sky-700 dark:border-sky-400/30 dark:bg-sky-500/20 dark:text-sky-300";
  }
  return "border-slate-300 bg-slate-100 text-slate-700 dark:border-white/[0.15] dark:bg-white/[0.08] dark:text-slate-200";
}

function statusLabel(raw?: string | null): string {
  const s = String(raw || "").trim();
  if (!s) return "Pending";
  if (s.toLowerCase() === "completed") return "Complete";
  return s;
}

export default function PreJobWorkOrderView() {
  const router = useRouter();
  const [records, setRecords] = useState<PreJobWorkOrderRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [designSkuFilter, setDesignSkuFilter] = useState("");
  const [partyFilter, setPartyFilter] = useState("");
  const [orderDateFrom, setOrderDateFrom] = useState<Date | undefined>(undefined);
  const [orderDateTo, setOrderDateTo] = useState<Date | undefined>(undefined);
  const [expDateFrom, setExpDateFrom] = useState<Date | undefined>(undefined);
  const [expDateTo, setExpDateTo] = useState<Date | undefined>(undefined);
  const [statusFilter, setStatusFilter] = useState("All");
  const [globalSearch, setGlobalSearch] = useState("");

  const [visibleCols, setVisibleCols] = useState<Record<ColumnKey, boolean>>({
    orderNo: true,
    date: true,
    designSku: true,
    colors: true,
    orderQty: true,
    returnQty: true,
    shortQty: true,
    partyName: true,
    expRequiredDate: true,
    preparedBy: true,
    status: true,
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

  const [updatingStnId, setUpdatingStnId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await preJobWorkOrderService.getAll();
        if (active) {
          setRecords(Array.isArray(data.orders) ? data.orders : []);
        }
      } catch (err) {
        if (active) {
          toast.error(
            err instanceof Error
              ? err.message
              : "Failed to load Pre Job Work Orders"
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
    const skuQ = designSkuFilter.trim().toLowerCase();
    const partyQ = partyFilter.trim().toLowerCase();
    const globalQ = globalSearch.trim().toLowerCase();
    const oFrom = orderDateFrom ? new Date(orderDateFrom.getFullYear(), orderDateFrom.getMonth(), orderDateFrom.getDate()).getTime() : null;
    const oTo = orderDateTo ? new Date(orderDateTo.getFullYear(), orderDateTo.getMonth(), orderDateTo.getDate(), 23, 59, 59, 999).getTime() : null;
    const eFrom = expDateFrom ? new Date(expDateFrom.getFullYear(), expDateFrom.getMonth(), expDateFrom.getDate()).getTime() : null;
    const eTo = expDateTo ? new Date(expDateTo.getFullYear(), expDateTo.getMonth(), expDateTo.getDate(), 23, 59, 59, 999).getTime() : null;

    return records.filter((rec) => {
      const skus = (rec.items || [])
        .map((i) => i.designMaterial)
        .filter(Boolean);
      const colors = (rec.items || []).map((i) => i.color).filter(Boolean);

      if (skuQ && !skus.some((s) => s.toLowerCase().includes(skuQ))) {
        return false;
      }
      if (partyQ && !(rec.partyName || "").toLowerCase().includes(partyQ)) {
        return false;
      }
      if (statusFilter !== "All") {
        if (statusLabel(rec.status).toLowerCase() !== statusFilter.toLowerCase()) {
          return false;
        }
      }
      if (oFrom !== null || oTo !== null) {
        const ms = parseDateMs(rec.orderDate);
        if (ms === null) return false;
        if (oFrom !== null && ms < oFrom) return false;
        if (oTo !== null && ms > oTo) return false;
      }
      if (eFrom !== null || eTo !== null) {
        const ms = parseDateMs(rec.expRequiredDate);
        if (ms === null) return false;
        if (eFrom !== null && ms < eFrom) return false;
        if (eTo !== null && ms > eTo) return false;
      }
      if (globalQ) {
        const hay = [
          rec.orderNo,
          rec.partyName,
          rec.preparedBy,
          rec.processName,
          rec.status,
          ...skus,
          ...colors,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(globalQ)) return false;
      }
      return true;
    });
  }, [
    records,
    designSkuFilter,
    partyFilter,
    orderDateFrom,
    orderDateTo,
    expDateFrom,
    expDateTo,
    statusFilter,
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
        acc.orderQty += Number(r.totalOrderQty || 0);
        acc.returnQty += Number(r.totalReturnQty || 0);
        acc.shortQty += Number(r.totalShortQty || 0);
        return acc;
      },
      { orderQty: 0, returnQty: 0, shortQty: 0 }
    );
  }, [filtered]);

  const handleReset = () => {
    setDesignSkuFilter("");
    setPartyFilter("");
    setOrderDateFrom(undefined);
    setOrderDateTo(undefined);
    setExpDateFrom(undefined);
    setExpDateTo(undefined);
    setStatusFilter("All");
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
            left: Math.min(window.innerWidth - 170, Math.max(12, rect.right - 150)),
          }
    );
  };

  const handleStnOrder = async (row: PreJobWorkOrderRecord) => {
    if (statusLabel(row.status).toLowerCase() === "complete") {
      toast.info(`STN Order for ${row.orderNo} is already Complete.`);
      return;
    }
    setUpdatingStnId(row.id);
    try {
      await preJobWorkOrderService.update(row.id, {
        ...row,
        status: "Complete",
      });
      setRecords((prev) =>
        prev.map((r) => (r.id === row.id ? { ...r, status: "Complete" } : r))
      );
      toast.success(`STN Order marked Complete for ${row.orderNo}.`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update STN Order."
      );
    } finally {
      setUpdatingStnId(null);
    }
  };

  const activeMenuRecord = menuState
    ? records.find((r) => r.id === menuState.id) || null
    : null;

  return (
    <DashboardLayout title="Order [ Pre Job Work ]">
      <div className="flex w-full min-w-0 max-w-full flex-col gap-4 h-[calc(100dvh-140px)] min-h-0 overflow-x-hidden">
        {/* Header */}
        <div className={`${panel} shrink-0 px-5 py-4 flex flex-wrap items-center justify-between gap-3`}>
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center shrink-0">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-[#111827] dark:text-white">
                Order [ Pre Job Work ]
              </h1>
              <p className="text-xs sm:text-sm text-[#6B7280] dark:text-[#9CA3AF]">
                Manage Pre Job Work
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              router.push("/dashboard/production/out-side/pre-job-work/order/create")
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#F4D37C] dark:bg-[#F5C451] hover:bg-[#e9c461] dark:hover:bg-[#e0b040] text-[#111827] dark:text-[#080B11] px-4 py-2 text-xs sm:text-sm font-semibold shadow-sm transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create</span>
          </button>
        </div>

        {/* Filter Bar Card */}
        <div className={`${panel} w-full min-w-0 shrink-0 px-3 sm:px-4 py-3 flex flex-col gap-2.5 lg:grid lg:grid-cols-12 lg:items-center lg:gap-1.5 xl:grid-cols-[40px_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.35fr)_minmax(0,1.55fr)] xl:gap-2 2xl:flex 2xl:flex-row 2xl:flex-nowrap 2xl:items-center 2xl:justify-between 2xl:gap-1.5`}>
          <div className="relative w-full min-w-0 lg:hidden">
            <Search className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={globalSearch}
              onChange={(e) => { setGlobalSearch(e.target.value); setPage(1); }}
              placeholder="Global search.."
              className="w-full h-10 pl-9 pr-3.5 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-[#111827] dark:text-white placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#E8C16D]"
            />
          </div>

          <div className="hidden lg:flex xl:hidden w-full min-w-0 items-center justify-end gap-2.5 lg:order-2 lg:col-start-7 lg:col-span-6 lg:row-start-2 lg:gap-1.5">
            <span className="w-10 h-10 shrink-0 rounded-full border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center"><Filter className="w-4 h-4" /></span>
            <div className="relative w-[min(100%,220px)] lg:w-[min(100%,140px)]">
              <Search className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input type="text" value={globalSearch} onChange={(e) => { setGlobalSearch(e.target.value); setPage(1); }} placeholder="Global search.." className="w-full h-10 pl-9 pr-3.5 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-[#111827] dark:text-white placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#E8C16D]" />
            </div>
            <div className="relative">
              <button type="button" onClick={() => setColumnsOpen((o) => !o)} aria-label="Toggle columns" className="inline-flex items-center gap-1.5 h-10 px-3 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs font-medium text-[#111827] dark:text-white hover:border-[#E8C16D] cursor-pointer"><Columns3 className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" /><span>Columns</span></button>
              {columnsOpen && <div className="absolute right-0 mt-1.5 w-48 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#131B2E] shadow-xl p-2 z-50 space-y-1">{ALL_COLUMNS.map((col) => <button key={col} type="button" onClick={() => setVisibleCols((prev) => ({ ...prev, [col]: !prev[col] }))} className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-[#111827] dark:text-white hover:bg-[#FAF7F0] dark:hover:bg-white/[0.06] cursor-pointer"><span>{COLUMN_LABELS[col]}</span>{visibleCols[col] && <Check className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />}</button>)}</div>}
            </div>
            <button type="button" onClick={handleReset} title="Reset filters" aria-label="Reset filters" className="inline-flex items-center justify-center w-10 h-10 rounded-full border border-rose-500/35 bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 cursor-pointer"><RotateCcw className="w-3.5 h-3.5" /></button>
          </div>

          <div className={`${filtersOpen ? "grid" : "hidden"} grid-cols-1 sm:grid sm:grid-cols-2 lg:contents xl:contents items-center gap-2.5 lg:gap-1.5 xl:gap-2 w-full sm:min-w-0 xl:order-1 2xl:flex 2xl:flex-nowrap 2xl:items-center 2xl:gap-1.5 2xl:w-auto 2xl:flex-1 2xl:min-w-0`}>
            <span className="hidden xl:flex w-10 h-10 shrink-0 rounded-full border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] items-center justify-center">
              <Filter className="w-4 h-4" />
            </span>

            <div className="relative w-full min-w-0 sm:w-full lg:col-start-1 lg:col-span-4 lg:row-start-1 xl:col-auto xl:col-span-1 xl:row-auto xl:w-full 2xl:w-[160px] 2xl:shrink-0">
              <Search className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={designSkuFilter}
                onChange={(e) => {
                  setDesignSkuFilter(e.target.value);
                  setPage(1);
                }}
                placeholder="Design SKU"
                className="w-full h-11 pl-9 pr-3.5 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-[#111827] dark:text-white placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#E8C16D]"
              />
            </div>

            <div className="relative w-full min-w-0 sm:w-full lg:col-start-5 lg:col-span-4 lg:row-start-1 xl:col-auto xl:col-span-1 xl:row-auto xl:w-full 2xl:w-[140px] 2xl:shrink-0">
              <Search className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={partyFilter}
                onChange={(e) => {
                  setPartyFilter(e.target.value);
                  setPage(1);
                }}
                placeholder="Party"
                className="w-full h-11 pl-9 pr-3.5 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-[#111827] dark:text-white placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#E8C16D]"
              />
            </div>

            <div className="w-full min-w-0 sm:w-full lg:col-start-9 lg:col-span-4 lg:row-start-1 xl:col-auto xl:col-span-1 xl:row-auto xl:w-full 2xl:w-[170px] 2xl:shrink-0">
              <DateRangePicker
                from={orderDateFrom}
                to={orderDateTo}
                placeholder="Order Date"
                onChange={({ from, to }) => {
                  setOrderDateFrom(from);
                  setOrderDateTo(to);
                  setPage(1);
                }}
                onClear={() => {
                  setOrderDateFrom(undefined);
                  setOrderDateTo(undefined);
                  setPage(1);
                }}
                triggerClassName="h-11 sm:h-11 w-full sm:w-full min-w-0 sm:min-w-0 rounded-full border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs lg:px-2 xl:px-3.5"
              />
            </div>

            <div className="w-full min-w-0 sm:w-full lg:col-start-1 lg:col-span-3 lg:row-start-2 xl:col-auto xl:col-span-1 xl:row-auto xl:w-full 2xl:w-[190px] 2xl:shrink-0">
              <DateRangePicker
                from={expDateFrom}
                to={expDateTo}
                placeholder="Exp.Required Date"
                onChange={({ from, to }) => {
                  setExpDateFrom(from);
                  setExpDateTo(to);
                  setPage(1);
                }}
                onClear={() => {
                  setExpDateFrom(undefined);
                  setExpDateTo(undefined);
                  setPage(1);
                }}
                triggerClassName="h-11 sm:h-11 w-full sm:w-full min-w-0 sm:min-w-0 rounded-full border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs lg:px-2 xl:px-3.5"
              />
            </div>

            <div className="w-full min-w-0 sm:w-full sm:col-span-2 lg:col-start-4 lg:col-span-3 lg:row-start-2 xl:col-start-1 xl:col-span-2 xl:row-start-2 xl:w-full 2xl:w-[160px] 2xl:shrink-0">
              <ThemeSelectDropdown
                value={statusFilter}
                onChange={(v) => {
                  setStatusFilter(v);
                  setPage(1);
                }}
                options={[
                  { value: "All", label: "Order Status" },
                  { value: "Pending", label: "Pending" },
                  { value: "Partial", label: "Partial" },
                  { value: "Complete", label: "Complete" },
                  { value: "Open", label: "Open" },
                ]}
                usePortal
                className="w-full"
                buttonClassName="h-11 sm:h-11 w-full justify-between rounded-full border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs px-3.5 lg:px-2 xl:px-3.5"
              />
            </div>
          </div>

          <div className="flex w-full lg:hidden items-center justify-end gap-2.5">
            <button type="button" onClick={() => setFiltersOpen((open) => !open)} aria-expanded={filtersOpen} aria-label="Toggle filters" className={`inline-flex items-center justify-center gap-1.5 h-10 px-3 rounded-full border text-xs font-semibold transition cursor-pointer ${filtersOpen ? "border-[#E8C16D] bg-[#1A160E] text-[#E8C16D]" : "border-[#E8C16D]/40 bg-[#1A160E] text-[#E8C16D]"}`}>
              <Filter className="w-4 h-4" /><span>Filters</span>
            </button>
            <div className="relative">
              <button
                type="button"
                onClick={() => setColumnsOpen((o) => !o)}
                aria-label="Toggle columns"
                className="inline-flex items-center justify-center w-10 h-10 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-[#111827] dark:text-white hover:border-[#E8C16D] cursor-pointer"
              >
                <Columns3 className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
              </button>
              {columnsOpen && (
                <div className="absolute right-0 mt-1.5 w-48 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#131B2E] shadow-xl p-2 z-50 space-y-1">
                  {ALL_COLUMNS.map((col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() =>
                        setVisibleCols((prev) => ({
                          ...prev,
                          [col]: !prev[col],
                        }))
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

            <button
              type="button"
              onClick={handleReset}
              title="Reset filters"
              aria-label="Reset filters"
              className="inline-flex items-center justify-center w-10 h-10 rounded-full border border-rose-500/35 bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="hidden xl:flex xl:col-start-3 xl:col-span-3 xl:row-start-2 w-full items-center justify-end gap-1.5 shrink-0 2xl:w-auto 2xl:col-auto 2xl:row-auto 2xl:order-2">
            <div className="relative w-[120px] xl:flex-1 xl:min-w-[160px] 2xl:w-[180px] 2xl:flex-none">
              <Search className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => { setGlobalSearch(e.target.value); setPage(1); }}
                placeholder="Global search.."
                className="w-full h-10 pl-9 pr-3.5 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-[#111827] dark:text-white placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#E8C16D]"
              />
            </div>
            <div className="relative">
              <button type="button" onClick={() => setColumnsOpen((o) => !o)} className="inline-flex items-center gap-1.5 h-10 px-3 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs font-medium text-[#111827] dark:text-white hover:border-[#E8C16D] cursor-pointer"><Columns3 className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" /><span>Columns</span></button>
              {columnsOpen && <div className="absolute right-0 mt-1.5 w-48 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#131B2E] shadow-xl p-2 z-50 space-y-1">{ALL_COLUMNS.map((col) => <button key={col} type="button" onClick={() => setVisibleCols((prev) => ({ ...prev, [col]: !prev[col] }))} className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-[#111827] dark:text-white hover:bg-[#FAF7F0] dark:hover:bg-white/[0.06] cursor-pointer"><span>{COLUMN_LABELS[col]}</span>{visibleCols[col] && <Check className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />}</button>)}</div>}
            </div>
            <button type="button" onClick={handleReset} title="Reset filters" aria-label="Reset filters" className="inline-flex items-center justify-center w-10 h-10 rounded-full border border-rose-500/35 bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 cursor-pointer"><RotateCcw className="w-3.5 h-3.5" /></button>
          </div>
        </div>

        {/* Table Card */}
        <div className={`${panel} w-full min-w-0 flex-1 min-h-0 flex flex-col overflow-hidden`}>
          <div className="w-full min-w-0 flex-1 min-h-0 overflow-auto rounded-t-2xl sm:rounded-t-3xl">
            <table className="w-full min-w-[1150px] text-sm border-collapse">
              <thead className="sticky top-0 z-10">
                <tr className="bg-[#FAF7F0] dark:bg-[#080B11] text-xs sm:text-sm font-bold text-[#B88728] dark:text-[#E8C16D] border-b border-[#E7E0D2] dark:border-white/[0.08]">
                  <th className="px-3 py-3 text-center font-bold w-12">
                    No.
                  </th>
                  {visibleCols.orderNo && (
                    <th className="px-3 py-3 text-left font-bold">
                      Order No.
                    </th>
                  )}
                  {visibleCols.date && (
                    <th className="px-3 py-3 text-left font-bold">
                      Date.
                    </th>
                  )}
                  {visibleCols.designSku && (
                    <th className="px-3 py-3 text-left font-bold">
                      Design SKU.
                    </th>
                  )}
                  {visibleCols.colors && (
                    <th className="px-3 py-3 text-left font-bold">
                      Color&apos;s.
                    </th>
                  )}
                  {visibleCols.orderQty && (
                    <th className="px-3 py-3 text-right font-bold">
                      Order Qty.
                    </th>
                  )}
                  {visibleCols.returnQty && (
                    <th className="px-3 py-3 text-right font-bold">
                      Return Qty.
                    </th>
                  )}
                  {visibleCols.shortQty && (
                    <th className="px-3 py-3 text-right font-bold">
                      Short Qty.
                    </th>
                  )}
                  {visibleCols.partyName && (
                    <th className="px-3 py-3 text-left font-bold">
                      Party Name.
                    </th>
                  )}
                  {visibleCols.expRequiredDate && (
                    <th className="px-3 py-3 text-left font-bold">
                      Exp. Required Date.
                    </th>
                  )}
                  {visibleCols.preparedBy && (
                    <th className="px-3 py-3 text-left font-bold">
                      Prepared By.
                    </th>
                  )}
                  {visibleCols.status && (
                    <th className="px-3 py-3 text-center font-bold">
                      Status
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
                      colSpan={13}
                      className="px-4 py-16 text-center text-[#6B7280] dark:text-[#9CA3AF]"
                    >
                      Loading Pre Job Work Orders...
                    </td>
                  </tr>
                ) : paged.length === 0 ? (
                  <tr>
                    <td colSpan={13} className="px-4 py-16 text-center">
                      <div className="flex flex-col items-center justify-center gap-2.5">
                        <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/35 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center">
                          <Layers className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF]">
                          No Pre Job Work Orders found
                        </span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  paged.map((rec, idx) => {
                    const skus = (rec.items || [])
                      .map((i) => i.designMaterial)
                      .filter(Boolean);
                    const colors = (rec.items || [])
                      .map((i) => i.color)
                      .filter(Boolean);
                    const rowNo = (safePage - 1) * pageSize + idx + 1;

                    return (
                      <tr
                        key={rec.id}
                        className="hover:bg-[#FAF7F0]/60 dark:hover:bg-white/[0.02] transition-colors"
                      >
                        <td className="px-3 py-2.5 text-center text-[#6B7280] dark:text-[#9CA3AF] font-medium">
                          {rowNo}
                        </td>
                        {visibleCols.orderNo && (
                          <td className="px-3 py-2.5 font-semibold text-[#111827] dark:text-white whitespace-nowrap">
                            {rec.orderNo}
                          </td>
                        )}
                        {visibleCols.date && (
                          <td className="px-3 py-2.5 text-[#374151] dark:text-[#D1D5DB] whitespace-nowrap">
                            {fmtDate(rec.orderDate)}
                          </td>
                        )}
                        {visibleCols.designSku && (
                          <td className="px-3 py-2.5 text-[#111827] dark:text-white">
                            {skus.length > 0 ? (
                              <ul className="space-y-0.5">
                                {skus.map((s, i) => (
                                  <li key={`${s}-${i}`} className="flex items-center gap-1.5">
                                    <span className="w-1 h-1 rounded-full bg-[#9CA3AF] shrink-0" />
                                    <span className="font-medium">{s}</span>
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              "-"
                            )}
                          </td>
                        )}
                        {visibleCols.colors && (
                          <td className="px-3 py-2.5 text-[#374151] dark:text-[#D1D5DB]">
                            {colors.length > 0 ? colors.join(", ") : "-"}
                          </td>
                        )}
                        {visibleCols.orderQty && (
                          <td className="px-3 py-2.5 text-right font-semibold text-[#111827] dark:text-white whitespace-nowrap">
                            {fmtQty(rec.totalOrderQty)}
                          </td>
                        )}
                        {visibleCols.returnQty && (
                          <td className="px-3 py-2.5 text-right font-medium text-[#374151] dark:text-[#D1D5DB] whitespace-nowrap">
                            {fmtQty(rec.totalReturnQty)}
                          </td>
                        )}
                        {visibleCols.shortQty && (
                          <td className="px-3 py-2.5 text-right font-medium text-[#374151] dark:text-[#D1D5DB] whitespace-nowrap">
                            {fmtQty(rec.totalShortQty)}
                          </td>
                        )}
                        {visibleCols.partyName && (
                          <td className="px-3 py-2.5 text-[#111827] dark:text-white font-medium">
                            {rec.partyName || "-"}
                          </td>
                        )}
                        {visibleCols.expRequiredDate && (
                          <td className="px-3 py-2.5 text-[#374151] dark:text-[#D1D5DB] whitespace-nowrap">
                            {fmtDate(rec.expRequiredDate)}
                          </td>
                        )}
                        {visibleCols.preparedBy && (
                          <td className="px-3 py-2.5 text-[#374151] dark:text-[#D1D5DB] whitespace-nowrap">
                            {rec.preparedBy || "-"}
                          </td>
                        )}
                        {visibleCols.status && (
                          <td className="px-3 py-2.5 text-center">
                            <span
                              className={`inline-flex items-center justify-center rounded-md border px-2.5 py-0.5 text-[11px] font-semibold ${getStatusPillClass(
                                rec.status
                              )}`}
                            >
                              {statusLabel(rec.status)}
                            </span>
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
                  {visibleCols.designSku && <td />}
                  {visibleCols.colors && <td />}
                  {visibleCols.orderQty && (
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      <span className="text-[10px] text-[#6B7280] dark:text-[#9CA3AF] font-semibold mr-1">
                        Sum.
                      </span>
                      {fmtQty(totals.orderQty)}
                    </td>
                  )}
                  {visibleCols.returnQty && (
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      <span className="text-[10px] text-[#6B7280] dark:text-[#9CA3AF] font-semibold mr-1">
                        Sum.
                      </span>
                      {fmtQty(totals.returnQty)}
                    </td>
                  )}
                  {visibleCols.shortQty && (
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      <span className="text-[10px] text-[#6B7280] dark:text-[#9CA3AF] font-semibold mr-1">
                        Sum.
                      </span>
                      {fmtQty(totals.shortQty)}
                    </td>
                  )}
                  {visibleCols.partyName && <td />}
                  {visibleCols.expRequiredDate && <td />}
                  {visibleCols.preparedBy && <td />}
                  {visibleCols.status && <td />}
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
            className="fixed z-[9999] w-40 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#131B2E] shadow-xl p-1.5 space-y-0.5"
          >
            <button
              type="button"
              onClick={() => {
                setMenuState(null);
                router.push(
                  `/dashboard/production/out-side/pre-job-work/order/view/${activeMenuRecord.id}`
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
                  `/dashboard/production/out-side/pre-job-work/order/create?id=${activeMenuRecord.id}`
                );
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5 text-slate-400" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              disabled={updatingStnId === activeMenuRecord.id}
              onClick={() => {
                const target = activeMenuRecord;
                setMenuState(null);
                void handleStnOrder(target);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 cursor-pointer disabled:opacity-50"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>STN Order</span>
            </button>
          </div>,
          document.body
        )}
    </DashboardLayout>
  );
}
