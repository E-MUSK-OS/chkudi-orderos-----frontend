"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import * as XLSX from "xlsx";
import { format, parseISO } from "date-fns";
import {
  AlertCircle,
  AlertTriangle,
  Boxes,
  Calendar as CalendarIcon,
  Clock,
  Download,
  IndianRupee,
  Package,
  RefreshCw,
  Warehouse,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "../../layout/DashboardLayout";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import SearchBar from "@/components/ui/SearchBar";
import Pagination from "@/components/ui/Pagination";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import api from "@/services/axios";

interface VendorAccount {
  id: string;
  sellerCode: string;
}

interface VendorInventoryRow {
  asin: string;
  product?: string | null;
  sku?: string | null;
  sellable: number | null;
  unsellable: number | null;
  open: number | null;
  received: number | null;
  aged: number | null;
  unhealthy: number | null;
  value: number | null;
  sellThrough: number | null;
  confirmation: number | null;
  lead: number | null;
  outRate: number | null;
}

interface HistoryEntry {
  day: string;
  status: string;
}

interface VendorInventoryResponse {
  min: string;
  max: string;
  day: string;
  history: HistoryEntry[];
  scheduler: boolean;
  daily: boolean;
  pending: boolean;
  message?: string | null;
  syncedAt?: string | null;
  rows: VendorInventoryRow[];
}

type StockStatus = "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK" | "AGEING";

function getRowStatus(row: VendorInventoryRow): StockStatus {
  const sellable = row.sellable ?? 0;
  const aged = row.aged ?? 0;
  if (sellable <= 0) return "OUT_OF_STOCK";
  if (aged > 0 && aged >= sellable * 0.5) return "AGEING";
  if (sellable <= 20) return "LOW_STOCK";
  return "IN_STOCK";
}

function formatNumber(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return "—";
  return val.toLocaleString("en-IN");
}

function formatCurrency(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return "—";
  return `₹${val.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

function formatPercent(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return "—";
  const pct = val <= 1 && val > 0 ? val * 100 : val;
  return `${pct.toFixed(1)}%`;
}

function StatusBadge({ status }: { status: StockStatus }) {
  const styles: Record<StockStatus, { label: string; cls: string }> = {
    IN_STOCK: {
      label: "In Stock",
      cls: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/20",
    },
    LOW_STOCK: {
      label: "Low Stock",
      cls: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/20",
    },
    OUT_OF_STOCK: {
      label: "Out of Stock",
      cls: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:border-rose-500/20",
    },
    AGEING: {
      label: "Ageing Stock",
      cls: "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-500/10 dark:text-purple-300 dark:border-purple-500/20",
    },
  };
  const cfg = styles[status];
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cfg.cls}`}>
      {cfg.label}
    </span>
  );
}

