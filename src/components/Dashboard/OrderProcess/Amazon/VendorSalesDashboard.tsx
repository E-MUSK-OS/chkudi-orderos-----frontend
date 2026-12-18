"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import * as XLSX from "xlsx";
import { format, parseISO } from "date-fns";
import {
  AlertCircle,
  Calendar as CalendarIcon,
  Clock,
  Download,
  IndianRupee,
  Package,
  RefreshCw,
  ShoppingBag,
  Truck,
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

interface PoSalesRow {
  asin: string;
  product?: string | null;
  sku?: string | null;
  orderedUnits: number | null;
  orderedRevenue: number | null;
  shippedUnits: number | null;
  shippedRevenue: number | null;
  shippedCogs: number | null;
  customerReturns: number | null;
}

interface DirectOrderRow {
  poNumber: string;
  orderDate: string | null;
  orderStatus: string;
  itemsCount: number;
  totalUnits: number;
  totalAmount: number;
}

interface DirectItemRow {
  asin: string;
  vendorSku: string;
  product?: string | null;
  sku?: string | null;
  units: number;
  revenue: number;
  ordersCount: number;
}

interface DirectSalesPayload {
  orders: DirectOrderRow[];
  items: DirectItemRow[];
  summary: { totalOrders: number; totalUnits: number; totalRevenue: number };
  truncated: boolean;
  days: number;
}

interface SalesDashboardResponse {
  min: string;
  max: string;
  day: string;
  history: { day: string; status: string }[];
  pending: boolean;
  message?: string | null;
  syncedAt?: string | null;
  rows: PoSalesRow[];
  direct?: DirectSalesPayload | null;
  dfError?: string | null;
}

const DF_WINDOW_OPTIONS = [
  { value: "7", label: "Last 7 Days" },
  { value: "14", label: "Last 14 Days" },
  { value: "30", label: "Last 30 Days" },
];

function fmtNum(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—";
  return v.toLocaleString("en-IN");
}

function fmtInr(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—";
  return `₹${v.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

export default function VendorSalesDashboard() {
  const searchParams = useSearchParams();
  const initialAccountId = searchParams.get("accountId") || "";

  const [vendors, setVendors] = useState<VendorAccount[]>([]);
  const [loadingVendors, setLoadingVendors] = useState(true);
  const [accountId, setAccountId] = useState(initialAccountId);
  const [selectedDay, setSelectedDay] = useState("");
  const [isDateOpen, setIsDateOpen] = useState(false);
  const [dfDays, setDfDays] = useState<number>(7);

  const [data, setData] = useState<SalesDashboardResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingDf, setLoadingDf] = useState(false);

  const [activeTab, setActiveTab] = useState<"po" | "direct">("po");
  const [dfView, setDfView] = useState<"items" | "orders">("items");
  const [searchQuery, setSearchQuery] = useState("");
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

  const callDashboard = useCallback(
    async (
      payload: {
        accountId: string;
        day?: string;
        action?: "sync" | "poll" | "df";
        dfDays?: number;
        includeDf?: boolean;
      },
      silent = false
    ) => {
      if (!payload.accountId) return;
      if (!silent) {
        if (payload.action === "df") setLoadingDf(true);
        else setLoading(true);
      }
      try {
        const res = await api.post<SalesDashboardResponse>("/amazon/connect/sales-dashboard", payload);
        setData((prev) => ({
          ...res.data,
          direct: res.data.direct ?? (payload.includeDf || payload.action === "df" ? res.data.direct : prev?.direct),
          dfError: res.data.dfError ?? (payload.includeDf || payload.action === "df" ? res.data.dfError : prev?.dfError),
        }));
        if (res.data?.day && !payload.day) setSelectedDay(res.data.day);
      } catch (err: unknown) {
        if (!silent) {
          const msg =
            (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
            "Could not load Vendor sales dashboard.";
          toast.error(msg);
        }
      } finally {
        if (!silent) {
          setLoading(false);
          setLoadingDf(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    if (!accountId) {
      setData(null);
      return;
    }
    callDashboard({ accountId, day: selectedDay || undefined });
  }, [accountId, selectedDay, callDashboard]);

  useEffect(() => {
    if (!accountId) return;
    callDashboard({ accountId, action: "df", dfDays });
  }, [accountId, dfDays, callDashboard]);

  useEffect(() => {
    if (!data?.pending || !accountId) return;
    const timer = window.setInterval(() => {
      callDashboard({ accountId, day: data.day, action: "poll" }, true);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [data?.pending, data?.day, accountId, callDashboard]);

  useEffect(() => {
    setPage(1);
  }, [activeTab, dfView, searchQuery, accountId, selectedDay, pageSize]);

  const vendorOptions = useMemo(
    () =>
      vendors.length === 0
        ? [{ value: "", label: "No Vendor Connected" }]
        : vendors.map((v) => ({ value: v.id, label: `Vendor · ${v.sellerCode}` })),
    [vendors]
  );

  const poSummary = useMemo(() => {
    const rows = data?.rows ?? [];
    return rows.reduce(
      (acc, r) => {
        acc.orderedUnits += r.orderedUnits ?? 0;
        acc.orderedRevenue += r.orderedRevenue ?? 0;
        acc.shippedUnits += r.shippedUnits ?? 0;
        acc.shippedRevenue += r.shippedRevenue ?? 0;
        acc.returns += r.customerReturns ?? 0;
        return acc;
      },
      { orderedUnits: 0, orderedRevenue: 0, shippedUnits: 0, shippedRevenue: 0, returns: 0 }
    );
  }, [data?.rows]);

  const filteredPoRows = useMemo(() => {
    const rows = data?.rows ?? [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.asin.toLowerCase().includes(q) ||
        (r.product || "").toLowerCase().includes(q) ||
        (r.sku || "").toLowerCase().includes(q)
    );
  }, [data?.rows, searchQuery]);

  const filteredDfItems = useMemo(() => {
    const rows = data?.direct?.items ?? [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.asin.toLowerCase().includes(q) ||
        r.vendorSku.toLowerCase().includes(q) ||
        (r.product || "").toLowerCase().includes(q) ||
        (r.sku || "").toLowerCase().includes(q)
    );
  }, [data?.direct?.items, searchQuery]);

  const filteredDfOrders = useMemo(() => {
    const rows = data?.direct?.orders ?? [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) => r.poNumber.toLowerCase().includes(q) || r.orderStatus.toLowerCase().includes(q)
    );
  }, [data?.direct?.orders, searchQuery]);

  const currentListLength =
    activeTab === "po"
      ? filteredPoRows.length
      : dfView === "items"
        ? filteredDfItems.length
        : filteredDfOrders.length;

  const totalPages = Math.max(1, Math.ceil(currentListLength / pageSize));
  const sliceStart = (page - 1) * pageSize;
  const activeDay = selectedDay || data?.day || "";

  const handleExport = () => {
    const vendorLabel = vendors.find((v) => v.id === accountId)?.sellerCode || "vendor";
    const wb = XLSX.utils.book_new();
    if (activeTab === "po") {
      if (!filteredPoRows.length) return toast.error("No PO sales rows to export.");
      const sheet = XLSX.utils.json_to_sheet(
        filteredPoRows.map((r) => ({
          "Product Name": r.product || "Unmapped ASIN",
          SKU: r.sku || "",
          ASIN: r.asin,
          "Ordered Units": r.orderedUnits ?? 0,
          "Ordered Revenue (INR)": r.orderedRevenue ?? 0,
          "Shipped Units": r.shippedUnits ?? 0,
          "Shipped Revenue (INR)": r.shippedRevenue ?? 0,
          "Shipped COGS (INR)": r.shippedCogs ?? 0,
          "Customer Returns": r.customerReturns ?? 0,
        }))
      );
      XLSX.utils.book_append_sheet(wb, sheet, "PO Sales");
      XLSX.writeFile(wb, `amazon-vendor-po-sales-${vendorLabel}-${activeDay || "snapshot"}.xlsx`);
    } else if (dfView === "items") {
      if (!filteredDfItems.length) return toast.error("No Direct Fulfillment item rows to export.");
      const sheet = XLSX.utils.json_to_sheet(
        filteredDfItems.map((r) => ({
          "Product Name": r.product || "Unmapped ASIN",
          SKU: r.sku || "",
          "Vendor SKU": r.vendorSku,
          ASIN: r.asin,
          Orders: r.ordersCount,
          Units: r.units,
          "Revenue (INR)": r.revenue,
        }))
      );
      XLSX.utils.book_append_sheet(wb, sheet, "DF Item Sales");
      XLSX.writeFile(wb, `amazon-vendor-df-items-${vendorLabel}-${dfDays}d.xlsx`);
    } else {
      if (!filteredDfOrders.length) return toast.error("No Direct Fulfillment orders to export.");
      const sheet = XLSX.utils.json_to_sheet(
        filteredDfOrders.map((r) => ({
          "PO Number": r.poNumber,
          "Order Date": r.orderDate ? new Date(r.orderDate).toLocaleString("en-IN") : "",
          Status: r.orderStatus,
          Items: r.itemsCount,
          Units: r.totalUnits,
          "Amount (INR)": r.totalAmount,
        }))
      );
      XLSX.utils.book_append_sheet(wb, sheet, "DF Orders");
      XLSX.writeFile(wb, `amazon-vendor-df-orders-${vendorLabel}-${dfDays}d.xlsx`);
    }
    toast.success("Excel exported.");
  };

  return (
    <DashboardLayout title="Amazon Vendor Dashboard">
      <div className="space-y-5 p-4 md:p-6">
        {/* Header */}
        <div className="flex flex-col gap-4 rounded-2xl border border-[#E7E0D2] bg-white p-5 shadow-xs dark:border-white/[0.08] dark:bg-[#0F1626] lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]">
              <ShoppingBag className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-bold text-[#0A0E1A] dark:text-white">
                Amazon Vendor Sales Dashboard
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                PO Retail Sales (GET_VENDOR_SALES_REPORT) &amp; Direct Fulfillment Sales
              </p>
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

            {activeTab === "po" ? (
              <>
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
                  onClick={() => callDashboard({ accountId, day: activeDay || undefined, action: "sync" })}
                  disabled={!accountId || data?.pending || loading}
                  className="inline-flex h-10 sm:h-11 items-center gap-2 rounded-2xl bg-[#F5C451] px-4 text-xs sm:text-sm font-bold text-[#0A0E1A] shadow-xs transition-all hover:bg-[#eab538] active:scale-[0.98] disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className={`h-4 w-4 ${data?.pending ? "animate-spin" : ""}`} />
                  {data?.pending ? "Syncing PO Sales…" : "Sync PO Sales"}
                </button>
              </>
            ) : (
              <>
                <ThemeSelectDropdown
                  ariaLabel="Direct Fulfillment Window"
                  value={String(dfDays)}
                  onChange={(val) => setDfDays(Number(val))}
                  options={DF_WINDOW_OPTIONS}
                  icon={<CalendarIcon className="h-3.5 w-3.5" />}
                  disabled={!accountId || loadingDf}
                  usePortal
                />

                <button
                  type="button"
                  onClick={() => callDashboard({ accountId, action: "df", dfDays })}
                  disabled={!accountId || loadingDf}
                  className="inline-flex h-10 sm:h-11 items-center gap-2 rounded-2xl bg-[#F5C451] px-4 text-xs sm:text-sm font-bold text-[#0A0E1A] shadow-xs transition-all hover:bg-[#eab538] active:scale-[0.98] disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className={`h-4 w-4 ${loadingDf ? "animate-spin" : ""}`} />
                  {loadingDf ? "Refreshing…" : "Refresh Direct Sales"}
                </button>
              </>
            )}

            <button
              type="button"
              onClick={handleExport}
              disabled={!currentListLength}
              className="inline-flex h-10 sm:h-11 items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 text-xs sm:text-sm font-bold text-[#0A0E1A] shadow-xs transition-all hover:border-[#E8C16D] hover:bg-slate-50 disabled:opacity-50 dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white dark:hover:bg-white/[0.04] cursor-pointer"
            >
              <Download className="h-4 w-4" />
              Export Excel
            </button>
          </div>
        </div>

        {!loadingVendors && vendors.length === 0 && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-200">
            <p className="font-semibold">No Amazon Vendor Central account is connected yet.</p>
            <p className="mt-1 text-xs">
              Connect your Vendor account in{" "}
              <Link href="/dashboard/settings/amazon" className="font-semibold underline">
                Settings → Amazon SP-API
              </Link>{" "}
              to view PO &amp; Direct Fulfillment sales.
            </p>
          </div>
        )}

        {/* Combined Summary Cards */}
        {accountId && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
            <StatCard icon={Package} label="PO Ordered Units" value={fmtNum(poSummary.orderedUnits)} />
            <StatCard icon={IndianRupee} label="PO Ordered Rev" value={fmtInr(poSummary.orderedRevenue)} accent="emerald" />
            <StatCard icon={Truck} label="PO Shipped Units" value={fmtNum(poSummary.shippedUnits)} accent="blue" />
            <StatCard icon={IndianRupee} label="PO Shipped Rev" value={fmtInr(poSummary.shippedRevenue)} accent="emerald" />
            <StatCard icon={AlertCircle} label="PO Returns" value={fmtNum(poSummary.returns)} accent="rose" />
            <StatCard icon={ShoppingBag} label={`DF Orders (${dfDays}d)`} value={fmtNum(data?.direct?.summary.totalOrders)} accent="amber" />
            <StatCard icon={Package} label={`DF Units (${dfDays}d)`} value={fmtNum(data?.direct?.summary.totalUnits)} accent="blue" />
            <StatCard icon={IndianRupee} label={`DF Revenue (${dfDays}d)`} value={fmtInr(data?.direct?.summary.totalRevenue)} accent="emerald" />
          </div>
        )}

        {/* Tabs */}
        {accountId && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab("po")}
                className={`rounded-2xl px-4 py-2 text-xs font-bold transition cursor-pointer ${
                  activeTab === "po"
                    ? "bg-[#0A0E1A] text-white dark:bg-[#F5C451] dark:text-slate-950"
                    : "border border-[#E7E0D2] bg-white text-slate-700 hover:border-[#E8C16D] dark:border-white/[0.08] dark:bg-[#0F1626] dark:text-slate-300"
                }`}
              >
                PO / Retail Sales ({data?.rows?.length ?? 0})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("direct")}
                className={`rounded-2xl px-4 py-2 text-xs font-bold transition cursor-pointer ${
                  activeTab === "direct"
                    ? "bg-[#0A0E1A] text-white dark:bg-[#F5C451] dark:text-slate-950"
                    : "border border-[#E7E0D2] bg-white text-slate-700 hover:border-[#E8C16D] dark:border-white/[0.08] dark:bg-[#0F1626] dark:text-slate-300"
                }`}
              >
                Direct Fulfillment Sales ({data?.direct?.summary.totalOrders ?? 0} Orders)
              </button>
            </div>

            {activeTab === "po" && data && (
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <CalendarIcon className="h-3.5 w-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                  <strong>Report Date (PST):</strong> {data.day}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-emerald-600" />
                  <strong>Last Synced:</strong>{" "}
                  {data.syncedAt ? new Date(data.syncedAt).toLocaleString("en-IN") : "Not synced yet"}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Error Alerts */}
        {activeTab === "po" && data?.message && (
          <div role="alert" className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{data.message}</span>
          </div>
        )}
        {activeTab === "direct" && data?.dfError && (
          <div role="alert" className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{data.dfError}</span>
          </div>
        )}

        {/* Table Card */}
        {accountId && (
          <>
            <div className="overflow-hidden rounded-2xl border border-[#E7E0D2] bg-white shadow-xs dark:border-white/[0.08] dark:bg-[#0F1626]">
              <div className="flex flex-col gap-3 border-b border-[#E7E0D2] p-4 dark:border-white/[0.08] sm:flex-row sm:items-center sm:justify-between">
                <SearchBar
                  value={searchQuery}
                  onChange={setSearchQuery}
                  placeholder={
                    activeTab === "direct" && dfView === "orders"
                      ? "Search PO Number or Status..."
                      : "Search Product, SKU, or ASIN..."
                  }
                  ariaLabel="Search sales data"
                  className="w-full sm:max-w-xs"
                />

                {activeTab === "po" && data?.history?.length ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs text-slate-400">Recent:</span>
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
                ) : activeTab === "direct" ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setDfView("items")}
                      className={`rounded-xl px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
                        dfView === "items"
                          ? "bg-[#0A0E1A] text-white dark:bg-[#F5C451] dark:text-slate-950"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10"
                      }`}
                    >
                      Product-wise
                    </button>
                    <button
                      type="button"
                      onClick={() => setDfView("orders")}
                      className={`rounded-xl px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
                        dfView === "orders"
                          ? "bg-[#0A0E1A] text-white dark:bg-[#F5C451] dark:text-slate-950"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10"
                      }`}
                    >
                      Order-wise
                    </button>
                  </div>
                ) : null}
              </div>

              <div className="overflow-x-auto">
                {activeTab === "po" ? (
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="border-b border-[#E7E0D2] bg-[#FAF8F5] text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-white/[0.08] dark:bg-[#0B101D] dark:text-slate-400">
                      <tr>
                        <th className="px-4 py-3.5">Product / SKU</th>
                        <th className="px-4 py-3.5">ASIN</th>
                        <th className="px-4 py-3.5 text-right">Ordered Units</th>
                        <th className="px-4 py-3.5 text-right">Ordered Revenue</th>
                        <th className="px-4 py-3.5 text-right">Shipped Units</th>
                        <th className="px-4 py-3.5 text-right">Shipped Revenue</th>
                        <th className="px-4 py-3.5 text-right">Shipped COGS</th>
                        <th className="px-4 py-3.5 text-right">Returns</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E7E0D2]/70 dark:divide-white/[0.06]">
                      {loading && !data ? (
                        <tr><td colSpan={8} className="px-4 py-12 text-center text-slate-500">Loading PO sales…</td></tr>
                      ) : filteredPoRows.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="px-4 py-12 text-center text-slate-500">
                            {data?.rows?.length ? "No matching products." : "No PO sales snapshot for this date yet. Click \"Sync PO Sales\"."}
                          </td>
                        </tr>
                      ) : (
                        filteredPoRows.slice(sliceStart, sliceStart + pageSize).map((r) => (
                          <tr key={r.asin} className="transition-colors hover:bg-[#FFF9EC]/50 dark:hover:bg-white/[0.03]">
                            <td className="px-4 py-3.5">
                              <div className="font-bold text-[#0A0E1A] dark:text-white">{r.product || "Unmapped ASIN"}</div>
                              {r.sku && <div className="font-mono text-[11px] text-slate-500">{r.sku}</div>}
                            </td>
                            <td className="px-4 py-3.5 font-mono text-slate-700 dark:text-slate-300">{r.asin}</td>
                            <td className="px-4 py-3.5 text-right font-bold text-[#0A0E1A] dark:text-white">{fmtNum(r.orderedUnits)}</td>
                            <td className="px-4 py-3.5 text-right font-semibold text-[#0A0E1A] dark:text-white">{fmtInr(r.orderedRevenue)}</td>
                            <td className="px-4 py-3.5 text-right">{fmtNum(r.shippedUnits)}</td>
                            <td className="px-4 py-3.5 text-right">{fmtInr(r.shippedRevenue)}</td>
                            <td className="px-4 py-3.5 text-right text-slate-500">{fmtInr(r.shippedCogs)}</td>
                            <td className="px-4 py-3.5 text-right font-semibold text-rose-600">{fmtNum(r.customerReturns)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                ) : dfView === "items" ? (
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="border-b border-[#E7E0D2] bg-[#FAF8F5] text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-white/[0.08] dark:bg-[#0B101D] dark:text-slate-400">
                      <tr>
                        <th className="px-4 py-3.5">Product / SKU</th>
                        <th className="px-4 py-3.5">Vendor SKU</th>
                        <th className="px-4 py-3.5">ASIN</th>
                        <th className="px-4 py-3.5 text-right">DF Orders</th>
                        <th className="px-4 py-3.5 text-right">Units Sold</th>
                        <th className="px-4 py-3.5 text-right">Revenue (INR)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E7E0D2]/70 dark:divide-white/[0.06]">
                      {loadingDf ? (
                        <tr><td colSpan={6} className="px-4 py-12 text-center text-slate-500">Loading Direct Fulfillment sales…</td></tr>
                      ) : filteredDfItems.length === 0 ? (
                        <tr><td colSpan={6} className="px-4 py-12 text-center text-slate-500">No Direct Fulfillment item sales in the last {dfDays} days.</td></tr>
                      ) : (
                        filteredDfItems.slice(sliceStart, sliceStart + pageSize).map((r) => (
                          <tr key={`${r.asin}-${r.vendorSku}`} className="transition-colors hover:bg-[#FFF9EC]/50 dark:hover:bg-white/[0.03]">
                            <td className="px-4 py-3.5">
                              <div className="font-bold text-[#0A0E1A] dark:text-white">{r.product || "Unmapped ASIN"}</div>
                              {r.sku && <div className="font-mono text-[11px] text-slate-500">{r.sku}</div>}
                            </td>
                            <td className="px-4 py-3.5 font-mono text-slate-600 dark:text-slate-300">{r.vendorSku || "—"}</td>
                            <td className="px-4 py-3.5 font-mono text-slate-700 dark:text-slate-300">{r.asin || "—"}</td>
                            <td className="px-4 py-3.5 text-right">{fmtNum(r.ordersCount)}</td>
                            <td className="px-4 py-3.5 text-right font-bold text-[#0A0E1A] dark:text-white">{fmtNum(r.units)}</td>
                            <td className="px-4 py-3.5 text-right font-semibold text-[#0A0E1A] dark:text-white">{fmtInr(r.revenue)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                ) : (
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="border-b border-[#E7E0D2] bg-[#FAF8F5] text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-white/[0.08] dark:bg-[#0B101D] dark:text-slate-400">
                      <tr>
                        <th className="px-4 py-3.5">DF PO Number</th>
                        <th className="px-4 py-3.5">Order Date</th>
                        <th className="px-4 py-3.5">Status</th>
                        <th className="px-4 py-3.5 text-right">Items</th>
                        <th className="px-4 py-3.5 text-right">Units</th>
                        <th className="px-4 py-3.5 text-right">Amount (INR)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E7E0D2]/70 dark:divide-white/[0.06]">
                      {loadingDf ? (
                        <tr><td colSpan={6} className="px-4 py-12 text-center text-slate-500">Loading Direct Fulfillment orders…</td></tr>
                      ) : filteredDfOrders.length === 0 ? (
                        <tr><td colSpan={6} className="px-4 py-12 text-center text-slate-500">No Direct Fulfillment orders in the last {dfDays} days.</td></tr>
                      ) : (
                        filteredDfOrders.slice(sliceStart, sliceStart + pageSize).map((r) => (
                          <tr key={r.poNumber} className="transition-colors hover:bg-[#FFF9EC]/50 dark:hover:bg-white/[0.03]">
                            <td className="px-4 py-3.5 font-mono font-bold text-[#0A0E1A] dark:text-white">{r.poNumber}</td>
                            <td className="px-4 py-3.5 text-slate-600 dark:text-slate-300">
                              {r.orderDate ? new Date(r.orderDate).toLocaleString("en-IN") : "—"}
                            </td>
                            <td className="px-4 py-3.5">
                              <span className="rounded-full border border-[#E7E0D2] bg-[#FAF8F5] px-2.5 py-0.5 text-[11px] font-bold text-[#0A0E1A] dark:border-white/10 dark:bg-white/5 dark:text-white">
                                {r.orderStatus}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 text-right">{fmtNum(r.itemsCount)}</td>
                            <td className="px-4 py-3.5 text-right font-bold text-[#0A0E1A] dark:text-white">{fmtNum(r.totalUnits)}</td>
                            <td className="px-4 py-3.5 text-right font-semibold text-[#0A0E1A] dark:text-white">{fmtInr(r.totalAmount)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                )}
              </div>
            </div>

            {currentListLength > 0 && (
              <Pagination
                page={page}
                totalPages={totalPages}
                totalRecords={currentListLength}
                pageSize={pageSize}
                itemName={activeTab === "direct" && dfView === "orders" ? "orders" : "records"}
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

function StatCard({
  icon: Icon,
  label,
  value,
  accent = "slate",
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  accent?: "slate" | "emerald" | "amber" | "blue" | "rose";
}) {
  const colors: Record<string, string> = {
    slate: "text-slate-600 dark:text-slate-300",
    emerald: "text-emerald-600 dark:text-emerald-400",
    amber: "text-amber-600 dark:text-amber-400",
    blue: "text-blue-600 dark:text-blue-400",
    rose: "text-rose-600 dark:text-rose-400",
  };
  return (
    <div className="rounded-2xl border border-[#E7E0D2] bg-white p-3.5 shadow-xs dark:border-white/[0.08] dark:bg-[#0F1626]">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{label}</span>
        <Icon className={`h-4 w-4 ${colors[accent]}`} />
      </div>
      <div className="mt-1.5 text-base font-bold text-[#0A0E1A] dark:text-white">{value}</div>
    </div>
  );
}
