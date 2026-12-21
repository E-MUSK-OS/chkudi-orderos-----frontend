"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  ArrowUpDown,
  Calculator,
  Check,
  CheckCircle2,
  ClipboardList,
  Columns3,
  FileText,
  Filter,
  MoreHorizontal,
  Pencil,
  PinOff,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import DateRangePicker from "@/components/ui/DateRangePicker";
import ThemeSelectDropdown, {
  ThemeSelectOption,
} from "@/components/ui/ThemeSelectDropdown";
import Pagination from "@/components/ui/Pagination";
import DeleteConfirmModal from "@/components/ui/DeleteConfirmModal";
import {
  CuttingOrderRecord,
  cuttingOrderService,
} from "./services/cuttingOrder.service";

function fmtDate(val?: string | null): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "-";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`;
}

function extractSizes(order: CuttingOrderRecord): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const rawSizes = (order as any)?.sizes;
  if (Array.isArray(rawSizes)) {
    for (const s of rawSizes) {
      const lbl = String(typeof s === "string" ? s : s?.size || "").trim();
      if (lbl && !seen.has(lbl)) {
        seen.add(lbl);
        out.push(lbl);
      }
    }
  }
  const items = Array.isArray(order.items) ? order.items : [];
  for (const it of items as any[]) {
    if (it?.size) {
      const lbl = String(it.size).trim();
      if (lbl && !seen.has(lbl)) {
        seen.add(lbl);
        out.push(lbl);
      }
    }
  }
  return out;
}

const STATUS_OPTIONS: ThemeSelectOption[] = [
  { value: "ALL", label: "All" },
  { value: "Open", label: "Open" },
  { value: "Paused", label: "Paused" },
  { value: "Closed", label: "Closed" },
];

const COLS_LIST = [
  "OrderNo",
  "LotProduct",
  "Date",
  "Size",
  "OrderQty",
  "PartyName",
  "ExpRequiredDate",
  "PreparedBy",
] as const;

type ColKey = (typeof COLS_LIST)[number];

export default function CuttingOrderView() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState<CuttingOrderRecord[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<CuttingOrderRecord | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Filters matching screenshot: Product SKU, LotNo, Status, Party, Order Date, Exp.Required Date
  const [productSkuFilter, setProductSkuFilter] = useState("");
  const [lotFilter, setLotFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [partyFilter, setPartyFilter] = useState("");
  const [orderDateRange, setOrderDateRange] = useState<{ from?: Date; to?: Date }>({});
  const [expDateRange, setExpDateRange] = useState<{ from?: Date; to?: Date }>({});
  const [globalSearch, setGlobalSearch] = useState("");
  const [sortAsc, setSortAsc] = useState(false);

  // Pagination & Menus
  const [pageSize, setPageSize] = useState(20);
  const [page, setPage] = useState(1);
  const [visibleCols, setVisibleCols] = useState<Record<ColKey, boolean>>({
    OrderNo: true,
    LotProduct: true,
    Date: true,
    Size: true,
    OrderQty: true,
    PartyName: true,
    ExpRequiredDate: true,
    PreparedBy: true,
  });
  const [colsOpen, setColsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [actionMenu, setActionMenu] = useState<{
    order: CuttingOrderRecord;
    top: number;
    left: number;
  } | null>(null);
  const colsRef = useRef<HTMLDivElement>(null);
  const settingsRef = useRef<HTMLDivElement>(null);
  const actionMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && !target.closest("[data-cutting-cols]")) {
        setColsOpen(false);
      }
      if (target && !target.closest("[data-cutting-settings]")) {
        setSettingsOpen(false);
      }
      if (
        actionMenuRef.current &&
        !actionMenuRef.current.contains(e.target as Node)
      ) {
        setActionMenu(null);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const fetchOrders = useCallback(async () => {
    try {
      setLoading(true);
      const data = await cuttingOrderService.getAll();
      setOrders(data.orders || []);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load cutting orders");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const filteredOrders = useMemo(() => {
    const pSku = productSkuFilter.trim().toLowerCase();
    const lot = lotFilter.trim().toLowerCase();
    const party = partyFilter.trim().toLowerCase();
    const g = globalSearch.trim().toLowerCase();

    const list = orders.filter((o) => {
      const mats = Array.isArray(o.items) ? o.items : [];
      if (pSku && !(o.productSku || "").toLowerCase().includes(pSku)) {
        return false;
      }
      if (lot && !(o.lotNo || "").toLowerCase().includes(lot)) {
        return false;
      }
      if (statusFilter !== "ALL") {
        const norm =
          o.status === "Pending"
            ? "Open"
            : o.status === "Partial"
            ? "Paused"
            : o.status === "Completed"
            ? "Closed"
            : o.status;
        if (norm !== statusFilter) return false;
      }
      if (party && !(o.partyName || "").toLowerCase().includes(party)) {
        return false;
      }
      if (orderDateRange.from || orderDateRange.to) {
        const d = new Date(o.orderDate);
        if (orderDateRange.from) {
          const f = new Date(orderDateRange.from);
          f.setHours(0, 0, 0, 0);
          if (d < f) return false;
        }
        if (orderDateRange.to) {
          const t = new Date(orderDateRange.to);
          t.setHours(23, 59, 59, 999);
          if (d > t) return false;
        }
      }
      if (expDateRange.from || expDateRange.to) {
        if (!o.expReqDate) return false;
        const d = new Date(o.expReqDate);
        if (expDateRange.from) {
          const f = new Date(expDateRange.from);
          f.setHours(0, 0, 0, 0);
          if (d < f) return false;
        }
        if (expDateRange.to) {
          const t = new Date(expDateRange.to);
          t.setHours(23, 59, 59, 999);
          if (d > t) return false;
        }
      }
      if (g) {
        const hay = [
          o.orderNo,
          o.lotNo,
          o.productSku,
          ...mats.map((m) => m.materialName),
          o.partyName,
          o.referenceNo,
          o.preparedBy,
          o.status,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(g)) return false;
      }
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      const tA = new Date(a.createdAt || a.orderDate).getTime();
      const tB = new Date(b.createdAt || b.orderDate).getTime();
      return sortAsc ? tA - tB : tB - tA;
    });
    return sorted;
  }, [
    orders,
    productSkuFilter,
    lotFilter,
    statusFilter,
    partyFilter,
    orderDateRange,
    expDateRange,
    globalSearch,
    sortAsc,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedOrders = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredOrders.slice(start, start + pageSize);
  }, [filteredOrders, safePage, pageSize]);

  const sumOrderQty = useMemo(
    () => filteredOrders.reduce((s, o) => s + Number(o.orderQty || 0), 0),
    [filteredOrders]
  );

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeletingId(deleteTarget.id);
    try {
      await cuttingOrderService.remove(deleteTarget.id);
      setOrders((prev) => prev.filter((o) => o.id !== deleteTarget.id));
      toast.success(`Deleted ${deleteTarget.orderNo}.`);
      setDeleteTarget(null);
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete order");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <DashboardLayout fitViewport title="Order [ Cutting ]">
      <div className="h-full min-h-0 flex flex-col gap-3 overflow-hidden font-sans min-w-0 w-full">
        {/* Card 1: Top Header */}
        <section className="min-w-0 w-full rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/30 shrink-0">
                <ClipboardList className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
              </div>
              <div className="min-w-0 space-y-1.5">
                <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black tracking-tight text-[#0A0E1A] dark:text-white">
                  Order [ Cutting ]
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  Manage Cutting Process Order
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                router.push("/dashboard/production/in-house/cutting/order/create")
              }
              className="inline-flex w-full md:w-auto min-h-[40px] min-[425px]:h-11 items-center justify-center gap-1.5 rounded-2xl border border-transparent bg-[#E8C16D] dark:bg-[#F5C451] px-3.5 sm:px-4 text-xs min-[425px]:text-sm font-bold text-[#0A0E1A] dark:text-[#080B11] transition-all shadow-xs hover:bg-[#d4af5a] dark:hover:bg-[#e0b040] active:scale-[0.98] cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4 stroke-[2.5] !text-[#0A0E1A]" />
              <span className="!text-[#0A0E1A]">Create</span>
            </button>
          </div>
        </section>

        {/* Card 2: Filters & Toolbar */}
        <section className="min-w-0 w-full rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 sm:p-4 shadow-sm">
          {/* Mobile, Tablet & Laptop (< 1280px) */}
          <div className="xl:hidden space-y-2.5">
            <div className="relative flex flex-wrap items-center gap-2">
              {/* Global Search */}
              <div className="relative order-1 w-full min-[375px]:flex-1 min-[375px]:w-auto min-[425px]:min-w-[110px] md:order-2">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  aria-label="Global search"
                  type="text"
                  value={globalSearch}
                  onChange={(e) => {
                    setGlobalSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Global search..."
                  className="w-full h-10 sm:h-11 pl-8 pr-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                />
              </div>

              {/* Filters Toggle */}
              <button
                type="button"
                onClick={() => setFiltersOpen((o) => !o)}
                aria-expanded={filtersOpen}
                title="Filters"
                className={`order-2 flex-1 min-[375px]:flex-none min-[375px]:w-10 min-[425px]:order-3 md:order-1 md:w-11 inline-flex h-10 sm:h-11 items-center justify-center gap-1.5 px-3 min-[375px]:px-0 rounded-2xl border text-xs font-bold transition-all cursor-pointer shrink-0 ${
                  filtersOpen ||
                  Boolean(
                    productSkuFilter ||
                      lotFilter ||
                      statusFilter !== "ALL" ||
                      partyFilter ||
                      orderDateRange.from ||
                      orderDateRange.to ||
                      expDateRange.from ||
                      expDateRange.to
                  )
                    ? "border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D]"
                    : "border-[#E7E0D2] dark:border-white/[0.1] bg-[#FFF9EC]/60 dark:bg-[#1A160E]/60 text-[#B88728] dark:text-[#E8C16D]"
                }`}
              >
                <Filter className="w-4 h-4 shrink-0" />
                <span className="inline min-[375px]:hidden">Filters</span>
              </button>

              {/* Columns + Settings + Reset */}
              <div className="order-3 shrink-0 min-[375px]:w-full min-[425px]:order-2 min-[425px]:w-auto md:order-3 flex items-center gap-2">
                <div data-cutting-cols className="static sm:relative flex-1 min-[425px]:flex-none">
                  <button
                    type="button"
                    onClick={() => {
                      setColsOpen((o) => !o);
                      setSettingsOpen(false);
                    }}
                    title="Columns"
                    className="w-full min-[375px]:w-full min-[425px]:w-auto inline-flex items-center justify-center gap-1.5 h-10 sm:h-11 px-2.5 min-[375px]:px-3.5 min-[425px]:px-3 md:px-3.5 text-xs font-bold rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white cursor-pointer hover:border-[#E8C16D] transition"
                  >
                    <Columns3 className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D] shrink-0" />
                    <span className="hidden min-[375px]:inline">Columns</span>
                  </button>
                  {colsOpen && (
                    <div className="absolute left-0 right-0 top-full sm:left-auto sm:right-0 sm:top-auto mt-1.5 z-40 w-auto sm:w-48 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#111827] shadow-2xl p-1.5 text-xs">
                      <p className="px-2.5 py-1.5 text-[11px] font-bold text-[#0A0E1A] dark:text-white border-b border-[#E7E0D2]/60 dark:border-white/[0.08] mb-1">
                        Toggle Columns
                      </p>
                      {COLS_LIST.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() =>
                            setVisibleCols((p) => ({ ...p, [c]: !p[c] }))
                          }
                          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl hover:bg-[#FAF8F4] dark:hover:bg-white/[0.06] text-[#0A0E1A] dark:text-slate-200 cursor-pointer"
                        >
                          <Check
                            className={`w-3.5 h-3.5 ${
                              visibleCols[c]
                                ? "text-[#E8C16D] opacity-100"
                                : "opacity-0"
                            }`}
                          />
                          <span>{c}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div data-cutting-settings className="static sm:relative shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setSettingsOpen((o) => !o);
                      setColsOpen(false);
                    }}
                    title="Table Settings"
                    className="h-10 w-10 sm:h-11 sm:w-11 inline-flex items-center justify-center rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#B88728] dark:text-[#F5C451] hover:border-[#E8C16D] cursor-pointer transition"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                  </button>
                  {settingsOpen && (
                    <div className="absolute left-0 right-0 top-full sm:left-auto sm:right-0 sm:top-auto mt-1.5 z-40 w-auto sm:w-52 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#111827] shadow-2xl p-1.5 text-xs">
                      <p className="px-2.5 py-1.5 text-[11px] font-bold text-[#0A0E1A] dark:text-white border-b border-[#E7E0D2]/60 dark:border-white/[0.08] mb-1">
                        Table Settings
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setSortAsc((s) => !s);
                          setSettingsOpen(false);
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl hover:bg-[#FAF8F4] dark:hover:bg-white/[0.06] text-[#0A0E1A] dark:text-slate-200 cursor-pointer"
                      >
                        <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
                        <span>Toggle Date Sort</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setProductSkuFilter("");
                          setLotFilter("");
                          setStatusFilter("ALL");
                          setPartyFilter("");
                          setOrderDateRange({});
                          setExpDateRange({});
                          setGlobalSearch("");
                          setPage(1);
                          setSettingsOpen(false);
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl hover:bg-[#FAF8F4] dark:hover:bg-white/[0.06] text-[#0A0E1A] dark:text-slate-200 cursor-pointer"
                      >
                        <Filter className="w-3.5 h-3.5 text-slate-400" />
                        <span>Clear All Filters</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setVisibleCols({
                            OrderNo: true,
                            LotProduct: true,
                            Date: true,
                            Size: true,
                            OrderQty: true,
                            PartyName: true,
                            ExpRequiredDate: true,
                            PreparedBy: true,
                          });
                          setSettingsOpen(false);
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl hover:bg-[#FAF8F4] dark:hover:bg-white/[0.06] text-[#0A0E1A] dark:text-slate-200 cursor-pointer"
                      >
                        <PinOff className="w-3.5 h-3.5 text-slate-400" />
                        <span>Reset Columns</span>
                      </button>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={fetchOrders}
                  title="Refresh"
                  className="h-10 w-10 sm:h-11 sm:w-11 shrink-0 inline-flex items-center justify-center rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50/60 dark:bg-rose-500/10 text-rose-500 hover:bg-rose-100 dark:hover:bg-rose-500/20 cursor-pointer transition"
                >
                  <RotateCcw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
                </button>
              </div>
            </div>

            {filtersOpen && (
              <div className="pt-2.5 border-t border-[#E7E0D2]/60 dark:border-white/[0.06] grid grid-cols-2 md:grid-cols-3 gap-2">
                {/* Product SKU */}
                <div className="relative min-w-0">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={productSkuFilter}
                    onChange={(e) => {
                      setProductSkuFilter(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Product SKU"
                    className="w-full h-10 sm:h-11 pl-8 pr-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                  />
                </div>

                {/* LotNo */}
                <div className="relative min-w-0">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={lotFilter}
                    onChange={(e) => {
                      setLotFilter(e.target.value);
                      setPage(1);
                    }}
                    placeholder="LotNo"
                    className="w-full h-10 sm:h-11 pl-8 pr-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                  />
                </div>

                {/* Status */}
                <div className="min-w-0">
                  <ThemeSelectDropdown
                    value={statusFilter}
                    onChange={(v) => {
                      setStatusFilter(v);
                      setPage(1);
                    }}
                    options={STATUS_OPTIONS}
                    placeholder="Status"
                    searchable
                    searchPlaceholder="Search select..."
                    usePortal
                    className="w-full"
                    buttonClassName="w-full justify-between h-10 sm:h-11 px-3 text-xs font-semibold rounded-2xl border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
                  />
                </div>

                {/* Party */}
                <div className="relative min-w-0">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={partyFilter}
                    onChange={(e) => {
                      setPartyFilter(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Party"
                    className="w-full h-10 sm:h-11 pl-8 pr-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                  />
                </div>

                {/* Order Date */}
                <DateRangePicker
                  from={orderDateRange.from}
                  to={orderDateRange.to}
                  onChange={(r) => {
                    setOrderDateRange(r);
                    setPage(1);
                  }}
                  onClear={() => setOrderDateRange({})}
                  placeholder="Order Date"
                  className="col-span-2 min-[425px]:col-span-1 w-full min-w-0 sm:min-w-0"
                  triggerClassName="w-full min-w-0 sm:min-w-0 h-10 sm:h-11 px-3 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11]"
                />

                {/* Exp.Required Date */}
                <DateRangePicker
                  from={expDateRange.from}
                  to={expDateRange.to}
                  onChange={(r) => {
                    setExpDateRange(r);
                    setPage(1);
                  }}
                  onClear={() => setExpDateRange({})}
                  placeholder="Exp.Required Date"
                  className="col-span-2 min-[425px]:col-span-1 w-full min-w-0 sm:min-w-0"
                  triggerClassName="w-full min-w-0 sm:min-w-0 h-10 sm:h-11 px-3 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11]"
                />
              </div>
            )}
          </div>

          {/* Desktop (>= 1280px): Original Bar */}
          <div className="hidden xl:flex flex-wrap 2xl:flex-nowrap items-center justify-between gap-2">
            <div className="contents 2xl:flex 2xl:flex-nowrap 2xl:items-center 2xl:gap-2 2xl:flex-1 min-w-0">
              <span className="grid h-10 w-10 sm:h-11 sm:w-11 place-items-center rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] shrink-0">
                <Filter className="w-3.5 h-3.5" />
              </span>

              <div className="contents 2xl:flex 2xl:flex-wrap 2xl:items-center gap-2 flex-1 min-w-0">
                {/* Product SKU */}
                <div className="relative flex-1 min-w-[115px] sm:min-w-[160px] xl:min-w-[140px] 2xl:flex-1 2xl:min-w-[115px] 2xl:max-w-[165px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={productSkuFilter}
                    onChange={(e) => {
                      setProductSkuFilter(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Product SKU"
                    className="w-full h-10 sm:h-11 pl-8 pr-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                  />
                </div>

                {/* LotNo */}
                <div className="relative flex-1 min-w-[100px] sm:min-w-[140px] xl:min-w-[120px] 2xl:flex-1 2xl:min-w-[105px] 2xl:max-w-[145px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={lotFilter}
                    onChange={(e) => {
                      setLotFilter(e.target.value);
                      setPage(1);
                    }}
                    placeholder="LotNo"
                    className="w-full h-10 sm:h-11 pl-8 pr-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                  />
                </div>

                {/* Status */}
                <div className="w-[calc(50%-4px)] sm:w-36 xl:w-32 min-w-0">
                  <ThemeSelectDropdown
                    value={statusFilter}
                    onChange={(v) => {
                      setStatusFilter(v);
                      setPage(1);
                    }}
                    options={STATUS_OPTIONS}
                    placeholder="Status"
                    searchable
                    searchPlaceholder="Search select..."
                    usePortal
                    className="w-full"
                    buttonClassName="w-full justify-between h-10 sm:h-11 px-3 text-xs font-semibold rounded-2xl border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
                  />
                </div>

                {/* Party */}
                <div className="relative w-[calc(50%-4px)] sm:w-auto sm:flex-1 sm:min-w-[175px] xl:min-w-[140px] 2xl:flex-1 2xl:min-w-[115px] 2xl:max-w-[165px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={partyFilter}
                    onChange={(e) => {
                      setPartyFilter(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Party"
                    className="w-full h-10 sm:h-11 pl-8 pr-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                  />
                </div>

                {/* Line break between filter row 1 and row 2 at xl (1280-1535px) only */}
                <div className="hidden xl:block 2xl:hidden basis-full h-0" />

                {/* Order Date */}
                <DateRangePicker
                  from={orderDateRange.from}
                  to={orderDateRange.to}
                  onChange={(r) => {
                    setOrderDateRange(r);
                    setPage(1);
                  }}
                  onClear={() => setOrderDateRange({})}
                  placeholder="Order Date"
                  className="w-[calc(50%-4px)] sm:w-auto sm:flex-1 min-w-0 2xl:w-auto 2xl:min-w-[140px]"
                  triggerClassName="w-full min-w-0 sm:min-w-[175px] xl:min-w-[145px] 2xl:min-w-[140px] h-10 sm:h-11 px-3 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11]"
                />

                {/* Exp.Required Date */}
                <DateRangePicker
                  from={expDateRange.from}
                  to={expDateRange.to}
                  onChange={(r) => {
                    setExpDateRange(r);
                    setPage(1);
                  }}
                  onClear={() => setExpDateRange({})}
                  placeholder="Exp.Required Date"
                  className="w-[calc(50%-4px)] sm:w-auto sm:flex-1 min-w-0 2xl:w-auto 2xl:min-w-[165px]"
                  triggerClassName="w-full min-w-0 sm:min-w-[190px] xl:min-w-[165px] 2xl:min-w-[165px] h-10 sm:h-11 px-3 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 w-full xl:contents 2xl:flex 2xl:w-auto shrink-0">
              <div className="relative flex-1 xl:flex-none xl:w-48 2xl:w-44">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={globalSearch}
                  onChange={(e) => {
                    setGlobalSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Global search..."
                  className="w-full h-10 sm:h-11 pl-8 pr-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                />
              </div>

              <div data-cutting-cols className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setColsOpen((o) => !o);
                    setSettingsOpen(false);
                  }}
                  className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-3.5 text-xs font-bold rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white cursor-pointer hover:border-[#E8C16D] transition"
                >
                  <Columns3 className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                  <span>Columns</span>
                </button>
                {colsOpen && (
                  <div className="absolute right-0 mt-1.5 z-40 w-48 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#111827] shadow-2xl p-1.5 text-xs">
                    <p className="px-2.5 py-1.5 text-[11px] font-bold text-[#0A0E1A] dark:text-white border-b border-[#E7E0D2]/60 dark:border-white/[0.08] mb-1">
                      Toggle Columns
                    </p>
                    {COLS_LIST.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() =>
                          setVisibleCols((p) => ({ ...p, [c]: !p[c] }))
                        }
                        className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl hover:bg-[#FAF8F4] dark:hover:bg-white/[0.06] text-[#0A0E1A] dark:text-slate-200 cursor-pointer"
                      >
                        <Check
                          className={`w-3.5 h-3.5 ${
                            visibleCols[c]
                              ? "text-[#E8C16D] opacity-100"
                              : "opacity-0"
                          }`}
                        />
                        <span>{c}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div data-cutting-settings className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setSettingsOpen((o) => !o);
                    setColsOpen(false);
                  }}
                  title="Table Settings"
                  className="h-10 w-10 sm:h-11 sm:w-11 inline-flex items-center justify-center rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-slate-500 hover:border-[#E8C16D] cursor-pointer transition"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                </button>
                {settingsOpen && (
                  <div className="absolute right-0 mt-1.5 z-40 w-52 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#111827] shadow-2xl p-1.5 text-xs">
                    <p className="px-2.5 py-1.5 text-[11px] font-bold text-[#0A0E1A] dark:text-white border-b border-[#E7E0D2]/60 dark:border-white/[0.08] mb-1">
                      Table Settings
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSortAsc((s) => !s);
                        setSettingsOpen(false);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl hover:bg-[#FAF8F4] dark:hover:bg-white/[0.06] text-[#0A0E1A] dark:text-slate-200 cursor-pointer"
                    >
                      <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
                      <span>Toggle Date Sort</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProductSkuFilter("");
                        setLotFilter("");
                        setStatusFilter("ALL");
                        setPartyFilter("");
                        setOrderDateRange({});
                        setExpDateRange({});
                        setGlobalSearch("");
                        setPage(1);
                        setSettingsOpen(false);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl hover:bg-[#FAF8F4] dark:hover:bg-white/[0.06] text-[#0A0E1A] dark:text-slate-200 cursor-pointer"
                    >
                      <Filter className="w-3.5 h-3.5 text-slate-400" />
                      <span>Clear All Filters</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setVisibleCols({
                          OrderNo: true,
                          LotProduct: true,
                          Date: true,
                          Size: true,
                          OrderQty: true,
                          PartyName: true,
                          ExpRequiredDate: true,
                          PreparedBy: true,
                        });
                        setSettingsOpen(false);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl hover:bg-[#FAF8F4] dark:hover:bg-white/[0.06] text-[#0A0E1A] dark:text-slate-200 cursor-pointer"
                    >
                      <PinOff className="w-3.5 h-3.5 text-slate-400" />
                      <span>Reset Columns</span>
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={fetchOrders}
                title="Refresh"
                className="h-10 w-10 sm:h-11 sm:w-11 inline-flex items-center justify-center rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50/60 dark:bg-rose-500/10 text-rose-500 hover:bg-rose-100 dark:hover:bg-rose-500/20 cursor-pointer transition"
              >
                <RotateCcw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              </button>
            </div>
          </div>
        </section>

        {/* Card 3: Table + Sum + Pagination */}
        <section className="min-w-0 w-full rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 w-full overflow-auto custom-scrollbar">
            <table className="w-full text-left border-collapse min-w-[980px] font-sans text-sm">
              <thead>
 <tr className="border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] text-sm font-bold tracking-wider text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap">
 <th className="py-2.5 sm:py-3 px-4 text-left w-12">NO.</th>
 {visibleCols.OrderNo && <th className="py-2.5 sm:py-3 px-4 text-left">ORDER NO.</th>}
 {visibleCols.LotProduct && <th className="py-2.5 sm:py-3 px-4 text-left">LOT NO. &amp; PRODUCT SKU.</th>}
 {visibleCols.Date && <th className="py-2.5 sm:py-3 px-4 text-left">DATE.</th>}
 {visibleCols.Size && <th className="py-2.5 sm:py-3 px-4 text-left">SIZE.</th>}
 {visibleCols.OrderQty && (
 <th className="py-2.5 sm:py-3 px-4 text-left">
 <span className="inline-flex items-center gap-1 justify-start">
 <Calculator className="w-3 h-3 opacity-70" />
 <span>ORDER QTY.</span>
 </span>
 </th>
 )}
 {visibleCols.PartyName && <th className="py-2.5 sm:py-3 px-4 text-left">PARTY NAME.</th>}
 {visibleCols.ExpRequiredDate && <th className="py-2.5 sm:py-3 px-4 text-left">EXP. REQUIRED DATE.</th>}
 {visibleCols.PreparedBy && <th className="py-2.5 sm:py-3 px-4 text-left">PREPARED BY.</th>}
 <th className="py-2.5 sm:py-3 px-3 text-left w-14">ACTIONS</th>
 </tr>
 </thead>
              <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.05] bg-white dark:bg-[#0F1626] text-sm">
                {loading ? (
                  <tr>
                    <td colSpan={10} className="py-12 text-center text-slate-400">
                      Loading cutting orders...
                    </td>
                  </tr>
                ) : paginatedOrders.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-12 text-center text-slate-400">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <div className="grid h-11 w-11 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/30">
                          <ClipboardList className="w-5 h-5" />
                        </div>
                        <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                          No cutting orders found
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  paginatedOrders.map((o, idx) => {
                    const sizes = extractSizes(o);
                    const statusBadgeLabel =
                      o.status === "Pending"
                        ? "Open"
                        : o.status === "Partial"
                        ? "Paused"
                        : o.status === "Completed"
                        ? "Closed"
                        : o.status;
                    return (
                      <tr
                        key={o.id}
                        className="hover:bg-[#FFFDF7] dark:hover:bg-white/[0.02] transition-colors"
                      >
                        <td className="py-3 px-4 text-left font-mono text-slate-500">
                          {(safePage - 1) * pageSize + idx + 1}
                        </td>
                        {visibleCols.OrderNo && (
                          <td className="py-3 px-4 whitespace-nowrap text-left">
                            <button
                              type="button"
                              onClick={() =>
                                router.push(
                                  `/dashboard/production/in-house/cutting/order/view/${o.id}`
                                )
                              }
                              className="inline-flex items-center px-2.5 py-0.5 rounded-full border border-[#E8C16D]/50 bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] font-mono font-bold text-[11px] hover:bg-[#FFF3D6] dark:hover:bg-[#262014] cursor-pointer transition-colors"
                            >
                              {o.orderNo}
                            </button>
                          </td>
                        )}
                        {visibleCols.LotProduct && (
                          <td className="py-3 px-4 text-left">
                            {o.lotNo ? (
                              <div className="space-y-0.5">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-mono font-bold text-[#0A0E1A] dark:text-white">
                                    • {o.lotNo}
                                  </span>
                                  <span
                                    className={`inline-flex px-1.5 py-0.2 rounded-full text-[9px] font-bold border ${
                                      o.status === "Completed"
                                        ? "bg-slate-500/15 text-slate-400 border-slate-500/30"
                                        : "bg-emerald-500/15 text-emerald-500 border-emerald-500/30"
                                    }`}
                                  >
                                    {statusBadgeLabel}
                                  </span>
                                </div>
                                {o.productSku && (
                                  <p className="text-[10px] text-slate-400 font-mono">
                                    {o.productSku}
                                  </p>
                                )}
                              </div>
                            ) : (
                              <span className="text-slate-400">-</span>
                            )}
                          </td>
                        )}
                        {visibleCols.Date && (
                          <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap text-left">
                            {fmtDate(o.orderDate)}
                          </td>
                        )}
                        {visibleCols.Size && (
                          <td className="py-3 px-4 text-left">
                            {sizes.length > 0 ? (
                              <div className="flex flex-wrap items-center gap-1">
                                {sizes.map((sz) => (
                                  <span
                                    key={sz}
                                    className="inline-flex items-center justify-start px-2 py-0.5 rounded-md border border-[#E7E0D2] dark:border-white/[0.12] bg-slate-50 dark:bg-white/[0.04] font-mono text-[10px] font-bold text-[#0A0E1A] dark:text-slate-200"
                                  >
                                    {sz}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="text-slate-400">-</span>
                            )}
                          </td>
                        )}
                        {visibleCols.OrderQty && (
                          <td className="py-3 px-4 text-left font-mono font-bold text-[#0A0E1A] dark:text-white whitespace-nowrap">
                            {Number(o.orderQty || 0).toFixed(2)}
                          </td>
                        )}
                        {visibleCols.PartyName && (
                          <td className="py-3 px-4 font-bold text-[#0A0E1A] dark:text-slate-200 whitespace-nowrap text-left">
                            {o.partyName || "-"}
                          </td>
                        )}
                        {visibleCols.ExpRequiredDate && (
                          <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap text-left">
                            {fmtDate(o.expReqDate)}
                          </td>
                        )}
                        {visibleCols.PreparedBy && (
                          <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap text-left">
                            {o.preparedBy || "-"}
                          </td>
                        )}
                        <td className="py-3 px-3 text-left">
                          <button
                            type="button"
                            onClick={(e) => {
                              const rect = (
                                e.currentTarget as HTMLButtonElement
                              ).getBoundingClientRect();
                              setActionMenu((prev) =>
                                prev?.order.id === o.id
                                  ? null
                                  : {
                                      order: o,
                                      top: rect.bottom + 6,
                                      left: Math.max(12, rect.right - 180),
                                    }
                              );
                            }}
                            title="Actions"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-[#0A0E1A] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.08] cursor-pointer transition-colors"
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              <tfoot>
                <tr className="border-t border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE]/70 dark:bg-[#080B11]/60 text-xs sm:text-sm font-bold">
                  <td className="py-3 sm:py-3.5.5 px-4 font-mono text-[#0A0E1A] dark:text-white" colSpan={2}>
                    Total. {filteredOrders.length}
                  </td>
                  {visibleCols.LotProduct && <td className="py-3 sm:py-3.5.5 px-4 text-left" />}
                  {visibleCols.Date && <td className="py-3 sm:py-3.5.5 px-4 text-left" />}
                  {visibleCols.Size && (
                    <td className="py-3 sm:py-3.5.5 px-4 text-left text-slate-500">Sum.</td>
                  )}
                  {visibleCols.OrderQty && (
                    <td className="py-3 sm:py-3.5.5 px-4 text-left font-mono text-[#0A0E1A] dark:text-white whitespace-nowrap">
                      {sumOrderQty.toFixed(2)}
                    </td>
                  )}
                  {visibleCols.PartyName && <td className="py-3 sm:py-3.5.5 px-4 text-left" />}
                  {visibleCols.ExpRequiredDate && <td className="py-3 sm:py-3.5.5 px-4 text-left" />}
                  {visibleCols.PreparedBy && <td className="py-3 sm:py-3.5.5 px-4 text-left" />}
                  <td className="py-3 sm:py-3.5.5 px-3 text-left" />
                </tr>
              </tfoot>
            </table>
          </div>

          <Pagination
            page={safePage}
            totalPages={totalPages}
            totalRecords={filteredOrders.length}
            pageSize={pageSize}
            itemName="entries"
            variant="theme"
            onPageChange={setPage}
            onPageSizeChange={(sz) => {
              setPageSize(sz);
              setPage(1);
            }}
            className="px-3 sm:px-6 py-3 border-t border-[#E7E0D2]/70 dark:border-white/[0.08] bg-[#FEFAEE]/40 dark:bg-[#080B11]/40"
          />
        </section>
      </div>

      {actionMenu &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={actionMenuRef}
            style={{
              position: "fixed",
              top: actionMenu.top,
              left: actionMenu.left,
              zIndex: 9999,
            }}
            className="w-48 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#171C28] shadow-2xl p-1.5 text-xs space-y-0.5"
          >
            <button
              type="button"
              onClick={() => {
                const id = actionMenu.order.id;
                setActionMenu(null);
                router.push(
                  `/dashboard/production/in-house/cutting/order/view/${id}`
                );
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-[#FAF8F4] dark:hover:bg-white/[0.06] font-semibold cursor-pointer transition-colors"
            >
              <FileText className="w-3.5 h-3.5 text-slate-400" />
              <span>View</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const id = actionMenu.order.id;
                setActionMenu(null);
                router.push(
                  `/dashboard/production/in-house/cutting/order/create?id=${id}`
                );
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-[#FAF8F4] dark:hover:bg-white/[0.06] font-semibold cursor-pointer transition-colors"
            >
              <Pencil className="w-3.5 h-3.5 text-slate-400" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                const target = actionMenu.order;
                setActionMenu(null);
                try {
                  const updated = await cuttingOrderService.update(target.id, {
                    status: "Completed",
                    cutQty: target.orderQty,
                  });
                  setOrders((prev) =>
                    prev.map((o) => (o.id === target.id ? updated : o))
                  );
                  toast.success(`${target.orderNo} marked as Completed.`);
                } catch (err: any) {
                  toast.error(err?.message || "Failed to update order");
                }
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 font-semibold cursor-pointer transition-colors"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Mark Completed</span>
            </button>
            <div className="my-1 border-t border-[#E7E0D2]/60 dark:border-white/[0.08]" />
            <button
              type="button"
              onClick={() => {
                const target = actionMenu.order;
                setActionMenu(null);
                setDeleteTarget(target);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 font-semibold cursor-pointer transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          </div>,
          document.body
        )}

      <DeleteConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Cutting Order"
        itemLabel={deleteTarget?.orderNo}
        loading={Boolean(deleteTarget && deletingId === deleteTarget.id)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </DashboardLayout>
  );
}
