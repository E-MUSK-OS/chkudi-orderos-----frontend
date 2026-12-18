"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import * as XLSX from "xlsx";
import {
  AlertCircle,
  AlertTriangle,
  Boxes,
  Calendar,
  Clock,
  Download,
  IndianRupee,
  Package,
  RefreshCw,
  Search,
  Warehouse,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "../../layout/DashboardLayout";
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

const PAGE_SIZE = 25;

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

  const [data, setData] = useState<VendorInventoryResponse | null>(null);
  const [loadingInventory, setLoadingInventory] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | StockStatus>("ALL");
  const [page, setPage] = useState(1);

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

  // Poll while Amazon is generating or downloading the report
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
  }, [searchQuery, statusFilter, accountId, selectedDay]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const paginatedRows = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredRows.slice(start, start + PAGE_SIZE);
  }, [filteredRows, page]);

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
    const fileDate = data?.day || selectedDay || "snapshot";
    XLSX.writeFile(workbook, `amazon-vendor-inventory-${vendorLabel}-${fileDate}.xlsx`);
    toast.success("Excel exported.");
  };

  return (
    <DashboardLayout title="Amazon Vendor Inventory">
      <div className="space-y-5 p-4 md:p-6">
        {/* Header */}
        <div className="flex flex-col gap-4 rounded-2xl border border-[#E7E0D2] bg-white p-5 dark:border-white/10 dark:bg-[#0F1626] lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Warehouse className="h-5 w-5 text-amber-600" />
              <h1 className="text-xl font-bold text-[#0A0E1A] dark:text-white">
                Amazon Vendor Inventory
              </h1>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Amazon Warehouse stock (SOURCING · RETAIL) via GET_VENDOR_INVENTORY_REPORT
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Vendor Account Selector */}
            <select
              aria-label="Select Vendor Account"
              value={accountId}
              onChange={(e) => {
                setAccountId(e.target.value);
                setSelectedDay("");
              }}
              disabled={loadingVendors || vendors.length === 0}
              className="rounded-xl border border-[#E7E0D2] bg-white px-3 py-2 text-sm font-medium text-slate-800 dark:border-white/10 dark:bg-[#151E32] dark:text-white"
            >
              {vendors.length === 0 ? (
                <option value="">No Vendor Connected</option>
              ) : (
                vendors.map((v) => (
                  <option key={v.id} value={v.id}>
                    Vendor · {v.sellerCode}
                  </option>
                ))
              )}
            </select>

            {/* Report Date */}
            <div className="flex items-center gap-1.5 rounded-xl border border-[#E7E0D2] bg-white px-3 py-1.5 dark:border-white/10 dark:bg-[#151E32]">
              <Calendar className="h-4 w-4 text-slate-400" />
              <input
                type="date"
                aria-label="Report Date"
                value={selectedDay || data?.day || ""}
                min={data?.min}
                max={data?.max}
                disabled={!accountId || !data}
                onChange={(e) => setSelectedDay(e.target.value)}
                className="bg-transparent text-sm text-slate-800 outline-none dark:text-white"
              />
            </div>

            {/* Daily Auto-Sync Toggle */}
            <button
              type="button"
              onClick={handleToggleSchedule}
              disabled={!accountId || !data || !data.scheduler || actionBusy}
              className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                data?.daily
                  ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
                  : "border-[#E7E0D2] bg-white text-slate-700 dark:border-white/10 dark:bg-[#151E32] dark:text-slate-300"
              } disabled:opacity-50`}
              title={data?.scheduler ? "Toggle daily automatic inventory sync" : "Scheduler disabled on server"}
            >
              Auto Sync: {data?.daily ? "ON" : "OFF"}
            </button>

            {/* Manual Sync */}
            <button
              type="button"
              onClick={handleSync}
              disabled={!accountId || actionBusy || data?.pending || loadingInventory}
              className="inline-flex items-center gap-2 rounded-xl bg-[#F5C451] px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-[#eab538] disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${data?.pending ? "animate-spin" : ""}`} />
              {data?.pending ? "Syncing Amazon…" : "Sync Amazon Stock"}
            </button>

            {/* Export Excel */}
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={!filteredRows.length}
              className="inline-flex items-center gap-2 rounded-xl border border-[#E7E0D2] bg-white px-4 py-2 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 disabled:opacity-50 dark:border-white/10 dark:bg-[#151E32] dark:text-white dark:hover:bg-white/5"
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
          <div className="flex flex-col gap-3 rounded-2xl border border-[#E7E0D2] bg-white p-4 text-xs dark:border-white/10 dark:bg-[#0F1626] md:flex-row md:items-center md:justify-between">
            <div className="flex flex-wrap items-center gap-4 text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-amber-600" />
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
                    className={`rounded-lg border px-2 py-0.5 text-[11px] font-medium transition ${
                      h.day === data.day
                        ? "border-amber-500 bg-amber-50 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200"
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
          <div className="rounded-2xl border border-[#E7E0D2] bg-white dark:border-white/10 dark:bg-[#0F1626]">
            <div className="flex flex-col gap-3 border-b border-[#E7E0D2] p-4 dark:border-white/10 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative w-full sm:max-w-xs">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search Product, SKU, or ASIN..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full rounded-xl border border-[#E7E0D2] bg-white py-2 pl-9 pr-3 text-sm text-slate-800 outline-none focus:border-amber-500 dark:border-white/10 dark:bg-[#151E32] dark:text-white"
                />
              </div>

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
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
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
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E7E0D2] bg-[#FAF8F5] text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-white/10 dark:bg-white/[0.02] dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Product / SKU</th>
                    <th className="px-4 py-3">ASIN</th>
                    <th className="px-4 py-3 text-right">Sellable</th>
                    <th className="px-4 py-3 text-right">Unsellable</th>
                    <th className="px-4 py-3 text-right">Open PO</th>
                    <th className="px-4 py-3 text-right">Net Received</th>
                    <th className="px-4 py-3 text-right">90+ Days</th>
                    <th className="px-4 py-3 text-right">Unhealthy</th>
                    <th className="px-4 py-3 text-right">Value (INR)</th>
                    <th className="px-4 py-3 text-right">Sell-Through</th>
                    <th className="px-4 py-3 text-right">Lead / OOS</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/10">
                  {loadingInventory && !data ? (
                    <tr>
                      <td colSpan={12} className="px-4 py-10 text-center text-slate-500">
                        Loading Vendor inventory…
                      </td>
                    </tr>
                  ) : paginatedRows.length === 0 ? (
                    <tr>
                      <td colSpan={12} className="px-4 py-10 text-center text-slate-500">
                        {data?.rows?.length
                          ? "No products match your search or filter."
                          : "No inventory snapshot for this date yet. Click \"Sync Amazon Stock\" to fetch from Amazon."}
                      </td>
                    </tr>
                  ) : (
                    paginatedRows.map((row) => {
                      const status = getRowStatus(row);
                      return (
                        <tr key={row.asin} className="hover:bg-slate-50/70 dark:hover:bg-white/[0.02]">
                          <td className="px-4 py-3">
                            <div className="font-semibold text-slate-900 dark:text-white">
                              {row.product || "Unmapped ASIN"}
                            </div>
                            {row.sku && (
                              <div className="font-mono text-[11px] text-slate-500">{row.sku}</div>
                            )}
                          </td>
                          <td className="px-4 py-3 font-mono text-slate-700 dark:text-slate-300">
                            {row.asin}
                          </td>
                          <td className="px-4 py-3 text-right font-semibold text-slate-900 dark:text-white">
                            {formatNumber(row.sellable)}
                          </td>
                          <td className="px-4 py-3 text-right text-slate-600 dark:text-slate-300">
                            {formatNumber(row.unsellable)}
                          </td>
                          <td className="px-4 py-3 text-right text-slate-600 dark:text-slate-300">
                            {formatNumber(row.open)}
                          </td>
                          <td className="px-4 py-3 text-right text-slate-600 dark:text-slate-300">
                            {formatNumber(row.received)}
                          </td>
                          <td className="px-4 py-3 text-right text-slate-600 dark:text-slate-300">
                            {formatNumber(row.aged)}
                          </td>
                          <td className="px-4 py-3 text-right text-slate-600 dark:text-slate-300">
                            {formatNumber(row.unhealthy)}
                          </td>
                          <td className="px-4 py-3 text-right font-medium text-slate-900 dark:text-white">
                            {formatCurrency(row.value)}
                          </td>
                          <td className="px-4 py-3 text-right text-slate-600 dark:text-slate-300">
                            {formatPercent(row.sellThrough)}
                          </td>
                          <td className="px-4 py-3 text-right text-slate-600 dark:text-slate-300">
                            {row.lead !== null && row.lead !== undefined ? `${row.lead}d` : "—"} /{" "}
                            {formatPercent(row.outRate)}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={status} />
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {filteredRows.length > PAGE_SIZE && (
              <div className="flex items-center justify-between border-t border-[#E7E0D2] px-4 py-3 text-xs text-slate-600 dark:border-white/10 dark:text-slate-400">
                <span>
                  Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filteredRows.length)} of{" "}
                  {filteredRows.length}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                    className="rounded-lg border px-2.5 py-1 disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <span>
                    Page {page} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    className="rounded-lg border px-2.5 py-1 disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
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
    <div className="rounded-2xl border border-[#E7E0D2] bg-white p-4 dark:border-white/10 dark:bg-[#0F1626]">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{label}</span>
        <Icon className={`h-4 w-4 ${colors[accent]}`} />
      </div>
      <div className="mt-2 text-lg font-bold text-[#0A0E1A] dark:text-white">{value}</div>
    </div>
  );
}
