"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  History,
  Search,
  RefreshCw,
  Download,
  PlusCircle,
  Eye,
  Pencil,
  Trash2,
  LogIn,
  Activity,
  Users,
  ShieldCheck,
  Crown,
  User as UserIcon,
  X,
  Info,
  Loader2,
  Monitor,
  Globe,
  Clock,
  Printer,
  ArrowRight,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import Pagination from "@/components/ui/Pagination";
import UserHistoryDatePicker, { getTodayStr } from "./components/UserHistoryDatePicker";
import { userHistoryService } from "./services/userHistory.service";
import type {
  DateFilterValue,
  UserActivityLogItem,
  UserHistoryUserSummary,
} from "./types/userHistory.types";

const ACTION_OPTIONS = [
  { label: "All Actions", value: "ALL" },
  { label: "Created", value: "CREATE" },
  { label: "Viewed", value: "VIEW" },
  { label: "Updated", value: "UPDATE" },
  { label: "Deleted", value: "DELETE" },
  { label: "Status Change", value: "STATUS_CHANGE" },
  { label: "Exported", value: "EXPORT" },
  { label: "Imported", value: "IMPORT" },
  { label: "Printed", value: "PRINT" },
  { label: "Login", value: "LOGIN" },
  { label: "Logout", value: "LOGOUT" },
];

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

// Backend stores createdAt as literal IST in TIMESTAMP(3) (matching AmazonProcessBatch);
// format via UTC getters so the browser does not add +05:30 a second time.
function formatIstParts(isoOrDate: string | Date) {
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) {
    return { dmy: "-", dMonY: "-", fullDate: "-", time12: "-", ymdHms: "-" };
  }
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const yyyy = d.getUTCFullYear();
  const mon = MONTHS_SHORT[d.getUTCMonth()];
  const weekday = WEEKDAYS_LONG[d.getUTCDay()];
  const h24 = d.getUTCHours();
  const ampm = h24 >= 12 ? "PM" : "AM";
  const h12 = String(h24 % 12 || 12).padStart(2, "0");
  const min = String(d.getUTCMinutes()).padStart(2, "0");
  const sec = String(d.getUTCSeconds()).padStart(2, "0");
  const h24s = String(h24).padStart(2, "0");

  return {
    dmy: `${dd}-${mm}-${yyyy}`,
    dMonY: `${dd} ${mon} ${yyyy}`,
    fullDate: `${weekday}, ${dd} ${mon} ${yyyy}`,
    time12: `${h12}:${min}:${sec} ${ampm}`,
    ymdHms: `${yyyy}-${mm}-${dd} ${h24s}:${min}:${sec}`,
  };
}

function formatIpDisplay(ip?: string | null): string {
  if (!ip) return "-";
  const cleaned = ip.replace(/^::ffff:/i, "").trim();
  if (cleaned === "::1" || cleaned === "127.0.0.1") {
    return "127.0.0.1 (Localhost)";
  }
  return cleaned;
}

function getCleanPagePath(path?: string | null): string | null {
  if (!path) return null;
  if (path.startsWith("/api/")) return null;
  return path;
}

