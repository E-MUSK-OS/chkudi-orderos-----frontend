"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Check,
  ChevronDown,
  Columns3,
  Filter,
  Loader2,
  MoreHorizontal,
  Percent,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import DateRangePicker from "@/components/ui/DateRangePicker";
import DateTimePicker from "@/components/ui/DateTimePicker";
import Pagination from "@/components/ui/Pagination";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import DeleteConfirmModal from "@/components/ui/DeleteConfirmModal";
import {
  myntraDiscountService,
  type MyntraDiscountAccountOption,
  type MyntraDiscountRecord,
  type MyntraDiscountSkuOption,
} from "./myntraDiscount.service";

type ColumnKey =
  | "sku"
  | "discount"
  | "startDate"
  | "endDate"
  | "account"
  | "status"
  | "syncStatus";

const ALL_COLUMNS: ColumnKey[] = [
  "sku",
  "discount",
  "startDate",
  "endDate",
  "account",
  "status",
  "syncStatus",
];

const COLUMN_LABELS: Record<ColumnKey, string> = {
  sku: "SKU",
  discount: "Discount %",
  startDate: "Start Date",
  endDate: "End Date",
  account: "Account",
  status: "Status",
  syncStatus: "Sync",
};

const panel =
  "rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm";

function statusBadge(status: string) {
  const s = String(status || "").toUpperCase();
  if (s === "ACTIVE") {
    return "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400";
  }
  if (s === "SCHEDULED") {
    return "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400";
  }
  return "border-slate-400/30 bg-slate-500/10 text-slate-600 dark:text-slate-400";
}

