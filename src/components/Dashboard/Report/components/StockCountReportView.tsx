"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Clock,
  Download,
  PackageCheck,
  RefreshCw,
  RotateCcw,
  Search,
  Timer,
  UserCheck,
} from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import * as XLSX from "xlsx";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import DateRangePicker from "@/components/ui/DateRangePicker";
import Pagination from "@/components/ui/Pagination";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import {
  getStockCountReport,
  type StockCountSession,
} from "@/components/Dashboard/Products/Inventory/services/inventory.service";

function formatDurationHuman(totalSeconds: number) {
  const s = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) return `${hrs}h ${mins}m ${secs}s`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

function formatDateTime(iso?: string | null) {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function getInitials(name?: string) {
  const parts = String(name || "U").trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return String(parts[0] || "U").slice(0, 2).toUpperCase();
}

export default function StockCountReportView() {
  const [loading, setLoading] = useState(true);
  const [sessions, setSessions] = useState<StockCountSession[]>([]);
  const [staffUsers, setStaffUsers] = useState<Array<{ id: string; name: string }>>([]);
  const [summary, setSummary] = useState({
    totalSessions: 0,
    completedSessions: 0,
    totalProductsCounted: 0,
    totalDurationSeconds: 0,
    avgDurationSeconds: 0,
  });

  const [startDate, setStartDate] = useState<Date | undefined>(undefined);
  const [endDate, setEndDate] = useState<Date | undefined>(undefined);
  const [selectedStaffId, setSelectedStaffId] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const fetchReport = useCallback(async () => {
    const token =
      typeof window !== "undefined" ? localStorage.getItem("accessToken") || "" : "";
    try {
      setLoading(true);
      const res = await getStockCountReport(
        {
          startDate: startDate ? format(startDate, "yyyy-MM-dd") : undefined,
          endDate: endDate ? format(endDate, "yyyy-MM-dd") : undefined,
          staffUserId: selectedStaffId || undefined,
          status: selectedStatus || undefined,
        },
        token,
      );
      setSessions(res.data?.sessions || []);
      setStaffUsers(res.data?.staffUsers || []);
      if (res.data?.summary) setSummary(res.data.summary);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load stock count report.");
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, selectedStaffId, selectedStatus]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const filteredSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return sessions;
    return sessions.filter(
      (s) =>
        (s.staffName || "").toLowerCase().includes(q) ||
        (s.staffEmail || "").toLowerCase().includes(q) ||
        (s.warehouseName || "").toLowerCase().includes(q),
    );
  }, [sessions, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredSessions.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedSessions = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredSessions.slice(start, start + pageSize);
  }, [filteredSessions, safePage, pageSize]);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, startDate, endDate, selectedStaffId, selectedStatus]);

  const hasActiveFilters = Boolean(
    startDate || endDate || selectedStaffId || selectedStatus || searchQuery.trim(),
  );

  const handleResetFilters = () => {
    setStartDate(undefined);
    setEndDate(undefined);
    setSelectedStaffId("");
    setSelectedStatus("");
    setSearchQuery("");
  };

  const handleExportExcel = () => {
    if (filteredSessions.length === 0) {
      toast.info("No sessions to export.");
      return;
    }
    const rows = filteredSessions.map((s, idx) => ({
      "No.": idx + 1,
      "User Name": s.staffName || "-",
      "User Email": s.staffEmail || "-",
      Warehouse: s.warehouseName || "All Warehouses",
      Status: s.status === "COMPLETED" ? "Completed" : "In Progress",
      "Start Time": formatDateTime(s.startedAt),
      "Complete Time": formatDateTime(s.completedAt),
      "Total Time":
        s.status === "COMPLETED" ? formatDurationHuman(s.durationSeconds) : "In Progress",
      "Duration (Seconds)": s.durationSeconds,
      "Products Counted": s.productsCounted,
      "Total Units": s.totalUnitsCounted,
      "Avg Sec / Product":
        s.status === "COMPLETED" && s.productsCounted > 0
          ? Number((s.durationSeconds / s.productsCounted).toFixed(1))
          : 0,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Stock Count Report");
    XLSX.writeFile(wb, `Stock_Count_Report_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const staffOptions = useMemo(
    () => [
      { label: "All Users", value: "" },
      ...staffUsers.map((u) => ({ label: u.name, value: u.id })),
    ],
    [staffUsers],
  );

  const statusOptions = [
    { label: "All Status", value: "" },
    { label: "Completed", value: "COMPLETED" },
    { label: "In Progress", value: "IN_PROGRESS" },
  ];

  return (
    <DashboardLayout title="Stock Count Report">
      <div className="flex flex-col gap-3 sm:gap-4 font-sans w-full pb-6 lg:pb-0 lg:h-[calc(100dvh-135px)] lg:min-h-[520px] lg:overflow-hidden">
        {/* Header + Filter Card */}
        <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-6 shadow-sm space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="grid h-11 w-11 sm:h-12 sm:w-12 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
                <Timer className="h-5 w-5 sm:h-6 sm:w-6" />
              </div>
              <div className="min-w-0">
                <h1 className="text-lg sm:text-2xl font-black tracking-tight text-[#0A0E1A] dark:text-white truncate">
                  Stock Count Report
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  Track user-wise stock counting start time, completion time, duration, and products counted.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={fetchReport}
                className="inline-flex items-center gap-2 h-10 px-4 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer transition"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                <span>Refresh</span>
              </button>
              <button
                type="button"
                onClick={handleExportExcel}
                className="inline-flex items-center gap-2 h-10 px-4 rounded-2xl bg-[#E8C16D] hover:bg-[#d4af5a] text-xs font-bold text-[#0A0E1A] shadow-xs cursor-pointer transition"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export Excel</span>
              </button>
            </div>
          </div>

          {/* Filters Row */}
          <div className="pt-3 border-t border-[#F0EAE0] dark:border-white/[0.06] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1fr_240px_180px_160px_auto] gap-2.5 items-center">
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                aria-label="Search user or warehouse"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search user, email, or warehouse..."
                className="w-full h-10 pl-9 pr-3 text-xs rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 outline-none focus:border-[#E8C16D]"
              />
            </div>

            <DateRangePicker
              from={startDate}
              to={endDate}
              onChange={({ from, to }) => {
                setStartDate(from);
                setEndDate(to);
              }}
              onClear={() => {
                setStartDate(undefined);
                setEndDate(undefined);
              }}
              placeholder="Select Date Range"
              className="w-full"
              triggerClassName="w-full h-10 px-3 text-xs rounded-xl border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11]"
            />

            <ThemeSelectDropdown
              value={selectedStaffId}
              onChange={setSelectedStaffId}
              options={staffOptions}
              placeholder="All Users"
              className="w-full"
              buttonClassName="w-full justify-between h-10 px-3 text-xs rounded-xl border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11]"
            />

            <ThemeSelectDropdown
              value={selectedStatus}
              onChange={setSelectedStatus}
              options={statusOptions}
              placeholder="All Status"
              className="w-full"
              buttonClassName="w-full justify-between h-10 px-3 text-xs rounded-xl border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11]"
            />

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] text-xs font-bold text-slate-600 dark:text-slate-300 hover:border-[#E8C16D] hover:text-[#0A0E1A] dark:hover:text-white cursor-pointer transition"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </section>

        {/* Summary Cards */}
        <section className="shrink-0 grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 sm:p-4 flex items-center gap-3 shadow-xs">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] shrink-0">
              <UserCheck className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs font-semibold text-slate-500 truncate">
                Completed Sessions
              </p>
              <p className="text-base sm:text-lg font-black text-[#0A0E1A] dark:text-white">
                {summary.completedSessions}{" "}
                <span className="text-xs font-medium text-slate-400">
                  / {summary.totalSessions}
                </span>
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 sm:p-4 flex items-center gap-3 shadow-xs">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400 shrink-0">
              <PackageCheck className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs font-semibold text-slate-500 truncate">
                Products Counted
              </p>
              <p className="text-base sm:text-lg font-black text-[#0A0E1A] dark:text-white">
                {summary.totalProductsCounted}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 sm:p-4 flex items-center gap-3 shadow-xs">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400 shrink-0">
              <Clock className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs font-semibold text-slate-500 truncate">
                Avg Session Time
              </p>
              <p className="text-base sm:text-lg font-black text-[#0A0E1A] dark:text-white">
                {formatDurationHuman(summary.avgDurationSeconds)}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 sm:p-4 flex items-center gap-3 shadow-xs">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-slate-100 text-slate-700 dark:bg-white/[0.08] dark:text-slate-200 shrink-0">
              <Timer className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs font-semibold text-slate-500 truncate">
                Total Counting Time
              </p>
              <p className="text-base sm:text-lg font-black text-[#0A0E1A] dark:text-white">
                {formatDurationHuman(summary.totalDurationSeconds)}
              </p>
            </div>
          </div>
        </section>

        {/* Data Section (Mobile Cards + Desktop Table + Pagination) */}
        <section className="flex-1 min-h-0 flex flex-col rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden">
          {/* Mobile Cards */}
          <div className="md:hidden divide-y divide-[#E7E0D2] dark:divide-white/[0.06] overflow-y-auto">
            {loading ? (
              <div className="py-12 text-center text-xs text-slate-500">
                Loading stock count sessions...
              </div>
            ) : paginatedSessions.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-500">
                No stock counting sessions found.
              </div>
            ) : (
              paginatedSessions.map((s) => {
                const avgSec =
                  s.status === "COMPLETED" && s.productsCounted > 0
                    ? Math.round(s.durationSeconds / s.productsCounted)
                    : null;
                return (
                  <div key={s.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="grid h-9 w-9 place-items-center rounded-xl bg-[#FFF9EC] dark:bg-[#1A160E] text-xs font-black text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/30 shrink-0">
                          {getInitials(s.staffName)}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[#0A0E1A] dark:text-white truncate">
                            {s.staffName || "User"}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {s.warehouseName || "All Warehouses"}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${
                          s.status === "COMPLETED"
                            ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                            : "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
                        }`}
                      >
                        {s.status === "COMPLETED" ? "Completed" : "In Progress"}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#FAF8F4] dark:bg-[#080B11] p-2.5 text-center border border-[#F0EAE0] dark:border-white/[0.06]">
                      <div>
                        <p className="text-[10px] font-semibold text-slate-400 uppercase">Time</p>
                        <p className="text-xs font-black font-mono text-[#B88728] dark:text-[#E8C16D]">
                          {s.status === "COMPLETED"
                            ? formatDurationHuman(s.durationSeconds)
                            : "Running"}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-semibold text-slate-400 uppercase">Products</p>
                        <p className="text-xs font-black text-[#0A0E1A] dark:text-white">
                          {s.productsCounted}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-semibold text-slate-400 uppercase">Avg/Prod</p>
                        <p className="text-xs font-bold font-mono text-slate-600 dark:text-slate-300">
                          {avgSec !== null ? formatDurationHuman(avgSec) : "-"}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col gap-0.5 text-[11px] text-slate-500 font-mono">
                      <span>Start: {formatDateTime(s.startedAt)}</span>
                      <span>End: {formatDateTime(s.completedAt)}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block flex-1 min-h-0 overflow-auto custom-scrollbar">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 z-10">
                <tr className="border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] text-xs font-bold text-[#6A4D1D] dark:text-[#E8C16D] divide-x divide-[#F0EAE0] dark:divide-white/[0.06]">
                  <th className="px-4 py-3 w-12 text-center">No.</th>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Warehouse</th>
                  <th className="px-4 py-3">Start Time</th>
                  <th className="px-4 py-3">Complete Time</th>
                  <th className="px-4 py-3">Total Time</th>
                  <th className="px-4 py-3 text-center">Products</th>
                  <th className="px-4 py-3 text-center">Units</th>
                  <th className="px-4 py-3">Avg / Product</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.05] text-xs sm:text-sm">
                {loading ? (
                  <tr>
                    <td colSpan={10} className="py-16 text-center text-slate-500">
                      Loading stock count sessions...
                    </td>
                  </tr>
                ) : paginatedSessions.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-16 text-center text-slate-500">
                      No stock counting sessions found.
                    </td>
                  </tr>
                ) : (
                  paginatedSessions.map((s, idx) => {
                    const avgSec =
                      s.status === "COMPLETED" && s.productsCounted > 0
                        ? Math.round(s.durationSeconds / s.productsCounted)
                        : null;
                    return (
                      <tr
                        key={s.id}
                        className="hover:bg-[#FEFAEE]/50 dark:hover:bg-white/[0.02] divide-x divide-[#F0EAE0] dark:divide-white/[0.06] transition-colors"
                      >
                        <td className="px-4 py-3 text-center font-mono text-xs text-slate-500">
                          {(safePage - 1) * pageSize + idx + 1}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <div className="grid h-8 w-8 place-items-center rounded-xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[11px] font-black text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/30 shrink-0">
                              {getInitials(s.staffName)}
                            </div>
                            <div className="min-w-0">
                              <div className="font-bold text-[#0A0E1A] dark:text-white truncate">
                                {s.staffName || "User"}
                              </div>
                              <div className="text-[11px] text-slate-500 truncate">
                                {s.staffEmail || ""}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                          {s.warehouseName || "All Warehouses"}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {formatDateTime(s.startedAt)}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {formatDateTime(s.completedAt)}
                        </td>
                        <td className="px-4 py-3 font-mono font-bold text-[#B88728] dark:text-[#E8C16D] whitespace-nowrap">
                          {s.status === "COMPLETED"
                            ? formatDurationHuman(s.durationSeconds)
                            : "Running..."}
                        </td>
                        <td className="px-4 py-3 text-center font-bold text-[#0A0E1A] dark:text-white">
                          {s.productsCounted}
                        </td>
                        <td className="px-4 py-3 text-center font-semibold text-slate-600 dark:text-slate-300">
                          {s.totalUnitsCounted}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {avgSec !== null ? formatDurationHuman(avgSec) : "-"}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                              s.status === "COMPLETED"
                                ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                                : "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
                            }`}
                          >
                            {s.status === "COMPLETED" ? "Completed" : "In Progress"}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="shrink-0">
            <Pagination
              variant="theme"
              page={safePage}
              totalPages={totalPages}
              totalRecords={filteredSessions.length}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPage(1);
              }}
            />
          </div>
        </section>
      </div>
    </DashboardLayout>
  );
}