function formatDeviceDisplay(log: UserActivityLogItem): string {
  if (log.details?.device) return String(log.details.device);
  const ua = log.userAgent || "";
  if (!ua) return "Unknown Device";
  let browser = "Browser";
  if (/Edg\//i.test(ua)) browser = "Edge";
  else if (/Chrome\//i.test(ua)) browser = "Chrome";
  else if (/Firefox\//i.test(ua)) browser = "Firefox";
  else if (/Safari\//i.test(ua)) browser = "Safari";

  let os = "Unknown OS";
  if (/Windows/i.test(ua)) os = "Windows";
  else if (/Mac OS X|Macintosh/i.test(ua)) os = "macOS";
  else if (/Android/i.test(ua)) os = "Android";
  else if (/iPhone|iPad|iOS/i.test(ua)) os = "iOS";
  else if (/Linux/i.test(ua)) os = "Linux";

  return `${browser} on ${os}`;
}

function getRoleBadge(role: string) {
  const r = (role || "USER").toUpperCase();
  if (r === "SUPERADMIN") {
    return (
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-[#FEFAEE] dark:bg-[#E8C16D]/15 text-[#6A4D1D] dark:text-[#E8C16D] border border-[#E8C16D]/50 dark:border-[#E8C16D]/30">
        <Crown className="w-2.5 h-2.5" />
        SUPERADMIN
      </span>
    );
  }
  if (r === "ADMIN") {
    return (
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30">
        <ShieldCheck className="w-2.5 h-2.5" />
        ADMIN
      </span>
    );
  }
  if (r === "OPERATOR") {
    return (
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-cyan-50 dark:bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-500/30">
        <UserIcon className="w-2.5 h-2.5" />
        OPERATOR
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 dark:bg-white/[0.07] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/[0.1]">
      <UserIcon className="w-2.5 h-2.5" />
      USER
    </span>
  );
}

function getActionBadge(action: string) {
  const a = (action || "OTHER").toUpperCase();
  const styles: Record<string, { cls: string; icon: React.ReactNode; label: string }> = {
    CREATE: {
      cls: "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30",
      icon: <PlusCircle className="w-3 h-3" />,
      label: "Created",
    },
    VIEW: {
      cls: "bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-500/30",
      icon: <Eye className="w-3 h-3" />,
      label: "Viewed",
    },
    UPDATE: {
      cls: "bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/30",
      icon: <Pencil className="w-3 h-3" />,
      label: "Updated",
    },
    DELETE: {
      cls: "bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/30",
      icon: <Trash2 className="w-3 h-3" />,
      label: "Deleted",
    },
    STATUS_CHANGE: {
      cls: "bg-orange-50 dark:bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-500/30",
      icon: <RefreshCw className="w-3 h-3" />,
      label: "Status",
    },
    EXPORT: {
      cls: "bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-500/30",
      icon: <Download className="w-3 h-3" />,
      label: "Exported",
    },
    IMPORT: {
      cls: "bg-cyan-50 dark:bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-200 dark:border-cyan-500/30",
      icon: <Upload className="w-3 h-3" />,
      label: "Imported",
    },
    PRINT: {
      cls: "bg-teal-50 dark:bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-200 dark:border-teal-500/30",
      icon: <Printer className="w-3 h-3" />,
      label: "Printed",
    },
    LOGIN: {
      cls: "bg-purple-50 dark:bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-500/30",
      icon: <LogIn className="w-3 h-3" />,
      label: "Login",
    },
    LOGOUT: {
      cls: "bg-slate-100 dark:bg-white/[0.08] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/[0.12]",
      icon: <LogIn className="w-3 h-3 rotate-180" />,
      label: "Logout",
    },
  };

  const cfg = styles[a] || {
    cls: "bg-slate-100 dark:bg-white/[0.08] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/[0.12]",
    icon: <Activity className="w-3 h-3" />,
    label: a,
  };

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold border whitespace-nowrap ${cfg.cls}`}
    >
      {cfg.icon}
      <span>{cfg.label}</span>
    </span>
  );
}

export default function UserHistoryPage() {
  const today = getTodayStr();

  const [dateFilter, setDateFilter] = useState<DateFilterValue>({
    mode: "range",
    startDate: today,
    endDate: today,
    dates: [],
  });

  const [users, setUsers] = useState<UserHistoryUserSummary[]>([]);
  const [userSearch, setUserSearch] = useState("");
  const [selectedUserId, setSelectedUserId] = useState<string>("ALL");

  const [logs, setLogs] = useState<UserActivityLogItem[]>([]);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("ALL");

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [loadingUsers, setLoadingUsers] = useState(true);
  const [loadingLogs, setLoadingLogs] = useState(true);
  const [selectedLog, setSelectedLog] = useState<UserActivityLogItem | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchUsers = useCallback(async () => {
    setLoadingUsers(true);
    try {
      const data = await userHistoryService.getUsersSummary({
        dates: dateFilter.mode === "multiple" ? dateFilter.dates : undefined,
        startDate: dateFilter.mode === "range" ? dateFilter.startDate : undefined,
        endDate: dateFilter.mode === "range" ? dateFilter.endDate : undefined,
      });
      setUsers(data);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load users list");
    } finally {
      setLoadingUsers(false);
    }
  }, [dateFilter]);

  const fetchLogs = useCallback(async () => {
    setLoadingLogs(true);
    try {
      const data = await userHistoryService.getLogs({
        userId: selectedUserId,
        dates: dateFilter.mode === "multiple" ? dateFilter.dates : undefined,
        startDate: dateFilter.mode === "range" ? dateFilter.startDate : undefined,
        endDate: dateFilter.mode === "range" ? dateFilter.endDate : undefined,
        action: actionFilter,
        search: debouncedSearch,
        page,
        pageSize,
      });
      setLogs(data.logs || []);
      setTotal(data.pagination?.total || 0);
      setTotalPages(data.pagination?.totalPages || 1);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load user history");
    } finally {
      setLoadingLogs(false);
    }
  }, [selectedUserId, dateFilter, actionFilter, debouncedSearch, page, pageSize]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        (u.fullName || "").toLowerCase().includes(q) ||
        (u.username || "").toLowerCase().includes(q) ||
        (u.email || "").toLowerCase().includes(q) ||
        (u.role || "").toLowerCase().includes(q)
    );
  }, [users, userSearch]);

  const totalAllUsersActivity = useMemo(
    () => users.reduce((sum, u) => sum + (u.activityCount || 0), 0),
    [users]
  );

  const handleExportCsv = () => {
    if (logs.length === 0) {
      toast.error("No history rows to export.");
      return;
    }
    const headers = [
      "Timestamp",
      "User Name",
      "Role",
      "Action",
      "Module",
      "Description",
      "Page",
      "IP Address",
      "Device",
    ];
    const escapeCsv = (val: any) => `"${String(val ?? "").replace(/"/g, '""')}"`;
    const rows = logs.map((l) => [
      formatIstParts(l.createdAt).ymdHms,
      l.userName,
      l.userRole,
      l.action,
      l.module,
      l.description,
      getCleanPagePath(l.path) || "-",
      formatIpDisplay(l.ipAddress),
      formatDeviceDisplay(l),
    ]);
    const csv = [headers.map(escapeCsv).join(","), ...rows.map((r) => r.map(escapeCsv).join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `user-history-${today}.csv`;
    userHistoryService.trackActivity({
      action: "EXPORT",
      module: "User History",
      entityNo: `user-history-${today}.csv`,
      description: `Exported CSV — User History (${logs.length} row(s))`,
    });
    a.click();
    URL.revokeObjectURL(url);
    toast.success("User History CSV exported.");
  };

  const startIndex = (page - 1) * pageSize;

  return (
    <DashboardLayout title="User History">
      <div className="flex flex-col gap-3 sm:gap-4 font-sans w-full lg:h-[calc(100dvh-135px)] lg:min-h-[520px] lg:overflow-hidden">
        {/* Header Card matching Settings / BankVoucher UI */}
        <div className="shrink-0">
          <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-6 lg:p-7 shadow-sm">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-1 min-w-0">
                <h1 className="text-xl sm:text-2xl md:text-[26px] font-black font-heading tracking-tight text-[#0A0E1A] dark:text-white">
                  User History
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium">
                  Audit trail of all User, Admin &amp; SuperAdmin actions across OrderOS.
                </p>
              </div>

              <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 sm:gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    fetchUsers();
                    fetchLogs();
                  }}
                  className="inline-flex w-full sm:w-auto min-h-[38px] sm:h-11 items-center justify-center gap-2 rounded-xl sm:rounded-2xl border border-[#E8C16D]/60 dark:border-white/[0.15] bg-[#FEFAEE] dark:bg-[#080B11] px-3.5 sm:px-5 py-1.5 sm:py-2.5 text-xs sm:text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] transition-all hover:bg-[#FDF2D1] hover:border-[#E8C16D] hover:text-[#4A3514] dark:hover:bg-[#E8C16D] dark:hover:text-[#0A0E1A] ring-1 ring-[#E8C16D]/20 dark:ring-0 cursor-pointer shadow-xs"
                >
                  <RefreshCw className={`h-4 w-4 shrink-0 ${loadingLogs ? "animate-spin" : ""}`} />
                  <span>Refresh</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex w-full sm:w-auto min-h-[38px] sm:h-11 items-center justify-center gap-2 rounded-xl sm:rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] active:scale-[0.97] px-4 sm:px-6 py-1.5 sm:py-2.5 text-xs sm:text-sm font-bold text-[#0A0E1A] transition-all cursor-pointer shadow-sm shrink-0"
                >
                  <Download className="h-4 w-4 shrink-0" />
                  <span>Export CSV</span>
                </button>
              </div>
            </div>
          </section>
        </div>

        {/* Main Split Content */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-3 sm:gap-4">
          {/* Left Panel: Team Members */}
          <div className="w-full lg:w-72 xl:w-80 shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm flex flex-col max-h-[400px] sm:max-h-[440px] lg:max-h-none lg:min-h-0 overflow-hidden">
            <div className="shrink-0 p-3.5 sm:p-4 border-b border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/60 dark:bg-[#080B11]/60">
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#6A4D1D] dark:text-[#E8C16D]" />
                  <h2 className="text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-white">
                    Team Members ({users.length})
                  </h2>
                </div>
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input aria-label="Filter name or role"
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Filter name or role..."
                  className="w-full h-9 pl-8 pr-3 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-xs text-[#0A0E1A] dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#E8C16D]"
                />
              </div>
            </div>

            <div className="flex-1 min-h-0 p-2.5 space-y-1.5 overflow-y-auto custom-scrollbar">
              {/* All Users Item */}
              <button
                type="button"
                onClick={() => {
                  setSelectedUserId("ALL");
                  setPage(1);
                }}
                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                  selectedUserId === "ALL"
                    ? "bg-[#FEFAEE] dark:bg-[#131B2E] border border-[#E8C16D] dark:border-[#E8C16D]/50 text-[#0A0E1A] dark:text-white shadow-2xs"
                    : "hover:bg-[#FFF9EC] dark:hover:bg-white/[0.04] border border-transparent"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-[#0A0E1A] dark:bg-[#E8C16D] text-[#E8C16D] dark:text-[#0A0E1A] flex items-center justify-center text-xs font-black shrink-0">
                    ALL
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#0A0E1A] dark:text-white truncate">
                      All Users &amp; Admins
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Combined activity
                    </div>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#E8C16D] text-[#0A0E1A] shrink-0">
                  {totalAllUsersActivity}
                </span>
              </button>

              {loadingUsers ? (
                <div className="py-8 flex items-center justify-center gap-2 text-xs text-slate-400">
                  <Loader2 className="w-4 h-4 animate-spin text-[#E8C16D]" />
                  <span>Loading members...</span>
                </div>
              ) : filteredUsers.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  No matching users found
                </div>
              ) : (
                filteredUsers.map((u) => {
                  const active = selectedUserId === u.id;
                  const initials = (u.fullName || u.username || "U")
                    .split(" ")
                    .map((w) => w[0])
                    .join("")
                    .slice(0, 2)
                    .toUpperCase();

                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => {
                        setSelectedUserId(u.id);
                        setPage(1);
                      }}
                      className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                        active
                          ? "bg-[#FEFAEE] dark:bg-[#131B2E] border border-[#E8C16D] dark:border-[#E8C16D]/50 shadow-2xs"
                          : "hover:bg-[#FFF9EC] dark:hover:bg-white/[0.04] border border-transparent"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-xl bg-[#FEFAEE] dark:bg-[#080B11] border border-[#E7E0D2] dark:border-white/[0.1] text-[#6A4D1D] dark:text-[#E8C16D] flex items-center justify-center text-xs font-black shrink-0">
                          {initials}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#0A0E1A] dark:text-white truncate">
                            {u.fullName || u.username}
                          </div>
                          <div className="mt-0.5 flex items-center gap-1.5 flex-wrap">
                            {getRoleBadge(u.role)}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${
                          u.activityCount > 0
                            ? "bg-[#E8C16D] text-[#0A0E1A]"
                            : "bg-slate-100 dark:bg-white/[0.06] text-slate-500 dark:text-slate-400"
                        }`}
                      >
                        {u.activityCount}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Panel: Filters + Settings-style Table + Pagination */}
          <div className="flex-1 min-w-0 min-h-0 flex flex-col gap-3 sm:gap-4">
            {/* Filter Toolbar Card */}
            <div className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] px-3.5 sm:px-5 py-3 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
              {/* Global Search (Left Side) */}
              <div className="relative w-full sm:w-72 md:w-80">
                <Search className="w-4 h-4 text-[#B88728] dark:text-[#E8C16D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input aria-label="Global search"
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Global search..."
                  className="w-full h-10 pl-9 pr-8 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-xs font-medium text-[#0A0E1A] dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#E8C16D] focus:ring-2 focus:ring-[#E8C16D]/25"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Date Picker & Action Dropdown (Right Side, Same h-10 Height) */}
              <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0">
                <UserHistoryDatePicker
                  value={dateFilter}
                  onChange={(next) => {
                    setDateFilter(next);
                    setPage(1);
                  }}
                />

                <div className="w-full sm:w-auto">
                  <ThemeSelectDropdown
                    options={ACTION_OPTIONS}
                    value={actionFilter}
                    onChange={(val) => {
                      setActionFilter(val);
                      setPage(1);
                    }}
                    placeholder="Action"
                    align="right"
                    className="w-full sm:w-auto"
                    buttonClassName="w-full sm:w-auto justify-between !h-10 !py-0 !rounded-xl text-xs"
                  />
                </div>
              </div>
            </div>

            {/* Settings-Style Table Card */}
            <div className="flex-1 flex flex-col min-h-0 max-h-[65dvh] lg:max-h-full overflow-hidden w-full rounded-2xl sm:rounded-3xl bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.08] shadow-sm relative font-sans">
              <div
                className="flex-1 w-full overflow-x-auto min-h-0 overflow-y-auto custom-scrollbar overscroll-contain rounded-t-2xl sm:rounded-t-3xl"
                style={{ WebkitOverflowScrolling: "touch" }}
              >
                <table className="w-full min-w-[780px] text-left border-collapse">
                  <thead className="lg:sticky lg:top-0 z-10 bg-[#FEFAEE] dark:bg-[#080B11] text-xs font-bold tracking-wider text-[#6A4D1D] dark:text-[#E8C16D] border-b border-[#F5E6BE] dark:border-white/[0.08] select-none shadow-xs">
                    <tr>
                      <th className="whitespace-nowrap px-3 sm:px-4 py-3 sm:py-3.5 text-center font-semibold text-[#6A4D1D] dark:text-[#E8C16D] w-12">
                        No.
                      </th>
                      <th className="whitespace-nowrap px-3 sm:px-4 py-3 sm:py-3.5 font-semibold text-[#6A4D1D] dark:text-[#E8C16D]">
                        Date &amp; Time.
                      </th>
                      <th className="whitespace-nowrap px-3 sm:px-4 py-3 sm:py-3.5 font-semibold text-[#6A4D1D] dark:text-[#E8C16D]">
                        User.
                      </th>
                      <th className="whitespace-nowrap px-3 sm:px-4 py-3 sm:py-3.5 font-semibold text-[#6A4D1D] dark:text-[#E8C16D]">
                        Action.
                      </th>
                      <th className="whitespace-nowrap px-3 sm:px-4 py-3 sm:py-3.5 font-semibold text-[#6A4D1D] dark:text-[#E8C16D]">
                        Module.
                      </th>
                      <th className="whitespace-nowrap px-3 sm:px-4 py-3 sm:py-3.5 font-semibold text-[#6A4D1D] dark:text-[#E8C16D]">
                        Activity.
                      </th>
                      <th className="whitespace-nowrap px-3 sm:px-4 py-3 sm:py-3.5 font-semibold text-[#6A4D1D] dark:text-[#E8C16D]">
                        IP Address.
                      </th>
                      <th className="whitespace-nowrap px-3 sm:px-4 py-3 sm:py-3.5 text-center font-semibold text-[#6A4D1D] dark:text-[#E8C16D] w-20">
                        Details
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06] bg-white dark:bg-[#0F1626] text-xs font-sans">
                    {loadingLogs ? (
                      <tr>
                        <td colSpan={8} className="py-12 sm:py-16 text-center text-slate-500 dark:text-slate-400">
                          <div className="flex flex-col items-center justify-center gap-2">
                            <Loader2 size={24} className="animate-spin text-[#F5C451]" />
                            <span className="text-xs font-medium">Loading activity history...</span>
                          </div>
                        </td>
                      </tr>
                    ) : logs.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-14 text-center">
                          <div className="flex flex-col items-center justify-center gap-2 text-slate-400">
                            <History className="w-8 h-8 opacity-40" />
                            <p className="font-semibold text-slate-600 dark:text-slate-300">
                              No activity recorded for this selection
                            </p>
                            <p className="text-[11px]">
                              Try selecting another date range, multiple dates, or clearing filters.
                            </p>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      logs.map((log, idx) => {
                        const cleanPage = getCleanPagePath(log.path);
                        return (
                          <tr
                            key={log.id}
                            className="hover:bg-[#FEFAEE]/60 dark:hover:bg-white/[0.03] transition-colors"
                          >
                            <td className="px-3 sm:px-4 py-3 text-center font-semibold text-slate-500 dark:text-slate-400">
                              {startIndex + idx + 1}
                            </td>
                            <td className="px-3 sm:px-4 py-3 whitespace-nowrap">
                              <div className="font-semibold text-[#0A0E1A] dark:text-white">
                                {formatIstParts(log.createdAt).dmy}
                              </div>
                              <div className="text-[11px] text-slate-400">
                                {formatIstParts(log.createdAt).time12}
                              </div>
                            </td>
                            <td className="px-3 sm:px-4 py-3 whitespace-nowrap">
                              <div className="font-bold text-[#0A0E1A] dark:text-white">
                                {log.userName}
                              </div>
                              <div className="mt-0.5">{getRoleBadge(log.userRole)}</div>
                            </td>
                            <td className="px-3 sm:px-4 py-3 whitespace-nowrap">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {getActionBadge(log.action)}
                                {log.details?.status === "FAILED" && (
                                  <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30">
                                    Failed
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-3 sm:px-4 py-3 whitespace-nowrap font-semibold text-[#0A0E1A] dark:text-slate-200">
                              {log.module}
                            </td>
                            <td className="px-3 sm:px-4 py-3 max-w-md">
                              <div className="font-medium text-[#0A0E1A] dark:text-slate-100">
                                {log.description}
                              </div>
                              {Array.isArray(log.details?.changes) && log.details.changes.length > 0 && (
                                <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                                  {log.details.changes.slice(0, 2).map((ch: any, cIdx: number) => (
                                    <span
                                      key={cIdx}
                                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/25 text-[10px] text-amber-800 dark:text-amber-300"
                                    >
                                      <span className="font-bold">{ch.label}:</span>
                                      <span className="line-through opacity-75">{ch.before}</span>
                                      <ArrowRight className="w-2.5 h-2.5 shrink-0" />
                                      <span className="font-bold">{ch.after}</span>
                                    </span>
                                  ))}
                                  {log.details.changes.length > 2 && (
                                    <span className="text-[10px] font-semibold text-slate-400">
                                      +{log.details.changes.length - 2} more
                                    </span>
                                  )}
                                </div>
                              )}
                              {(log.entityNo || cleanPage) && (
                                <div className="mt-0.5 flex items-center gap-2 flex-wrap text-[11px] text-slate-500 dark:text-slate-400">
                                  {log.entityNo && (
                                    <span className="px-1.5 py-0.5 rounded bg-[#FEFAEE] dark:bg-white/[0.06] border border-[#E7E0D2] dark:border-white/[0.08] font-mono text-[10px] text-[#6A4D1D] dark:text-[#E8C16D]">
                                      {log.entityNo}
                                    </span>
                                  )}
                                  {cleanPage && (
                                    <span className="truncate max-w-[260px] text-[11px] text-slate-400">
                                      {cleanPage}
                                    </span>
                                  )}
                                </div>
                              )}
                            </td>
                            <td className="px-3 sm:px-4 py-3 whitespace-nowrap font-mono text-[11px] text-slate-600 dark:text-slate-300">
                              {formatIpDisplay(log.ipAddress)}
                            </td>
                            <td className="px-3 sm:px-4 py-3 text-center whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => setSelectedLog(log)}
                                className="h-8 w-8 inline-flex items-center justify-center rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FEFAEE] dark:bg-[#080B11] hover:bg-[#E8C16D] hover:text-[#0A0E1A] text-[#6A4D1D] dark:text-[#E8C16D] transition-colors cursor-pointer"
                                title="View Details"
                              >
                                <Info className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* OrderProcess Result Style Pagination Footer */}
              <Pagination
                page={page}
                totalPages={totalPages}
                total={total}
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
            </div>
          </div>
        </div>
      </div>

      {/* Activity Detail Modal */}
      {selectedLog && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedLog(null);
          }}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
        >
          <div className="w-full max-w-2xl sm:max-w-3xl rounded-2xl sm:rounded-[32px] border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]">
            {/* Modal Header */}
            <div className="shrink-0 px-5 sm:px-7 py-4 sm:py-5 border-b border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/70 dark:bg-[#080B11] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-[#E8C16D]/20 dark:bg-[#E8C16D]/15 border border-[#E8C16D]/40 flex items-center justify-center shrink-0">
                  <History className="w-5 h-5 text-[#6A4D1D] dark:text-[#E8C16D]" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base sm:text-lg font-bold text-[#0A0E1A] dark:text-white truncate">
                    Activity Details
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {formatIstParts(selectedLog.createdAt).fullDate} • {formatIstParts(selectedLog.createdAt).time12} IST
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="h-9 w-9 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] flex items-center justify-center text-slate-500 hover:text-rose-500 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-5 sm:p-7 space-y-5 text-xs">
              {/* Top Overview Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="p-4 rounded-2xl bg-[#FEFAEE]/60 dark:bg-[#080B11] border border-[#E7E0D2] dark:border-white/[0.08]">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Performed By
                  </span>
                  <div className="mt-1.5 text-sm font-bold text-[#0A0E1A] dark:text-white truncate">
                    {selectedLog.userName}
                  </div>
                  {selectedLog.userEmail && (
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {selectedLog.userEmail}
                    </div>
                  )}
                  <div className="mt-2">{getRoleBadge(selectedLog.userRole)}</div>
                </div>

                <div className="p-4 rounded-2xl bg-[#FEFAEE]/60 dark:bg-[#080B11] border border-[#E7E0D2] dark:border-white/[0.08]">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Action &amp; Module
                  </span>
                  <div className="mt-1.5">{getActionBadge(selectedLog.action)}</div>
                  <div className="mt-2 text-sm font-bold text-[#0A0E1A] dark:text-white truncate">
                    {selectedLog.module}
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-[#FEFAEE]/60 dark:bg-[#080B11] border border-[#E7E0D2] dark:border-white/[0.08]">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                    <Clock className="w-3 h-3" /> Date &amp; Time
                  </span>
                  <div className="mt-1.5 text-sm font-bold text-[#0A0E1A] dark:text-white">
                    {formatIstParts(selectedLog.createdAt).dMonY}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {formatIstParts(selectedLog.createdAt).time12} IST
                  </div>
                </div>
              </div>

              {/* Activity Summary */}
              <div className="p-4 rounded-2xl bg-[#FEFAEE] dark:bg-[#080B11] border border-[#E7E0D2] dark:border-white/[0.08] space-y-2.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#B88728] dark:text-[#E8C16D]">
                  Activity Summary
                </span>
                <div className="text-sm font-semibold text-[#0A0E1A] dark:text-slate-100 leading-relaxed">
                  {selectedLog.description}
                </div>
                {(selectedLog.entityNo || getCleanPagePath(selectedLog.path)) && (
                  <div className="pt-1 flex items-center gap-2 flex-wrap">
                    {selectedLog.entityNo && (
                      <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.1] font-mono text-[11px] font-semibold text-[#6A4D1D] dark:text-[#E8C16D]">
                        Ref: {selectedLog.entityNo}
                      </span>
                    )}
                    {getCleanPagePath(selectedLog.path) && (
                      <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.1] font-mono text-[11px] text-slate-600 dark:text-slate-300 break-all">
                        Page: {getCleanPagePath(selectedLog.path)}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Session & Technical Details */}
              <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11]/60 p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                    <Globe className="w-3 h-3" /> IP Address
                  </span>
                  <div className="mt-1 font-mono text-xs font-semibold text-[#0A0E1A] dark:text-slate-200">
                    {formatIpDisplay(selectedLog.ipAddress)}
                  </div>
                </div>

                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                    <Monitor className="w-3 h-3" /> Browser &amp; Device
                  </span>
                  <div className="mt-1 text-xs font-semibold text-[#0A0E1A] dark:text-slate-200">
                    {formatDeviceDisplay(selectedLog)}
                  </div>
                </div>

                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Record Reference
                  </span>
                  <div className="mt-1 font-mono text-xs text-slate-600 dark:text-slate-300">
                    {selectedLog.entityNo || "-"}
                  </div>
                </div>

                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Status
                  </span>
                  {selectedLog.details?.status === "FAILED" ? (
                    <div className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
                      <span className="w-2 h-2 rounded-full bg-rose-500" />
                      <span>
                        Failed ({selectedLog.details?.statusCode || 400})
                      </span>
                    </div>
                  ) : (
                    <div className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      <span>
                        {selectedLog.details?.statusCode
                          ? `Completed (${selectedLog.details.statusCode})`
                          : "Recorded"}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {selectedLog.details?.bulkSummary && (
                <div className="p-3.5 rounded-2xl bg-[#FEFAEE]/70 dark:bg-[#080B11] border border-[#E7E0D2] dark:border-white/[0.08] text-xs space-y-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#6A4D1D] dark:text-[#E8C16D]">
                    Bulk Operation ({selectedLog.details.bulkSummary.count} items)
                  </span>
                  {Array.isArray(selectedLog.details.bulkSummary.samples) &&
                    selectedLog.details.bulkSummary.samples.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {selectedLog.details.bulkSummary.samples.map((s: string, sIdx: number) => (
                          <span
                            key={sIdx}
                            className="px-2 py-0.5 rounded-md bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.08] font-mono text-[10px] text-slate-700 dark:text-slate-300"
                          >
                            {s}
                          </span>
                        ))}
                      </div>
                    )}
                </div>
              )}

              {/* Field Changes (Before -> After) */}
              {Array.isArray(selectedLog.details?.changes) && selectedLog.details.changes.length > 0 && (
                <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] overflow-hidden">
                  <div className="px-4 py-2.5 bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-[11px] font-bold uppercase tracking-wider text-[#6A4D1D] dark:text-[#E8C16D]">
                    Field Changes ({selectedLog.details.changes.length})
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-[#E7E0D2]/70 dark:border-white/[0.06] bg-white dark:bg-[#0F1626] text-[11px] text-slate-500 dark:text-slate-400">
                          <th className="py-2 px-3 font-semibold">Field</th>
                          <th className="py-2 px-3 font-semibold">Before</th>
                          <th className="py-2 px-3 font-semibold">After</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E7E0D2]/60 dark:divide-white/[0.06] bg-white dark:bg-[#0F1626]">
                        {selectedLog.details.changes.map((ch: any, idx: number) => (
                          <tr key={idx}>
                            <td className="py-2 px-3 font-bold text-[#0A0E1A] dark:text-white whitespace-nowrap">
                              {ch.label || ch.field}
                            </td>
                            <td className="py-2 px-3 text-rose-600 dark:text-rose-400 line-through">
                              {ch.before}
                            </td>
                            <td className="py-2 px-3 text-emerald-600 dark:text-emerald-400 font-semibold">
                              {ch.after}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Created Values / Deleted Record Snapshot */}
              {(selectedLog.details?.createdValues || selectedLog.details?.deletedSnapshot) && (
                <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] overflow-hidden">
                  <div className="px-4 py-2.5 bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-[11px] font-bold uppercase tracking-wider text-[#6A4D1D] dark:text-[#E8C16D]">
                    {selectedLog.details?.deletedSnapshot ? "Deleted Record Snapshot" : "Created Record Values"}
                  </div>
                  <div className="p-3.5 bg-white dark:bg-[#0F1626] grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    {Object.entries(
                      selectedLog.details?.deletedSnapshot || selectedLog.details?.createdValues || {}
                    ).map(([k, v]) => (
                      <div
                        key={k}
                        className="px-3 py-2 rounded-xl bg-[#FEFAEE]/50 dark:bg-[#080B11] border border-[#E7E0D2]/70 dark:border-white/[0.06]"
                      >
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          {k.replace(/([A-Z])/g, " $1").trim()}
                        </div>
                        <div className="mt-0.5 font-medium text-[#0A0E1A] dark:text-slate-200 break-all">
                          {String(v ?? "-")}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="shrink-0 px-5 sm:px-7 py-3.5 border-t border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/50 dark:bg-[#080B11] flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="h-10 px-6 rounded-xl bg-[#E8C16D] hover:bg-[#d8b05c] text-[#0A0E1A] text-xs font-bold transition-colors cursor-pointer shadow-2xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
