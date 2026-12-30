"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { socket } from "@/lib/socket";
import {
  Bell,
  Building2,
  CheckCircle2,
  ChevronDown,
  Crown,
  Eye,
  KeyRound,
  LayoutDashboard,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  Megaphone,
  Menu,
  Moon,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  PlusCircle,
  Power,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingCart,
  SlidersHorizontal,
  Sun,
  Unlock,
  UserCheck,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import Modal from "@/components/ui/Modal";
import Pagination from "@/components/ui/Pagination";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import DatePicker from "@/components/ui/DatePicker";
import {
  masterAdminService,
  type PlatformOverviewResponse,
  type SuperAdminRow,
} from "@/services/masterAdmin.service";
import { setCurrentUserPermissions } from "@/utils/pagePermissions";
import { setToken } from "@/utils/auth";
import SuperAdminDetailModal from "./SuperAdminDetailModal";

const PLAN_OPTIONS = ["Free", "Basic", "Pro", "Enterprise"];
type NavSection =
  | "overview"
  | "superadmins"
  | "approvals"
  | "plans"
  | "announcements";

function getInitials(name?: string | null) {
  const parts = String(name || "SA").trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return String(parts[0] || "SA").slice(0, 2).toUpperCase();
}

export default function MasterAdminPanel({
  section = "overview",
}: {
  section?: NavSection;
}) {
  const router = useRouter();
  const activeNav: NavSection = section;
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isDark, setIsDark] = useState(false);
  const [nowStr, setNowStr] = useState<{ date: string; time: string }>({
    date: "",
    time: "",
  });

  const [overview, setOverview] = useState<PlatformOverviewResponse | null>(null);
  const [items, setItems] = useState<SuperAdminRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [planFilter, setPlanFilter] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [detailId, setDetailId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createForm, setCreateForm] = useState({
    fullName: "",
    email: "",
    username: "",
    password: "",
    phone: "",
    company: "",
    planName: "Pro",
    planExpiresAt: "",
    maxUsers: "",
    maxWarehouses: "",
  });

  const [planModalRow, setPlanModalRow] = useState<SuperAdminRow | null>(null);
  const [savingPlan, setSavingPlan] = useState(false);
  const [planForm, setPlanForm] = useState({
    planName: "Free",
    planExpiresAt: "",
    maxUsers: "",
    maxWarehouses: "",
  });

  const [pwModalRow, setPwModalRow] = useState<SuperAdminRow | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [savingPw, setSavingPw] = useState(false);

  const [sendingAnnounce, setSendingAnnounce] = useState(false);
  const [announceTargetMode, setAnnounceTargetMode] = useState<"all" | "selected">("all");
  const [announceTargetIds, setAnnounceTargetIds] = useState<string[]>([]);
  const [announceUserSearch, setAnnounceUserSearch] = useState("");
  const [announceDropdownOpen, setAnnounceDropdownOpen] = useState(false);
  const announceDropdownRef = React.useRef<HTMLDivElement>(null);
  const [announceForm, setAnnounceForm] = useState({
    title: "",
    message: "",
    priority: "MEDIUM" as "LOW" | "MEDIUM" | "HIGH" | "CRITICAL",
  });

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (
        announceDropdownRef.current &&
        !announceDropdownRef.current.contains(e.target as Node)
      ) {
        setAnnounceDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  useEffect(() => {
    if (typeof document !== "undefined") {
      setIsDark(document.documentElement.classList.contains("dark"));
    }
    const updateClock = () => {
      const d = new Date();
      setNowStr({
        date: d.toLocaleDateString("en-US", {
          weekday: "long",
          month: "long",
          day: "numeric",
          year: "numeric",
        }),
        time: d.toLocaleTimeString("en-US", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        }),
      });
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, []);

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    if (typeof document !== "undefined") {
      document.documentElement.classList.toggle("dark", next);
      localStorage.setItem("theme", next ? "dark" : "light");
    }
  };

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [ov, list] = await Promise.all([
        masterAdminService.getOverview(),
        masterAdminService.listSuperAdmins({
          search: debouncedSearch,
          status: activeNav === "approvals" ? "pending" : statusFilter,
          plan: planFilter,
          page,
          limit,
        }),
      ]);
      setOverview(ov);
      setItems(list.items || []);
      setTotal(list.total || 0);
      setTotalPages(list.totalPages || 1);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load Master Admin panel.");
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, statusFilter, planFilter, page, limit]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleLogout = () => {
    localStorage.removeItem("accessToken");
    localStorage.removeItem("masterAdminSupportMode");
    localStorage.removeItem("user_permissions");
    setCurrentUserPermissions(null);
    setToken("");
    router.replace("/login");
  };

  const handleCreateSuperAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setCreating(true);
      await masterAdminService.createSuperAdmin({
        ...createForm,
        planExpiresAt: createForm.planExpiresAt || null,
        maxUsers: createForm.maxUsers ? Number(createForm.maxUsers) : null,
        maxWarehouses: createForm.maxWarehouses
          ? Number(createForm.maxWarehouses)
          : null,
      });
      toast.success("SuperAdmin created successfully.");
      setCreateOpen(false);
      setCreateForm({
        fullName: "",
        email: "",
        username: "",
        password: "",
        phone: "",
        company: "",
        planName: "Pro",
        planExpiresAt: "",
        maxUsers: "",
        maxWarehouses: "",
      });
      loadData();
    } catch (err: any) {
      toast.error(err?.message || "Failed to create SuperAdmin.");
    } finally {
      setCreating(false);
    }
  };

  const handleToggleLock = async (row: SuperAdminRow) => {
    try {
      await masterAdminService.updateStatus(row.id, { isLocked: !row.isLocked });
      toast.success(row.isLocked ? "SuperAdmin unlocked." : "SuperAdmin locked.");
      loadData();
    } catch (err: any) {
      toast.error(err?.message || "Failed to update lock status.");
    }
  };

  const handleToggleActive = async (row: SuperAdminRow) => {
    try {
      await masterAdminService.updateStatus(row.id, { isActive: !row.isActive });
      toast.success(
        row.isActive ? "SuperAdmin deactivated." : "SuperAdmin activated."
      );
      loadData();
    } catch (err: any) {
      toast.error(err?.message || "Failed to update active status.");
    }
  };

  const handleForceLogout = async (row: SuperAdminRow) => {
    try {
      await masterAdminService.forceLogout(row.id);
      toast.success(`All sessions revoked for ${row.fullName}.`);
      loadData();
    } catch (err: any) {
      toast.error(err?.message || "Failed to revoke sessions.");
    }
  };

  const handleApprove = async (row: SuperAdminRow) => {
    try {
      const res = await masterAdminService.approveSuperAdmin(row.id);
      toast.success(
        res.message || `${row.fullName} approved & email sent!`
      );
      loadData();
    } catch (err: any) {
      toast.error(err?.message || "Failed to approve SuperAdmin.");
    }
  };

  const handleReject = async (row: SuperAdminRow) => {
    try {
      await masterAdminService.rejectSuperAdmin(row.id);
      toast.success(`${row.fullName} rejected.`);
      loadData();
    } catch (err: any) {
      toast.error(err?.message || "Failed to reject SuperAdmin.");
    }
  };

  const handleImpersonate = async (row: SuperAdminRow) => {
    try {
      const res = await masterAdminService.impersonate(row.id);
      localStorage.setItem("masterAdminSupportMode", "1");
      setCurrentUserPermissions(res.user);
      if (socket.connected) socket.disconnect();
      socket.connect();
      toast.success(`Switched to ${row.fullName} (Support Mode).`);
      router.push("/dashboard");
    } catch (err: any) {
      toast.error(err?.message || "Failed to login as SuperAdmin.");
    }
  };

  const openPlanModal = (row: SuperAdminRow) => {
    setPlanModalRow(row);
    setPlanForm({
      planName: row.planName || "Free",
      planExpiresAt: row.planExpiresAt
        ? new Date(row.planExpiresAt).toISOString().slice(0, 10)
        : "",
      maxUsers:
        row.maxUsers !== null && row.maxUsers !== undefined
          ? String(row.maxUsers)
          : "",
      maxWarehouses:
        row.maxWarehouses !== null && row.maxWarehouses !== undefined
          ? String(row.maxWarehouses)
          : "",
    });
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!planModalRow) return;
    try {
      setSavingPlan(true);
      await masterAdminService.updatePlan(planModalRow.id, {
        planName: planForm.planName,
        planExpiresAt: planForm.planExpiresAt || null,
        maxUsers: planForm.maxUsers === "" ? null : Number(planForm.maxUsers),
        maxWarehouses:
          planForm.maxWarehouses === "" ? null : Number(planForm.maxWarehouses),
      });
      toast.success("Plan updated.");
      setPlanModalRow(null);
      loadData();
    } catch (err: any) {
      toast.error(err?.message || "Failed to update plan.");
    } finally {
      setSavingPlan(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pwModalRow) return;
    try {
      setSavingPw(true);
      await masterAdminService.resetPassword(pwModalRow.id, newPassword);
      toast.success("Password reset successfully.");
      setPwModalRow(null);
      setNewPassword("");
    } catch (err: any) {
      toast.error(err?.message || "Failed to reset password.");
    } finally {
      setSavingPw(false);
    }
  };

  const handleSendAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (announceTargetMode === "selected" && announceTargetIds.length === 0) {
      toast.error("Please select at least one SuperAdmin.");
      return;
    }
    try {
      setSendingAnnounce(true);
      const res = await masterAdminService.sendAnnouncement({
        ...announceForm,
        targetSuperAdminIds:
          announceTargetMode === "selected" ? announceTargetIds : [],
      });
      toast.success(res.message || "Announcement sent.");
      setAnnounceForm({ title: "", message: "", priority: "MEDIUM" });
      setAnnounceTargetIds([]);
      setAnnounceTargetMode("all");
    } catch (err: any) {
      toast.error(err?.message || "Failed to send announcement.");
    } finally {
      setSendingAnnounce(false);
    }
  };

  const kpis = overview?.kpis;

  const navItems: Array<{
    key: NavSection;
    href: string;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    {
      key: "overview",
      href: "/master-admin/overview",
      label: "Platform Overview",
      icon: <LayoutDashboard className="h-4 w-4 shrink-0" />,
    },
    {
      key: "superadmins",
      href: "/master-admin/superadmins",
      label: "SuperAdmins",
      icon: <Building2 className="h-4 w-4 shrink-0" />,
      badge: kpis?.totalSuperAdmins,
    },
    {
      key: "approvals",
      href: "/master-admin/approvals",
      label: "Approvals",
      icon: <UserCheck className="h-4 w-4 shrink-0" />,
      badge: kpis?.pendingApprovals,
    },
    {
      key: "plans",
      href: "/master-admin/plans",
      label: "Plans & Limits",
      icon: <SlidersHorizontal className="h-4 w-4 shrink-0" />,
    },
    {
      key: "announcements",
      href: "/master-admin/announcements",
      label: "Announcements",
      icon: <Megaphone className="h-4 w-4 shrink-0" />,
    },
  ];

  const sectionMeta: Record<
    NavSection,
    { title: string; subtitle: string; icon: React.ReactNode }
  > = {
    overview: {
      title: "Platform Overview",
      subtitle: "Global SaaS metrics, plan distribution, and recent workspaces.",
      icon: <LayoutDashboard className="h-6 w-6" />,
    },
    superadmins: {
      title: "SuperAdmins Directory",
      subtitle:
        "Manage all SaaS clients, inspect workspace data, lock/unlock, and enter support mode.",
      icon: <Building2 className="h-6 w-6" />,
    },
    approvals: {
      title: "Pending Approvals",
      subtitle:
        "Approve or reject newly registered SuperAdmin accounts. Approval automatically sends an email.",
      icon: <UserCheck className="h-6 w-6" />,
    },
    plans: {
      title: "Plans & Limits",
      subtitle:
        "Configure subscription plans, expiry dates, and user/warehouse limits per client.",
      icon: <SlidersHorizontal className="h-6 w-6" />,
    },
    announcements: {
      title: "Global Announcements",
      subtitle:
        "Broadcast real-time system notifications to all active SuperAdmin accounts.",
      icon: <Megaphone className="h-6 w-6" />,
    },
  };

  const SidebarContent = (
    <div className="flex h-full flex-col bg-[#080B11] text-slate-200 border-r border-white/[0.08]">
      <div className="flex h-16 items-center justify-between px-4 border-b border-white/[0.08]">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="grid h-9 w-9 place-items-center rounded-xl bg-[#E8C16D]/15 text-[#E8C16D] border border-[#E8C16D]/30 shrink-0">
            <Crown className="h-5 w-5" />
          </div>
          {!sidebarCollapsed && (
            <div className="min-w-0">
              <div className="text-sm font-black tracking-tight text-white truncate">
                NetuOrderOS
              </div>
              <div className="text-[10px] font-bold text-[#E8C16D] uppercase tracking-wider truncate">
                Master Admin
              </div>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden text-slate-400 hover:text-white p-1"
          aria-label="Close menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1.5">
        {navItems.map((item) => {
          const active = activeNav === item.key;
          return (
            <Link
              key={item.key}
              href={item.href}
              onClick={() => setMobileMenuOpen(false)}
              className={`w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-xs font-bold transition cursor-pointer ${
                active
                  ? "bg-[#E8C16D]/15 text-[#E8C16D] border border-[#E8C16D]/35 shadow-xs"
                  : "text-slate-400 hover:bg-white/[0.05] hover:text-white border border-transparent"
              }`}
              title={sidebarCollapsed ? item.label : undefined}
            >
              <span className="flex items-center gap-3 min-w-0">
                {item.icon}
                {!sidebarCollapsed && (
                  <span className="truncate">{item.label}</span>
                )}
              </span>
              {!sidebarCollapsed && item.badge !== undefined && (
                <span className="rounded-md bg-white/[0.08] px-1.5 py-0.5 text-[10px] font-bold text-slate-200 tabular-nums">
                  {item.badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-white/[0.08] p-3 space-y-2">
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-bold text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
          title={sidebarCollapsed ? "Logout" : undefined}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!sidebarCollapsed && <span>Logout</span>}
        </button>
        {!sidebarCollapsed && (
          <div className="px-2 pt-1 text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
            Developed by : Netutechno
          </div>
        )}
      </div>
    </div>
  );

  return (
    <main className="h-[100dvh] w-full overflow-hidden bg-[#F7F5F0] dark:bg-[#080B11] text-[#0A0E1A] dark:text-slate-100 font-sans flex">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 h-full transition-all duration-200 ${
          sidebarCollapsed ? "w-[72px]" : "w-[248px]"
        }`}
      >
        {SidebarContent}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-[250px] h-full">
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <section className="flex-1 min-w-0 flex flex-col h-full overflow-hidden">
        {/* Top Header */}
        <header className="shrink-0 h-16 border-b border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden h-9 w-9 grid place-items-center rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setSidebarCollapsed((v) => !v)}
              className="hidden lg:grid h-9 w-9 place-items-center rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] hover:border-[#E8C16D] cursor-pointer transition"
              aria-label="Toggle sidebar"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>

            {nowStr.date && (
              <div className="hidden md:flex items-center gap-2 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F4] dark:bg-[#080B11] px-3 py-1.5 text-xs">
                <span className="font-semibold text-slate-600 dark:text-slate-300">
                  {nowStr.date}
                </span>
                <span className="text-slate-300 dark:text-white/20">|</span>
                <span className="font-bold text-[#B88728] dark:text-[#E8C16D] tabular-nums">
                  {nowStr.time}
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={toggleTheme}
              className="h-9 w-9 grid place-items-center rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] hover:border-[#E8C16D] cursor-pointer transition"
              aria-label="Toggle theme"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <div className="flex items-center gap-2.5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] px-3 py-1.5">
              <div className="relative h-7 w-7 rounded-xl bg-[#E8C16D]/25 text-[#6A4D1D] dark:text-[#E8C16D] grid place-items-center text-[11px] font-black">
                NE
                <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#080B11]" />
              </div>
              <div className="hidden sm:block leading-tight">
                <div className="text-xs font-bold">NetuOrderOS</div>
                <div className="text-[10px] text-slate-500">
                  info@netuorderos.io
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-4 custom-scrollbar">
          {/* Section Hero Banner */}
          <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
                {sectionMeta[activeNav].icon}
              </div>
              <div className="min-w-0">
                <h2 className="text-lg sm:text-xl font-black tracking-tight truncate">
                  {sectionMeta[activeNav].title}
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  {sectionMeta[activeNav].subtitle}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={loadData}
                className="inline-flex h-10 items-center gap-2 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F4] dark:bg-[#080B11] px-4 text-xs font-bold hover:border-[#E8C16D] cursor-pointer transition"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
                />
                <span>Refresh</span>
              </button>

              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="inline-flex h-10 items-center gap-2 rounded-2xl bg-[#E8C16D] hover:bg-[#d4af5a] px-4 text-xs font-bold text-[#0A0E1A] shadow-xs cursor-pointer transition"
              >
                <PlusCircle className="h-4 w-4" />
                <span>Create SuperAdmin</span>
              </button>
            </div>
          </section>

          {/* Global KPI Cards */}
          {(activeNav === "overview" || activeNav === "superadmins") && (
            <section className="grid grid-cols-2 lg:grid-cols-5 gap-3">
              <KpiCard
                icon={<Building2 className="h-5 w-5" />}
                label="SuperAdmins"
                value={kpis?.totalSuperAdmins ?? 0}
                sub={`${kpis?.activeSuperAdmins ?? 0} active • ${kpis?.lockedSuperAdmins ?? 0} locked`}
              />
              <KpiCard
                icon={<Users className="h-5 w-5" />}
                label="Team & Live Sessions"
                value={kpis?.totalTeamUsers ?? 0}
                sub={`${kpis?.activeSessions ?? 0} live • ${kpis?.totalOperators ?? 0} operators`}
              />
              <KpiCard
                icon={<Package className="h-5 w-5" />}
                label="Catalog & Warehouses"
                value={kpis?.totalProducts ?? 0}
                sub={`${kpis?.totalVariants ?? 0} variants • ${kpis?.totalWarehouses ?? 0} WH`}
              />
              <KpiCard
                icon={<ShoppingCart className="h-5 w-5" />}
                label="Orders & VMS Scans"
                value={kpis?.totalOrders ?? 0}
                sub={`${kpis?.totalVmsScans ?? 0} VMS scans`}
              />
              <KpiCard
                icon={<ShieldCheck className="h-5 w-5" />}
                label="Invoices"
                value={
                  (kpis?.totalSalesInvoices ?? 0) +
                  (kpis?.totalPurchaseInvoices ?? 0)
                }
                sub={`${kpis?.totalSalesInvoices ?? 0} sales • ${kpis?.totalPurchaseInvoices ?? 0} purchase`}
              />
            </section>
          )}

          {/* OVERVIEW TAB */}
          {activeNav === "overview" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-5 shadow-xs space-y-3">
                <h3 className="text-sm font-black">Plan Distribution</h3>
                <div className="grid grid-cols-2 gap-3">
                  {(overview?.planBreakdown || []).map((p) => (
                    <div
                      key={p.planName}
                      className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F4] dark:bg-[#080B11] p-4"
                    >
                      <div className="text-xs font-semibold text-slate-500">
                        {p.planName}
                      </div>
                      <div className="text-2xl font-black mt-1 tabular-nums">
                        {p.count}
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-5 shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-black">Recent SuperAdmins</h3>
                  <Link
                    href="/master-admin/superadmins"
                    className="text-xs font-bold text-[#B88728] dark:text-[#E8C16D] hover:underline cursor-pointer"
                  >
                    View All →
                  </Link>
                </div>
                <div className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06]">
                  {(overview?.recentSuperAdmins || []).map((u) => (
                    <div
                      key={u.id}
                      className="py-2.5 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="h-8 w-8 rounded-xl bg-[#FFF9EC] dark:bg-[#1A160E] border border-[#E8C16D]/30 text-[#B88728] dark:text-[#E8C16D] grid place-items-center text-[11px] font-black shrink-0">
                          {getInitials(u.fullName)}
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold truncate">{u.fullName}</div>
                          <div className="text-slate-500 truncate">{u.email}</div>
                        </div>
                      </div>
                      <span className="rounded-lg bg-[#FFF9EC] dark:bg-[#1A160E] border border-[#E8C16D]/40 px-2.5 py-0.5 font-bold text-[#6A4D1D] dark:text-[#E8C16D] shrink-0">
                        {u.planName || "Free"}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {/* SUPERADMINS, APPROVALS & PLANS TABLE */}
          {(activeNav === "superadmins" ||
            activeNav === "approvals" ||
            activeNav === "plans") && (
            <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-xs overflow-hidden">
              <div className="p-4 border-b border-[#F0EAE0] dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-3">
                <div className="relative w-full sm:w-80">
                  <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search SuperAdmin, email, company..."
                    className="w-full h-10 pl-9 pr-3 text-xs rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] outline-none focus:border-[#E8C16D]"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <ThemeSelectDropdown
                    value={statusFilter}
                    onChange={(val) => {
                      setStatusFilter(val);
                      setPage(1);
                    }}
                    options={[
                      { label: "All Status", value: "" },
                      { label: "Active", value: "active" },
                      { label: "Locked", value: "locked" },
                      { label: "Inactive", value: "inactive" },
                    ]}
                    placeholder="All Status"
                    className="w-36"
                    buttonClassName="w-full justify-between h-10 px-3 text-xs rounded-xl border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11]"
                  />

                  <ThemeSelectDropdown
                    value={planFilter}
                    onChange={(val) => {
                      setPlanFilter(val);
                      setPage(1);
                    }}
                    options={[
                      { label: "All Plans", value: "" },
                      ...PLAN_OPTIONS.map((p) => ({ label: p, value: p })),
                    ]}
                    placeholder="All Plans"
                    className="w-36"
                    buttonClassName="w-full justify-between h-10 px-3 text-xs rounded-xl border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11]"
                  />
                </div>
              </div>

              <div className="overflow-x-auto custom-scrollbar">
                <table className="w-full min-w-[1080px] text-left border-collapse text-xs sm:text-[13px] tabular-nums">
                  <thead className="bg-[#FEFAEE] dark:bg-[#080B11] text-[#6A4D1D] dark:text-[#E8C16D] border-b border-[#F5E6BE] dark:border-white/[0.08]">
                    <tr>
                      <th className="px-4 py-3.5 w-12 text-center">No.</th>
                      <th className="px-4 py-3.5">SuperAdmin</th>
                      <th className="px-4 py-3.5">Company</th>
                      <th className="px-4 py-3.5">Plan & Expiry</th>
                      {activeNav === "plans" ? (
                        <>
                          <th className="px-4 py-3.5 text-center">Max Users</th>
                          <th className="px-4 py-3.5 text-center">Max Warehouses</th>
                        </>
                      ) : (
                        <>
                          <th className="px-4 py-3.5 text-center">Team</th>
                          <th className="px-4 py-3.5 text-center">Products</th>
                          <th className="px-4 py-3.5 text-center">Orders</th>
                          <th className="px-4 py-3.5 text-center">Invoices</th>
                        </>
                      )}
                      <th className="px-4 py-3.5">Status</th>
                      <th className="px-4 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06]">
                    {loading ? (
                      <tr>
                        <td colSpan={10} className="py-16 text-center text-slate-500">
                          <Loader2 className="h-5 w-5 animate-spin inline mr-2 text-[#B88728]" />
                          Loading SuperAdmins...
                        </td>
                      </tr>
                    ) : items.length === 0 ? (
                      <tr>
                        <td colSpan={10} className="py-16 text-center text-slate-500">
                          No SuperAdmins found.
                        </td>
                      </tr>
                    ) : (
                      items.map((row, idx) => (
                        <tr
                          key={row.id}
                          className="hover:bg-[#FEFAEE]/60 dark:hover:bg-white/[0.03] transition-colors"
                        >
                          <td className="px-4 py-3 text-center text-xs text-slate-500">
                            {(page - 1) * limit + idx + 1}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2.5">
                              <div className="h-8 w-8 rounded-xl bg-[#FFF9EC] dark:bg-[#1A160E] border border-[#E8C16D]/30 text-[#B88728] dark:text-[#E8C16D] grid place-items-center text-[11px] font-black shrink-0">
                                {getInitials(row.fullName)}
                              </div>
                              <div className="min-w-0">
                                <div className="font-bold truncate">
                                  {row.fullName}
                                </div>
                                <div className="text-[11px] text-slate-500 truncate">
                                  {row.email}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                            {row.company || "-"}
                          </td>
                          <td className="px-4 py-3">
                            <span className="inline-flex rounded-lg bg-[#FFF9EC] dark:bg-[#1A160E] border border-[#E8C16D]/40 px-2.5 py-0.5 text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                              {row.planName || "Free"}
                            </span>
                            {row.planExpiresAt && (
                              <div className="text-[11px] text-slate-500 mt-0.5">
                                Exp:{" "}
                                {new Date(row.planExpiresAt).toLocaleDateString()}
                              </div>
                            )}
                          </td>
                          {activeNav === "plans" ? (
                            <>
                              <td className="px-4 py-3 text-center font-semibold">
                                {row.maxUsers ?? "Unlimited"}
                              </td>
                              <td className="px-4 py-3 text-center font-semibold">
                                {row.maxWarehouses ?? "Unlimited"}
                              </td>
                            </>
                          ) : (
                            <>
                              <td className="px-4 py-3 text-center font-semibold">
                                {row.stats.teamCount}
                              </td>
                              <td className="px-4 py-3 text-center font-semibold">
                                {row.stats.productCount}
                              </td>
                              <td className="px-4 py-3 text-center font-semibold">
                                {row.stats.orderCount}
                              </td>
                              <td className="px-4 py-3 text-center font-semibold">
                                {row.stats.invoiceCount}
                              </td>
                            </>
                          )}
                          <td className="px-4 py-3">
                            {row.isLocked ? (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 dark:bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-bold text-rose-700 dark:text-rose-300">
                                <span className="h-1.5 w-1.5 rounded-full bg-current" />
                                Locked
                              </span>
                            ) : row.isActive ? (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                                <span className="h-1.5 w-1.5 rounded-full bg-current" />
                                Active
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 dark:bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-300">
                                <span className="h-1.5 w-1.5 rounded-full bg-current" />
                                Pending Approval
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {activeNav === "approvals" ? (
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleApprove(row)}
                                  className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3 text-xs font-bold text-white cursor-pointer transition"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  <span>Approve</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleReject(row)}
                                  className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-3 text-xs font-bold text-rose-700 dark:text-rose-300 hover:bg-rose-100 cursor-pointer transition"
                                >
                                  <XCircle className="h-3.5 w-3.5" />
                                  <span>Reject</span>
                                </button>
                              </div>
                            ) : (
                            <div className="inline-flex items-center gap-1.5">
                              {!row.isActive && !row.isLocked && (
                                <ActionBtn
                                  title="Approve & Send Email"
                                  onClick={() => handleApprove(row)}
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                                </ActionBtn>
                              )}
                              <ActionBtn
                                title="View All Data"
                                onClick={() => setDetailId(row.id)}
                              >
                                <Eye className="h-3.5 w-3.5" />
                              </ActionBtn>
                              <ActionBtn
                                title="Login As SuperAdmin"
                                onClick={() => handleImpersonate(row)}
                              >
                                <LogIn className="h-3.5 w-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                              </ActionBtn>
                              <ActionBtn
                                title="Edit Plan & Limits"
                                onClick={() => openPlanModal(row)}
                              >
                                <SlidersHorizontal className="h-3.5 w-3.5" />
                              </ActionBtn>
                              <ActionBtn
                                title="Reset Password"
                                onClick={() => {
                                  setPwModalRow(row);
                                  setNewPassword("");
                                }}
                              >
                                <KeyRound className="h-3.5 w-3.5" />
                              </ActionBtn>
                              <ActionBtn
                                title={row.isLocked ? "Unlock" : "Lock"}
                                onClick={() => handleToggleLock(row)}
                              >
                                {row.isLocked ? (
                                  <Unlock className="h-3.5 w-3.5 text-emerald-600" />
                                ) : (
                                  <Lock className="h-3.5 w-3.5 text-rose-600" />
                                )}
                              </ActionBtn>
                              <ActionBtn
                                title={row.isActive ? "Deactivate" : "Activate"}
                                onClick={() => handleToggleActive(row)}
                              >
                                <Power
                                  className={`h-3.5 w-3.5 ${
                                    row.isActive
                                      ? "text-amber-600"
                                      : "text-emerald-600"
                                  }`}
                                />
                              </ActionBtn>
                              <ActionBtn
                                title="Force Logout All Sessions"
                                onClick={() => handleForceLogout(row)}
                              >
                                <LogOut className="h-3.5 w-3.5 text-slate-500" />
                              </ActionBtn>
                            </div>
                            )}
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
                totalRecords={total}
                total={total}
                pageSize={limit}
                limit={limit}
                itemName="SuperAdmins"
                variant="theme"
                options={[10, 20, 50, 100]}
                className="border-t border-[#F1E8D0] bg-[#FEFAEE] dark:bg-[#080B11] dark:border-white/[0.08] px-4 sm:px-6 py-3"
                onPageChange={setPage}
                onLimitChange={(next) => {
                  setLimit(next);
                  setPage(1);
                }}
                onPageSizeChange={(next) => {
                  setLimit(next);
                  setPage(1);
                }}
              />
            </section>
          )}

          {/* ANNOUNCEMENTS TAB */}
          {activeNav === "announcements" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
              <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-6 shadow-xs space-y-4">
                <div>
                  <h3 className="text-base font-black">Compose Announcement</h3>
                  <p className="text-xs text-slate-500">
                    Delivered to all active SuperAdmins in their Header Bell & Notifications page.
                  </p>
                </div>
                <form onSubmit={handleSendAnnouncement} className="space-y-3 text-xs">
                  <div ref={announceDropdownRef} className="relative">
                    <label className="block font-bold mb-1.5">Recipients</label>
                    <button
                      type="button"
                      onClick={() => setAnnounceDropdownOpen((v) => !v)}
                      className="w-full flex items-center justify-between h-10 px-3 text-xs font-semibold rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] hover:border-[#E8C16D] cursor-pointer transition"
                    >
                      <span className="truncate">
                        {announceTargetMode === "all"
                          ? "All SuperAdmins"
                          : announceTargetIds.length === 0
                            ? "Select SuperAdmins..."
                            : announceTargetIds.length === 1
                              ? items.find((u) => u.id === announceTargetIds[0])
                                  ?.fullName || "1 SuperAdmin selected"
                              : `${announceTargetIds.length} SuperAdmins selected`}
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 text-slate-400 transition-transform ${
                          announceDropdownOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>

                    {announceDropdownOpen && (
                      <div className="absolute left-0 right-0 z-30 mt-1.5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#0F1626] shadow-xl p-2.5 space-y-2">
                        <input
                          type="text"
                          value={announceUserSearch}
                          onChange={(e) => setAnnounceUserSearch(e.target.value)}
                          placeholder="Search SuperAdmin..."
                          className="w-full h-9 px-3 text-xs rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] outline-none focus:border-[#E8C16D]"
                        />

                        <div className="max-h-56 overflow-y-auto divide-y divide-[#E7E0D2]/60 dark:divide-white/[0.06] custom-scrollbar">
                          <button
                            type="button"
                            onClick={() => {
                              setAnnounceTargetMode("all");
                              setAnnounceTargetIds([]);
                              setAnnounceDropdownOpen(false);
                            }}
                            className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-bold cursor-pointer transition ${
                              announceTargetMode === "all"
                                ? "bg-[#FFF9EC] dark:bg-[#1A160E] text-[#6A4D1D] dark:text-[#E8C16D]"
                                : "hover:bg-[#FAF8F4] dark:hover:bg-white/[0.04]"
                            }`}
                          >
                            <span>All SuperAdmins</span>
                            {announceTargetMode === "all" && (
                              <span className="text-[10px] font-black">Selected</span>
                            )}
                          </button>

                          {items
                            .filter((u) => {
                              const q = announceUserSearch.trim().toLowerCase();
                              if (!q) return true;
                              return (
                                (u.fullName || "").toLowerCase().includes(q) ||
                                (u.email || "").toLowerCase().includes(q) ||
                                (u.company || "").toLowerCase().includes(q)
                              );
                            })
                            .map((u) => {
                              const checked =
                                announceTargetMode === "selected" &&
                                announceTargetIds.includes(u.id);
                              return (
                                <label
                                  key={u.id}
                                  className="flex items-center gap-2.5 py-2 px-2 cursor-pointer hover:bg-[#FAF8F4] dark:hover:bg-white/[0.04] rounded-lg"
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => {
                                      setAnnounceTargetMode("selected");
                                      setAnnounceTargetIds((prev) =>
                                        prev.includes(u.id)
                                          ? prev.filter((id) => id !== u.id)
                                          : [...prev, u.id]
                                      );
                                    }}
                                    className="h-4 w-4 rounded border-[#D4C5A3] accent-[#B88728] cursor-pointer"
                                  />
                                  <div className="min-w-0 flex-1">
                                    <div className="font-bold truncate">
                                      {u.fullName}
                                    </div>
                                    <div className="text-[11px] text-slate-500 truncate">
                                      {u.email}
                                      {u.company ? ` • ${u.company}` : ""}
                                    </div>
                                  </div>
                                </label>
                              );
                            })}
                        </div>
                      </div>
                    )}
                  </div>

                  <InputField
                    label="Title *"
                    required
                    value={announceForm.title}
                    onChange={(v) => setAnnounceForm((p) => ({ ...p, title: v }))}
                  />
                  <div>
                    <label className="block font-bold mb-1">Priority</label>
                    <ThemeSelectDropdown
                      value={announceForm.priority}
                      onChange={(val) =>
                        setAnnounceForm((p) => ({
                          ...p,
                          priority: val as any,
                        }))
                      }
                      options={[
                        { label: "Low", value: "LOW" },
                        { label: "Medium", value: "MEDIUM" },
                        { label: "High", value: "HIGH" },
                        { label: "Urgent / Critical", value: "CRITICAL" },
                      ]}
                      placeholder="Select Priority"
                      className="w-full"
                      buttonClassName="w-full justify-between h-10 px-3 text-xs rounded-xl border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Message *</label>
                    <textarea
                      required
                      rows={5}
                      value={announceForm.message}
                      onChange={(e) =>
                        setAnnounceForm((p) => ({ ...p, message: e.target.value }))
                      }
                      placeholder="Write your update or maintenance notice..."
                      className="w-full p-3 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] outline-none focus:border-[#E8C16D]"
                    />
                  </div>
                  <div className="flex justify-end pt-2">
                    <button
                      type="submit"
                      disabled={sendingAnnounce}
                      className="h-10 px-5 rounded-2xl bg-[#E8C16D] hover:bg-[#d4af5a] text-[#0A0E1A] font-bold cursor-pointer disabled:opacity-60 transition"
                    >
                      {sendingAnnounce
                        ? "Sending..."
                        : announceTargetMode === "selected"
                          ? `Send to ${announceTargetIds.length} Selected`
                          : "Send to All SuperAdmins"}
                    </button>
                  </div>
                </form>
              </section>

              <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-6 shadow-xs space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                  <span className="flex items-center gap-2">
                    <Bell className="h-4 w-4 text-[#B88728]" />
                    <span>SuperAdmin Notification Preview</span>
                  </span>
                  <span className="text-[11px] normal-case font-semibold text-[#B88728] dark:text-[#E8C16D]">
                    {announceTargetMode === "selected"
                      ? `${announceTargetIds.length} selected`
                      : "All SuperAdmins"}
                  </span>
                </div>
                <div className="rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-black">
                      {announceForm.title || "Announcement Title"}
                    </span>
                    <span className="rounded-full bg-[#E8C16D]/30 px-2.5 py-0.5 text-[10px] font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                      {announceForm.priority}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
                    {announceForm.message ||
                      "Your announcement message preview will appear here."}
                  </p>
                </div>
              </section>
            </div>
          )}
        </div>
      </section>

      {/* SuperAdmin Full Data Drill-Down */}
      <SuperAdminDetailModal
        superAdminId={detailId}
        onClose={() => setDetailId(null)}
      />

      {/* Create SuperAdmin Modal */}
      <Modal
        open={createOpen}
        onClose={() => !creating && setCreateOpen(false)}
        size="md"
        title="Create SuperAdmin (New Tenant)"
      >
        <form onSubmit={handleCreateSuperAdmin} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <InputField
              label="Full Name *"
              required
              value={createForm.fullName}
              onChange={(v) => setCreateForm((p) => ({ ...p, fullName: v }))}
            />
            <InputField
              label="Email *"
              type="email"
              required
              value={createForm.email}
              onChange={(v) => setCreateForm((p) => ({ ...p, email: v }))}
            />
            <InputField
              label="Username"
              value={createForm.username}
              onChange={(v) => setCreateForm((p) => ({ ...p, username: v }))}
            />
            <InputField
              label="Password *"
              type="password"
              required
              value={createForm.password}
              onChange={(v) => setCreateForm((p) => ({ ...p, password: v }))}
            />
            <InputField
              label="Phone"
              value={createForm.phone}
              onChange={(v) => setCreateForm((p) => ({ ...p, phone: v }))}
            />
            <InputField
              label="Company Name"
              value={createForm.company}
              onChange={(v) => setCreateForm((p) => ({ ...p, company: v }))}
            />
            <div>
              <label className="block font-bold mb-1">Plan</label>
              <ThemeSelectDropdown
                value={createForm.planName}
                onChange={(val) =>
                  setCreateForm((p) => ({ ...p, planName: val }))
                }
                options={PLAN_OPTIONS.map((p) => ({ label: p, value: p }))}
                placeholder="Select Plan"
                className="w-full"
                buttonClassName="w-full justify-between h-10 px-3 text-xs rounded-xl border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11]"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">Plan Expiry</label>
              <DatePicker
                value={createForm.planExpiresAt}
                onChange={(_date, dateStr) =>
                  setCreateForm((p) => ({ ...p, planExpiresAt: dateStr || "" }))
                }
                placeholder="Select expiry date..."
                buttonClassName="w-full h-10 px-3 text-xs rounded-xl border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="h-10 px-4 rounded-xl border border-[#E7E0D2] font-bold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating}
              className="h-10 px-5 rounded-xl bg-[#E8C16D] text-[#0A0E1A] font-bold cursor-pointer disabled:opacity-60"
            >
              {creating ? "Creating..." : "Create"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Plan Modal */}
      <Modal
        open={Boolean(planModalRow)}
        onClose={() => !savingPlan && setPlanModalRow(null)}
        size="sm"
        title={`Plan & Limits — ${planModalRow?.fullName || ""}`}
      >
        <form onSubmit={handleSavePlan} className="space-y-3 text-xs">
          <div>
            <label className="block font-bold mb-1">Plan</label>
            <ThemeSelectDropdown
              value={planForm.planName}
              onChange={(val) =>
                setPlanForm((p) => ({ ...p, planName: val }))
              }
              options={PLAN_OPTIONS.map((p) => ({ label: p, value: p }))}
              placeholder="Select Plan"
              className="w-full"
              buttonClassName="w-full justify-between h-10 px-3 text-xs rounded-xl border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11]"
            />
          </div>
          <div>
            <label className="block font-bold mb-1">Plan Expiry Date</label>
            <DatePicker
              value={planForm.planExpiresAt}
              onChange={(_date, dateStr) =>
                setPlanForm((p) => ({ ...p, planExpiresAt: dateStr || "" }))
              }
              placeholder="Select expiry date..."
              buttonClassName="w-full h-10 px-3 text-xs rounded-xl border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11]"
            />
          </div>
          <InputField
            label="Max Users (blank = unlimited)"
            type="number"
            value={planForm.maxUsers}
            onChange={(v) => setPlanForm((p) => ({ ...p, maxUsers: v }))}
          />
          <InputField
            label="Max Warehouses (blank = unlimited)"
            type="number"
            value={planForm.maxWarehouses}
            onChange={(v) => setPlanForm((p) => ({ ...p, maxWarehouses: v }))}
          />
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPlanModalRow(null)}
              className="h-10 px-4 rounded-xl border border-[#E7E0D2] font-bold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingPlan}
              className="h-10 px-5 rounded-xl bg-[#E8C16D] text-[#0A0E1A] font-bold cursor-pointer disabled:opacity-60"
            >
              {savingPlan ? "Saving..." : "Save Plan"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Reset Password Modal */}
      <Modal
        open={Boolean(pwModalRow)}
        onClose={() => !savingPw && setPwModalRow(null)}
        size="sm"
        title={`Reset Password — ${pwModalRow?.fullName || ""}`}
      >
        <form onSubmit={handleResetPassword} className="space-y-3 text-xs">
          <InputField
            label="New Password *"
            type="password"
            required
            value={newPassword}
            onChange={setNewPassword}
          />
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPwModalRow(null)}
              className="h-10 px-4 rounded-xl border border-[#E7E0D2] font-bold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingPw}
              className="h-10 px-5 rounded-xl bg-[#E8C16D] text-[#0A0E1A] font-bold cursor-pointer disabled:opacity-60"
            >
              {savingPw ? "Resetting..." : "Reset Password"}
            </button>
          </div>
        </form>
      </Modal>
    </main>
  );
}

function KpiCard({
  icon,
  label,
  value,
  sub,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  sub: string;
}) {
  return (
    <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 shadow-xs flex items-center gap-3">
      <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] shrink-0">
        {icon}
      </div>
      <div className="min-w-0">
        <div className="text-[11px] font-semibold text-slate-500 truncate">{label}</div>
        <div className="text-lg font-black tabular-nums">{value}</div>
        <div className="text-[11px] text-slate-400 truncate">{sub}</div>
      </div>
    </div>
  );
}

function ActionBtn({
  title,
  onClick,
  children,
}: {
  title: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      onClick={onClick}
      className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] hover:border-[#E8C16D] cursor-pointer transition"
    >
      {children}
    </button>
  );
}

function InputField({
  label,
  type = "text",
  required = false,
  value,
  onChange,
}: {
  label: string;
  type?: string;
  required?: boolean;
  value: string;
  onChange: (val: string) => void;
}) {
  return (
    <div>
      <label className="block font-bold mb-1">{label}</label>
      <input
        type={type}
        required={required}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full h-10 px-3 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] outline-none focus:border-[#E8C16D]"
      />
    </div>
  );
}
