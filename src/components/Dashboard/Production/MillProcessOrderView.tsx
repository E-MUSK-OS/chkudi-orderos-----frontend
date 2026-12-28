"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import type { MouseEvent as ReactMouseEvent } from "react";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import {
  Check,
  CheckCircle2,
  ClipboardList,
  Columns3,
  Ellipsis,
  Factory,
  Eye,
  Filter,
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
  millProcessOrderService,
  type MillProcessOrderRecord,
} from "./services/millProcessOrder.service";

const panel =
  "rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm";

const ALL_COLUMNS = [
  "orderNo",
  "designSku",
  "orderQty",
  "orderStns",
  "consumeStns",
  "stnQty",
  "returnQty",
  "shortQty",
  "pendingQty",
  "partyExp",
  "stnStatus",
  "orderStatus",
] as const;
type ColumnKey = (typeof ALL_COLUMNS)[number];

const COLUMN_LABELS: Record<ColumnKey, string> = {
  orderNo: "Order No.",
  designSku: "Design SKU.",
  orderQty: "Order Qty.",
  orderStns: "Order STNs",
  consumeStns: "Consume STNs",
  stnQty: "STN Qty.",
  returnQty: "Return Qty.",
  shortQty: "Short Qty.",
  pendingQty: "Pending Qty.",
  partyExp: "Party / Exp. Date",
  stnStatus: "STN Status",
  orderStatus: "Order Status",
};

function statusLabel(raw?: string | null): string {
  const s = String(raw || "").trim();
  if (!s) return "Pending";
  if (s.toLowerCase() === "completed") return "Complete";
  return s;
}

