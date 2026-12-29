"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ChevronDown,
  Clock,
  Download,
  PackageCheck,
  RefreshCw,
  RotateCcw,
  Search,
  Timer,
  Trash2,
  UserCheck,
} from "lucide-react";
import { endOfDay, format, startOfDay } from "date-fns";
import { toast } from "sonner";
import * as XLSX from "xlsx";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import DateRangePicker from "@/components/ui/DateRangePicker";
import Pagination from "@/components/ui/Pagination";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import { showDeleteConfirmation } from "@/utils/deleteConfirmation";
import {
  deleteCountSession,
  getStockCountReport,
  skuTotals,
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

function SessionTime({ value }: { value?: string | null }) {
  if (!value) return <span className="text-slate-400">—</span>;
  const date = new Date(value);
  return (
    <time dateTime={value} className="block whitespace-nowrap tabular-nums">
      <span className="block font-semibold text-slate-800 dark:text-slate-100">{format(date, "hh:mm:ss a")}</span>
      <span className="text-[11px] text-slate-500 dark:text-slate-400">{format(date, "dd MMM yyyy")}</span>
    </time>
  );
}

function SkuTimes({ session }: { session: StockCountSession }) {
  const entries = Array.from(skuTotals(session.variantTimings).values());
  if (!entries.length) return null;
  const longest = entries.reduce((max, row) => Math.max(max, row.durationMs), 1);
  const day = format(new Date(session.startedAt), "dd MMM yyyy");
  const showDates = entries.some(({ startedAt, endedAt }) =>
    [startedAt, endedAt].some((value) => format(new Date(value), "dd MMM yyyy") !== day)
  );

  return (
    <section aria-label="SKU times" className="overflow-hidden rounded-xl border border-slate-200 bg-white text-slate-700 shadow-sm dark:border-white/10 dark:bg-[#101828] dark:text-slate-200">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-3 py-3 lg:px-5 dark:border-white/10">
        <Timer aria-hidden="true" className="size-4 text-[#996611] dark:text-[#E8C16D]" />
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">SKU breakdown</h3>
        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold dark:bg-white/10">{entries.length}</span>
        {!showDates && <span className="ml-auto text-xs text-slate-500 dark:text-slate-400">{day}</span>}
      </div>
      <div className="lg:max-h-80 lg:overflow-auto custom-scrollbar">
        <table aria-label="SKU count times" className="block w-full text-left text-xs tabular-nums lg:table lg:table-fixed">
          <thead className="sticky top-0 hidden bg-slate-50 text-slate-600 lg:table-header-group dark:bg-[#1B2536] dark:text-slate-300">
            <tr>
              <th scope="col" className="w-[36%] px-5 py-2.5">SKU</th>
              <th scope="col" className="w-[10%] px-3 py-2.5 text-right">Qty</th>
              <th scope="col" className="w-[17%] px-3 py-2.5 text-center">Start Time</th>
              <th scope="col" className="w-[17%] px-3 py-2.5 text-center">End Time</th>
              <th scope="col" className="px-5 py-2.5 text-right">Total Time</th>
            </tr>
          </thead>
          <tbody className="block divide-y divide-slate-100 lg:table-row-group dark:divide-white/10">
            {entries.map((entry) => (
              <tr key={entry.variantId} className="grid grid-cols-3 gap-y-3 p-3 lg:table-row hover:bg-slate-50/70 dark:hover:bg-white/[0.03]">
                <th scope="row" className="col-span-2 break-words font-semibold text-slate-900 lg:px-5 lg:py-3 lg:text-[13px] dark:text-slate-100">
                  {entry.sku}
                </th>
                <td className="text-right font-bold lg:px-3 lg:py-3">
                  <span className="mr-1 font-normal text-slate-500 lg:hidden dark:text-slate-400">Qty</span>
                  {entry.quantity}
                </td>
                {[entry.startedAt, entry.endedAt].map((value, index) => (
                  <td key={index} className="lg:px-3 lg:py-3 lg:text-center">
                    <span className="mb-1 block text-[11px] text-slate-500 lg:hidden dark:text-slate-400">{index ? "End Time" : "Start Time"}</span>
                    {showDates ? <SessionTime value={value} /> : (
                      <time dateTime={value}>{format(new Date(value), "hh:mm:ss a")}</time>
                    )}
                  </td>
                ))}
                <td className="text-right lg:px-5 lg:py-3">
                  <span className="mb-1 block text-[11px] text-slate-500 lg:hidden dark:text-slate-400">Total Time</span>
                  <div className="flex items-center justify-end gap-3">
                    <div aria-hidden="true" className="hidden h-1.5 w-1/2 overflow-hidden rounded-full bg-slate-100 lg:block dark:bg-white/10">
                      <div className="h-full rounded-full bg-teal-500" style={{ width: `${100 * entry.durationMs / longest}%` }} />
                    </div>
                    <span className="min-w-12 font-bold text-teal-700 dark:text-teal-300">
                      {formatDurationHuman(Math.round(entry.durationMs / 1000))}
                    </span>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {entries.length < (session.variantTimings?.length ?? 0) && (
        <p className="border-t border-slate-200 px-4 py-2 text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">
          Recounted SKUs show the first start, last end and latest quantity. Total time includes only intervals spent on that SKU.
        </p>
      )}
    </section>
  );
}

function getInitials(name?: string) {
  const parts = String(name || "U").trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return String(parts[0] || "U").slice(0, 2).toUpperCase();
}

export default function StockCountReportView() {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  function renderStatusBadge(session: StockCountSession) {
    const completed = session.status === "COMPLETED";
    return (
      <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold whitespace-nowrap ${
        completed
          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
          : "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
      }`}>
        <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
        {completed ? "Completed" : "In Progress"}
      </span>
    );
  }

  function renderActions(session: StockCountSession) {
    const open = expandedId === session.id;
    return (
      <div className="flex items-center justify-end gap-2">
        {!!session.variantTimings?.length && (
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setExpandedId(open ? null : session.id)}
            className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500 ${
              open
                ? "border-slate-900 bg-slate-900 text-white dark:border-[#E8C16D] dark:bg-[#E8C16D] dark:text-slate-950"
                : "border-[#E7E0D2] bg-white text-slate-700 hover:border-amber-400 hover:bg-amber-50 dark:border-white/15 dark:bg-white/5 dark:text-slate-100 dark:hover:bg-white/10"
            }`}
          >
            SKU Times
            <ChevronDown aria-hidden="true" className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
          </button>
        )}
        <button
          type="button"
          disabled={deletingId === session.id}
          onClick={() => void handleDeleteSession(session)}
          title="Delete report"
          aria-label="Delete stock count report"
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-rose-200 bg-rose-50/70 text-rose-600 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-400 dark:hover:bg-rose-500/20 cursor-pointer disabled:opacity-50 transition shrink-0"
        >
          <Trash2 size={15} />
        </button>
      </div>
    );
  }

  const [loading, setLoading] = useState(true);
  const [sessions, setSessions] = useState<StockCountSession[]>([]);
  const [staffUsers, setStaffUsers] = useState<Array<{ id: string; name: string }>>([]);

  const [startDate, setStartDate] = useState<Date | undefined>(undefined);
  const [endDate, setEndDate] = useState<Date | undefined>(undefined);
  const [selectedStaffId, setSelectedStaffId] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [deletingId, setDeletingId] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const fetchReport = useCallback(async () => {
    const token =
      typeof window !== "undefined" ? localStorage.getItem("accessToken") || "" : "";
    try {
      setLoading(true);
      const res = await getStockCountReport(
        {
          startDate: startDate ? startOfDay(startDate).toISOString() : undefined,
          endDate: endDate ? endOfDay(endDate).toISOString() : undefined,
          staffUserId: selectedStaffId || undefined,
          status: selectedStatus || undefined,
        },
        token,
      );
      setSessions(res.data?.sessions || []);
      setStaffUsers(res.data?.staffUsers || []);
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

  const summary = useMemo(() => {
    const completed = filteredSessions.filter((s) => s.status === "COMPLETED");
    const totalDurationSeconds = completed.reduce(
      (sum, s) => sum + Number(s.durationSeconds || 0),
      0,
    );
    const totalProductsCounted = filteredSessions.reduce(
      (sum, s) => sum + Number(s.productsCounted || 0),
      0,
    );
    return {
      totalSessions: filteredSessions.length,
      completedSessions: completed.length,
      totalProductsCounted,
      totalDurationSeconds,
      avgDurationSeconds:
        completed.length > 0
          ? Math.round(totalDurationSeconds / completed.length)
          : 0,
    };
  }, [filteredSessions]);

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

  const handleDeleteSession = async (s: StockCountSession) => {
    const confirm = await showDeleteConfirmation({
      title: "Delete Stock Count Report?",
      text: `Are you sure you want to delete this count session by ${s.staffName || "User"}?`,
    });
    if (!confirm.isConfirmed) return;
    const token =
      typeof window !== "undefined" ? localStorage.getItem("accessToken") || "" : "";
    try {
      setDeletingId(s.id);
      await deleteCountSession(s.id, token);
      toast.success("Stock count report deleted.");
      await fetchReport();
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete stock count report.");
    } finally {
      setDeletingId("");
    }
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
    const timingRows = filteredSessions.flatMap((session, index) => {
      const totals = skuTotals(session.variantTimings);
      return (session.variantTimings ?? []).map((entry) => ({
        "Session No.": index + 1,
        "User Name": session.staffName || "-",
        Warehouse: session.warehouseName || "All Warehouses",
        "Variant SKU": entry.sku,
        Qty: entry.quantity,
        "Start Time": formatDateTime(entry.startedAt),
        "Done Time": formatDateTime(entry.endedAt),
        "Count Seconds": entry.durationMs / 1000,
        "SKU Total Seconds": (totals.get(entry.variantId)?.durationMs ?? 0) / 1000,
      }));
    });
    if (timingRows.length) {
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(timingRows), "SKU Times");
    }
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
          <div className="lg:hidden divide-y divide-[#E7E0D2] dark:divide-white/[0.06] overflow-y-auto">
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
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0 flex-1 basis-40">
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
                      <div className="flex items-center gap-2 shrink-0">
                        {renderStatusBadge(s)}
                      </div>
                    </div>
                    <div className="flex items-center justify-end">
                      {renderActions(s)}
                    </div>

                    <div className="grid grid-cols-4 gap-1 rounded-xl bg-[#FAF8F4] dark:bg-[#080B11] p-2.5 text-center border border-[#F0EAE0] dark:border-white/[0.06]">
                      <div>
                        <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Time</p>
                        <p className="text-xs font-black text-[#B88728] dark:text-[#E8C16D]">
                          {s.status === "COMPLETED"
                            ? formatDurationHuman(s.durationSeconds)
                            : "Running"}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Products</p>
                        <p className="text-xs font-black text-[#0A0E1A] dark:text-white">
                          {s.productsCounted}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Units</p>
                        <p className="text-xs font-bold">{s.totalUnitsCounted}</p>
                      </div>
                      <div>
                        <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Avg/SKU</p>
                        <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
                          {avgSec !== null ? formatDurationHuman(avgSec) : "-"}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs text-slate-500">
                      <div>Start Time<SessionTime value={s.startedAt} /></div>
                      <div className="text-right">Complete Time<SessionTime value={s.completedAt} /></div>
                    </div>
                    {expandedId === s.id && <SkuTimes session={s} />}
                  </div>
                );
              })
            )}
          </div>

          {/* Desktop Table */}
          <div className="hidden lg:block flex-1 min-h-0 overflow-auto custom-scrollbar">
            <table className="w-full min-w-[1120px] text-left border-collapse tabular-nums">
              <thead className="sticky top-0 z-10">
                <tr className="border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] text-xs font-bold text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap">
                  <th className="px-3 py-3.5 w-12 text-center">No.</th>
                  <th className="px-3 py-3.5">User</th>
                  <th className="px-3 py-3.5">Warehouse</th>
                  <th className="px-3 py-3.5">Start Time</th>
                  <th className="px-3 py-3.5">Complete Time</th>
                  <th className="px-3 py-3.5">Total Time</th>
                  <th className="px-3 py-3.5 text-center">Products</th>
                  <th className="px-3 py-3.5 text-center">Units</th>
                  <th className="px-3 py-3.5">Avg / Product</th>
                  <th className="px-3 py-3.5">Status</th>
                  <th className="px-3 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.05] text-[13px]">
                {loading ? (
                  <tr>
                    <td colSpan={11} className="py-16 text-center text-slate-500">
                      Loading stock count sessions...
                    </td>
                  </tr>
                ) : paginatedSessions.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="py-16 text-center text-slate-500">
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
                      <React.Fragment key={s.id}>
                        <tr
                          className={expandedId === s.id
                            ? "bg-[#FFFAEC] shadow-[inset_3px_0_0_#D7A63C] dark:bg-amber-400/10"
                            : "transition-colors hover:bg-slate-50 dark:hover:bg-white/[0.03]"}
                        >
                          <td className="px-3 py-3.5 text-center text-xs text-slate-500">
                            {(safePage - 1) * pageSize + idx + 1}
                          </td>
                          <td className="px-3 py-3.5">
                            <div className="flex items-center gap-2.5">
                              <div className="grid h-8 w-8 place-items-center rounded-xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[11px] font-black text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/30 shrink-0">
                                {getInitials(s.staffName)}
                              </div>
                              <div className="min-w-0">
                                <div className="font-bold text-[#0A0E1A] dark:text-white truncate">
                                  {s.staffName || "User"}
                                </div>
                                <div className="max-w-48 text-[11px] text-slate-500 dark:text-slate-400 truncate" title={s.staffEmail}>
                                  {s.staffEmail || ""}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-3.5 text-slate-600 dark:text-slate-300">
                            {s.warehouseName || "All Warehouses"}
                          </td>
                          <td className="px-3 py-3.5 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            <SessionTime value={s.startedAt} />
                          </td>
                          <td className="px-3 py-3.5 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            <SessionTime value={s.completedAt} />
                          </td>
                          <td className="px-3 py-3.5 font-bold text-[#B88728] dark:text-[#E8C16D] whitespace-nowrap">
                            {s.status === "COMPLETED"
                              ? formatDurationHuman(s.durationSeconds)
                              : "Running..."}
                          </td>
                          <td className="px-3 py-3.5 text-center font-bold text-[#0A0E1A] dark:text-white">
                            {s.productsCounted}
                          </td>
                          <td className="px-3 py-3.5 text-center font-semibold text-slate-600 dark:text-slate-300">
                            {s.totalUnitsCounted}
                          </td>
                          <td className="px-3 py-3.5 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {avgSec !== null ? formatDurationHuman(avgSec) : "-"}
                          </td>
                          <td className="px-3 py-3.5">
                            {renderStatusBadge(s)}
                          </td>
                          <td className="px-3 py-3.5 text-right">
                            {renderActions(s)}
                          </td>
                        </tr>
                        {expandedId === s.id && (
                          <tr>
                            <td colSpan={11} className="bg-[#F7F8FA] py-4 pl-12 pr-5 shadow-[inset_3px_0_0_#D7A63C] dark:bg-[#090F1C]">
                              <SkuTimes session={s} />
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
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