export default function VendorInventoryPage() {
  const searchParams = useSearchParams();
  const initialAccountId = searchParams.get("accountId") || "";

  const [vendors, setVendors] = useState<VendorAccount[]>([]);
  const [loadingVendors, setLoadingVendors] = useState(true);
  const [accountId, setAccountId] = useState<string>(initialAccountId);
  const [selectedDay, setSelectedDay] = useState<string>("");
  const [isDateOpen, setIsDateOpen] = useState(false);

  const [data, setData] = useState<VendorInventoryResponse | null>(null);
  const [loadingInventory, setLoadingInventory] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | StockStatus>("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const loadVendors = useCallback(async () => {
    try {
      setLoadingVendors(true);
      const res = await api.get<{ vendors: VendorAccount[] }>("/amazon/connect");
      const list = res.data?.vendors ?? [];
      setVendors(list);
      setAccountId((prev) => {
        if (prev && list.some((v) => v.id === prev)) return prev;
        if (initialAccountId && list.some((v) => v.id === initialAccountId)) return initialAccountId;
        return list[0]?.id || "";
      });
    } catch {
      toast.error("Could not load connected Vendor Central accounts.");
    } finally {
      setLoadingVendors(false);
    }
  }, [initialAccountId]);

  useEffect(() => {
    loadVendors();
  }, [loadVendors]);

  const callInventory = useCallback(
    async (
      payload: { accountId: string; day?: string; action?: "sync" | "poll" | "schedule"; enabled?: boolean },
      silent = false
    ) => {
      if (!payload.accountId) return;
      if (!silent) setLoadingInventory(true);
      try {
        const res = await api.post<VendorInventoryResponse>("/amazon/connect/inventory", payload);
        setData(res.data);
        if (res.data?.day && !payload.day) {
          setSelectedDay(res.data.day);
        }
      } catch (err: unknown) {
        if (!silent) {
          const msg =
            (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
            "Could not load Vendor inventory.";
          toast.error(msg);
        }
      } finally {
        if (!silent) setLoadingInventory(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!accountId) {
      setData(null);
      return;
    }
    callInventory({ accountId, day: selectedDay || undefined });
  }, [accountId, selectedDay, callInventory]);

  useEffect(() => {
    if (!data?.pending || !accountId) return;
    const timer = window.setInterval(() => {
      callInventory({ accountId, day: data.day, action: "poll" }, true);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [data?.pending, data?.day, accountId, callInventory]);

  const handleSync = async () => {
    if (!accountId) return;
    setActionBusy(true);
    try {
      await callInventory({ accountId, day: selectedDay || data?.day, action: "sync" });
      toast.info("Amazon Vendor Inventory report requested. This may take a moment to generate.");
    } finally {
      setActionBusy(false);
    }
  };

  const handleToggleSchedule = async () => {
    if (!accountId || !data) return;
    setActionBusy(true);
    try {
      await callInventory({
        accountId,
        day: selectedDay || data.day,
        action: "schedule",
        enabled: !data.daily,
      });
      toast.success(!data.daily ? "Daily auto-sync enabled." : "Daily auto-sync disabled.");
    } finally {
      setActionBusy(false);
    }
  };

  const vendorOptions = useMemo(
    () =>
      vendors.length === 0
        ? [{ value: "", label: "No Vendor Connected" }]
        : vendors.map((v) => ({ value: v.id, label: `Vendor · ${v.sellerCode}` })),
    [vendors]
  );

  const filteredRows = useMemo(() => {
    const rows = data?.rows ?? [];
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((row) => {
      const status = getRowStatus(row);
      if (statusFilter !== "ALL" && status !== statusFilter) return false;
      if (!q) return true;
      return (
        row.asin.toLowerCase().includes(q) ||
        (row.product || "").toLowerCase().includes(q) ||
        (row.sku || "").toLowerCase().includes(q)
      );
    });
  }, [data?.rows, searchQuery, statusFilter]);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, statusFilter, accountId, selectedDay, pageSize]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const paginatedRows = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredRows.slice(start, start + pageSize);
  }, [filteredRows, page, pageSize]);

  const summary = useMemo(() => {
    const rows = data?.rows ?? [];
    return rows.reduce(
      (acc, r) => {
        acc.totalProducts += 1;
        acc.sellable += r.sellable ?? 0;
        acc.unsellable += r.unsellable ?? 0;
        acc.openPo += r.open ?? 0;
        acc.aged += r.aged ?? 0;
        acc.value += r.value ?? 0;
        if ((r.sellable ?? 0) <= 0) acc.outOfStock += 1;
        return acc;
      },
      { totalProducts: 0, sellable: 0, unsellable: 0, openPo: 0, aged: 0, outOfStock: 0, value: 0 }
    );
  }, [data?.rows]);

  const activeDay = selectedDay || data?.day || "";

  const handleExportExcel = () => {
    if (!filteredRows.length) {
      toast.error("No inventory rows to export.");
      return;
    }
    const exportData = filteredRows.map((r) => ({
      "Product Name": r.product || "Unmapped ASIN",
      SKU: r.sku || "",
      ASIN: r.asin,
      "Sellable Stock": r.sellable ?? 0,
      "Unsellable Stock": r.unsellable ?? 0,
      "Open PO Qty": r.open ?? 0,
      "Net Received Qty": r.received ?? 0,
      "90+ Days Aged": r.aged ?? 0,
      "Unhealthy Stock": r.unhealthy ?? 0,
      "Stock Value (INR)": r.value ?? 0,
      "Sell Through Rate": formatPercent(r.sellThrough),
      "Confirmation Rate": formatPercent(r.confirmation),
      "Avg Lead Time (Days)": r.lead ?? "",
      "Out of Stock Rate": formatPercent(r.outRate),
      Status: getRowStatus(r).replaceAll("_", " "),
    }));
    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Vendor Inventory");
    const vendorLabel = vendors.find((v) => v.id === accountId)?.sellerCode || "vendor";
    XLSX.writeFile(workbook, `amazon-vendor-inventory-${vendorLabel}-${activeDay || "snapshot"}.xlsx`);
    toast.success("Excel exported.");
  };

  return (
    <DashboardLayout title="Amazon Vendor Inventory">
      <div className="space-y-5 p-4 md:p-6">
        {/* Header */}
        <div className="flex flex-col gap-4 rounded-2xl border border-[#E7E0D2] bg-white p-5 shadow-xs dark:border-white/[0.08] dark:bg-[#0F1626] lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="grid h-9 w-9 place-items-center rounded-xl bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]">
                <Warehouse className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-lg sm:text-xl font-bold text-[#0A0E1A] dark:text-white">
                  Amazon Vendor Inventory
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Amazon Warehouse stock (SOURCING · RETAIL) via GET_VENDOR_INVENTORY_REPORT
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <ThemeSelectDropdown
              ariaLabel="Select Vendor Account"
              value={accountId}
              onChange={(val) => {
                setAccountId(val);
                setSelectedDay("");
              }}
              options={vendorOptions}
              icon={<Warehouse className="h-3.5 w-3.5" />}
              disabled={loadingVendors || vendors.length === 0}
              usePortal
            />

            <Popover open={isDateOpen} onOpenChange={setIsDateOpen}>
              <PopoverTrigger
                disabled={!accountId || !data}
                className="inline-flex h-10 sm:h-11 items-center gap-2 rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] px-3 sm:px-4 text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-white transition-all shadow-xs cursor-pointer hover:border-[#E8C16D] hover:bg-slate-50 dark:hover:bg-white/[0.04] disabled:opacity-50"
              >
                <div className="grid h-5 w-5 place-items-center rounded-md bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] shrink-0">
                  <CalendarIcon className="h-3.5 w-3.5" />
                </div>
                <span className="truncate">
                  {activeDay ? format(parseISO(activeDay), "dd MMM yyyy") : "Select Date"}
                </span>
              </PopoverTrigger>
              <PopoverContent
                align="end"
                className="w-auto max-w-[calc(100vw-24px)] p-2.5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-xl"
              >
                <Calendar
                  mode="single"
                  selected={activeDay ? parseISO(activeDay) : undefined}
                  onSelect={(date) => {
                    if (date) {
                      setSelectedDay(format(date, "yyyy-MM-dd"));
                      setIsDateOpen(false);
                    }
                  }}
                  className="p-0.5 [--cell-size:32px] sm:[--cell-size:34px]"
                  disabled={(date) => {
                    if (!data?.min || !data?.max) return false;
                    const check = new Date(date);
                    check.setHours(0, 0, 0, 0);
                    const min = parseISO(data.min);
                    min.setHours(0, 0, 0, 0);
                    const max = parseISO(data.max);
                    max.setHours(0, 0, 0, 0);
                    return check < min || check > max;
                  }}
                />
              </PopoverContent>
            </Popover>

            <button
              type="button"
              onClick={handleToggleSchedule}
              disabled={!accountId || !data || !data.scheduler || actionBusy}
              className={`inline-flex h-10 sm:h-11 items-center rounded-2xl border px-3.5 text-xs font-bold transition-all shadow-xs cursor-pointer ${
                data?.daily
                  ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
                  : "border-slate-200 bg-white text-slate-700 hover:border-[#E8C16D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-slate-300"
              } disabled:opacity-50`}
              title={data?.scheduler ? "Toggle daily automatic inventory sync" : "Scheduler disabled on server"}
            >
              Auto Sync: {data?.daily ? "ON" : "OFF"}
            </button>

            <button
              type="button"
              onClick={handleSync}
              disabled={!accountId || actionBusy || data?.pending || loadingInventory}
              className="inline-flex h-10 sm:h-11 items-center gap-2 rounded-2xl bg-[#F5C451] px-4 text-xs sm:text-sm font-bold text-[#0A0E1A] shadow-xs transition-all hover:bg-[#eab538] active:scale-[0.98] disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`h-4 w-4 ${data?.pending ? "animate-spin" : ""}`} />
              {data?.pending ? "Syncing Amazon…" : "Sync Amazon Stock"}
            </button>

            <button
              type="button"
              onClick={handleExportExcel}
              disabled={!filteredRows.length}
              className="inline-flex h-10 sm:h-11 items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 text-xs sm:text-sm font-bold text-[#0A0E1A] shadow-xs transition-all hover:border-[#E8C16D] hover:bg-slate-50 disabled:opacity-50 dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white dark:hover:bg-white/[0.04] cursor-pointer"
            >
              <Download className="h-4 w-4" />
              Export Excel
            </button>
          </div>
        </div>

        {/* Empty Vendor State */}
        {!loadingVendors && vendors.length === 0 && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-200">
            <p className="font-semibold">No Amazon Vendor Central account is connected yet.</p>
            <p className="mt-1 text-xs">
              Connect your Vendor Central account in{" "}
              <Link href="/dashboard/settings/amazon" className="font-semibold underline">
                Settings → Amazon SP-API
              </Link>{" "}
              to sync Vendor inventory.
            </p>
          </div>
        )}

        {/* Sync Status & History Bar */}
        {accountId && data && (
          <div className="flex flex-col gap-3 rounded-2xl border border-[#E7E0D2] bg-white p-4 text-xs shadow-xs dark:border-white/[0.08] dark:bg-[#0F1626] md:flex-row md:items-center md:justify-between">
            <div className="flex flex-wrap items-center gap-4 text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <CalendarIcon className="h-3.5 w-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                <strong>Report Date (PST):</strong> {data.day}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-emerald-600" />
                <strong>Last Synced:</strong>{" "}
                {data.syncedAt ? new Date(data.syncedAt).toLocaleString("en-IN") : "Not synced yet"}
              </span>
              <span className="text-slate-400">
                (Amazon Vendor reports have up to a 72-hour data availability lag)
              </span>
            </div>

            {data.history.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-slate-400">Recent:</span>
                {data.history.slice(0, 6).map((h) => (
                  <button
                    key={h.day}
                    type="button"
                    onClick={() => setSelectedDay(h.day)}
                    className={`rounded-xl border px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                      h.day === data.day
                        ? "border-[#E8C16D] bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]"
                        : "border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5"
                    }`}
                  >
                    {h.day} {h.status === "DONE" ? "✓" : h.status === "FAILED" ? "!" : "…"}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Error Message */}
        {data?.message && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{data.message}</span>
          </div>
        )}

        {/* Summary Cards */}
        {accountId && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-7">
            <SummaryCard icon={Package} label="Total ASINs" value={formatNumber(summary.totalProducts)} />
            <SummaryCard icon={Boxes} label="Sellable Stock" value={formatNumber(summary.sellable)} accent="emerald" />
            <SummaryCard icon={AlertTriangle} label="Unsellable" value={formatNumber(summary.unsellable)} accent="amber" />
            <SummaryCard icon={Warehouse} label="Open PO Qty" value={formatNumber(summary.openPo)} accent="blue" />
            <SummaryCard icon={Clock} label="90+ Days Aged" value={formatNumber(summary.aged)} accent="purple" />
            <SummaryCard icon={AlertCircle} label="Out of Stock" value={formatNumber(summary.outOfStock)} accent="rose" />
            <SummaryCard icon={IndianRupee} label="Stock Value" value={formatCurrency(summary.value)} accent="emerald" />
          </div>
        )}

        {/* Filters & Table */}
        {accountId && (
          <>
            <div className="overflow-hidden rounded-2xl border border-[#E7E0D2] bg-white shadow-xs dark:border-white/[0.08] dark:bg-[#0F1626]">
              <div className="flex flex-col gap-3 border-b border-[#E7E0D2] p-4 dark:border-white/[0.08] sm:flex-row sm:items-center sm:justify-between">
                <SearchBar
                  value={searchQuery}
                  onChange={setSearchQuery}
                  placeholder="Search Product, SKU, or ASIN..."
                  ariaLabel="Search Product, SKU, or ASIN"
                  className="w-full sm:max-w-xs"
                />

                <div className="flex flex-wrap items-center gap-2">
                  {(
                    [
                      ["ALL", "All"],
                      ["IN_STOCK", "In Stock"],
                      ["LOW_STOCK", "Low Stock"],
                      ["OUT_OF_STOCK", "Out of Stock"],
                      ["AGEING", "Ageing"],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setStatusFilter(val)}
                      className={`rounded-xl px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
                        statusFilter === val
                          ? "bg-[#0A0E1A] text-white dark:bg-[#F5C451] dark:text-slate-950"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="border-b border-[#E7E0D2] bg-[#FAF8F5] text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-white/[0.08] dark:bg-[#0B101D] dark:text-slate-400">
                    <tr>
                      <th className="px-4 py-3.5">Product / SKU</th>
                      <th className="px-4 py-3.5">ASIN</th>
                      <th className="px-4 py-3.5 text-right">Sellable</th>
                      <th className="px-4 py-3.5 text-right">Unsellable</th>
                      <th className="px-4 py-3.5 text-right">Open PO</th>
                      <th className="px-4 py-3.5 text-right">Net Received</th>
                      <th className="px-4 py-3.5 text-right">90+ Days</th>
                      <th className="px-4 py-3.5 text-right">Unhealthy</th>
                      <th className="px-4 py-3.5 text-right">Value (INR)</th>
                      <th className="px-4 py-3.5 text-right">Sell-Through</th>
                      <th className="px-4 py-3.5 text-right">Lead / OOS</th>
                      <th className="px-4 py-3.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7E0D2]/70 dark:divide-white/[0.06]">
                    {loadingInventory && !data ? (
                      <tr>
                        <td colSpan={12} className="px-4 py-12 text-center text-slate-500">
                          Loading Vendor inventory…
                        </td>
                      </tr>
                    ) : paginatedRows.length === 0 ? (
                      <tr>
                        <td colSpan={12} className="px-4 py-12 text-center text-slate-500">
                          {data?.rows?.length
                            ? "No products match your search or filter."
                            : "No inventory snapshot for this date yet. Click \"Sync Amazon Stock\" to fetch from Amazon."}
                        </td>
                      </tr>
                    ) : (
                      paginatedRows.map((row) => {
                        const status = getRowStatus(row);
                        return (
                          <tr key={row.asin} className="transition-colors hover:bg-[#FFF9EC]/50 dark:hover:bg-white/[0.03]">
                            <td className="px-4 py-3.5">
                              <div className="font-bold text-[#0A0E1A] dark:text-white">
                                {row.product || "Unmapped ASIN"}
                              </div>
                              {row.sku && (
                                <div className="font-mono text-[11px] text-slate-500">{row.sku}</div>
                              )}
                            </td>
                            <td className="px-4 py-3.5 font-mono text-slate-700 dark:text-slate-300">
                              {row.asin}
                            </td>
                            <td className="px-4 py-3.5 text-right font-bold text-[#0A0E1A] dark:text-white">
                              {formatNumber(row.sellable)}
                            </td>
                            <td className="px-4 py-3.5 text-right text-slate-600 dark:text-slate-300">
                              {formatNumber(row.unsellable)}
                            </td>
                            <td className="px-4 py-3.5 text-right text-slate-600 dark:text-slate-300">
                              {formatNumber(row.open)}
                            </td>
                            <td className="px-4 py-3.5 text-right text-slate-600 dark:text-slate-300">
                              {formatNumber(row.received)}
                            </td>
                            <td className="px-4 py-3.5 text-right text-slate-600 dark:text-slate-300">
                              {formatNumber(row.aged)}
                            </td>
                            <td className="px-4 py-3.5 text-right text-slate-600 dark:text-slate-300">
                              {formatNumber(row.unhealthy)}
                            </td>
                            <td className="px-4 py-3.5 text-right font-semibold text-[#0A0E1A] dark:text-white">
                              {formatCurrency(row.value)}
                            </td>
                            <td className="px-4 py-3.5 text-right text-slate-600 dark:text-slate-300">
                              {formatPercent(row.sellThrough)}
                            </td>
                            <td className="px-4 py-3.5 text-right text-slate-600 dark:text-slate-300">
                              {row.lead !== null && row.lead !== undefined ? `${row.lead}d` : "—"} /{" "}
                              {formatPercent(row.outRate)}
                            </td>
                            <td className="px-4 py-3.5">
                              <StatusBadge status={status} />
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {filteredRows.length > 0 && (
              <Pagination
                page={page}
                totalPages={totalPages}
                totalRecords={filteredRows.length}
                pageSize={pageSize}
                itemName="ASINs"
                variant="theme"
                onPageChange={setPage}
                onPageSizeChange={setPageSize}
              />
            )}
          </>
        )}
      </div>
    </DashboardLayout>
  );
}

function SummaryCard({
  icon: Icon,
  label,
  value,
  accent = "slate",
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  accent?: "slate" | "emerald" | "amber" | "blue" | "purple" | "rose";
}) {
  const colors: Record<string, string> = {
    slate: "text-slate-600 dark:text-slate-300",
    emerald: "text-emerald-600 dark:text-emerald-400",
    amber: "text-amber-600 dark:text-amber-400",
    blue: "text-blue-600 dark:text-blue-400",
    purple: "text-purple-600 dark:text-purple-400",
    rose: "text-rose-600 dark:text-rose-400",
  };
  return (
    <div className="rounded-2xl border border-[#E7E0D2] bg-white p-4 shadow-xs dark:border-white/[0.08] dark:bg-[#0F1626]">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{label}</span>
        <Icon className={`h-4 w-4 ${colors[accent]}`} />
      </div>
      <div className="mt-2 text-lg font-bold text-[#0A0E1A] dark:text-white">{value}</div>
    </div>
  );
}