function getStatusPillClass(raw?: string | null): string {
  const s = String(raw || "").trim().toLowerCase();
  if (s === "complete" || s === "completed") {
    return "border-emerald-500/35 bg-emerald-500/15 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/20 dark:text-emerald-300";
  }
  if (s === "issued" || s === "open") {
    return "border-[#E8C16D]/45 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]";
  }
  return "border-slate-300 bg-slate-100 text-slate-700 dark:border-white/[0.15] dark:bg-white/[0.08] dark:text-slate-200";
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

export default function MillProcessOrderView() {
  const router = useRouter();
  const [records, setRecords] = useState<MillProcessOrderRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [skuFilter, setSkuFilter] = useState("");
  const [partyFilter, setPartyFilter] = useState("");
  const [orderStatusFilter, setOrderStatusFilter] = useState("");
  const [stnStatusFilter, setStnStatusFilter] = useState("");
  const [orderDateRange, setOrderDateRange] = useState<{
    start: Date | null;
    end: Date | null;
  }>({ start: null, end: null });
  const [expDateRange, setExpDateRange] = useState<{
    start: Date | null;
    end: Date | null;
  }>({ start: null, end: null });
  const [search, setSearch] = useState("");
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [visible, setVisible] = useState<Record<ColumnKey, boolean>>({
    orderNo: true,
    designSku: true,
    orderQty: true,
    orderStns: true,
    consumeStns: true,
    stnQty: true,
    returnQty: true,
    shortQty: true,
    pendingQty: true,
    partyExp: true,
    stnStatus: true,
    orderStatus: true,
  });
  const [updatingStatusKey, setUpdatingStatusKey] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [openActionId, setOpenActionId] = useState<string | null>(null);
  const [actionMenuPos, setActionMenuPos] = useState({ top: 0, left: 0 });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await millProcessOrderService.getAll();
      setRecords(Array.isArray(data.records) ? data.records : []);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to load Mill Process Orders."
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
        !event.target.closest("[data-mpo-actions]")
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
    const pf = partyFilter.trim().toLowerCase();
    const oStart = orderDateRange.start
      ? new Date(orderDateRange.start).setHours(0, 0, 0, 0)
      : null;
    const oEnd = orderDateRange.end
      ? new Date(orderDateRange.end).setHours(23, 59, 59, 999)
      : null;
    const eStart = expDateRange.start
      ? new Date(expDateRange.start).setHours(0, 0, 0, 0)
      : null;
    const eEnd = expDateRange.end
      ? new Date(expDateRange.end).setHours(23, 59, 59, 999)
      : null;

    return records.filter((r) => {
      const skus = (r.items || []).map((i) => i.designMaterial).join(" ").toLowerCase();
      if (sf && !skus.includes(sf)) return false;
      if (pf && !String(r.partyName || "").toLowerCase().includes(pf)) return false;
      if (orderStatusFilter) {
        const current = statusLabel(r.orderStatus).toLowerCase();
        if (current !== statusLabel(orderStatusFilter).toLowerCase()) return false;
      }
      if (stnStatusFilter) {
        const current = statusLabel(r.stnStatus).toLowerCase();
        if (current !== statusLabel(stnStatusFilter).toLowerCase()) return false;
      }
      if (oStart !== null || oEnd !== null) {
        const ms = new Date(r.orderDate).getTime();
        if (Number.isNaN(ms)) return false;
        if (oStart !== null && ms < oStart) return false;
        if (oEnd !== null && ms > oEnd) return false;
      }
      if (eStart !== null || eEnd !== null) {
        if (!r.expRequiredDate) return false;
        const ms = new Date(r.expRequiredDate).getTime();
        if (Number.isNaN(ms)) return false;
        if (eStart !== null && ms < eStart) return false;
        if (eEnd !== null && ms > eEnd) return false;
      }
      if (q) {
        const hay = `${r.orderNo} ${skus} ${r.partyName} ${r.orderStns} ${r.consumeStns} ${r.millProcess}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    records,
    skuFilter,
    partyFilter,
    orderStatusFilter,
    stnStatusFilter,
    orderDateRange,
    expDateRange,
    search,
  ]);

  const totals = useMemo(
    () =>
      filtered.reduce(
        (acc, r) => ({
          orderQty: acc.orderQty + Number(r.orderQty || 0),
          stnQty: acc.stnQty + Number(r.stnQty || 0),
          returnQty: acc.returnQty + Number(r.returnQty || 0),
          shortQty: acc.shortQty + Number(r.shortQty || 0),
          pendingQty: acc.pendingQty + Number(r.pendingQty || 0),
        }),
        { orderQty: 0, stnQty: 0, returnQty: 0, shortQty: 0, pendingQty: 0 }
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
    setSkuFilter("");
    setPartyFilter("");
    setOrderStatusFilter("");
    setStnStatusFilter("");
    setOrderDateRange({ start: null, end: null });
    setExpDateRange({ start: null, end: null });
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

  const handleToggleStatus = async (
    row: MillProcessOrderRecord,
    field: "stnStatus" | "orderStatus"
  ) => {
    const current = statusLabel(row[field]);
    const next = current.toLowerCase() === "complete" ? "Pending" : "Complete";
    const key = `${row.id}-${field}`;
    setUpdatingStatusKey(key);
    try {
      await millProcessOrderService.update(row.id, { [field]: next });
      setRecords((prev) =>
        prev.map((r) => (r.id === row.id ? { ...r, [field]: next } : r))
      );
      toast.success(
        `${field === "stnStatus" ? "STN Status" : "Order Status"} updated to ${next}.`
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update status.");
    } finally {
      setUpdatingStatusKey(null);
    }
  };

  const handleStnOrder = async (row: MillProcessOrderRecord) => {
    const current = statusLabel(row.stnStatus).toLowerCase();
    if (current === "complete") {
      toast.info(`STN Order for ${row.orderNo} is already Complete.`);
      return;
    }
    const key = `${row.id}-stnStatus`;
    setUpdatingStatusKey(key);
    try {
      await millProcessOrderService.update(row.id, { stnStatus: "Complete" });
      setRecords((prev) =>
        prev.map((r) => (r.id === row.id ? { ...r, stnStatus: "Complete" } : r))
      );
      toast.success(`STN Order marked Complete for ${row.orderNo}.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update STN Order.");
    } finally {
      setUpdatingStatusKey(null);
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
    <DashboardLayout title="Order [ Mill Process ]">
      <div className="flex flex-col gap-4 h-[calc(100dvh-140px)] min-h-[480px]">
        {/* Header */}
        <div
          className={`${panel} shrink-0 px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3`}
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center shrink-0">
              <Factory className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-tight">
                Order [ Mill Process ]
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Manage Mill Process
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              router.push("/dashboard/production/out-side/mill-process/order/create")
            }
            className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-xl bg-[#F4D37C] dark:bg-[#F5C451] hover:bg-[#e9c461] dark:hover:bg-[#e0b040] text-[#111827] dark:text-[#080B11] text-xs font-semibold shadow-sm transition cursor-pointer self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            Create
          </button>
        </div>

        {/* Filter Bar */}
        <div className={`${panel} shrink-0 px-3 sm:px-4 py-3 flex flex-col gap-2.5 sm:items-stretch 2xl:flex-row 2xl:flex-nowrap 2xl:items-center 2xl:justify-between 2xl:gap-1.5`}>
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
            </div>
            <div className={`${filtersOpen ? "grid" : "hidden"} grid-cols-1 sm:grid sm:grid-cols-2 lg:grid-cols-3 2xl:flex 2xl:flex-nowrap items-center gap-2.5 2xl:gap-1.5 w-full sm:min-w-0 2xl:w-auto 2xl:flex-1 2xl:min-w-0 sm:order-2 2xl:order-1`}>
              <span className="hidden 2xl:flex w-10 h-10 shrink-0 rounded-full border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] items-center justify-center">
                <Filter className="w-4 h-4" />
              </span>

              <div className="relative w-full min-w-0 sm:w-full 2xl:w-[125px] 2xl:flex-1 2xl:min-w-[125px] 2xl:max-w-[190px] 2xl:shrink-0">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={skuFilter}
                  onChange={(e) => {
                    setSkuFilter(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Design SKU"
                  className="h-10 pl-9 pr-3.5 w-full rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F4D37C]/40"
                />
              </div>

              <div className="relative w-full min-w-0 sm:w-full 2xl:w-[115px] 2xl:flex-1 2xl:min-w-[115px] 2xl:max-w-[180px] 2xl:shrink-0">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={partyFilter}
                  onChange={(e) => {
                    setPartyFilter(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Party"
                  className="h-10 pl-9 pr-3.5 w-full rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F4D37C]/40"
                />
              </div>

              <div className="w-full min-w-0 sm:w-full 2xl:w-[140px] 2xl:flex-1 2xl:min-w-[140px] 2xl:max-w-[200px] 2xl:shrink-0">
                <DateRangePicker
                  from={orderDateRange.start ?? undefined}
                  to={orderDateRange.end ?? undefined}
                  onChange={({ from, to }) => {
                    setOrderDateRange({ start: from ?? null, end: to ?? null });
                    setPage(1);
                  }}
                  onClear={() => {
                    setOrderDateRange({ start: null, end: null });
                    setPage(1);
                  }}
                  placeholder="Order Date"
                  triggerClassName="h-10 w-full sm:w-full min-w-0 sm:min-w-0 rounded-full px-3.5 py-0 text-xs border-[#E7E0D2] bg-[#FAF8F3] dark:border-white/[0.1] dark:bg-[#0B0F1A]"
                />
              </div>

              <div className="w-full min-w-0 sm:w-full 2xl:w-[170px] 2xl:flex-[1.3] 2xl:min-w-[170px] 2xl:max-w-[225px] 2xl:shrink-0">
                <DateRangePicker
                  from={expDateRange.start ?? undefined}
                  to={expDateRange.end ?? undefined}
                  onChange={({ from, to }) => {
                    setExpDateRange({ start: from ?? null, end: to ?? null });
                    setPage(1);
                  }}
                  onClear={() => {
                    setExpDateRange({ start: null, end: null });
                    setPage(1);
                  }}
                  placeholder="Exp.Required Date"
                  triggerClassName="h-10 w-full sm:w-full min-w-0 sm:min-w-0 rounded-full px-3.5 py-0 text-xs border-[#E7E0D2] bg-[#FAF8F3] dark:border-white/[0.1] dark:bg-[#0B0F1A]"
                />
              </div>

              <ThemeSelectDropdown
                value={orderStatusFilter}
                onChange={(v) => {
                  setOrderStatusFilter(v);
                  setPage(1);
                }}
                options={[
                  { value: "", label: "Order Status" },
                  { value: "Pending", label: "Pending" },
                  { value: "Open", label: "Open" },
                  { value: "Completed", label: "Completed" },
                ]}
                usePortal
                className="w-full min-w-0 sm:w-full 2xl:w-[145px] 2xl:shrink-0"
                buttonClassName="h-10 w-full justify-between rounded-full border-[#E7E0D2] bg-[#FAF8F3] px-3.5 text-xs font-semibold whitespace-nowrap dark:border-white/[0.1] dark:bg-[#0B0F1A] dark:text-white"
              />

              <ThemeSelectDropdown
                value={stnStatusFilter}
                onChange={(v) => {
                  setStnStatusFilter(v);
                  setPage(1);
                }}
                options={[
                  { value: "", label: "STN Status" },
                  { value: "Pending", label: "Pending" },
                  { value: "Issued", label: "Issued" },
                  { value: "Completed", label: "Completed" },
                ]}
                usePortal
                className="w-full min-w-0 sm:w-full 2xl:w-[135px] 2xl:shrink-0"
                buttonClassName="h-10 w-full justify-between rounded-full border-[#E7E0D2] bg-[#FAF8F3] px-3.5 text-xs font-semibold whitespace-nowrap dark:border-white/[0.1] dark:bg-[#0B0F1A] dark:text-white"
              />
            </div>

            <div className="hidden sm:flex sm:w-full 2xl:w-auto flex-wrap items-center justify-end gap-2.5 2xl:gap-1.5 shrink-0 sm:order-3 2xl:order-2">
              <span className="hidden sm:flex 2xl:hidden w-10 h-10 shrink-0 rounded-full border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] items-center justify-center">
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
                  className="h-10 pl-9 pr-3.5 w-44 sm:w-52 2xl:w-[160px] rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F4D37C]/40"
                />
              </div>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setColumnsOpen((o) => !o)}
                  className="h-10 px-4 2xl:px-3 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 hover:bg-[#FFF3D6] dark:hover:bg-[#262014] transition cursor-pointer"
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
                className="w-10 h-10 rounded-full border border-rose-500/40 bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 flex items-center justify-center transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
        </div>

        {/* Table Card */}
        <div className={`${panel} flex-1 min-h-0 flex flex-col overflow-hidden`}>
          {/* Table */}
          <div className="flex-1 min-h-0 overflow-auto">
            <table className="w-full min-w-[1440px] text-sm border-collapse">
              <thead className="sticky top-0 z-10">
                <tr className="bg-[#FAF7F0] dark:bg-[#080B11] border-b border-[#E7E0D2] dark:border-white/[0.08] text-xs sm:text-sm font-bold text-[#B88728] dark:text-[#E8C16D] whitespace-nowrap">
                  <th className="py-3 px-3 text-left w-11">No.</th>
                  {visible.orderNo && <th className="py-3 px-3 text-left">Order No.</th>}
                  {visible.designSku && <th className="py-3 px-3 text-left">Design SKU.</th>}
                  {visible.orderQty && <th className="py-3 px-3 text-right">Order Qty.</th>}
                  {visible.orderStns && <th className="py-3 px-3 text-left">Order STNs</th>}
                  {visible.consumeStns && <th className="py-3 px-3 text-left">Consume STNs</th>}
                  {visible.stnQty && <th className="py-3 px-3 text-right">STN Qty.</th>}
                  {visible.returnQty && <th className="py-3 px-3 text-right">Return Qty.</th>}
                  {visible.shortQty && <th className="py-3 px-3 text-right">Short Qty.</th>}
                  {visible.pendingQty && <th className="py-3 px-3 text-right">Pending Qty.</th>}
                  {visible.partyExp && <th className="py-3 px-3 text-left">Party / Exp. Date</th>}
                  {visible.stnStatus && (
                    <th className="py-3 px-3 text-center whitespace-nowrap">STN Status</th>
                  )}
                  {visible.orderStatus && (
                    <th className="py-3 px-3 text-center whitespace-nowrap">Order Status</th>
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
                          No Mill Process Orders found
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
                      {visible.orderNo && (
                        <td className="py-3 px-3 whitespace-nowrap">
                          <div className="font-bold text-slate-900 dark:text-white">
                            {row.orderNo}
                          </div>
                          <div className="text-xs font-medium text-slate-600 dark:text-slate-300 mt-0.5">
                            {fmtDate(row.orderDate)}
                          </div>
                        </td>
                      )}
                      {visible.designSku && (
                        <td className="py-3 px-3">
                          {renderBullets(
                            (row.items || []).map((i) => i.designMaterial).filter(Boolean)
                          )}
                        </td>
                      )}
                      {visible.orderQty && (
                        <td className="py-3 px-3 text-right font-bold tabular-nums">
                          {fmtQty(row.orderQty)}
                        </td>
                      )}
                      {visible.orderStns && (
                        <td className="py-3 px-3">
                          {renderBullets(
                            String(row.orderStns || "")
                              .split(",")
                              .map((s) => s.trim())
                              .filter(Boolean)
                          )}
                        </td>
                      )}
                      {visible.consumeStns && (
                        <td className="py-3 px-3">
                          {renderBullets(
                            String(row.consumeStns || "")
                              .split(",")
                              .map((s) => s.trim())
                              .filter(Boolean)
                          )}
                        </td>
                      )}
                      {visible.stnQty && (
                        <td className="py-3 px-3 text-right font-semibold tabular-nums">
                          {fmtQty(row.stnQty)}
                        </td>
                      )}
                      {visible.returnQty && (
                        <td className="py-3 px-3 text-right font-semibold text-emerald-500 tabular-nums">
                          {fmtQty(row.returnQty)}
                        </td>
                      )}
                      {visible.shortQty && (
                        <td className="py-3 px-3 text-right font-semibold text-rose-500 tabular-nums">
                          {fmtQty(row.shortQty)}
                        </td>
                      )}
                      {visible.pendingQty && (
                        <td className="py-3 px-3 text-right font-bold text-slate-900 dark:text-[#F4D37C] tabular-nums">
                          {fmtQty(row.pendingQty)}
                        </td>
                      )}
                      {visible.partyExp && (
                        <td className="py-3 px-3 whitespace-nowrap">
                          <div className="font-bold text-slate-900 dark:text-white">
                            {row.partyName || "-"}
                          </div>
                          <div className="text-xs font-medium text-slate-600 dark:text-slate-300 mt-0.5">
                            {fmtDate(row.expRequiredDate)}
                          </div>
                        </td>
                      )}
                      {visible.stnStatus && (
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          <button
                            type="button"
                            disabled={updatingStatusKey === `${row.id}-stnStatus`}
                            onClick={() => void handleToggleStatus(row, "stnStatus")}
                            title="Click to toggle STN Status"
                            className={`inline-flex items-center justify-center min-w-[78px] px-2.5 py-0.5 rounded-full border text-[11px] font-semibold transition cursor-pointer disabled:opacity-50 ${getStatusPillClass(
                              row.stnStatus
                            )}`}
                          >
                            {statusLabel(row.stnStatus)}
                          </button>
                        </td>
                      )}
                      {visible.orderStatus && (
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          <button
                            type="button"
                            disabled={updatingStatusKey === `${row.id}-orderStatus`}
                            onClick={() => void handleToggleStatus(row, "orderStatus")}
                            title="Click to toggle Order Status"
                            className={`inline-flex items-center justify-center min-w-[78px] px-2.5 py-0.5 rounded-full border text-[11px] font-semibold transition cursor-pointer disabled:opacity-50 ${getStatusPillClass(
                              row.orderStatus
                            )}`}
                          >
                            {statusLabel(row.orderStatus)}
                          </button>
                        </td>
                      )}
                      <td className="py-3 px-3 text-center">
                        <button
                          type="button"
                          data-mpo-actions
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
                    colSpan={1 + (visible.orderNo ? 1 : 0) + (visible.designSku ? 1 : 0)}
                    className="py-2.5 px-3"
                  >
                    Total. {filtered.length}
                  </td>
                  {visible.orderQty && (
                    <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                      <span className="text-[10px] font-semibold text-slate-500 mr-1">
                        Sum.
                      </span>
                      {fmtQty(totals.orderQty)}
                    </td>
                  )}
                  {visible.orderStns && <td />}
                  {visible.consumeStns && <td />}
                  {visible.stnQty && (
                    <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                      <span className="text-[10px] font-semibold text-slate-500 mr-1">
                        Sum.
                      </span>
                      {fmtQty(totals.stnQty)}
                    </td>
                  )}
                  {visible.returnQty && (
                    <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                      <span className="text-[10px] font-semibold text-slate-500 mr-1">
                        Sum.
                      </span>
                      {fmtQty(totals.returnQty)}
                    </td>
                  )}
                  {visible.shortQty && (
                    <td className="py-2.5 px-3 text-right tabular-nums text-rose-500 whitespace-nowrap">
                      <span className="text-[10px] font-semibold text-slate-500 mr-1">
                        Sum.
                      </span>
                      {fmtQty(totals.shortQty)}
                    </td>
                  )}
                  {visible.pendingQty && (
                    <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                      <span className="text-[10px] font-semibold text-slate-500 mr-1">
                        Sum.
                      </span>
                      {fmtQty(totals.pendingQty)}
                    </td>
                  )}
                  {visible.partyExp && <td />}
                  {visible.stnStatus && <td />}
                  {visible.orderStatus && <td />}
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
            data-mpo-actions
            style={{ top: actionMenuPos.top, left: actionMenuPos.left }}
            className="fixed z-[9999] w-[152px] rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#111827] shadow-2xl p-1.5"
          >
            <button
              type="button"
              onClick={() => {
                const id = activeMenuRecord.id;
                setOpenActionId(null);
                router.push(
                  `/dashboard/production/out-side/mill-process/order/view/${encodeURIComponent(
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
                  `/dashboard/production/out-side/mill-process/order/create?edit=${encodeURIComponent(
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
              disabled={updatingStatusKey === `${activeMenuRecord.id}-stnStatus`}
              onClick={() => {
                const target = activeMenuRecord;
                setOpenActionId(null);
                void handleStnOrder(target);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 cursor-pointer disabled:opacity-50"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              STN Order
            </button>
          </div>,
          document.body
        )}

    </DashboardLayout>
  );
}
