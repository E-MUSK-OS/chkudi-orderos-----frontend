"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Check,
  CheckCheck,
  Clock,
  RefreshCw,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Warehouse,
  X,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import {
  getPendingVariationApprovals,
  approveVariationApproval,
  rejectVariationApproval,
  type StockVariationApproval,
} from "@/components/Dashboard/Products/Inventory/services/inventory.service";
import { getCurrentUser, type UserPermissions } from "@/utils/pagePermissions";

type VariationFilter = "ALL" | "EXCESS" | "SHORTAGE";

function formatIstTime(value?: string) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function VariationApprovalsPage() {
  const [currentUser, setCurrentUser] = useState<UserPermissions | null>(() =>
    typeof window !== "undefined" ? getCurrentUser() : null
  );

  useEffect(() => {
    setCurrentUser(getCurrentUser());
    const handleUpdate = () => setCurrentUser(getCurrentUser());
    window.addEventListener("user_permissions_updated", handleUpdate);
    window.addEventListener("storage", handleUpdate);
    return () => {
      window.removeEventListener("user_permissions_updated", handleUpdate);
      window.removeEventListener("storage", handleUpdate);
    };
  }, []);

  const canManageVariation =
    currentUser?.role === "SUPERADMIN" || currentUser?.role === "ADMIN";

  const [approvals, setApprovals] = useState<StockVariationApproval[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [bulkProcessing, setBulkProcessing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [variationFilter, setVariationFilter] = useState<VariationFilter>("ALL");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const loadApprovals = useCallback(async () => {
    if (!canManageVariation) {
      setLoading(false);
      return;
    }
    const token =
      typeof window !== "undefined" ? localStorage.getItem("accessToken") || "" : "";
    setLoading(true);
    try {
      const list = await getPendingVariationApprovals(token);
      setApprovals(list);
      setSelectedIds([]);
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Failed to load variation approvals."
      );
    } finally {
      setLoading(false);
    }
  }, [canManageVariation]);

  useEffect(() => {
    loadApprovals();
  }, [loadApprovals]);

  const handleApprove = async (item: StockVariationApproval) => {
    const token =
      typeof window !== "undefined" ? localStorage.getItem("accessToken") || "" : "";
    setProcessingId(item.id);
    try {
      await approveVariationApproval(item.id, token);
      toast.success(
        `Approved ${item.sku || "SKU"}: stock updated to ${item.requestedStock}.`
      );
      setApprovals((prev) => prev.filter((row) => row.id !== item.id));
      setSelectedIds((prev) => prev.filter((id) => id !== item.id));
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Failed to approve variation."
      );
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (item: StockVariationApproval) => {
    const token =
      typeof window !== "undefined" ? localStorage.getItem("accessToken") || "" : "";
    setProcessingId(item.id);
    try {
      await rejectVariationApproval(item.id, token);
      toast.info(`Rejected variation request for ${item.sku || "SKU"}.`);
      setApprovals((prev) => prev.filter((row) => row.id !== item.id));
      setSelectedIds((prev) => prev.filter((id) => id !== item.id));
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Failed to reject variation."
      );
    } finally {
      setProcessingId(null);
    }
  };

  const filteredApprovals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return approvals.filter((item) => {
      if (variationFilter === "EXCESS" && item.difference <= 0) return false;
      if (variationFilter === "SHORTAGE" && item.difference >= 0) return false;
      if (!q) return true;
      return (
        (item.sku || "").toLowerCase().includes(q) ||
        (item.masterSku || "").toLowerCase().includes(q) ||
        (item.productName || "").toLowerCase().includes(q) ||
        (item.warehouseName || "").toLowerCase().includes(q) ||
        (item.requestedByName || "").toLowerCase().includes(q)
      );
    });
  }, [approvals, searchQuery, variationFilter]);

  const stats = useMemo(() => {
    const excessCount = approvals.filter((a) => a.difference > 0).length;
    const shortageCount = approvals.filter((a) => a.difference < 0).length;
    const warehouses = new Set(
      approvals.map((a) => a.warehouseName).filter(Boolean)
    ).size;
    const threshold = approvals[0]?.variationThreshold ?? 0;
    return {
      total: approvals.length,
      excessCount,
      shortageCount,
      warehouses,
      threshold,
    };
  }, [approvals]);

  const allFilteredSelected =
    filteredApprovals.length > 0 &&
    filteredApprovals.every((item) => selectedIds.includes(item.id));

  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      const filteredSet = new Set(filteredApprovals.map((i) => i.id));
      setSelectedIds((prev) => prev.filter((id) => !filteredSet.has(id)));
    } else {
      const merged = new Set([
        ...selectedIds,
        ...filteredApprovals.map((i) => i.id),
      ]);
      setSelectedIds(Array.from(merged));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleBulkAction = async (action: "APPROVE" | "REJECT") => {
    if (selectedIds.length === 0) return;
    const token =
      typeof window !== "undefined" ? localStorage.getItem("accessToken") || "" : "";
    setBulkProcessing(true);
    let successCount = 0;
    let failCount = 0;

    for (const id of selectedIds) {
      try {
        if (action === "APPROVE") {
          await approveVariationApproval(id, token);
        } else {
          await rejectVariationApproval(id, token);
        }
        successCount++;
      } catch {
        failCount++;
      }
    }

    if (successCount > 0) {
      toast.success(
        `${action === "APPROVE" ? "Approved" : "Rejected"} ${successCount} request(s).`
      );
    }
    if (failCount > 0) {
      toast.error(`${failCount} request(s) failed.`);
    }

    setBulkProcessing(false);
    await loadApprovals();
  };

  if (!currentUser) {
    return (
      <DashboardLayout title="Variation Approvals">
        <div className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-8 text-center text-xs sm:text-sm text-slate-500 dark:text-slate-400">
          Loading permissions...
        </div>
      </DashboardLayout>
    );
  }

  if (!canManageVariation) {
    return (
      <DashboardLayout title="Variation Approvals">
        <div className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-8 text-center space-y-3">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h2 className="text-base sm:text-lg font-bold text-[#0A0E1A] dark:text-white">
            Admin / SuperAdmin Access Required
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Only Admin or SuperAdmin users can review and approve stock variation requests.
          </p>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title="Variation Approvals">
      <div className="w-full flex flex-col gap-4 sm:gap-5 font-sans pb-8">
        {/* Header Card */}
        <section className="w-full rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-6 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="grid h-11 w-11 sm:h-13 sm:w-13 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
                <AlertTriangle className="h-5 w-5 sm:h-6 sm:w-6" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h1 className="text-lg sm:text-2xl font-black tracking-tight text-[#0A0E1A] dark:text-white">
                    Variation Approvals
                  </h1>
                  <span className="rounded-full bg-[#FFF9EC] dark:bg-[#F5C451]/15 border border-[#E8C16D]/40 dark:border-[#F5C451]/30 px-2.5 py-0.5 text-xs font-bold text-[#B88728] dark:text-[#F5C451]">
                    {approvals.length} Pending
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                  Review stock updates exceeding the global variation threshold. Inventory updates only after your approval.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {selectedIds.length > 0 && (
                <>
                  <button
                    type="button"
                    disabled={bulkProcessing}
                    onClick={() => handleBulkAction("APPROVE")}
                    className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-xs font-bold text-white shadow-xs cursor-pointer disabled:opacity-50 transition"
                  >
                    <CheckCheck className="h-4 w-4" />
                    <span>Approve Selected ({selectedIds.length})</span>
                  </button>
                  <button
                    type="button"
                    disabled={bulkProcessing}
                    onClick={() => handleBulkAction("REJECT")}
                    className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 text-xs font-bold text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-500/20 cursor-pointer disabled:opacity-50 transition"
                  >
                    <X className="h-4 w-4" />
                    <span>Reject ({selectedIds.length})</span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={loadApprovals}
                disabled={loading || bulkProcessing}
                className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#080B11] text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] transition cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
                <span>{loading ? "Refreshing..." : "Refresh"}</span>
              </button>
            </div>
          </div>
        </section>

        {/* Summary Stat Cards */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-400">
              <span>Pending Items</span>
              <Clock className="h-4 w-4 text-[#B88728] dark:text-[#E8C16D]" />
            </div>
            <div className="mt-2 text-2xl font-black text-[#0A0E1A] dark:text-white">
              {stats.total}
            </div>
          </div>

          <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-400">
              <span>Excess (+)</span>
              <ArrowUpRight className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="mt-2 text-2xl font-black text-emerald-600 dark:text-emerald-400">
              {stats.excessCount}
            </div>
          </div>

          <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-400">
              <span>Shortage (-)</span>
              <ArrowDownRight className="h-4 w-4 text-rose-600 dark:text-rose-400" />
            </div>
            <div className="mt-2 text-2xl font-black text-rose-600 dark:text-rose-400">
              {stats.shortageCount}
            </div>
          </div>

          <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-400">
              <span>Warehouses / Limit</span>
              <Warehouse className="h-4 w-4 text-[#B88728] dark:text-[#E8C16D]" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-black text-[#0A0E1A] dark:text-white">
                {stats.warehouses}
              </span>
              {stats.threshold > 0 && (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-[#B88728] dark:text-[#E8C16D]">
                  <SlidersHorizontal className="h-3 w-3" />±{stats.threshold}
                </span>
              )}
            </div>
          </div>
        </section>

        {/* Filter & Table Card */}
        <section className="w-full rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-[#E7E0D2] dark:border-white/[0.08]">
            {/* Filter Pills */}
            <div className="inline-flex items-center gap-1.5 rounded-xl bg-[#FFFDF5] dark:bg-[#080B11] p-1 border border-[#E7E0D2] dark:border-white/[0.08] self-start">
              {(
                [
                  { key: "ALL", label: `All (${stats.total})` },
                  { key: "EXCESS", label: `Excess + (${stats.excessCount})` },
                  { key: "SHORTAGE", label: `Shortage - (${stats.shortageCount})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setVariationFilter(tab.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    variationFilter === tab.key
                      ? "bg-[#E8C16D] text-[#0A0E1A] shadow-2xs"
                      : "text-slate-600 dark:text-slate-300 hover:text-[#0A0E1A] dark:hover:text-white"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Search */}
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search SKU, warehouse, user..."
                className="h-10 w-full rounded-xl border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FFFDF5] dark:bg-[#131926] pl-9 pr-3 text-xs sm:text-sm text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
              />
            </div>
          </div>

          {loading && approvals.length === 0 ? (
            <div className="p-10 text-center text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Loading pending variation approvals...
            </div>
          ) : filteredApprovals.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <div className="mx-auto grid h-11 w-11 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D]">
                <Check className="h-5 w-5" />
              </div>
              <p className="text-sm font-bold text-[#0A0E1A] dark:text-white">
                {approvals.length === 0
                  ? "All caught up!"
                  : "No matching pending approvals"}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                {approvals.length === 0
                  ? "Products exceeding the variation threshold during stock count will appear here for approval before inventory updates."
                  : "Try clearing your search or changing the filter."}
              </p>
            </div>
          ) : (
            <>
              {/* Mobile Cards (< md) */}
              <div className="divide-y divide-[#E7E0D2]/70 dark:divide-white/[0.06] md:hidden">
                {filteredApprovals.map((item) => {
                  const isBusy = processingId === item.id || bulkProcessing;
                  const isExcess = item.difference > 0;
                  const diffLabel = isExcess
                    ? `+${item.difference}`
                    : `${item.difference}`;
                  const subtitle = [item.masterSku, item.productName]
                    .filter((v, i, arr) => v && arr.indexOf(v) === i)
                    .join(" • ");

                  return (
                    <div key={item.id} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(item.id)}
                            onChange={() => toggleSelectOne(item.id)}
                            className="mt-1 h-4 w-4 rounded border-slate-300 accent-[#B88728] cursor-pointer"
                          />
                          <div className="min-w-0">
                            <div className="font-bold text-sm text-[#B88728] dark:text-[#F5C451] break-all">
                              {item.sku || "SKU"}
                            </div>
                            {subtitle && (
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                {subtitle}
                              </div>
                            )}
                          </div>
                        </div>

                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold shrink-0 ${
                            isExcess
                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300"
                              : "bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300"
                          }`}
                        >
                          {isExcess ? (
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          ) : (
                            <ArrowDownRight className="h-3.5 w-3.5" />
                          )}
                          {diffLabel} (±{item.variationThreshold})
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#FFFDF5] dark:bg-[#131926] border border-[#E7E0D2]/70 dark:border-white/[0.06] p-2.5 text-center">
                        <div>
                          <div className="text-[10px] font-bold uppercase text-slate-400">
                            Sheet
                          </div>
                          <div className="text-sm font-bold text-slate-700 dark:text-slate-200">
                            {item.sheetStock}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] font-bold uppercase text-slate-400">
                            Current
                          </div>
                          <div className="text-sm font-bold text-slate-600 dark:text-slate-300">
                            {item.previousStock}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] font-bold uppercase text-slate-400">
                            Requested
                          </div>
                          <div className="text-sm font-black text-[#0A0E1A] dark:text-white">
                            {item.requestedStock}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                        <span>{item.warehouseName || "--"}</span>
                        <span>
                          {item.requestedByName || "User"} •{" "}
                          {formatIstTime(item.updatedAt || item.createdAt)}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleApprove(item)}
                          className="inline-flex items-center justify-center gap-1.5 h-9 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-xs font-bold text-white cursor-pointer disabled:opacity-50 transition"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>{isBusy ? "Saving..." : "Approve"}</span>
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleReject(item)}
                          className="inline-flex items-center justify-center gap-1.5 h-9 rounded-xl border border-red-200 dark:border-red-500/30 bg-red-50/80 dark:bg-red-500/10 text-xs font-bold text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-500/20 cursor-pointer disabled:opacity-50 transition"
                        >
                          <X className="h-3.5 w-3.5" />
                          <span>Reject</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table (>= md) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E7E0D2] dark:border-white/[0.08] bg-[#FFFDF8] dark:bg-[#131926] text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      <th className="pl-5 pr-2 py-3.5 w-10">
                        <input
                          type="checkbox"
                          checked={allFilteredSelected}
                          onChange={toggleSelectAll}
                          aria-label="Select all"
                          className="h-4 w-4 rounded border-slate-300 accent-[#B88728] cursor-pointer"
                        />
                      </th>
                      <th className="px-4 py-3.5">Product / SKU</th>
                      <th className="px-4 py-3.5">Warehouse</th>
                      <th className="px-4 py-3.5">Requested By</th>
                      <th className="px-4 py-3.5 text-center">Sheet Stock</th>
                      <th className="px-4 py-3.5 text-center">Current Stock</th>
                      <th className="px-4 py-3.5 text-center">Requested Stock</th>
                      <th className="px-4 py-3.5 text-center">Variation</th>
                      <th className="px-5 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7E0D2]/70 dark:divide-white/[0.06] text-xs sm:text-sm">
                    {filteredApprovals.map((item) => {
                      const isBusy = processingId === item.id || bulkProcessing;
                      const isExcess = item.difference > 0;
                      const diffLabel = isExcess
                        ? `+${item.difference}`
                        : `${item.difference}`;
                      const subtitle = [item.masterSku, item.productName]
                        .filter((v, i, arr) => v && arr.indexOf(v) === i)
                        .join(" • ");

                      return (
                        <tr
                          key={item.id}
                          className="hover:bg-[#FFF9EC]/40 dark:hover:bg-white/[0.02] transition"
                        >
                          <td className="pl-5 pr-2 py-3.5">
                            <input
                              type="checkbox"
                              checked={selectedIds.includes(item.id)}
                              onChange={() => toggleSelectOne(item.id)}
                              aria-label={`Select ${item.sku || "SKU"}`}
                              className="h-4 w-4 rounded border-slate-300 accent-[#B88728] cursor-pointer"
                            />
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="font-bold text-[#B88728] dark:text-[#F5C451]">
                              {item.sku || "SKU"}
                            </div>
                            {subtitle && (
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                {subtitle}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-slate-700 dark:text-slate-300">
                            {item.warehouseName || "--"}
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="font-semibold text-slate-700 dark:text-slate-200">
                              {item.requestedByName || "User"}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {formatIstTime(item.updatedAt || item.createdAt)}
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-center font-bold text-slate-700 dark:text-slate-200">
                            {item.sheetStock}
                          </td>
                          <td className="px-4 py-3.5 text-center font-semibold text-slate-600 dark:text-slate-300">
                            {item.previousStock}
                          </td>
                          <td className="px-4 py-3.5 text-center">
                            <span className="inline-flex items-center justify-center min-w-[2.5rem] rounded-lg bg-[#FFF9EC] dark:bg-[#1A160E] border border-[#E8C16D]/30 px-2 py-1 font-black text-[#0A0E1A] dark:text-white">
                              {item.requestedStock}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-center">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                                isExcess
                                  ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300"
                                  : "bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300"
                              }`}
                            >
                              {isExcess ? (
                                <ArrowUpRight className="h-3.5 w-3.5" />
                              ) : (
                                <ArrowDownRight className="h-3.5 w-3.5" />
                              )}
                              {diffLabel} (±{item.variationThreshold})
                            </span>
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <div className="inline-flex items-center justify-end gap-2">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleApprove(item)}
                                className="inline-flex items-center gap-1 h-8 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-xs font-bold text-white cursor-pointer disabled:opacity-50 transition"
                              >
                                <Check className="h-3.5 w-3.5" />
                                <span>{isBusy ? "Saving..." : "Approve"}</span>
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleReject(item)}
                                className="inline-flex items-center gap-1 h-8 px-3 rounded-xl border border-red-200 dark:border-red-500/30 bg-red-50/80 dark:bg-red-500/10 text-xs font-bold text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-500/20 cursor-pointer disabled:opacity-50 transition"
                              >
                                <X className="h-3.5 w-3.5" />
                                <span>Reject</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      </div>
    </DashboardLayout>
  );
}