function toLocalDateTimeInput(date = new Date()) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export default function MyntraDiscountView() {
  const [records, setRecords] = useState<MyntraDiscountRecord[]>([]);
  const [accounts, setAccounts] = useState<MyntraDiscountAccountOption[]>([]);
  const [skuOptions, setSkuOptions] = useState<MyntraDiscountSkuOption[]>([]);
  const [loading, setLoading] = useState(true);

  const [skuFilter, setSkuFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [accountFilter, setAccountFilter] = useState("");
  const [dateRange, setDateRange] = useState<{ start: Date | null; end: Date | null }>({
    start: null,
    end: null,
  });
  const [search, setSearch] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [visible, setVisible] = useState<Record<ColumnKey, boolean>>({
    sku: true,
    discount: true,
    startDate: true,
    endDate: true,
    account: true,
    status: true,
    syncStatus: true,
  });

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [menuPos, setMenuPos] = useState({ top: 0, left: 0 });
  const [resyncingId, setResyncingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MyntraDiscountRecord | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Create / Bulk Discount Drawer
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedAccountId, setSelectedAccountId] = useState("");
  const [discountType] = useState("FlatPercent");
  const [startDateTime, setStartDateTime] = useState(() => toLocalDateTimeInput(new Date()));
  const [endDateTime, setEndDateTime] = useState(() =>
    toLocalDateTimeInput(new Date(Date.now() + 7 * 86400000))
  );
  const [bulkDiscountPct, setBulkDiscountPct] = useState("20");
  const [skuDropdownOpen, setSkuDropdownOpen] = useState(false);
  const [manualSkuInput, setManualSkuInput] = useState("");
  const [entries, setEntries] = useState<Array<{ sku: string; discount: string }>>([]);

  const colsRef = useRef<HTMLDivElement>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await myntraDiscountService.list();
      setRecords(Array.isArray(res.records) ? res.records : []);
      const accs = Array.isArray(res.accounts) ? res.accounts : [];
      setAccounts(accs);
      setSkuOptions(Array.isArray(res.skus) ? res.skus : []);
      if (accs.length > 0 && !selectedAccountId) {
        setSelectedAccountId(accs[0].id);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load Myntra discounts");
    } finally {
      setLoading(false);
    }
  }, [selectedAccountId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Initial load on mount
    void loadData();
  }, [loadData]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && !t.closest("[data-myntra-disc-cols]")) setColumnsOpen(false);
      if (t && !t.closest("[data-myntra-disc-actions]")) setOpenMenuId(null);
      if (t && !t.closest("[data-myntra-sku-dropdown]")) setSkuDropdownOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const filtered = useMemo(() => {
    const sq = skuFilter.trim().toLowerCase();
    const gq = search.trim().toLowerCase();
    return records.filter((r) => {
      if (sq && !(r.sku || "").toLowerCase().includes(sq)) return false;
      if (statusFilter && String(r.status || "").toUpperCase() !== statusFilter) return false;
      if (accountFilter && (r.marketplaceAccountId || "") !== accountFilter) return false;
      if (dateRange.start || dateRange.end) {
        const dt = r.startDate ? new Date(r.startDate) : null;
        if (!dt) return false;
        if (dateRange.start) {
          const s = new Date(dateRange.start);
          s.setHours(0, 0, 0, 0);
          if (dt < s) return false;
        }
        if (dateRange.end) {
          const e = new Date(dateRange.end);
          e.setHours(23, 59, 59, 999);
          if (dt > e) return false;
        }
      }
      if (gq) {
        const hay = [r.sku, r.accountLabel, r.status, r.discountType, String(r.discount)]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(gq)) return false;
      }
      return true;
    });
  }, [records, skuFilter, statusFilter, accountFilter, dateRange, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = useMemo(
    () => filtered.slice((page - 1) * pageSize, page * pageSize),
    [filtered, page, pageSize]
  );

  const handleReset = () => {
    setSkuFilter("");
    setStatusFilter("");
    setAccountFilter("");
    setDateRange({ start: null, end: null });
    setSearch("");
    setPage(1);
    void loadData();
  };

  const openCreateDrawer = (prefill?: MyntraDiscountRecord) => {
    if (prefill) {
      setSelectedAccountId(prefill.marketplaceAccountId || accounts[0]?.id || "");
      setStartDateTime(
        prefill.startDate ? toLocalDateTimeInput(new Date(prefill.startDate)) : toLocalDateTimeInput()
      );
      setEndDateTime(
        prefill.endDate
          ? toLocalDateTimeInput(new Date(prefill.endDate))
          : toLocalDateTimeInput(new Date(Date.now() + 7 * 86400000))
      );
      setBulkDiscountPct(String(prefill.discount ?? 20));
      setEntries([{ sku: prefill.sku, discount: String(prefill.discount ?? 20) }]);
    } else {
      setSelectedAccountId(accounts[0]?.id || "");
      setStartDateTime(toLocalDateTimeInput(new Date()));
      setEndDateTime(toLocalDateTimeInput(new Date(Date.now() + 7 * 86400000)));
      setBulkDiscountPct("20");
      setEntries([]);
    }
    setManualSkuInput("");
    setSkuDropdownOpen(false);
    setDrawerOpen(true);
  };

  const addSkuEntry = (skuVal: string) => {
    const clean = skuVal.trim();
    if (!clean) return;
    setEntries((prev) => {
      if (prev.some((p) => p.sku.toLowerCase() === clean.toLowerCase())) return prev;
      return [...prev, { sku: clean, discount: bulkDiscountPct || "0" }];
    });
  };

  const handleAddManualSkus = () => {
    const parts = manualSkuInput
      .split(/[\s,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return;
    parts.forEach(addSkuEntry);
    setManualSkuInput("");
  };

  const handleApplyAllDiscountPct = () => {
    setEntries((prev) => prev.map((e) => ({ ...e, discount: bulkDiscountPct })));
  };

  const handleSubmitDiscount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (entries.length === 0) {
      toast.error("Please add at least one SKU.");
      return;
    }
    const formattedEntries = entries.map((item) => ({
      sku: item.sku.trim(),
      discount: Number(item.discount),
    }));
    for (const item of formattedEntries) {
      if (!Number.isFinite(item.discount) || item.discount < 0 || item.discount > 100) {
        toast.error(`Discount for ${item.sku} must be between 0 and 100.`);
        return;
      }
    }

    setSaving(true);
    try {
      await myntraDiscountService.apply({
        marketplaceAccountId: selectedAccountId || null,
        startDate: startDateTime,
        endDate: endDateTime,
        discountType,
        entries: formattedEntries,
      });
      toast.success(`Discount applied to ${formattedEntries.length} SKU(s) on Myntra.`);
      setDrawerOpen(false);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to apply discount");
    } finally {
      setSaving(false);
    }
  };

  const handleResync = async (rec: MyntraDiscountRecord) => {
    setResyncingId(rec.id);
    try {
      await myntraDiscountService.resync(rec.id);
      toast.success(`Re-synced ${rec.sku} (${rec.discount}%) with Myntra.`);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to re-sync discount");
    } finally {
      setResyncingId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeletingId(deleteTarget.id);
    try {
      await myntraDiscountService.remove(deleteTarget.id, false);
      toast.success(`Deleted discount for ${deleteTarget.sku}.`);
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete discount");
    } finally {
      setDeletingId(null);
    }
  };

  const availableImportSkus = useMemo(() => {
    const q = manualSkuInput.trim().toLowerCase();
    const unique = new Map<string, MyntraDiscountSkuOption>();
    for (const s of skuOptions) {
      const key = (s.myntraSku || s.sellerSku || "").trim();
      if (key && !unique.has(key.toLowerCase())) unique.set(key.toLowerCase(), s);
    }
    const list = Array.from(unique.values());
    if (!q) return list.slice(0, 60);
    return list
      .filter(
        (s) =>
          (s.myntraSku || "").toLowerCase().includes(q) ||
          (s.sellerSku || "").toLowerCase().includes(q) ||
          (s.productName || "").toLowerCase().includes(q) ||
          (s.marketplace || "").toLowerCase().includes(q) ||
          (s.brandName || "").toLowerCase().includes(q)
      )
      .slice(0, 60);
  }, [skuOptions, manualSkuInput]);

  const activeMenuRecord = useMemo(
    () => records.find((r) => r.id === openMenuId) || null,
    [records, openMenuId]
  );

  return (
    <DashboardLayout fitViewport title="Discount [ Myntra ]">
      <div className="h-full min-h-0 flex flex-col gap-3 overflow-hidden font-sans min-w-0 w-full">
        {/* Header Card */}
        <section className={`${panel} shrink-0 p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-6`}>
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="grid h-11 w-11 md:h-12 md:w-12 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/30 shrink-0">
                <Percent className="h-5 w-5 md:h-6 md:w-6" />
              </div>
              <div className="min-w-0">
                <h1 className="text-lg md:text-2xl font-black tracking-tight text-[#0A0E1A] dark:text-white truncate">
                  Discount [ Myntra ]
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 truncate">
                  Manage and sync SKU FlatPercent discounts with Myntra Partner API
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => openCreateDrawer()}
              className="inline-flex h-10 sm:h-11 items-center justify-center gap-1.5 rounded-2xl bg-[#E8C16D] dark:bg-[#F5C451] hover:bg-[#d4af5a] dark:hover:bg-[#e0b040] px-4 text-xs sm:text-sm font-bold text-[#0A0E1A] shadow-xs transition cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Apply Discount</span>
            </button>
          </div>
        </section>

        <div className="relative flex-1 min-h-0 flex flex-col gap-3">
          {/* Filter Bar */}
          <section className={`${panel} shrink-0 px-3 sm:px-4 py-3`}>
          <div className="flex flex-col gap-2.5 xl:flex-row xl:items-center xl:justify-between xl:gap-2">
            <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:flex-1 lg:min-w-0">
              <div className="relative w-full lg:w-40 lg:shrink-0 xl:order-2 xl:ml-auto xl:w-44">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Global search.."
                  className="h-10 sm:h-11 pl-8 pr-3 w-full rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F4D37C]/40"
                />
              </div>

              <div
                className={`${
                  filtersOpen ? "flex flex-col" : "hidden"
                } gap-2 sm:grid sm:grid-cols-2 lg:flex lg:flex-row lg:flex-1 lg:min-w-0 lg:items-center lg:gap-2 xl:order-1`}
              >
                <span className="hidden xl:flex shrink-0 w-11 h-11 rounded-full border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] items-center justify-center">
                  <Filter className="w-4 h-4" />
                </span>

                <div className="relative w-full lg:flex-1 lg:min-w-0 xl:max-w-[180px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={skuFilter}
                    onChange={(e) => {
                      setSkuFilter(e.target.value);
                      setPage(1);
                    }}
                    placeholder="SKU"
                    className="h-10 sm:h-11 pl-8 pr-3 w-full rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F4D37C]/40"
                  />
                </div>

                <ThemeSelectDropdown
                  value={statusFilter}
                  onChange={(v) => {
                    setStatusFilter(v);
                    setPage(1);
                  }}
                  options={[
                    { value: "", label: "All Status" },
                    { value: "ACTIVE", label: "Active" },
                    { value: "SCHEDULED", label: "Scheduled" },
                    { value: "EXPIRED", label: "Expired" },
                  ]}
                  usePortal
                  className="w-full lg:w-36 xl:w-36 shrink-0"
                  buttonClassName="h-10 sm:h-11 w-full justify-between rounded-full border-[#E7E0D2] bg-[#FAF8F3] px-3.5 text-xs font-semibold dark:border-white/[0.1] dark:bg-[#0B0F1A] dark:text-white"
                />

                {accounts.length > 0 && (
                  <ThemeSelectDropdown
                    value={accountFilter}
                    onChange={(v) => {
                      setAccountFilter(v);
                      setPage(1);
                    }}
                    options={[
                      { value: "", label: "All Accounts" },
                      ...accounts.map((a) => ({
                        value: a.id,
                        label: a.accountName || a.merchantId,
                      })),
                    ]}
                    usePortal
                    className="w-full lg:w-40 xl:w-44 shrink-0"
                    buttonClassName="h-10 sm:h-11 w-full justify-between rounded-full border-[#E7E0D2] bg-[#FAF8F3] px-3.5 text-xs font-semibold dark:border-white/[0.1] dark:bg-[#0B0F1A] dark:text-white"
                  />
                )}

                <div className="w-full lg:flex-[1.2] lg:min-w-0 xl:max-w-[200px]">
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
                    placeholder="Start Date"
                    className="w-full sm:w-full min-w-0 sm:min-w-0"
                    triggerClassName="h-10 sm:h-11 w-full sm:w-full min-w-0 sm:min-w-0 rounded-full px-3.5 py-0 text-xs border-[#E7E0D2] bg-[#FAF8F3] dark:border-white/[0.1] dark:bg-[#0B0F1A]"
                  />
                </div>
              </div>
            </div>

            <div className="flex w-full items-center justify-end gap-2 xl:w-auto xl:shrink-0">
              <button
                type="button"
                onClick={() => setFiltersOpen((o) => !o)}
                className={`inline-flex xl:hidden flex-1 sm:flex-none items-center justify-center gap-1.5 h-10 sm:h-11 px-4 rounded-full border text-xs font-medium transition cursor-pointer ${
                  filtersOpen
                    ? "border-[#E8C16D]/60 bg-[#FFF3D6] text-[#B88728] dark:bg-[#262014] dark:text-[#F4D37C]"
                    : "border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]"
                }`}
              >
                <Filter className="w-3.5 h-3.5" />
                <span>Filters</span>
              </button>

              <div className="relative shrink-0" ref={colsRef} data-myntra-disc-cols>
                <button
                  type="button"
                  onClick={() => setColumnsOpen((o) => !o)}
                  className="h-10 sm:h-11 px-3.5 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 hover:bg-[#FFF3D6] dark:hover:bg-[#262014] transition cursor-pointer"
                >
                  <Columns3 className="w-3.5 h-3.5 text-[#B8860B] dark:text-[#F4D37C]" />
                  <span className="hidden sm:inline">Columns</span>
                </button>
                {columnsOpen && (
                  <div className="absolute right-0 mt-2 w-48 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#111827] shadow-xl p-2 z-30">
                    {ALL_COLUMNS.map((col) => (
                      <button
                        key={col}
                        type="button"
                        onClick={() => setVisible((prev) => ({ ...prev, [col]: !prev[col] }))}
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
                className="shrink-0 w-10 h-10 sm:w-11 sm:h-11 rounded-full border border-rose-500/40 bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 flex items-center justify-center transition cursor-pointer"
              >
                <RotateCcw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              </button>
            </div>
          </div>
        </section>

        {/* Table Card */}
        <section className={`${panel} relative flex flex-1 min-h-0 min-w-0 flex-col overflow-hidden`}>
          <div className="flex-1 min-h-0 min-w-0 overflow-auto custom-scrollbar">
            <table className="w-full min-w-[920px] text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="sticky top-0 z-10 bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-xs sm:text-sm font-bold uppercase tracking-wider text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap">
                  <th className="py-3 px-3.5 text-left w-12">No.</th>
                  {visible.sku && <th className="py-3 px-3.5 text-left">SKU</th>}
                  {visible.discount && <th className="py-3 px-3.5 text-right">Discount %</th>}
                  {visible.startDate && <th className="py-3 px-3.5 text-left">Start Date</th>}
                  {visible.endDate && <th className="py-3 px-3.5 text-left">End Date</th>}
                  {visible.account && <th className="py-3 px-3.5 text-left">Account</th>}
                  {visible.status && <th className="py-3 px-3.5 text-center">Status</th>}
                  {visible.syncStatus && <th className="py-3 px-3.5 text-center">Myntra Sync</th>}
                  <th className="py-3 px-3.5 text-center w-20">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEAE0] dark:divide-white/[0.05]">
                {loading ? (
                  <tr>
                    <td colSpan={9} className="py-16 text-center text-xs text-slate-400">
                      Loading Myntra discounts...
                    </td>
                  </tr>
                ) : paginated.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-16 text-center">
                      <div className="flex flex-col items-center gap-2 text-slate-400">
                        <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/30 bg-[#FFF9EC] dark:bg-[#1A160E] text-[#E8C16D] flex items-center justify-center">
                          <Percent className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-medium">
                          No Myntra discounts found. Click Apply Discount to create one.
                        </span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  paginated.map((row, idx) => (
                    <tr
                      key={row.id}
                      className="hover:bg-[#FFF9EC]/50 dark:hover:bg-white/[0.02] transition-colors"
                    >
                      <td className="py-3 px-3.5 text-slate-500 font-medium">
                        {(page - 1) * pageSize + idx + 1}
                      </td>
                      {visible.sku && (
                        <td className="py-3 px-3.5 font-bold text-[#0A0E1A] dark:text-white">
                          {row.sku}
                        </td>
                      )}
                      {visible.discount && (
                        <td className="py-3 px-3.5 text-right font-mono font-bold text-[#B88728] dark:text-[#E8C16D]">
                          {Number(row.discount).toFixed(2)}%
                        </td>
                      )}
                      {visible.startDate && (
                        <td className="py-3 px-3.5 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {row.startDateStr}
                        </td>
                      )}
                      {visible.endDate && (
                        <td className="py-3 px-3.5 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {row.endDateStr}
                        </td>
                      )}
                      {visible.account && (
                        <td className="py-3 px-3.5 text-slate-700 dark:text-slate-300">
                          {row.accountLabel || "Default"}
                        </td>
                      )}
                      {visible.status && (
                        <td className="py-3 px-3.5 text-center">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${statusBadge(
                              row.status
                            )}`}
                          >
                            {row.status}
                          </span>
                        </td>
                      )}
                      {visible.syncStatus && (
                        <td className="py-3 px-3.5 text-center">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[11px] font-semibold">
                            {row.syncStatus}
                          </span>
                        </td>
                      )}
                      <td className="py-3 px-3.5 text-center">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (openMenuId === row.id) {
                              setOpenMenuId(null);
                              return;
                            }
                            const rect = e.currentTarget.getBoundingClientRect();
                            setMenuPos({
                              top: rect.bottom + 6,
                              left: Math.max(12, rect.right - 168),
                            });
                            setOpenMenuId(row.id);
                          }}
                          className="p-1.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] hover:border-[#E8C16D] text-slate-500 dark:text-slate-300 cursor-pointer"
                        >
                          <MoreHorizontal className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <Pagination
            page={page}
            totalPages={totalPages}
            totalRecords={filtered.length}
            pageSize={pageSize}
            itemName="entries"
            variant="theme"
            onPageChange={setPage}
            onPageSizeChange={(s: number) => {
              setPageSize(s);
              setPage(1);
            }}
            className="shrink-0 px-3 sm:px-6 py-3 border-t border-[#E7E0D2]/70 dark:border-white/[0.08] bg-[#FEFAEE]/40 dark:bg-[#080B11]/40"
          />
        </section>

        {/* Inline Slide-over Apply / Bulk Discount Drawer */}
          <div
            className={`absolute inset-0 z-30 rounded-2xl sm:rounded-3xl bg-black/20 backdrop-blur-sm transition-opacity duration-300 dark:bg-black/60 ${
              drawerOpen
                ? "opacity-100 pointer-events-auto"
                : "opacity-0 pointer-events-none"
            }`}
            onMouseDown={() => {
              if (!saving) setDrawerOpen(false);
            }}
          />
          <div
            className={`absolute top-0 right-0 bottom-0 z-40 w-full max-w-lg sm:max-w-xl rounded-2xl sm:rounded-3xl border border-slate-200 bg-white shadow-2xl flex flex-col transition-transform duration-300 ease-in-out overflow-hidden dark:border-white/[0.08] dark:bg-[#0B0E14] ${
              drawerOpen
                ? "translate-x-0 pointer-events-auto"
                : "translate-x-full pointer-events-none"
            }`}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 px-4 sm:px-6 pt-4 sm:pt-5 pb-3 shrink-0 border-b border-[#E7E0D2]/60 dark:border-white/[0.06]">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl border border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] flex items-center justify-center shrink-0">
                  <Percent className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm sm:text-lg font-black tracking-tight text-slate-900 dark:text-white truncate">
                    Apply Myntra Discount
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    Calls PUT /partner/v4/discount/override and stores records in database
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => setDrawerOpen(false)}
                aria-label="Close discount drawer"
                className="grid h-7 w-7 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-white/[0.06] dark:hover:text-white cursor-pointer shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitDiscount} className="px-3 sm:px-6 py-3.5 space-y-3 flex-1 min-h-0 flex flex-col overflow-hidden">
              <div className="shrink-0 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                    Myntra Account
                  </label>
                  <ThemeSelectDropdown
                    value={selectedAccountId}
                    onChange={setSelectedAccountId}
                    options={
                      accounts.length > 0
                        ? accounts.map((a) => ({
                            value: a.id,
                            label: `${a.accountName || a.merchantId} (${a.environment || "PROD"})`,
                          }))
                        : [{ value: "", label: "Default Active Account" }]
                    }
                    className="w-full"
                    buttonClassName="h-11 w-full justify-between rounded-xl border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] px-3 text-xs font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                    Discount Type
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={discountType}
                    className="h-11 w-full rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] px-3 text-xs font-semibold text-slate-600 dark:text-slate-300"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                    Start Date &amp; Time <span className="text-rose-500">*</span>
                  </label>
                  <DateTimePicker
                    value={startDateTime}
                    onChange={setStartDateTime}
                    placeholder="Select Start Date & Time"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                    End Date &amp; Time <span className="text-rose-500">*</span>
                  </label>
                  <DateTimePicker
                    value={endDateTime}
                    onChange={setEndDateTime}
                    placeholder="Select End Date & Time"
                    align="end"
                  />
                </div>
              </div>

              {/* Bulk Percentage + Manual SKUs */}
              <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3]/60 dark:bg-[#080B11]/60 p-3.5 space-y-3">
                <div className="flex flex-col sm:flex-row gap-2 sm:items-end">
                  <div className="w-full sm:flex-1">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                      Default Discount (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="0.01"
                      value={bulkDiscountPct}
                      onChange={(e) => setBulkDiscountPct(e.target.value)}
                      className="h-10 w-full rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] px-3 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleApplyAllDiscountPct}
                    className="h-10 w-full sm:flex-1 px-3.5 rounded-xl border border-[#E8C16D]/50 bg-[#FFF9EC] dark:bg-[#1A160E] text-xs font-bold text-[#B88728] dark:text-[#E8C16D] cursor-pointer"
                  >
                    Apply % to All Selected
                  </button>
                </div>

                <div className="relative" data-myntra-sku-dropdown>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={manualSkuInput}
                        onFocus={() => setSkuDropdownOpen(true)}
                        onChange={(e) => {
                          setManualSkuInput(e.target.value);
                          setSkuDropdownOpen(true);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddManualSkus();
                            setSkuDropdownOpen(false);
                          } else if (e.key === "Escape") {
                            setSkuDropdownOpen(false);
                          }
                        }}
                        placeholder="Search SKU or enter e.g. DRESS-2081, SKU2"
                        className="h-10 w-full rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] pl-8 pr-8 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#E8C16D]"
                      />
                      <button
                        type="button"
                        onClick={() => setSkuDropdownOpen((o) => !o)}
                        aria-label="Toggle SKU dropdown"
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                      >
                        <ChevronDown
                          className={`w-3.5 h-3.5 transition-transform ${
                            skuDropdownOpen ? "rotate-180" : ""
                          }`}
                        />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        handleAddManualSkus();
                        setSkuDropdownOpen(false);
                      }}
                      className="h-10 px-4 rounded-xl bg-[#0A0E1A] dark:bg-white text-white dark:text-[#0A0E1A] text-xs font-bold cursor-pointer shrink-0"
                    >
                      Add SKUs
                    </button>
                  </div>

                  {skuDropdownOpen && (
                    <div className="absolute left-0 right-0 top-full mt-1.5 z-[130] rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#0F1626] shadow-2xl overflow-hidden">
                      <div className="px-3 py-2 border-b border-[#E7E0D2]/70 dark:border-white/[0.08] flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400 bg-[#FAF8F3] dark:bg-[#0B0F19]">
                        <span>Myntra &amp; All Marketplace SKUs</span>
                        <span>{availableImportSkus.length} shown</span>
                      </div>
                      <div className="max-h-56 overflow-y-auto custom-scroll divide-y divide-[#E7E0D2]/50 dark:divide-white/[0.05]">
                        {availableImportSkus.length === 0 ? (
                          <div className="px-3.5 py-4 text-center text-xs text-slate-500 dark:text-slate-400">
                            No matching SKUs found. Click &quot;Add SKUs&quot; to add manually.
                          </div>
                        ) : (
                          availableImportSkus.map((s) => {
                            const skuKey = (s.myntraSku || s.sellerSku || "").trim();
                            const added = entries.some(
                              (e) => e.sku.toLowerCase() === skuKey.toLowerCase()
                            );
                            const mp = s.marketplace || "All";
                            return (
                              <button
                                key={s.id}
                                type="button"
                                onClick={() => addSkuEntry(skuKey)}
                                className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left text-xs transition cursor-pointer ${
                                  added
                                    ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                                    : "hover:bg-[#FAF8F3] dark:hover:bg-white/[0.04] text-slate-800 dark:text-slate-100"
                                }`}
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="font-bold truncate">{skuKey}</div>
                                  {s.productName && (
                                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                      {s.productName}
                                    </div>
                                  )}
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  <span
                                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                                      mp.toLowerCase() === "myntra"
                                        ? "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400"
                                        : "border-slate-300 dark:border-white/[0.12] bg-slate-100 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300"
                                    }`}
                                  >
                                    {mp}
                                  </span>
                                  {added && (
                                    <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                                  )}
                                </div>
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Selected Entries Table */}
              <div className="flex-1 min-h-0 flex flex-col rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] overflow-hidden">
                <div className="shrink-0 px-3.5 py-2.5 bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#E7E0D2] dark:border-white/[0.08] flex items-center justify-between text-xs font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                  <span>Selected SKUs ({entries.length})</span>
                  {entries.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setEntries([])}
                      className="text-rose-500 hover:underline font-semibold cursor-pointer"
                    >
                      Clear All
                    </button>
                  )}
                </div>
                {entries.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400">
                    No SKUs added yet. Add SKUs above to apply discounts.
                  </div>
                ) : (
                  <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar divide-y divide-[#EFEAE0] dark:divide-white/[0.06]">
                    {entries.map((item, index) => (
                      <div
                        key={item.sku}
                        className="px-3.5 py-2 flex items-center justify-between gap-3 text-xs"
                      >
                        <span className="font-bold text-[#0A0E1A] dark:text-white truncate">
                          {index + 1}. {item.sku}
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            step="0.01"
                            value={item.discount}
                            onChange={(e) =>
                              setEntries((prev) =>
                                prev.map((row) =>
                                  row.sku === item.sku
                                    ? { ...row, discount: e.target.value }
                                    : row
                                )
                              )
                            }
                            className="h-8 w-24 rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] px-2.5 text-right font-mono text-xs text-slate-900 dark:text-white"
                          />
                          <span className="text-slate-400">%</span>
                          <button
                            type="button"
                            onClick={() =>
                              setEntries((prev) => prev.filter((row) => row.sku !== item.sku))
                            }
                            className="p-1 text-rose-500 hover:bg-rose-500/10 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="shrink-0 pt-1 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setDrawerOpen(false)}
                  className="h-10 px-4 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || entries.length === 0}
                  className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-[#E8C16D] hover:bg-[#d4af5a] text-xs font-bold text-[#0A0E1A] cursor-pointer disabled:opacity-50"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Percent className="w-4 h-4" />}
                  <span>{saving ? "Syncing..." : "Apply & Sync to Myntra"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>

      {/* Action Menu Portal */}
      {activeMenuRecord &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            data-myntra-disc-actions
            style={{ top: menuPos.top, left: menuPos.left }}
            className="fixed z-50 w-44 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] shadow-2xl p-1.5 text-xs space-y-0.5"
          >
            <button
              type="button"
              onClick={() => {
                const target = activeMenuRecord;
                setOpenMenuId(null);
                openCreateDrawer(target);
              }}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] cursor-pointer"
            >
              <Percent className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
              <span>Edit / Override</span>
            </button>
            <button
              type="button"
              disabled={resyncingId === activeMenuRecord.id}
              onClick={() => {
                const target = activeMenuRecord;
                setOpenMenuId(null);
                void handleResync(target);
              }}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-emerald-500 ${
                  resyncingId === activeMenuRecord.id ? "animate-spin" : ""
                }`}
              />
              <span>Re-sync Myntra</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const target = activeMenuRecord;
                setOpenMenuId(null);
                setDeleteTarget(target);
              }}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          </div>,
          document.body
        )}

      <DeleteConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Myntra Discount"
        itemLabel={deleteTarget ? `${deleteTarget.sku} (${deleteTarget.discount}%)` : undefined}
        loading={Boolean(deleteTarget && deletingId === deleteTarget.id)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </DashboardLayout>
  );
}
