"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  ArrowUpDown,
  Calculator,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Clock,
  Columns3,
  Copy,
  Filter,
  Layers,
  LayoutGrid,
  Package,
  PinOff,
  PlayCircle,
  Plus,
  Scan,
  Search,
  SlidersHorizontal,
  Table2,
  Trash2,
  User,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import DateRangePicker from "@/components/ui/DateRangePicker";
import Pagination from "@/components/ui/Pagination";
import ThemeSelectDropdown, {
  ThemeSelectOption,
} from "@/components/ui/ThemeSelectDropdown";
import CreateProductionTargetDrawer from "./components/CreateProductionTargetDrawer";
import ViewProductionTargetDrawer from "./components/ViewProductionTargetDrawer";
import {
  PartyOptionItem,
  ProductionTargetRecord,
  SkuOptionItem,
  productionTargetService,
} from "./services/productionTarget.service";

function fmtDate(val?: string | null): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "-";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`;
}

function formatPtNo(lotNo: string, startDate?: string | null): string {
  const d = startDate ? new Date(startDate) : new Date();
  const yr = Number.isNaN(d.getTime()) ? new Date().getFullYear() : d.getFullYear();
  const month = Number.isNaN(d.getTime()) ? new Date().getMonth() + 1 : d.getMonth() + 1;
  const fyStart = month >= 4 ? yr : yr - 1;
  const numMatch = String(lotNo || "").match(/(\d+)$/);
  const num = numMatch ? String(parseInt(numMatch[1], 10)) : "1";
  return `PT/${fyStart}-${fyStart + 1}/${num}`;
}

function computeProgress(target: ProductionTargetRecord) {
  const start = new Date(target.startDate || target.createdAt || Date.now());
  const exp = target.expCompletionDate ? new Date(target.expCompletionDate) : start;
  const now = new Date();
  const msDay = 86400000;
  const totalDays = Math.max(0, Math.round((exp.getTime() - start.getTime()) / msDay));
  const elapsedDays = Math.max(0, Math.round((now.getTime() - start.getTime()) / msDay));
  const isCompleted = target.status === "Completed";
  const isOverdue =
    !isCompleted &&
    Boolean(target.expCompletionDate) &&
    now.getTime() > exp.getTime() + msDay;
  const pct = isCompleted
    ? 100
    : totalDays > 0
    ? Math.min(100, Math.round((elapsedDays / totalDays) * 100))
    : elapsedDays > 0
    ? 100
    : 10;
  return { elapsedDays, totalDays, pct, isCompleted, isOverdue };
}

type AggFnName = "Sum" | "Average" | "Minimum" | "Maximum" | "Count" | "Unique" | "Median";

const AGG_FUNCTIONS: { name: AggFnName; desc: string }[] = [
  { name: "Sum", desc: "Total of all values" },
  { name: "Average", desc: "Mean value" },
  { name: "Minimum", desc: "Smallest value" },
  { name: "Maximum", desc: "Largest value" },
  { name: "Count", desc: "Number of rows" },
  { name: "Unique", desc: "Count of distinct values" },
  { name: "Median", desc: "Middle value" },
];

function computeAggValue(
  rows: ProductionTargetRecord[],
  field: "ProductSKU" | "Quantity",
  fn: AggFnName
): string {
  if (rows.length === 0) return "0";
  if (field === "ProductSKU") {
    const vals = rows.map((r) => r.productSku).filter(Boolean);
    if (fn === "Count") return String(vals.length);
    if (fn === "Unique") return String(new Set(vals).size);
    return String(vals.length);
  }
  const nums = rows.map((r) => Number(r.totalQty || 0)).sort((a, b) => a - b);
  if (fn === "Count") return String(nums.length);
  if (fn === "Unique") return String(new Set(nums).size);
  if (fn === "Sum") return String(nums.reduce((s, n) => s + n, 0));
  if (fn === "Average") return (nums.reduce((s, n) => s + n, 0) / nums.length).toFixed(2);
  if (fn === "Minimum") return String(nums[0]);
  if (fn === "Maximum") return String(nums[nums.length - 1]);
  const mid = Math.floor(nums.length / 2);
  const med = nums.length % 2 !== 0 ? nums[mid] : (nums[mid - 1] + nums[mid]) / 2;
  return String(med);
}

const STATUS_OPTIONS: ThemeSelectOption[] = [
  { value: "ALL", label: "All Status" },
  { value: "Pending", label: "Pending" },
  { value: "Completed", label: "Completed" },
  { value: "In Progress", label: "In Progress" },
];

const MODE_OPTIONS: ThemeSelectOption[] = [
  { value: "ALL", label: "All Modes" },
  { value: "In House", label: "In House" },
  { value: "Job Work", label: "Job Work" },
  { value: "Purchase", label: "Purchase" },
];

const SORT_OPTIONS: ThemeSelectOption[] = [
  { value: "NEWEST", label: "Newest First" },
  { value: "OLDEST", label: "Oldest First" },
  { value: "LOT_ASC", label: "Lot No. A-Z" },
  { value: "QTY_DESC", label: "Highest Qty" },
];

export default function ProductionTargetView() {
  const [loading, setLoading] = useState(true);
  const [targets, setTargets] = useState<ProductionTargetRecord[]>([]);
  const [nextLotNo, setNextLotNo] = useState("LT00001");
  const [skuOptions, setSkuOptions] = useState<SkuOptionItem[]>([]);
  const [parties, setParties] = useState<PartyOptionItem[]>([]);
  const [preparedBy, setPreparedBy] = useState("OrderOS User");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedTarget, setSelectedTarget] = useState<ProductionTargetRecord | null>(null);

  // Filters
  const [lotFilter, setLotFilter] = useState("");
  const [masterSkuFilter, setMasterSkuFilter] = useState("");
  const [productSkuFilter, setProductSkuFilter] = useState("");
  const [colorFilter, setColorFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [modeFilter, setModeFilter] = useState("ALL");
  const [dateRange, setDateRange] = useState<{ from?: Date; to?: Date }>({});
  const [globalSearch, setGlobalSearch] = useState("");
  const [sortBy, setSortBy] = useState("NEWEST");
  const [filtersOpen, setFiltersOpen] = useState(false);

  // View & Pagination
  const [viewMode, setViewMode] = useState<"grid" | "table" | "sets">("grid");
  const [aggregationMode, setAggregationMode] = useState<
    "total_only" | "summary" | "none"
  >("total_only");
  const [footerAggOpen, setFooterAggOpen] = useState(false);
  const [pageSize, setPageSize] = useState(20);
  const [page, setPage] = useState(1);

  // Table View Columns & Column Aggregations
  const [visibleCols, setVisibleCols] = useState({
    ImageUrl: true,
    ProductSKU: true,
    LotNo: true,
    Quantity: true,
    Progress: true,
  });
  const [colAggs, setColAggs] = useState<{
    ProductSKU: AggFnName | null;
    Quantity: AggFnName | null;
  }>({ ProductSKU: null, Quantity: "Sum" });
  const [aggMenuOpen, setAggMenuOpen] = useState(false);
  const [activeAggField, setActiveAggField] = useState<"ProductSKU" | "Quantity" | null>(null);
  const [colsMenuOpen, setColsMenuOpen] = useState(false);
  const [tableSettingsOpen, setTableSettingsOpen] = useState(false);
  const aggMenuRef = useRef<HTMLDivElement>(null);
  const aggBtnRef = useRef<HTMLButtonElement>(null);
  const aggPortalRef = useRef<HTMLDivElement>(null);
  const [aggPos, setAggPos] = useState<{ top: number; left: number; openSubLeft: boolean }>({
    top: 0,
    left: 0,
    openSubLeft: false,
  });
  const colsMenuRef = useRef<HTMLDivElement>(null);
  const tableSettingsRef = useRef<HTMLDivElement>(null);
  const footerAggRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (
        aggMenuRef.current &&
        !aggMenuRef.current.contains(e.target as Node) &&
        (!aggPortalRef.current || !aggPortalRef.current.contains(e.target as Node))
      ) {
        setAggMenuOpen(false);
        setActiveAggField(null);
      }
      if (colsMenuRef.current && !colsMenuRef.current.contains(e.target as Node)) {
        setColsMenuOpen(false);
      }
      if (
        tableSettingsRef.current &&
        !tableSettingsRef.current.contains(e.target as Node)
      ) {
        setTableSettingsOpen(false);
      }
      if (
        footerAggRef.current &&
        !footerAggRef.current.contains(e.target as Node)
      ) {
        setFooterAggOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const fetchTargets = useCallback(async () => {
    try {
      setLoading(true);
      const data = await productionTargetService.getAll();
      setTargets(data.targets || []);
      setNextLotNo(data.nextLotNo || "LT00001");
      setSkuOptions(data.skuOptions || []);
      setParties(data.parties || []);
      setPreparedBy(data.preparedBy || "OrderOS User");
    } catch (err: any) {
      toast.error(err?.message || "Failed to load production targets");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTargets();
  }, [fetchTargets]);

  const filteredTargets = useMemo(() => {
    const g = globalSearch.trim().toLowerCase();
    const list = targets.filter((t) => {
      if (lotFilter && !t.lotNo.toLowerCase().includes(lotFilter.trim().toLowerCase()))
        return false;
      if (
        masterSkuFilter &&
        !(t.masterSku || "").toLowerCase().includes(masterSkuFilter.trim().toLowerCase())
      )
        return false;
      if (
        productSkuFilter &&
        !(t.productSku || "").toLowerCase().includes(productSkuFilter.trim().toLowerCase())
      )
        return false;
      if (
        colorFilter &&
        !(t.color || "").toLowerCase().includes(colorFilter.trim().toLowerCase())
      )
        return false;
      if (
        categoryFilter &&
        !(t.category || "").toLowerCase().includes(categoryFilter.trim().toLowerCase())
      )
        return false;
      if (statusFilter !== "ALL" && t.status !== statusFilter) return false;
      if (modeFilter !== "ALL" && ((t as any).mode || "In House") !== modeFilter)
        return false;

      if (dateRange.from || dateRange.to) {
        const dt = new Date(t.startDate || t.createdAt || "");
        if (!Number.isNaN(dt.getTime())) {
          if (dateRange.from) {
            const f = new Date(dateRange.from);
            f.setHours(0, 0, 0, 0);
            if (dt < f) return false;
          }
          if (dateRange.to) {
            const e = new Date(dateRange.to);
            e.setHours(23, 59, 59, 999);
            if (dt > e) return false;
          }
        }
      }

      if (g) {
        const hay = [
          t.lotNo,
          t.masterSku,
          t.productSku,
          t.color,
          t.category,
          t.partyName,
          t.soRefNo,
          t.refPartySku,
          t.status,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(g)) return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sortBy === "OLDEST") {
      sorted.sort(
        (a, b) =>
          new Date(a.createdAt || a.startDate).getTime() -
          new Date(b.createdAt || b.startDate).getTime()
      );
    } else if (sortBy === "LOT_ASC") {
      sorted.sort((a, b) => a.lotNo.localeCompare(b.lotNo));
    } else if (sortBy === "QTY_DESC") {
      sorted.sort((a, b) => Number(b.totalQty || 0) - Number(a.totalQty || 0));
    } else {
      sorted.sort(
        (a, b) =>
          new Date(b.createdAt || b.startDate).getTime() -
          new Date(a.createdAt || a.startDate).getTime()
      );
    }
    return sorted;
  }, [
    targets,
    lotFilter,
    masterSkuFilter,
    productSkuFilter,
    colorFilter,
    categoryFilter,
    statusFilter,
    modeFilter,
    dateRange,
    globalSearch,
    sortBy,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredTargets.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedTargets = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredTargets.slice(start, start + pageSize);
  }, [filteredTargets, safePage, pageSize]);

  const stats = useMemo(() => {
    const totalLots = filteredTargets.length;
    const completed = filteredTargets.filter((t) => t.status === "Completed").length;
    const inProgress = filteredTargets.filter((t) => t.status !== "Completed").length;
    const totalPcs = filteredTargets.reduce((s, t) => s + Number(t.totalQty || 0), 0);
    const urgentLots = filteredTargets.filter((t) => t.isUrgent).length;
    return { totalLots, completed, inProgress, totalPcs, urgentLots };
  }, [filteredTargets]);

  const groupedSets = useMemo(() => {
    const map = new Map<
      string,
      { key: string; masterSku: string; category: string; items: ProductionTargetRecord[]; totalQty: number }
    >();
    for (const t of filteredTargets) {
      const key = (t.soRefNo || t.masterSku || t.productSku || "Uncategorized").trim();
      if (!map.has(key)) {
        map.set(key, {
          key,
          masterSku: t.masterSku || t.productSku,
          category: t.category || "-",
          items: [],
          totalQty: 0,
        });
      }
      const g = map.get(key)!;
      g.items.push(t);
      g.totalQty += Number(t.totalQty || 0);
    }
    return Array.from(map.values());
  }, [filteredTargets]);

  const handleToggleStatus = async (target: ProductionTargetRecord) => {
    const nextStatus = target.status === "Completed" ? "In Progress" : "Completed";
    try {
      const updated = await productionTargetService.update(target.id, {
        status: nextStatus,
      });
      setTargets((prev) => prev.map((t) => (t.id === target.id ? updated : t)));
      toast.success(`${target.lotNo} marked as ${nextStatus}.`);
    } catch (err: any) {
      toast.error(err?.message || "Failed to update status");
    }
  };

  const handleDelete = async (target: ProductionTargetRecord) => {
    try {
      await productionTargetService.remove(target.id);
      setTargets((prev) => prev.filter((t) => t.id !== target.id));
      toast.success(`Deleted ${target.lotNo}.`);
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete target");
    }
  };

  return (
    <DashboardLayout title="Production Target">
      <div className="space-y-4 font-sans min-w-0 w-full xl:h-[calc(100dvh-148px)] flex flex-col">
        {/* Card 1: Top Header */}
        <section className="relative rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm shrink-0">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/40 shrink-0">
                <ClipboardList className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
              </div>
              <div className="min-w-0 space-y-1.5">
                <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black tracking-tight text-[#0A0E1A] dark:text-white">
                  Production Target
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  Manage Product Production Target
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setSelectedTarget(null);
                setDrawerOpen(true);
              }}
              className="inline-flex w-full md:w-auto min-h-[40px] min-[425px]:h-11 items-center justify-center gap-1.5 rounded-2xl border border-transparent bg-[#E8C16D] dark:bg-[#F5C451] px-3.5 sm:px-4 text-xs min-[425px]:text-sm font-bold text-[#0A0E1A] dark:text-[#080B11] transition-all shadow-xs hover:bg-[#d4af5a] dark:hover:bg-[#e0b040] active:scale-[0.98] cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4 stroke-[2.75] !text-[#0A0E1A]" />
              <span className="!text-[#0A0E1A]">Create</span>
            </button>
          </div>
        </section>

        {/* Card 2: Filters & Toolbar */}
        <section className="relative rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3 sm:p-3.5 shadow-sm space-y-2.5 shrink-0">
          {/* Mobile, Tablet & Laptop (< 1280px): Search + Sort + Collapsible 8-Filter Panel */}
          <div className="xl:hidden space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              {/* Global Search */}
              <div className="relative order-1 w-full min-[375px]:flex-1 min-[375px]:w-auto min-[425px]:min-w-[140px] md:order-2">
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
                  className="w-full h-10 sm:h-11 pl-8 pr-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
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
                    lotFilter ||
                      masterSkuFilter ||
                      productSkuFilter ||
                      colorFilter ||
                      categoryFilter ||
                      statusFilter !== "ALL" ||
                      modeFilter !== "ALL" ||
                      dateRange.from ||
                      dateRange.to
                  )
                    ? "border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D]"
                    : "border-[#E7E0D2] dark:border-white/[0.08] bg-[#FFF9EC]/60 dark:bg-[#1A160E]/60 text-[#B88728] dark:text-[#E8C16D]"
                }`}
              >
                <Filter className="w-4 h-4 shrink-0" />
                <span className="inline min-[375px]:hidden">Filters</span>
              </button>

              {/* Sort Dropdown (Grid View) */}
              {viewMode === "grid" && (
                <ThemeSelectDropdown
                  value={sortBy}
                  onChange={setSortBy}
                  options={SORT_OPTIONS}
                  className="order-3 flex-1 min-w-0 min-[375px]:flex-none min-[375px]:w-full min-[425px]:order-2 min-[425px]:w-36 md:order-3 md:w-40"
                  buttonClassName="w-full justify-between h-10 sm:h-11 px-3 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11]"
                />
              )}
            </div>

            {filtersOpen && (
              <div className="pt-2.5 border-t border-[#E7E0D2]/60 dark:border-white/[0.06] grid grid-cols-2 md:grid-cols-4 gap-2">
                {[
                  { val: lotFilter, set: setLotFilter, ph: "Lot No.", span: false },
                  { val: masterSkuFilter, set: setMasterSkuFilter, ph: "Master SKU.", span: false },
                  { val: productSkuFilter, set: setProductSkuFilter, ph: "Product SKU.", span: false },
                  { val: colorFilter, set: setColorFilter, ph: "Color.", span: false },
                  { val: categoryFilter, set: setCategoryFilter, ph: "Category.", span: true },
                ].map((f) => (
                  <div
                    key={f.ph}
                    className={`relative min-w-0 ${f.span ? "col-span-2 md:col-span-1" : ""}`}
                  >
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      aria-label={f.ph}
                      type="text"
                      value={f.val}
                      onChange={(e) => {
                        f.set(e.target.value);
                        setPage(1);
                      }}
                      placeholder={f.ph}
                      className="w-full h-10 sm:h-11 pl-8 pr-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                    />
                  </div>
                ))}

                <ThemeSelectDropdown
                  value={statusFilter}
                  onChange={(v) => {
                    setStatusFilter(v);
                    setPage(1);
                  }}
                  options={STATUS_OPTIONS}
                  className="w-full min-w-0"
                  buttonClassName="w-full justify-between h-10 sm:h-11 px-3 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11]"
                />

                <ThemeSelectDropdown
                  value={modeFilter}
                  onChange={(v) => {
                    setModeFilter(v);
                    setPage(1);
                  }}
                  options={MODE_OPTIONS}
                  className="w-full min-w-0"
                  buttonClassName="w-full justify-between h-10 sm:h-11 px-3 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11]"
                />

                <DateRangePicker
                  from={dateRange.from}
                  to={dateRange.to}
                  onChange={(r) => {
                    setDateRange(r);
                    setPage(1);
                  }}
                  onClear={() => setDateRange({})}
                  placeholder="Date Range"
                  className="col-span-2 md:col-span-1 w-full min-w-0 sm:min-w-0"
                  triggerClassName="w-full min-w-0 sm:min-w-0 h-10 sm:h-11 py-0 px-3 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11]"
                />
              </div>
            )}
          </div>

          {/* Desktop (>= 1280px): Original 8-Filter Bar */}
          <div className="hidden xl:flex flex-wrap items-center gap-2">
            <div className="grid h-10 w-10 sm:h-11 sm:w-11 place-items-center rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] shrink-0">
              <Filter className="w-4 h-4" />
            </div>

            {[
              { val: lotFilter, set: setLotFilter, ph: "Lot No." },
              { val: masterSkuFilter, set: setMasterSkuFilter, ph: "Master SKU." },
              { val: productSkuFilter, set: setProductSkuFilter, ph: "Product SKU." },
              { val: colorFilter, set: setColorFilter, ph: "Color." },
              { val: categoryFilter, set: setCategoryFilter, ph: "Category." },
            ].map((f) => (
              <div key={f.ph} className="relative flex-1 min-w-[120px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  aria-label="Input field"
                  type="text"
                  value={f.val}
                  onChange={(e) => {
                    f.set(e.target.value);
                    setPage(1);
                  }}
                  placeholder={f.ph}
                  className="w-full h-10 sm:h-11 pl-8 pr-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                />
              </div>
            ))}

            <ThemeSelectDropdown
              value={statusFilter}
              onChange={(v) => {
                setStatusFilter(v);
                setPage(1);
              }}
              options={STATUS_OPTIONS}
              className="flex-1 min-w-[120px]"
              buttonClassName="w-full justify-between h-10 sm:h-11 px-3 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11]"
            />

            <ThemeSelectDropdown
              value={modeFilter}
              onChange={(v) => {
                setModeFilter(v);
                setPage(1);
              }}
              options={MODE_OPTIONS}
              className="flex-1 min-w-[120px]"
              buttonClassName="w-full justify-between h-10 sm:h-11 px-3 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11]"
            />

            <DateRangePicker
              from={dateRange.from}
              to={dateRange.to}
              onChange={(r) => {
                setDateRange(r);
                setPage(1);
              }}
              onClear={() => setDateRange({})}
              placeholder="Select Date Range"
              className="flex-1 sm:flex-none min-w-[180px]"
              triggerClassName="w-full h-10 sm:h-11 sm:h-10 sm:h-11 py-0 px-3.5 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11]"
            />
          </div>

          {viewMode === "sets" ? (
            <div className="pt-2 border-t border-[#E7E0D2]/60 dark:border-white/[0.06] flex items-center justify-end gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-3.5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-slate-600 dark:text-slate-300 font-semibold">
                <Layers className="w-3.5 h-3.5 text-slate-400" />
                <span>{groupedSets.length} sets</span>
              </span>
              <span className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-3.5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-slate-600 dark:text-slate-300 font-semibold">
                <Package className="w-3.5 h-3.5 text-slate-400" />
                <span>{filteredTargets.length} items</span>
              </span>
            </div>
          ) : viewMode === "table" ? (
            <div className="pt-2 border-t border-[#E7E0D2]/60 dark:border-white/[0.06] flex flex-wrap items-center justify-end gap-2">
              <div className="relative w-full sm:w-56">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  aria-label="Global search"
                  type="text"
                  value={globalSearch}
                  onChange={(e) => {
                    setGlobalSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Global search..."
                  className="w-full h-10 sm:h-11 pl-8 pr-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                />
              </div>

                    {/* Aggregations Dropdown */}
                    <div ref={aggMenuRef} className="relative">
                      <button
                        ref={aggBtnRef}
                        type="button"
                        onClick={() => {
                          if (!aggMenuOpen && aggBtnRef.current) {
                            const r = aggBtnRef.current.getBoundingClientRect();
                            const menuW = 224;
                            const subW = 208;
                            const left = Math.max(
                              12,
                              Math.min(r.right - menuW, window.innerWidth - menuW - 12)
                            );
                            const openSubLeft = left + menuW + subW + 16 > window.innerWidth;
                            setAggPos({
                              top: r.bottom + 6,
                              left,
                              openSubLeft,
                            });
                          }
                          setAggMenuOpen((o) => !o);
                          setColsMenuOpen(false);
                        }}
                        className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-3.5 text-xs sm:text-sm font-semibold rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white cursor-pointer hover:border-[#E8C16D] transition"
                      >
                        <Calculator className="w-3.5 h-3.5 text-slate-400" />
                        <span>Aggregations</span>
                        <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                      </button>

                      {aggMenuOpen &&
                        typeof document !== "undefined" &&
                        createPortal(
                          <div
                            ref={aggPortalRef}
                            style={{
                              position: "fixed",
                              top: aggPos.top,
                              left: aggPos.left,
                              zIndex: 9999,
                            }}
                            className="w-56 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#111827] shadow-2xl p-1.5 text-xs"
                          >
                            <p className="px-2.5 py-1.5 text-[11px] font-bold text-[#0A0E1A] dark:text-white border-b border-[#E7E0D2]/60 dark:border-white/[0.08] mb-1">
                              Column Aggregations
                            </p>
                            {(["ProductSKU", "Quantity"] as const).map((field) => {
                              const selectedFn = colAggs[field];
                              return (
                                <div
                                  key={field}
                                  className="relative"
                                  onMouseEnter={() => setActiveAggField(field)}
                                >
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setActiveAggField((cur) =>
                                        cur === field ? null : field
                                      )
                                    }
                                    className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg hover:bg-[#FAF8F4] dark:hover:bg-white/[0.06] text-[#0A0E1A] dark:text-slate-200 cursor-pointer"
                                  >
                                    <span className="inline-flex items-center gap-2">
                                      <span
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setColAggs((prev) => ({
                                            ...prev,
                                            [field]: prev[field]
                                              ? null
                                              : field === "Quantity"
                                              ? "Sum"
                                              : "Count",
                                          }));
                                        }}
                                        className={`w-4 h-4 rounded border inline-flex items-center justify-center ${
                                          selectedFn
                                            ? "bg-[#E8C16D] border-[#E8C16D] text-[#0A0E1A]"
                                            : "border-slate-300 dark:border-white/[0.2]"
                                        }`}
                                      >
                                        {selectedFn && <Check className="w-3 h-3" />}
                                      </span>
                                      <span>{field}</span>
                                    </span>
                                    <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                                  </button>

                                  {activeAggField === field && (
                                    <div
                                      className={`sm:absolute sm:top-0 w-52 max-h-[min(320px,calc(100vh-140px))] overflow-y-auto custom-scrollbar rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#111827] shadow-2xl p-1.5 z-50 ${
                                        aggPos.openSubLeft
                                          ? "sm:right-full sm:mr-1.5"
                                          : "sm:left-full sm:ml-1.5"
                                      }`}
                                    >
                                      <p className="px-2.5 py-1 text-[10px] font-semibold text-slate-400">
                                        Select Functions
                                      </p>
                                      {AGG_FUNCTIONS.map((fn) => (
                                        <button
                                          key={fn.name}
                                          type="button"
                                          onClick={() => {
                                            setColAggs((prev) => ({
                                              ...prev,
                                              [field]:
                                                prev[field] === fn.name
                                                  ? null
                                                  : fn.name,
                                            }));
                                            setAggMenuOpen(false);
                                            setActiveAggField(null);
                                          }}
                                          className={`w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[#FAF8F4] dark:hover:bg-white/[0.06] cursor-pointer ${
                                            selectedFn === fn.name
                                              ? "bg-[#E8C16D]/15 text-[#B88728] dark:text-[#E8C16D]"
                                              : "text-[#0A0E1A] dark:text-white"
                                          }`}
                                        >
                                          <p className="text-xs font-semibold">
                                            {fn.name}
                                          </p>
                                          <p className="text-[10px] text-slate-400">
                                            {fn.desc}
                                          </p>
                                        </button>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>,
                          document.body
                        )}
                    </div>

                    {/* Columns Toggle Dropdown */}
                    <div ref={colsMenuRef} className="static sm:relative">
                      <button
                        type="button"
                        onClick={() => {
                          setColsMenuOpen((o) => !o);
                          setAggMenuOpen(false);
                        }}
                        className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-3.5 text-xs sm:text-sm font-semibold rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white cursor-pointer hover:border-[#E8C16D] transition"
                      >
                        <Columns3 className="w-3.5 h-3.5 text-slate-400" />
                        <span>Columns</span>
                        <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                      </button>

                      {colsMenuOpen && (
                        <div className="absolute left-3 right-3 top-full sm:left-auto sm:right-0 sm:top-auto mt-1.5 z-40 w-auto sm:w-48 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#111827] shadow-2xl p-1.5 text-xs">
                          <p className="px-2.5 py-1.5 text-[11px] font-bold text-[#0A0E1A] dark:text-white border-b border-[#E7E0D2]/60 dark:border-white/[0.08] mb-1">
                            Toggle Columns
                          </p>
                          <p className="px-2.5 py-1 text-[10px] font-semibold text-slate-400">
                            General
                          </p>
                          {(
                            [
                              "ImageUrl",
                              "ProductSKU",
                              "LotNo",
                              "Quantity",
                              "Progress",
                            ] as const
                          ).map((col) => (
                            <button
                              key={col}
                              type="button"
                              onClick={() =>
                                setVisibleCols((prev) => ({
                                  ...prev,
                                  [col]: !prev[col],
                                }))
                              }
                              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-[#FAF8F4] dark:hover:bg-white/[0.06] text-[#0A0E1A] dark:text-slate-200 cursor-pointer"
                            >
                              <Check
                                className={`w-3.5 h-3.5 ${
                                  visibleCols[col]
                                    ? "text-[#E8C16D] opacity-100"
                                    : "opacity-0"
                                }`}
                              />
                              <span>{col}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Table Settings Dropdown */}
                    <div ref={tableSettingsRef} className="static sm:relative">
                      <button
                        type="button"
                        onClick={() => {
                          setTableSettingsOpen((o) => !o);
                          setAggMenuOpen(false);
                          setColsMenuOpen(false);
                        }}
                        title="Table Settings"
                        className={`h-10 w-10 sm:h-11 sm:w-11 inline-flex items-center justify-center rounded-2xl border cursor-pointer transition ${
                          tableSettingsOpen
                            ? "border-[#E8C16D] bg-[#E8C16D]/10 text-[#B88728] dark:text-[#E8C16D]"
                            : "border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-slate-400 hover:border-[#E8C16D]"
                        }`}
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                      </button>

                      {tableSettingsOpen && (
                        <div className="absolute left-3 right-3 top-full sm:left-auto sm:right-0 sm:top-auto mt-1.5 z-40 w-auto sm:w-52 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#111827] shadow-2xl p-1.5 text-xs">
                          <p className="px-2.5 py-1.5 text-[11px] font-bold text-[#0A0E1A] dark:text-white border-b border-[#E7E0D2]/60 dark:border-white/[0.08] mb-1">
                            Table Settings
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setSortBy("NEWEST");
                              setTableSettingsOpen(false);
                            }}
                            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-[#FAF8F4] dark:hover:bg-white/[0.06] text-[#0A0E1A] dark:text-slate-200 cursor-pointer"
                          >
                            <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
                            <span>Clear All Sorting</span>
                          </button>
                          <button
                            type="button"
                            disabled={
                              !lotFilter &&
                              !masterSkuFilter &&
                              !productSkuFilter &&
                              !colorFilter &&
                              !categoryFilter &&
                              statusFilter === "ALL" &&
                              modeFilter === "ALL" &&
                              !dateRange.from &&
                              !dateRange.to &&
                              !globalSearch
                            }
                            onClick={() => {
                              setLotFilter("");
                              setMasterSkuFilter("");
                              setProductSkuFilter("");
                              setColorFilter("");
                              setCategoryFilter("");
                              setStatusFilter("ALL");
                              setModeFilter("ALL");
                              setDateRange({});
                              setGlobalSearch("");
                              setPage(1);
                              setTableSettingsOpen(false);
                            }}
                            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-[#FAF8F4] dark:hover:bg-white/[0.06] text-[#0A0E1A] dark:text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                          >
                            <Filter className="w-3.5 h-3.5 text-slate-400" />
                            <span>Clear All Filters</span>
                          </button>

                          <div className="my-1 border-t border-[#E7E0D2]/60 dark:border-white/[0.08]" />
                          <p className="px-2.5 py-1 text-[11px] font-bold text-[#0A0E1A] dark:text-white">
                            Column Pinning
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setVisibleCols({
                                ImageUrl: true,
                                ProductSKU: true,
                                LotNo: true,
                                Quantity: true,
                                Progress: true,
                              });
                              setTableSettingsOpen(false);
                            }}
                            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-[#FAF8F4] dark:hover:bg-white/[0.06] text-[#0A0E1A] dark:text-slate-200 cursor-pointer"
                          >
                            <PinOff className="w-3.5 h-3.5 text-slate-400" />
                            <span>Reset All Pinning</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="hidden xl:flex pt-2 border-t border-[#E7E0D2]/60 dark:border-white/[0.06] flex-wrap items-center justify-end gap-2">
                    <div className="relative w-full sm:w-56">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input aria-label="Global search"
                        type="text"
                        value={globalSearch}
                        onChange={(e) => {
                          setGlobalSearch(e.target.value);
                          setPage(1);
                        }}
                        placeholder="Global search..."
                        className="w-full h-10 sm:h-11 pl-8 pr-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                      />
                    </div>

                    <ThemeSelectDropdown
                      value={sortBy}
                      onChange={setSortBy}
                      options={SORT_OPTIONS}
                      className="w-36"
                      buttonClassName="w-full justify-between h-10 sm:h-11 px-3 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11]"
                    />
                  </div>
                )}
        </section>

        {/* Card 3: Content & Footer */}
        <div className="flex-1 min-h-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden flex flex-col">
          <div className="flex-1 min-h-0 flex flex-col xl:flex-row items-stretch overflow-hidden">
            <div className="flex-1 min-w-0 min-h-0 flex flex-col">
              <div className="flex-1 min-h-0 flex flex-col">

          {/* Optional Aggregations Strip (for Grid / Sets view) */}
          {viewMode !== "table" && aggregationMode === "summary" && (
            <div className="px-4 sm:px-6 py-2.5 border-b border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/60 dark:bg-[#0F1626] flex flex-wrap items-center gap-4 text-xs">
              <span className="font-semibold text-slate-600 dark:text-slate-300">
                Total Target Qty:{" "}
                <strong className="font-mono text-[#0A0E1A] dark:text-white">
                  {stats.totalPcs} Pcs
                </strong>
              </span>
              <span className="font-semibold text-slate-600 dark:text-slate-300">
                Average Qty:{" "}
                <strong className="font-mono text-[#0A0E1A] dark:text-white">
                  {computeAggValue(filteredTargets, "Quantity", "Average")}
                </strong>
              </span>
              <span className="font-semibold text-slate-600 dark:text-slate-300">
                Max Qty:{" "}
                <strong className="font-mono text-[#0A0E1A] dark:text-white">
                  {computeAggValue(filteredTargets, "Quantity", "Maximum")}
                </strong>
              </span>
              <span className="font-semibold text-slate-600 dark:text-slate-300">
                Urgent Lots:{" "}
                <strong className="font-mono text-rose-500">{stats.urgentLots}</strong>
              </span>
            </div>
          )}

          {/* Content Area */}
          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar">
            {loading ? (
              <div className="h-full min-h-[200px] flex items-center justify-center text-xs text-slate-400">
                Loading production targets...
              </div>
            ) : viewMode === "table" ? (
              <div className="overflow-x-auto custom-scrollbar">
                <table className="w-full text-left border-collapse min-w-[780px] font-sans">
                  <thead>
 <tr className="border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] text-xs sm:text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] divide-x divide-[#E7E0D2]/70 dark:divide-white/[0.06] whitespace-nowrap">
 <th className="py-2.5 sm:py-3 px-3 text-left w-12">No.</th>
 <th className="py-2.5 sm:py-3 px-2 w-10 text-left" />
 {visibleCols.ImageUrl && <th className="py-2.5 sm:py-3 px-2 w-14 text-left" />}
 {visibleCols.ProductSKU && (
 <th className="py-2.5 sm:py-3 px-3 min-w-[230px] text-left">
 <button
 type="button"
 onClick={() =>
 setSortBy((s) => (s === "LOT_ASC" ? "NEWEST" : "LOT_ASC"))
 }
 className="inline-flex items-center gap-1.5 cursor-pointer"
 >
 <span>SKU &amp; Category</span>
 <ChevronDown className="w-3.5 h-3.5 opacity-60" />
 </button>
 </th>
 )}
 <th className="py-2.5 sm:py-3 px-3 text-left">Size List &amp; Color.</th>
 {visibleCols.LotNo && <th className="py-2.5 sm:py-3 px-3 text-left">Lot &amp; PT No.</th>}
 {visibleCols.Quantity && (
 <th className="py-2.5 sm:py-3 px-3 text-left">
 <span className="inline-flex items-center gap-1.5 justify-start">
 <Calculator className="w-3 h-3 opacity-70" />
 <span>Qty.</span>
 </span>
 </th>
 )}
 <th className="py-2.5 sm:py-3 px-3 text-left">Prepared By.</th>
 <th className="py-2.5 sm:py-3 px-3 text-left">Status.</th>
 {visibleCols.Progress && <th className="py-2.5 sm:py-3 px-3 min-w-[210px] text-left">Progress</th>}
 </tr>
 </thead>
                  <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.05] text-xs sm:text-sm bg-white dark:bg-[#0F1626]">
                    {paginatedTargets.length === 0 ? (
                      <tr>
                        <td
                          colSpan={
                            5 +
                            (visibleCols.ImageUrl ? 1 : 0) +
                            (visibleCols.ProductSKU ? 1 : 0) +
                            (visibleCols.LotNo ? 1 : 0) +
                            (visibleCols.Quantity ? 1 : 0) +
                            (visibleCols.Progress ? 1 : 0)
                          }
                          className="py-16 text-center text-slate-400"
                        >
                          <div className="flex flex-col items-center justify-center gap-2">
                            <ClipboardList className="w-9 h-10 sm:h-11 text-[#E8C16D]" />
                            <p className="text-xs font-medium">
                              No production targets found
                            </p>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      paginatedTargets.map((t, idx) => {
                        const prog = computeProgress(t);
                        return (
                          <tr
                            key={t.id}
                            onClick={() => {
                              setDrawerOpen(false);
                              setSelectedTarget(t);
                            }}
                            className={`divide-x divide-[#E7E0D2]/40 dark:divide-white/[0.05] cursor-pointer transition ${
                              selectedTarget?.id === t.id
                                ? "bg-[#FEFAEE]/70 dark:bg-[#E8C16D]/[0.08]"
                                : "hover:bg-[#FFFDF7] dark:hover:bg-white/[0.02]"
                            }`}
                          >
                            <td className="py-2.5 px-3 text-left font-mono text-slate-500">
                              {(safePage - 1) * pageSize + idx + 1}
                            </td>
                            <td className="py-2.5 px-2 text-left">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleToggleStatus(t);
                                }}
                                title={`Status: ${t.status} (click to toggle)`}
                                className={`w-3.5 h-3.5 rounded-full inline-block cursor-pointer transition ${
                                  t.status === "Completed"
                                    ? "bg-emerald-500"
                                    : t.isUrgent
                                    ? "bg-rose-500"
                                    : "bg-slate-400 dark:bg-white"
                                }`}
                              />
                            </td>
                            {visibleCols.ImageUrl && (
                              <td className="py-2 px-2 text-left">
                                {t.imageUrl ? (
                                  <img
                                    src={t.imageUrl}
                                    alt={t.productSku}
                                    className="w-9 h-10 sm:h-11 rounded-2xl object-cover border border-[#E7E0D2] dark:border-white/[0.12] mx-auto"
                                  />
                                ) : (
                                  <div className="w-9 h-10 sm:h-11 rounded-2xl bg-[#FAF8F4] dark:bg-[#141B2D] border border-[#E7E0D2] dark:border-white/[0.1] flex items-center justify-center text-[10px] font-bold text-slate-400 mx-auto">
                                    PT
                                  </div>
                                )}
                              </td>
                            )}
                            {visibleCols.ProductSKU && (
                              <td className="py-2.5 px-3 whitespace-nowrap text-left">
                                <div className="space-y-0.5">
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-[11px] text-slate-400">SKU.</span>
                                    <span className="font-bold text-[#0A0E1A] dark:text-white">
                                      {t.productSku}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        navigator.clipboard?.writeText(t.productSku);
                                        toast.success("SKU copied");
                                      }}
                                      className="text-slate-400 hover:text-[#E8C16D] cursor-pointer"
                                    >
                                      <Copy className="w-3 h-3" />
                                    </button>
                                  </div>
                                  {t.masterSku && (
                                    <div className="flex items-center gap-1.5">
                                      <span className="text-[11px] text-slate-400">Master SKU.</span>
                                      <span className="font-semibold text-[#0A0E1A] dark:text-slate-200">
                                        {t.masterSku}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          navigator.clipboard?.writeText(t.masterSku);
                                          toast.success("Master SKU copied");
                                        }}
                                        className="text-slate-400 hover:text-[#E8C16D] cursor-pointer"
                                      >
                                        <Copy className="w-3 h-3" />
                                      </button>
                                    </div>
                                  )}
                                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                    Category.{" "}
                                    <span className="text-[#0A0E1A] dark:text-slate-200 font-medium">
                                      {t.category || "-"}
                                    </span>
                                  </div>
                                </div>
                              </td>
                            )}
                            <td className="py-2.5 px-3 text-left">
                              <div className="flex flex-wrap gap-1 mb-1">
                                {(Array.isArray(t.sizeDetails) ? t.sizeDetails : [])
                                  .filter((s) => Number(s.qty) > 0)
                                  .map((s) => (
                                    <span
                                      key={s.size}
                                      className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-[#FAF8F4] dark:bg-white/[0.06] border border-[#E7E0D2] dark:border-white/[0.08] text-[#0A0E1A] dark:text-slate-200"
                                    >
                                      {s.size}:{s.qty}
                                    </span>
                                  ))}
                              </div>
                              {t.color && (
                                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                  Color: <strong className="text-[#0A0E1A] dark:text-slate-200">{t.color}</strong>
                                </span>
                              )}
                            </td>
                            {visibleCols.LotNo && (
                              <td className="py-2.5 px-3 whitespace-nowrap text-left">
                                <p className="text-xs text-slate-400">
                                  Lot No.{" "}
                                  <strong className="font-mono text-[#0A0E1A] dark:text-white">
                                    {t.lotNo}
                                  </strong>
                                </p>
                                <p className="text-[11px] text-slate-400 font-mono">
                                  PT No.{" "}
                                  <span className="text-[#0A0E1A] dark:text-slate-200">
                                    {formatPtNo(t.lotNo, t.startDate)}
                                  </span>
                                </p>
                              </td>
                            )}
                            {visibleCols.Quantity && (
                              <td className="py-2.5 px-3 text-left font-mono font-bold text-sm text-[#0A0E1A] dark:text-white whitespace-nowrap">
                                {t.totalQty}
                              </td>
                            )}
                            <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap text-left">
                              {t.preparedBy || preparedBy}
                            </td>
                            <td className="py-2.5 px-3 text-left whitespace-nowrap">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleToggleStatus(t);
                                }}
                                className={`inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-semibold cursor-pointer ${
                                  t.status === "Completed"
                                    ? "bg-emerald-500/15 text-emerald-500 border border-emerald-500/30"
                                    : "bg-sky-500/15 text-sky-400 border border-sky-500/30"
                                }`}
                              >
                                {t.status}
                              </button>
                            </td>
                            {visibleCols.Progress && (
                              <td className="py-2.5 px-3 text-left">
                                <div className="space-y-1.5">
                                  <div className="flex items-center justify-between text-[11px]">
                                    <span className="text-slate-500 dark:text-slate-300 font-medium">
                                      Progress
                                    </span>
                                    <span
                                      className={`font-mono font-bold ${
                                        prog.isCompleted
                                          ? "text-emerald-500"
                                          : prog.isOverdue || t.isUrgent
                                          ? "text-rose-500"
                                          : "text-[#B88728] dark:text-[#E8C16D]"
                                      }`}
                                    >
                                      {prog.elapsedDays}/{prog.totalDays} days
                                    </span>
                                  </div>
                                  <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-white/[0.08] overflow-hidden">
                                    <div
                                      className={`h-full rounded-full ${
                                        prog.isCompleted
                                          ? "bg-emerald-500"
                                          : prog.isOverdue || t.isUrgent
                                          ? "bg-rose-500"
                                          : "bg-[#E8C16D]"
                                      }`}
                                      style={{ width: `${prog.pct}%` }}
                                    />
                                  </div>
                                  <div className="flex items-center justify-between text-[11px] font-mono">
                                    <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-300">
                                      <Calendar className="w-3 h-3 text-slate-400" />
                                      <span>{fmtDate(t.startDate)}</span>
                                    </span>
                                    <span
                                      className={`inline-flex items-center gap-1 ${
                                        prog.isOverdue
                                          ? "text-rose-500"
                                          : "text-slate-500 dark:text-slate-300"
                                      }`}
                                    >
                                      <Clock className="w-3 h-3" />
                                      <span>{fmtDate(t.expCompletionDate)}</span>
                                    </span>
                                  </div>
                                </div>
                              </td>
                            )}
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                  {(colAggs.ProductSKU || colAggs.Quantity || aggregationMode !== "none") && (
                    <tfoot>
                      <tr className="border-t border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/60 dark:bg-[#0F1626] text-xs sm:text-sm font-bold divide-x divide-[#E7E0D2]/40 dark:divide-white/[0.05]">
                        <td className="py-3 sm:py-3.5 px-3 whitespace-nowrap font-mono text-[#0A0E1A] dark:text-white" colSpan={2}>
                          Total. {filteredTargets.length}
                        </td>
                        {visibleCols.ImageUrl && <td className="py-3 sm:py-3.5 px-2 text-left" />}
                        {visibleCols.ProductSKU && (
                          <td className="py-3 sm:py-3.5 px-3 text-[#B88728] dark:text-[#E8C16D] font-mono text-left">
                            {colAggs.ProductSKU
                              ? `${colAggs.ProductSKU}. ${computeAggValue(
                                  filteredTargets,
                                  "ProductSKU",
                                  colAggs.ProductSKU
                                )}`
                              : ""}
                          </td>
                        )}
                        <td className="py-3 sm:py-3.5 px-3 text-left" />
                        {visibleCols.LotNo && <td className="py-3 sm:py-3.5 px-3 text-left" />}
                        {visibleCols.Quantity && (
                          <td className="py-3 sm:py-3.5 px-3 text-left text-[#0A0E1A] dark:text-white font-mono">
                            {aggregationMode === "summary" ? (
                              <div className="space-y-0.5">
                                <div className="flex items-center justify-between gap-3">
                                  <span className="text-slate-400 font-semibold">Sum.</span>
                                  <span>{computeAggValue(filteredTargets, "Quantity", "Sum")}</span>
                                </div>
                                <div className="flex items-center justify-between gap-3">
                                  <span className="text-slate-400 font-semibold">Average.</span>
                                  <span>{computeAggValue(filteredTargets, "Quantity", "Average")}</span>
                                </div>
                                <div className="flex items-center justify-between gap-3">
                                  <span className="text-slate-400 font-semibold">Max.</span>
                                  <span>{computeAggValue(filteredTargets, "Quantity", "Maximum")}</span>
                                </div>
                              </div>
                            ) : colAggs.Quantity ? (
                              <div className="flex items-center justify-between gap-3">
                                <span className="text-slate-400 font-semibold">
                                  {colAggs.Quantity}.
                                </span>
                                <span>
                                  {computeAggValue(
                                    filteredTargets,
                                    "Quantity",
                                    colAggs.Quantity
                                  )}
                                </span>
                              </div>
                            ) : (
                              ""
                            )}
                          </td>
                        )}
                        <td className="py-3 sm:py-3.5 px-3 text-left" />
                        <td className="py-3 sm:py-3.5 px-3 text-left" />
                        {visibleCols.Progress && <td className="py-3 sm:py-3.5 px-3 text-left" />}
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            ) : viewMode === "sets" ? (
              groupedSets.length === 0 ? (
                <div className="h-full min-h-[200px] flex flex-col items-center justify-center gap-2 text-slate-400 px-4 text-center">
                  <div className="w-11 h-11 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F4] dark:bg-white/[0.04] flex items-center justify-center">
                    <Layers className="w-5 h-5 text-slate-400" />
                  </div>
                  <p className="text-xs font-bold text-[#0A0E1A] dark:text-white">
                    No set products found
                  </p>
                  <p className="text-[11px] text-slate-400 max-w-xs">
                    Try adjusting your filters, or set products with a valid Batch ID will appear here.
                  </p>
                </div>
              ) : (
                <div className="p-4 space-y-3.5">
                  {groupedSets.map((setGroup) => {
                    const lead = setGroup.items[0];
                    const hasUrgent = setGroup.items.some((i) => i.isUrgent);
                    const allDone = setGroup.items.every((i) => i.status === "Completed");
                    const prog = computeProgress(lead);
                    const uniqueSizes = Array.from(
                      new Set(
                        setGroup.items.flatMap((i) =>
                          Array.isArray(i.sizeDetails)
                            ? i.sizeDetails
                                .filter((s) => Number(s.qty) > 0)
                                .map((s) => s.size)
                            : []
                        )
                      )
                    );
                    const batchLabel =
                      lead.soRefNo || lead.lotNo || setGroup.key;

                    return (
                      <div
                        key={setGroup.key}
                        className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] overflow-hidden grid grid-cols-1 xl:grid-cols-12 shadow-xs"
                      >
                        {/* Left Summary Column */}
                        <div className="xl:col-span-4 border-b xl:border-b-0 xl:border-r border-[#E7E0D2] dark:border-white/[0.08] flex flex-col justify-between">
                          {/* Set Card Header */}
                          <div
                            className={`px-3.5 py-2.5 border-b border-[#E7E0D2] dark:border-white/[0.08] flex items-center justify-between gap-2 ${
                              hasUrgent
                                ? "bg-rose-500/10"
                                : "bg-sky-500/10 dark:bg-sky-500/[0.08]"
                            }`}
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <Layers className="w-4 h-4 text-[#B88728] dark:text-[#E8C16D] shrink-0" />
                              <span className="text-xs font-bold text-[#0A0E1A] dark:text-white truncate">
                                {setGroup.masterSku}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {hasUrgent && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/20 text-rose-500">
                                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                                  Urgent
                                </span>
                              )}
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-white/80 dark:bg-white/[0.08] border border-[#E7E0D2] dark:border-white/[0.1] text-[#0A0E1A] dark:text-slate-200">
                                Batch: {batchLabel}
                              </span>
                            </div>
                          </div>

                          {/* Set Body Info */}
                          <div className="p-3.5 space-y-2.5 text-xs">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-2.5 min-w-0">
                                {lead.imageUrl ? (
                                  <img
                                    src={lead.imageUrl}
                                    alt={lead.productSku}
                                    className="w-11 h-11 rounded-2xl object-cover border border-[#E7E0D2] dark:border-white/[0.12] shrink-0"
                                  />
                                ) : (
                                  <div className="w-11 h-11 rounded-2xl bg-[#FAF8F4] dark:bg-[#141B2D] border border-[#E7E0D2] dark:border-white/[0.1] flex items-center justify-center text-[10px] font-bold text-slate-400 shrink-0">
                                    PT
                                  </div>
                                )}
                                <div className="min-w-0 space-y-1">
                                  <div className="flex flex-wrap gap-1">
                                    {uniqueSizes.slice(0, 4).map((sz) => (
                                      <span
                                        key={sz}
                                        className="px-1.5 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-[#FAF8F4] dark:bg-white/[0.06] border border-[#E7E0D2] dark:border-white/[0.08] text-[#0A0E1A] dark:text-slate-200"
                                      >
                                        {sz}
                                      </span>
                                    ))}
                                  </div>
                                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                    Total Qty{" "}
                                    <strong className="font-mono text-[#0A0E1A] dark:text-white">
                                      {setGroup.totalQty}
                                    </strong>
                                  </p>
                                </div>
                              </div>

                              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#FAF8F4] dark:bg-white/[0.06] border border-[#E7E0D2] dark:border-white/[0.1] text-slate-600 dark:text-slate-300 shrink-0">
                                {allDone ? "Completed" : "Planning"}
                              </span>
                            </div>

                            {lead.partyName && (
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                Ref Party.{" "}
                                <strong className="text-[#0A0E1A] dark:text-slate-200">
                                  {lead.partyName}
                                </strong>
                              </p>
                            )}
                            {lead.soRefNo && (
                              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                SoNo.{" "}
                                <span className="px-1.5 py-0.5 rounded bg-[#FAF8F4] dark:bg-white/[0.06] font-mono text-[10px] text-[#0A0E1A] dark:text-slate-200">
                                  {lead.soRefNo}
                                </span>
                              </p>
                            )}
                          </div>

                          {/* Set Timeline Footer */}
                          <div className="px-3.5 py-2.5 border-t border-[#E7E0D2]/60 dark:border-white/[0.06] space-y-1.5 text-[11px]">
                            <div className="flex items-center justify-between">
                              <span className="text-slate-500 dark:text-slate-400">
                                Timeline Progress
                              </span>
                              <span className="font-mono font-bold text-[#0A0E1A] dark:text-white">
                                {prog.elapsedDays}/{prog.totalDays} days
                              </span>
                            </div>
                            <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-white/[0.08] overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  allDone
                                    ? "bg-emerald-500"
                                    : hasUrgent
                                    ? "bg-rose-500"
                                    : "bg-[#E8C16D]"
                                }`}
                                style={{ width: `${prog.pct}%` }}
                              />
                            </div>
                            <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 pt-0.5">
                              <span className="inline-flex items-center gap-1 truncate">
                                <User className="w-3 h-3" />
                                <span>{lead.preparedBy || preparedBy}</span>
                              </span>
                              <span className="inline-flex items-center gap-2 font-mono shrink-0">
                                <span className="inline-flex items-center gap-1">
                                  <Calendar className="w-3 h-3" />
                                  {fmtDate(lead.startDate)}
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="w-3 h-3" />
                                  {fmtDate(lead.expCompletionDate)}
                                </span>
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Right Items Table */}
                        <div className="xl:col-span-8 overflow-x-auto custom-scrollbar">
                          <table className="w-full text-left border-collapse min-w-[540px] text-xs font-sans">
                            <thead>
 <tr className="border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] text-xs sm:text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
 <th className="py-2.5 sm:py-3 px-3 text-left">SKU / LOT</th>
 <th className="py-2.5 sm:py-3 px-3 text-left">Category</th>
 <th className="py-2.5 sm:py-3 px-3 text-left">Color</th>
 <th className="py-2.5 sm:py-3 px-3 text-left">Qty.</th>
 <th className="py-2.5 sm:py-3 px-3 text-left">Status</th>
 </tr>
 </thead>
                            <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.05] bg-white dark:bg-[#0F1626] text-xs sm:text-sm">
                              {setGroup.items.map((item) => (
                                <tr
                                  key={item.id}
                                  onClick={() => {
                                    setDrawerOpen(false);
                                    setSelectedTarget(item);
                                  }}
                                  className={`cursor-pointer transition ${
                                    selectedTarget?.id === item.id
                                      ? "bg-[#FEFAEE]/70 dark:bg-[#E8C16D]/[0.08]"
                                      : "hover:bg-[#FFFDF7] dark:hover:bg-white/[0.02]"
                                  }`}
                                >
                                  <td className="py-2.5 px-3 text-left">
                                    <div className="flex items-center gap-2">
                                      {item.imageUrl ? (
                                        <img
                                          src={item.imageUrl}
                                          alt={item.productSku}
                                          className="w-8 h-8 rounded-full object-cover border border-[#E7E0D2] dark:border-white/[0.1] shrink-0"
                                        />
                                      ) : (
                                        <div className="w-8 h-8 rounded-full bg-[#FAF8F4] dark:bg-[#141B2D] border border-[#E7E0D2] dark:border-white/[0.1] flex items-center justify-center text-[9px] font-bold text-slate-400 shrink-0">
                                          PT
                                        </div>
                                      )}
                                      <div className="min-w-0">
                                        <div className="flex items-center gap-1.5">
                                          <span className="font-bold text-[#0A0E1A] dark:text-white truncate max-w-[140px]">
                                            {item.productSku}
                                          </span>
                                          {item.isUrgent && (
                                            <AlertTriangle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                                          )}
                                        </div>
                                        <p className="text-[10px] font-mono text-slate-400">
                                          {item.lotNo}
                                        </p>
                                      </div>
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3 text-left">
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#FAF8F4] dark:bg-white/[0.06] border border-[#E7E0D2] dark:border-white/[0.08] text-[#0A0E1A] dark:text-slate-200">
                                      {item.category || "-"}
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-3 text-left">
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#FAF8F4] dark:bg-white/[0.06] border border-[#E7E0D2] dark:border-white/[0.08] text-[#0A0E1A] dark:text-slate-200">
                                      {item.color || "-"}
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-3 text-left font-mono text-[11px] whitespace-nowrap">
                                    <p className="text-slate-500 dark:text-slate-400">
                                      Target.{" "}
                                      <strong className="text-[#0A0E1A] dark:text-white">
                                        {item.totalQty}
                                      </strong>
                                    </p>
                                    <p className="text-slate-500 dark:text-slate-400">
                                      Completed.{" "}
                                      <strong className="text-[#0A0E1A] dark:text-white">
                                        {item.status === "Completed"
                                          ? item.totalQty
                                          : 0}
                                      </strong>
                                    </p>
                                  </td>
                                  <td className="py-2.5 px-3 text-left">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleToggleStatus(item);
                                      }}
                                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold cursor-pointer transition ${
                                        item.status === "Completed"
                                          ? "bg-emerald-500/15 text-emerald-500 border border-emerald-500/30"
                                          : "bg-sky-500/15 text-sky-400 border border-sky-500/30"
                                      }`}
                                    >
                                      {item.status}
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            ) : paginatedTargets.length === 0 ? (
              <div className="h-full min-h-[200px] flex flex-col items-center justify-center gap-2 text-slate-400">
                <ClipboardList className="w-10 h-10 sm:h-11 text-[#E8C16D]" />
                <p className="text-xs font-medium">No production targets found</p>
              </div>
            ) : (
              <div
                className={`p-4 grid gap-3 ${
                  drawerOpen || selectedTarget
                    ? "grid-cols-1 sm:grid-cols-2 2xl:grid-cols-3"
                    : "grid-cols-1 sm:grid-cols-2 xl:grid-cols-4"
                }`}
              >
                {paginatedTargets.map((t) => {
                  const prog = computeProgress(t);
                  const ptNo = formatPtNo(t.lotNo, t.startDate);
                  return (
                    <div
                      key={t.id}
                      onClick={() => {
                        setDrawerOpen(false);
                        setSelectedTarget(t);
                      }}
                      className={`group rounded-xl border bg-white dark:bg-[#0F1626] overflow-hidden flex flex-col justify-between shadow-xs cursor-pointer transition ${
                        selectedTarget?.id === t.id
                          ? "border-[#E8C16D] ring-1 ring-[#E8C16D]"
                          : "border-[#E7E0D2] dark:border-white/[0.08] hover:border-[#E8C16D]/60"
                      }`}
                    >
                      {/* Card Header */}
                      <div
                        className={`px-3 py-2 border-b border-[#E7E0D2] dark:border-white/[0.08] flex items-center justify-between gap-2 ${
                          prog.isCompleted
                            ? "bg-emerald-500/10"
                            : t.isUrgent
                            ? "bg-[#E8C16D]/15"
                            : "bg-[#FEFAEE] dark:bg-[#1A160E]"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleStatus(t);
                          }}
                          title="Click to toggle status"
                          className={`inline-flex items-center gap-1.5 text-[11px] font-bold cursor-pointer truncate ${
                            prog.isCompleted
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-[#B88728] dark:text-[#E8C16D]"
                          }`}
                        >
                          {prog.isCompleted ? (
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <PlayCircle className="w-3.5 h-3.5 shrink-0" />
                          )}
                          <span className="truncate">{t.status}</span>
                        </button>

                        <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-white/80 dark:bg-black/30 border border-[#E7E0D2] dark:border-white/[0.1] text-[#0A0E1A] dark:text-slate-200 shrink-0">
                          {ptNo}
                        </span>
                      </div>

                      {/* Card Body */}
                      <div className="p-3 space-y-2.5 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            {t.imageUrl ? (
                              <img
                                src={t.imageUrl}
                                alt={t.productSku}
                                className="w-11 h-11 rounded-2xl object-cover border border-[#E7E0D2] dark:border-white/[0.12] shrink-0"
                              />
                            ) : (
                              <div className="w-11 h-11 rounded-2xl bg-[#FAF8F4] dark:bg-[#141B2D] border border-[#E7E0D2] dark:border-white/[0.1] flex items-center justify-center text-[10px] font-bold text-slate-400 shrink-0">
                                PT
                              </div>
                            )}
                            <div className="min-w-0">
                              <h3 className="text-xs font-bold text-[#0A0E1A] dark:text-white truncate">
                                {t.productSku}
                              </h3>
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                <span className="inline-flex items-center gap-1 font-mono font-semibold text-[#0A0E1A] dark:text-slate-200 whitespace-nowrap">
                                  <Package className="w-3 h-3 text-slate-400" />
                                  {t.totalQty}
                                </span>
                                <span className="font-mono whitespace-nowrap">
                                  Lot No:{" "}
                                  <strong className="text-[#0A0E1A] dark:text-white">
                                    {t.lotNo}
                                  </strong>
                                </span>
                              </div>
                            </div>
                          </div>

                          <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[#FAF8F4] dark:bg-white/[0.06] border border-[#E7E0D2] dark:border-white/[0.08] text-[#0A0E1A] dark:text-slate-200 shrink-0">
                            {t.category || "-"}
                          </span>
                        </div>

                        {t.partyName && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            Ref Party.{" "}
                            <strong className="text-[#0A0E1A] dark:text-slate-200">
                              {t.partyName}
                            </strong>
                          </p>
                        )}
                        {t.soRefNo && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            SoNo.{" "}
                            <span className="px-1.5 py-0.5 rounded bg-[#FAF8F4] dark:bg-white/[0.06] font-mono text-[10px] text-[#0A0E1A] dark:text-slate-200">
                              {t.soRefNo}
                            </span>
                          </p>
                        )}

                        {/* Progress */}
                        <div className="space-y-1 pt-0.5">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-slate-500 dark:text-slate-400">
                              Progress
                            </span>
                            <span
                              className={`font-mono font-bold ${
                                prog.isCompleted
                                  ? "text-emerald-500"
                                  : prog.isOverdue
                                  ? "text-rose-500"
                                  : "text-[#0A0E1A] dark:text-white"
                              }`}
                            >
                              {prog.elapsedDays}/{prog.totalDays} days
                            </span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-white/[0.08] overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                prog.isCompleted
                                  ? "bg-emerald-500"
                                  : prog.isOverdue
                                  ? "bg-rose-500"
                                  : "bg-[#E8C16D]"
                              }`}
                              style={{ width: `${prog.pct}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Card Footer */}
                      <div className="px-3 py-2 border-t border-[#E7E0D2]/60 dark:border-white/[0.06] flex items-center justify-between gap-2 text-[10px] text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1 truncate">
                          <User className="w-3 h-3 shrink-0" />
                          <span className="truncate">
                            {t.preparedBy || preparedBy}
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-2 font-mono shrink-0">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {fmtDate(t.startDate)}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 ${
                              prog.isOverdue ? "text-rose-500" : ""
                            }`}
                          >
                            <Clock className="w-3 h-3" />
                            {fmtDate(t.expCompletionDate)}
                          </span>
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
              </div>

              {/* Left Panel Pagination Bar */}
              <Pagination
                page={safePage}
                totalPages={totalPages}
                totalRecords={filteredTargets.length}
                pageSize={pageSize}
                itemName="entries"
                variant="theme"
                onPageChange={setPage}
                onPageSizeChange={(sz) => {
                  setPageSize(sz);
                  setPage(1);
                }}
                className="border-t border-[#F1E8D0] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] px-4 sm:px-6 py-3 sm:py-3.5"
              />
            </div>

            <CreateProductionTargetDrawer
              open={drawerOpen}
              onClose={() => setDrawerOpen(false)}
              nextLotNo={nextLotNo}
              skuOptions={skuOptions}
              parties={parties}
              preparedBy={preparedBy}
              onCreated={() => {
                fetchTargets();
              }}
            />

            <ViewProductionTargetDrawer
              target={selectedTarget}
              parties={parties}
              preparedByFallback={preparedBy}
              onClose={() => setSelectedTarget(null)}
              onUpdated={(updated) => {
                setTargets((prev) =>
                  prev.map((item) => (item.id === updated.id ? updated : item))
                );
                setSelectedTarget(updated);
              }}
              onDeleted={(id) => {
                setTargets((prev) => prev.filter((item) => item.id !== id));
                setSelectedTarget(null);
              }}
            />
          </div>

          {/* Full-Width Bottom Summary & View Bar */}
          <div className="px-4 sm:px-6 py-2.5 border-t border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F4]/70 dark:bg-[#080B11] flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                <span className="w-2 h-2 rounded-full bg-slate-400 dark:bg-white" />
                <span>Total Lots:</span>
                <span className="inline-flex items-center justify-center min-w-[22px] h-5 px-1.5 rounded-full bg-white dark:bg-white/[0.12] border border-[#E7E0D2] dark:border-white/[0.1] font-mono font-bold text-[11px] text-[#0A0E1A] dark:text-white">
                  {stats.totalLots}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span>Completed:</span>
                <span className="inline-flex items-center justify-center min-w-[22px] h-5 px-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 font-mono font-bold text-[11px] text-emerald-600 dark:text-emerald-400">
                  {stats.completed}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                <span>In Progress:</span>
                <span className="inline-flex items-center justify-center min-w-[22px] h-5 px-1.5 rounded-full bg-amber-500/15 border border-amber-500/30 font-mono font-bold text-[11px] text-amber-600 dark:text-amber-400">
                  {stats.inProgress}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                <span className="w-2 h-2 rounded-full bg-rose-500" />
                <span>Urgent:</span>
                <span className="inline-flex items-center justify-center min-w-[22px] h-5 px-1.5 rounded-full bg-rose-500/15 border border-rose-500/30 font-mono font-bold text-[11px] text-rose-500">
                  {stats.urgentLots}
                </span>
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="inline-flex items-center gap-1 p-0.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626]">
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  title="Grid View"
                  className={`h-7 w-7 inline-flex items-center justify-center rounded-lg cursor-pointer transition ${
                    viewMode === "grid"
                      ? "bg-[#E8C16D]/15 text-[#B88728] dark:text-[#E8C16D]"
                      : "text-slate-500 dark:text-slate-400 hover:text-[#0A0E1A] dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("table")}
                  title="Table View"
                  className={`h-7 w-7 inline-flex items-center justify-center rounded-lg cursor-pointer transition ${
                    viewMode === "table"
                      ? "bg-[#E8C16D]/15 text-[#B88728] dark:text-[#E8C16D]"
                      : "text-slate-500 dark:text-slate-400 hover:text-[#0A0E1A] dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
                  }`}
                >
                  <Table2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("sets")}
                  title="Set Products View"
                  className={`h-7 w-7 inline-flex items-center justify-center rounded-lg cursor-pointer transition ${
                    viewMode === "sets"
                      ? "bg-[#E8C16D]/15 text-[#B88728] dark:text-[#E8C16D]"
                      : "text-slate-500 dark:text-slate-400 hover:text-[#0A0E1A] dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
                  }`}
                >
                  <Scan className="w-3.5 h-3.5" />
                </button>
              </div>

              <div ref={footerAggRef} className="relative">
                <button
                  type="button"
                  onClick={() => setFooterAggOpen((o) => !o)}
                  className={`inline-flex items-center gap-1.5 h-7 px-3 rounded-full border text-xs font-semibold cursor-pointer transition ${
                    aggregationMode !== "none"
                      ? "border-[#E8C16D] bg-[#E8C16D]/15 text-[#B88728] dark:text-[#E8C16D]"
                      : "border-[#E7E0D2] dark:border-white/[0.1] text-slate-600 dark:text-slate-300"
                  }`}
                >
                  <Calculator className="w-3.5 h-3.5" />
                  <span>Aggregations</span>
                </button>

                {footerAggOpen && (
                  <div className="absolute bottom-full right-0 mb-2 z-50 w-56 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#111827] shadow-2xl p-1.5 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setAggregationMode("total_only");
                        setColAggs((prev) => ({ ...prev, Quantity: "Sum" }));
                        setFooterAggOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2 rounded-lg hover:bg-[#FAF8F4] dark:hover:bg-white/[0.06] cursor-pointer transition ${
                        aggregationMode === "total_only"
                          ? "bg-[#E8C16D]/15 text-[#B88728] dark:text-[#E8C16D] font-semibold"
                          : "text-[#0A0E1A] dark:text-slate-200"
                      }`}
                    >
                      Total Quantity Only
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAggregationMode("summary");
                        setColAggs((prev) => ({ ...prev, Quantity: "Sum" }));
                        setFooterAggOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2 rounded-lg hover:bg-[#FAF8F4] dark:hover:bg-white/[0.06] cursor-pointer transition ${
                        aggregationMode === "summary"
                          ? "bg-[#E8C16D]/15 text-[#B88728] dark:text-[#E8C16D] font-semibold"
                          : "text-[#0A0E1A] dark:text-slate-200"
                      }`}
                    >
                      Quantity &amp; Amount Summary
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAggregationMode("none");
                        setColAggs({ ProductSKU: null, Quantity: null });
                        setFooterAggOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2 rounded-lg hover:bg-[#FAF8F4] dark:hover:bg-white/[0.06] cursor-pointer transition ${
                        aggregationMode === "none"
                          ? "bg-[#E8C16D]/15 text-[#B88728] dark:text-[#E8C16D] font-semibold"
                          : "text-[#0A0E1A] dark:text-slate-200"
                      }`}
                    >
                      Clear All
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
