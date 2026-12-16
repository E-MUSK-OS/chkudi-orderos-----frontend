"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  FileSpreadsheet,
  Loader2,
  PackageCheck,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import Pagination from "@/components/ui/Pagination";
import { usePagePermissions } from "@/utils/pagePermissions";
import {
  amazonMissingOrderService,
  type AmazonMissingOrderItem,
} from "./services/amazonMissingOrder.service";

interface LastRunStats {
  totalExcel: number;
  matchedInSaas: number;
  missingCount: number;
  newlyStored: number;
}

export default function MissingOrdersResultView() {
  const router = useRouter();
  const { canDelete } = usePagePermissions("order-process/amazon/missing-orders");

  const [orders, setOrders] = useState<AmazonMissingOrderItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [lastRun, setLastRun] = useState<LastRunStats | null>(null);

  const loadOrders = useCallback(async () => {
    try {
      setIsLoading(true);
      const data = await amazonMissingOrderService.getMissingOrders();
      setOrders(data);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load missing orders.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
    if (typeof window !== "undefined") {
      try {
        const raw = sessionStorage.getItem("amazon_missing_orders_last_run");
        if (raw) setLastRun(JSON.parse(raw));
      } catch {
        // Ignore
      }
    }
  }, [loadOrders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter((o) =>
      [o.invoice, o.orderId, o.awb, o.asin, o.sellerSku, o.customer]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [orders, searchQuery]);

  const paginatedOrders = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredOrders.slice(start, start + pageSize);
  }, [filteredOrders, page, pageSize]);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, pageSize]);

  const pendingCount = useMemo(
    () => orders.filter((o) => o.packingScanStatus === "PENDING").length,
    [orders]
  );

  return (
    <DashboardLayout title="Amazon Missing Orders Result">
      <div className="flex flex-col gap-4 sm:gap-6 max-w-[1600px] mx-auto">
        {/* Page Header Card (allui.md Section 2 & responsiveUi.md Section 3) */}
        <div className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-7 shadow-sm">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
              <div className="grid h-12 w-12 sm:h-14 sm:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
                <AlertTriangle className="h-6 w-6 sm:h-7 sm:w-7" />
              </div>
              <div className="space-y-1.5 min-w-0">
                <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[26px] font-black tracking-tight text-[#0A0E1A] dark:text-white truncate">
                  Amazon Missing Orders Result
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  Missing or mismatched orders stored in Amazon_MissingOrders for your account.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 shrink-0 md:ml-auto w-full md:w-auto">
              <button
                type="button"
                onClick={() =>
                  router.push("/dashboard/order-process/amazon/missing-orders")
                }
                className="inline-flex h-10 sm:h-11 items-center justify-center gap-1.5 rounded-2xl border border-[#E8C16D] dark:border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] px-3.5 sm:px-4 text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-[#E8C16D] transition-all shadow-xs hover:bg-[#FFF3D6] dark:hover:bg-[#251F14] ring-2 ring-[#E8C16D]/30 active:scale-[0.98] cursor-pointer shrink-0 whitespace-nowrap"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Upload Excel</span>
              </button>

              <button
                type="button"
                onClick={loadOrders}
                className="inline-flex h-10 sm:h-11 items-center justify-center gap-1.5 rounded-2xl border border-transparent bg-[#E8C16D] dark:bg-[#F5C451] px-3.5 sm:px-4 text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-[#080B11] transition-all shadow-xs hover:bg-[#d4af5a] dark:hover:bg-[#e0b040] active:scale-[0.98] cursor-pointer shrink-0 whitespace-nowrap"
              >
                <RefreshCw className="h-4 w-4" />
                <span>Refresh</span>
              </button>

              {canDelete && orders.length > 0 && (
                <button
                  type="button"
                  onClick={async () => {
                    await amazonMissingOrderService.clearMissingOrders();
                    setOrders([]);
                    toast.success("Cleared missing orders.");
                  }}
                  className="inline-flex h-10 sm:h-11 items-center justify-center gap-1.5 rounded-2xl border border-red-200 dark:border-red-900/40 bg-white dark:bg-[#080B11] px-3.5 sm:px-4 text-xs sm:text-sm font-bold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-all shadow-xs active:scale-[0.98] cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>Clear All</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Status / KPI Cards (allui.md Section 3 & responsiveUi.md Section 4) */}
        <div className="grid grid-cols-1 min-[425px]:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 xl:gap-5">
          <article className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-blue-300 dark:hover:border-blue-500/50">
            <div className="flex items-center justify-between">
              <span className="text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-400">
                Last Excel Rows
              </span>
              <span className="grid h-8 w-8 place-items-center rounded-xl border bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border-blue-200/60 dark:border-blue-900/40">
                <FileSpreadsheet className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-3 sm:mt-4 flex items-end justify-between gap-3">
              <h3 className="text-xl sm:text-2xl lg:text-3xl font-black text-[#0A0E1A] dark:text-white">
                {lastRun?.totalExcel ?? "-"}
              </h3>
              <span className="rounded-lg border border-blue-200 dark:border-blue-900/40 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 px-2 sm:px-2.5 py-0.5 text-[11px] sm:text-xs font-bold">
                Uploaded
              </span>
            </div>
          </article>

          <article className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-emerald-300 dark:hover:border-emerald-500/50">
            <div className="flex items-center justify-between">
              <span className="text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-400">
                Matched in SaaS
              </span>
              <span className="grid h-8 w-8 place-items-center rounded-xl border bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-200/60 dark:border-emerald-900/40">
                <CheckCircle2 className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-3 sm:mt-4 flex items-end justify-between gap-3">
              <h3 className="text-xl sm:text-2xl lg:text-3xl font-black text-[#0A0E1A] dark:text-white">
                {lastRun?.matchedInSaas ?? "-"}
              </h3>
              <span className="rounded-lg border border-emerald-200 dark:border-emerald-900/40 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 px-2 sm:px-2.5 py-0.5 text-[11px] sm:text-xs font-bold">
                Verified
              </span>
            </div>
          </article>

          <article className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-amber-300 dark:hover:border-amber-500/50">
            <div className="flex items-center justify-between">
              <span className="text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-400">
                Stored Missing Orders
              </span>
              <span className="grid h-8 w-8 place-items-center rounded-xl border bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border-amber-200/60 dark:border-amber-900/40">
                <AlertTriangle className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-3 sm:mt-4 flex items-end justify-between gap-3">
              <h3 className="text-xl sm:text-2xl lg:text-3xl font-black text-[#0A0E1A] dark:text-white">
                {orders.length}
              </h3>
              <span className="rounded-lg border border-amber-200 dark:border-amber-900/40 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 px-2 sm:px-2.5 py-0.5 text-[11px] sm:text-xs font-bold">
                Alert Active
              </span>
            </div>
          </article>

          <article className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-purple-300 dark:hover:border-purple-500/50">
            <div className="flex items-center justify-between">
              <span className="text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-400">
                Pending AWB Watch
              </span>
              <span className="grid h-8 w-8 place-items-center rounded-xl border bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 border-purple-200/60 dark:border-purple-900/40">
                <PackageCheck className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-3 sm:mt-4 flex items-end justify-between gap-3">
              <h3 className="text-xl sm:text-2xl lg:text-3xl font-black text-[#0A0E1A] dark:text-white">
                {pendingCount}
              </h3>
              <span className="rounded-lg border border-purple-200 dark:border-purple-900/40 bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 px-2 sm:px-2.5 py-0.5 text-[11px] sm:text-xs font-bold">
                Monitored
              </span>
            </div>
          </article>
        </div>

        {/* Table Card (allui.md Section 4, UI.md Section 9 & responsiveUi.md Section 6) */}
        <section className="flex flex-col lg:flex-1 lg:min-h-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden">
          <div className="shrink-0 flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between border-b border-[#E7E0D2] dark:border-white/[0.08] px-4 sm:px-5 py-3.5 sm:py-4 bg-white dark:bg-[#0F1626] gap-2.5 sm:gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="grid h-7 w-7 place-items-center rounded-lg bg-[#FFF9EC] dark:bg-[#1A160E] border border-[#E8C16D]/30 text-[#B88728] dark:text-[#E8C16D] shrink-0">
                <FileSpreadsheet className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base sm:text-lg font-black text-[#0A0E1A] dark:text-white tracking-tight truncate">
                  Missing Orders Ledger
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  AWB scanning plays MissingOrder.wav if any listed order is scanned
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3">
              <div className="relative flex-1 sm:w-64 lg:max-w-xs">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search Order ID, AWB, Invoice..."
                  className="h-10 sm:h-11 w-full rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] pl-10 pr-3.5 text-xs sm:text-sm text-[#0A0E1A] dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#E8C16D] focus:ring-2 focus:ring-[#E8C16D]/30 transition-all"
                />
              </div>

              <span className="inline-flex h-10 sm:h-11 items-center justify-center rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] px-3.5 text-xs sm:text-sm font-bold text-[#B88728] dark:text-[#E8C16D] whitespace-nowrap shrink-0">
                {filteredOrders.length} Orders
              </span>
            </div>
          </div>

          <div
            className="w-full overflow-x-auto custom-scrollbar lg:flex-1 lg:overflow-y-auto min-h-0"
            style={{ WebkitOverflowScrolling: "touch" }}
          >
            <table className="w-full min-w-[950px] border-collapse text-left font-sans relative">
              <thead className="bg-[#FEFAEE] dark:bg-[#080B11] lg:sticky lg:top-0 z-10 text-xs sm:text-sm font-bold tracking-wider text-[#6A4D1D] dark:text-[#E8C16D]">
                <tr>
                  <th className="w-14 px-3 py-2.5 sm:px-4 sm:py-3 text-center font-bold whitespace-nowrap bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] shadow-xs">
                    #
                  </th>
                  <th className="px-3 py-2.5 sm:px-4 sm:py-3 text-left font-bold whitespace-nowrap bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] shadow-xs">
                    Invoices
                  </th>
                  <th className="px-3 py-2.5 sm:px-4 sm:py-3 text-left font-bold whitespace-nowrap bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] shadow-xs">
                    Amazon Order ID
                  </th>
                  <th className="px-3 py-2.5 sm:px-4 sm:py-3 text-left font-bold whitespace-nowrap bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] shadow-xs">
                    AWB Tracking
                  </th>
                  <th className="px-3 py-2.5 sm:px-4 sm:py-3 text-left font-bold whitespace-nowrap bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] shadow-xs">
                    ASIN
                  </th>
                  <th className="px-3 py-2.5 sm:px-4 sm:py-3 text-left font-bold whitespace-nowrap bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] shadow-xs">
                    Seller SKU
                  </th>
                  <th className="px-3 py-2.5 sm:px-4 sm:py-3 text-left font-bold whitespace-nowrap bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] shadow-xs">
                    Customer
                  </th>
                  <th className="px-3 py-2.5 sm:px-4 sm:py-3 text-center font-bold whitespace-nowrap bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] shadow-xs">
                    Missing From
                  </th>
                  <th className="px-3 py-2.5 sm:px-4 sm:py-3 text-center font-bold whitespace-nowrap bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] shadow-xs">
                    Status
                  </th>
                  {canDelete && (
                    <th className="px-3 py-2.5 sm:px-4 sm:py-3 text-center font-bold whitespace-nowrap bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] shadow-xs">
                      Action
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06] bg-white dark:bg-[#0F1626] text-xs sm:text-sm">
                {isLoading ? (
                  <tr>
                    <td colSpan={canDelete ? 10 : 9} className="py-12 text-center">
                      <Loader2 className="mx-auto h-6 w-6 animate-spin text-[#B88728] dark:text-[#E8C16D]" />
                    </td>
                  </tr>
                ) : paginatedOrders.length === 0 ? (
                  <tr>
                    <td
                      colSpan={canDelete ? 10 : 9}
                      className="py-12 text-center text-xs sm:text-sm text-slate-500 dark:text-slate-400"
                    >
                      <AlertCircle className="mx-auto mb-2 h-6 w-6 text-slate-400" />
                      No missing orders found.
                    </td>
                  </tr>
                ) : (
                  paginatedOrders.map((row, idx) => (
                    <tr
                      key={row.id}
                      className="transition-colors hover:bg-[#FEFAEE]/60 dark:hover:bg-white/[0.03]"
                    >
                      <td className="px-3 py-2.5 sm:px-4 sm:py-3.5 text-center font-bold text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {(page - 1) * pageSize + idx + 1}
                      </td>
                      <td className="px-3 py-2.5 sm:px-4 sm:py-3.5 align-middle whitespace-nowrap">
                        <span className="inline-flex items-center px-2.5 py-0.5 text-xs font-mono font-bold text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-white/[0.04] rounded-lg border border-slate-200 dark:border-white/[0.08]">
                          {row.invoice || "-"}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 sm:px-4 sm:py-3.5 align-middle font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {row.orderId || "-"}
                      </td>
                      <td className="px-3 py-2.5 sm:px-4 sm:py-3.5 align-middle whitespace-nowrap">
                        <span className="inline-flex items-center px-2.5 py-0.5 text-xs font-mono font-bold text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-white/[0.04] rounded-lg border border-slate-200 dark:border-white/[0.08]">
                          {row.awb || "-"}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 sm:px-4 sm:py-3.5 align-middle font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {row.asin || "-"}
                      </td>
                      <td className="px-3 py-2.5 sm:px-4 sm:py-3.5 align-middle text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {row.sellerSku || "-"}
                      </td>
                      <td className="px-3 py-2.5 sm:px-4 sm:py-3.5 align-middle text-slate-700 dark:text-slate-300 max-w-[200px] truncate">
                        {row.customer || "-"}
                      </td>
                      <td className="px-3 py-2.5 sm:px-4 sm:py-3.5 align-middle text-center whitespace-nowrap">
                        {String(row.missingFrom || "Database").toLowerCase() === "excel" ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 dark:border-rose-900/40 bg-rose-50 dark:bg-rose-950/40 px-3 py-1 text-xs font-bold text-rose-700 dark:text-rose-300">
                            <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                            Excel
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 dark:border-blue-900/40 bg-blue-50 dark:bg-blue-950/40 px-3 py-1 text-xs font-bold text-blue-700 dark:text-blue-300">
                            <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
                            Database
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 sm:px-4 sm:py-3.5 align-middle text-center whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 dark:border-amber-900/40 bg-amber-50 dark:bg-amber-950/40 px-3 py-1 text-xs font-bold text-amber-800 dark:text-amber-300">
                          <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                          {row.packingScanStatus || "PENDING"}
                        </span>
                      </td>
                      {canDelete && (
                        <td className="px-3 py-2.5 sm:px-4 sm:py-3.5 align-middle text-center whitespace-nowrap">
                          <button
                            type="button"
                            onClick={async () => {
                              await amazonMissingOrderService.deleteMissingOrder(
                                row.id
                              );
                              setOrders((prev) =>
                                prev.filter((item) => item.id !== row.id)
                              );
                            }}
                            className="inline-grid h-8 w-8 sm:h-9 sm:w-9 place-items-center rounded-xl text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600 dark:hover:text-red-400 transition cursor-pointer"
                            title="Delete"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <Pagination
            page={page}
            totalPages={Math.max(1, Math.ceil(filteredOrders.length / pageSize))}
            total={filteredOrders.length}
            limit={pageSize}
            itemName="records"
            variant="dark"
            className="shrink-0 border-t border-[#F1E8D0] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-none dark:bg-[#080B11] px-4 sm:px-6 py-3 sm:py-3.5"
            onPageChange={setPage}
            onLimitChange={(newLimit) => {
              setPageSize(newLimit);
              setPage(1);
            }}
          />
        </section>
      </div>
    </DashboardLayout>
  );
}
