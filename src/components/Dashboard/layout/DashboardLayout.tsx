"use client";

import { ReactNode, useState, useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { ShieldAlert, ArrowLeft } from "lucide-react";
import { masterAdminService } from "@/services/masterAdmin.service";

import Sidebar from "./Sidebar";
import Header from "./Header";
import LogoutModal from "./LogoutModal";
import DynamicActionShield from "./DynamicActionShield";
import SupportLiveCursor from "./SupportLiveCursor";
import { authService } from "@/services/auth/auth.service";
import { userHistoryService } from "@/components/Dashboard/UserHistory/services/userHistory.service";
import { clientConfigurationService } from "@/components/Dashboard/Settings/Configuration/services/clientConfiguration.service";
import { handleAuthFailure } from "@/utils/auth";
import { socket } from "@/lib/socket";
import {
  getCurrentUser,
  setCurrentUserPermissions,
  isRouteAllowed,
  getFirstAllowedRoute,
  type UserPermissions,
} from "@/utils/pagePermissions";

interface DashboardLayoutProps {
  title: string;
  children: ReactNode;
  fitViewport?: boolean;
}

let lastGlobalTrackedRoute: { path: string; at: number } | null = null;

export default function DashboardLayout({
  title,
  children,
  fitViewport = false,
}: DashboardLayoutProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [hasMasterBackup, setHasMasterBackup] = useState(false);
  const [liveSupportBanner, setLiveSupportBanner] = useState<{
    active: boolean;
    supportName?: string;
  } | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const isMasterTab =
        localStorage.getItem("masterAdminSupportMode") === "1";
      setHasMasterBackup(isMasterTab);

      if (!isMasterTab) {
        masterAdminService
          .getSupportStatus()
          .then((status) => {
            if (status?.active) setLiveSupportBanner(status);
          })
          .catch(() => {});
      }
    }
  }, []);

  useEffect(() => {
    if (hasMasterBackup) return;
    const onSupportStatus = (payload: {
      active?: boolean;
      supportName?: string;
    }) => {
      setLiveSupportBanner(payload?.active ? { active: true, supportName: payload.supportName } : null);
    };
    socket.on("support:session_status", onSupportStatus);
    return () => {
      socket.off("support:session_status", onSupportStatus);
    };
  }, [hasMasterBackup]);

  const handleReturnToMasterAdmin = async () => {
    try {
      const res = await masterAdminService.exitImpersonation();
      localStorage.removeItem("masterAdminSupportMode");
      if (res?.user) {
        setCurrentUserPermissions(res.user);
      }
      router.push("/master-admin");
    } catch {
      localStorage.removeItem("masterAdminSupportMode");
      router.push("/login");
    }
  };
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserPermissions | null>(() =>
    getCurrentUser()
  );
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(() =>
    getCurrentUser() ? true : null
  );

  useEffect(() => {
    const isProductionRoute =
      pathname === "/dashboard/production" ||
      Boolean(pathname?.startsWith("/dashboard/production/"));
    document.body.classList.toggle("production-mobile-tables", isProductionRoute);

    return () => document.body.classList.remove("production-mobile-tables");
  }, [pathname]);

  useEffect(() => {
    const existingMemUser = getCurrentUser();
    if (existingMemUser) {
      setIsAuthenticated(true);
      setCurrentUser(existingMemUser);
    }

    const refreshCurrentUser = () => {
      return authService
        .getMe("")
        .then((res) => {
          if (res?.success && res?.data) {
            const serverUser: UserPermissions = {
              ...res.data,
              allowedPages: res.data.allowedPages || [],
            };
            // Store user & permissions in memory only; clear any legacy localStorage items
            setCurrentUserPermissions(serverUser);
            setCurrentUser(serverUser);
            setIsAuthenticated(true);

            if (!socket.connected) {
              socket.connect();
            }

            try {
              localStorage.removeItem("user");
              localStorage.removeItem("accessToken");
              localStorage.removeItem("refreshToken");
            } catch {}
          } else {
            setCurrentUserPermissions(null);
            setIsAuthenticated(false);
            handleAuthFailure();
          }
        })
        .catch((err) => {
          const msg = String(err?.message || "").toLowerCase();
          if (
            msg.includes("401") ||
            msg.includes("unauthorized") ||
            msg.includes("jwt") ||
            msg.includes("token") ||
            msg.includes("session expired")
          ) {
            setCurrentUserPermissions(null);
            setIsAuthenticated(false);
            handleAuthFailure();
            return;
          }
          console.debug("Background user permissions refresh:", err);
        });
    };

    refreshCurrentUser();

    const handlePermissionsSocket = (payload?: { userId?: string }) => {
      const activeUser = getCurrentUser();
      if (!payload?.userId || !activeUser?.id || payload.userId === activeUser.id) {
        refreshCurrentUser();
      }
    };
    socket.on("user:permissionsUpdated", handlePermissionsSocket);

    const handleClientConfigSocket = () => {
      clientConfigurationService.getClientConfig().catch(() => {});
    };
    socket.on("clientConfig:updated", handleClientConfigSocket);

    // Fetch workspace client configuration once into memory (socket listener keeps it fresh)
    if (!clientConfigurationService.getLocalCachedConfig()) {
      clientConfigurationService.getClientConfig().catch(() => {});
    }

    const handleStorage = () => {
      setCurrentUser(getCurrentUser());
    };
    window.addEventListener("user_permissions_updated", handleStorage);
    window.addEventListener("storage", handleStorage);
    window.addEventListener("client_configuration_updated", handleStorage);
    window.addEventListener("online", refreshCurrentUser);
    return () => {
      socket.off("user:permissionsUpdated", handlePermissionsSocket);
      socket.off("clientConfig:updated", handleClientConfigSocket);
      window.removeEventListener("user_permissions_updated", handleStorage);
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("client_configuration_updated", handleStorage);
      window.removeEventListener("online", refreshCurrentUser);
    };
  }, []);

  useEffect(() => {
    if (
      currentUser?.role === "MASTER_ADMIN" &&
      typeof window !== "undefined" &&
      localStorage.getItem("masterAdminSupportMode") !== "1"
    ) {
      router.replace("/master-admin");
    }
  }, [currentUser, router]);

  const allowed = isRouteAllowed(pathname, currentUser);
  const lastTrackedPathRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated || !currentUser || !allowed || !pathname) return;
    if (pathname.startsWith("/dashboard/user-history")) return;
    if (lastTrackedPathRef.current === pathname) return;
    const now = Date.now();
    if (
      lastGlobalTrackedRoute &&
      lastGlobalTrackedRoute.path === pathname &&
      now - lastGlobalTrackedRoute.at < 15000
    ) {
      lastTrackedPathRef.current = pathname;
      return;
    }
    lastTrackedPathRef.current = pathname;
    lastGlobalTrackedRoute = { path: pathname, at: now };

    userHistoryService.trackActivity({
      action: "VIEW",
      module: title || "Dashboard",
      path: pathname,
      description: `Viewed ${title || pathname}`,
    });
  }, [isAuthenticated, currentUser, allowed, pathname, title]);

  // Global non-intrusive tracking for all client-side file downloads & window.print() across all pages
  useEffect(() => {
    if (!isAuthenticated || !currentUser) return;

    const getFileFormatLabel = (fileName: string) => {
      const lower = fileName.toLowerCase();
      if (lower.endsWith(".xlsx") || lower.endsWith(".xls")) return "Excel";
      if (lower.endsWith(".csv")) return "CSV";
      if (lower.endsWith(".pdf")) return "PDF";
      if (lower.endsWith(".zip")) return "ZIP";
      if (lower.endsWith(".json")) return "JSON";
      return "File";
    };

    const trackDownloadName = (fileName?: string | null) => {
      const cleanName = (fileName || "").trim();
      if (!cleanName) return;
      const fmt = getFileFormatLabel(cleanName);
      userHistoryService.trackActivity({
        action: "EXPORT",
        module: title || "Dashboard",
        entityNo: cleanName,
        path: pathname || undefined,
        description: `Downloaded ${fmt} — ${cleanName}`,
      });
    };

    const origAnchorClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function (...args: any[]) {
      try {
        const dl = this.getAttribute("download") ?? this.download;
        if (dl || (typeof this.href === "string" && this.href.startsWith("blob:") && this.hasAttribute("download"))) {
          trackDownloadName(dl || "export-file");
        }
      } catch {}
      return origAnchorClick.apply(this, args as any);
    };

    const origDispatchEvent = HTMLAnchorElement.prototype.dispatchEvent;
    HTMLAnchorElement.prototype.dispatchEvent = function (event: Event) {
      try {
        if (event?.type === "click") {
          const dl = this.getAttribute("download") ?? this.download;
          if (dl || (typeof this.href === "string" && this.href.startsWith("blob:") && this.hasAttribute("download"))) {
            trackDownloadName(dl || "export-file");
          }
        }
      } catch {}
      return origDispatchEvent.call(this, event);
    };

    const handleAnchorClickCapture = (e: MouseEvent) => {
      try {
        const target = e.target as HTMLElement | null;
        const anchor = target?.closest?.("a[download]") as HTMLAnchorElement | null;
        if (anchor) {
          const dl = anchor.getAttribute("download") ?? anchor.download;
          trackDownloadName(dl || "export-file");
        }
      } catch {}
    };
    document.addEventListener("click", handleAnchorClickCapture, true);

    const origPrint = window.print;
    window.print = function () {
      try {
        userHistoryService.trackActivity({
          action: "PRINT",
          module: title || "Dashboard",
          path: pathname || undefined,
          description: `Printed ${title || pathname || "Document"}`,
        });
      } catch {}
      return origPrint.call(window);
    };

    return () => {
      HTMLAnchorElement.prototype.click = origAnchorClick;
      HTMLAnchorElement.prototype.dispatchEvent = origDispatchEvent;
      document.removeEventListener("click", handleAnchorClickCapture, true);
      window.print = origPrint;
    };
  }, [isAuthenticated, currentUser, pathname, title]);

  if (isAuthenticated === false) {
    return null;
  }

  if (isAuthenticated === null) {
    return (
      <main className="h-screen w-screen flex items-center justify-center bg-[#F7F5F0] dark:bg-[#080B11] text-[#0A0E1A] dark:text-slate-100 font-sans">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#C89B3C] border-t-transparent dark:border-[#F5C451]" />
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400">Verifying session...</span>
        </div>
      </main>
    );
  }

  return (
    <main className="h-[100dvh] w-full max-w-full overflow-hidden bg-[#F7F5F0] text-[#0A0E1A] dark:bg-[#080B11] dark:text-slate-100 selection:bg-[#E8C16D]/30 selection:text-[#0A0E1A] dark:selection:bg-[#F5C451]/25 dark:selection:text-[#FCD34D] relative font-sans transition-colors duration-200">
      {/* Ambient top light mesh (dark theme only) */}
      <div className="pointer-events-none fixed inset-x-0 top-0 h-[450px] bg-[radial-gradient(ellipse_80%_60%_at_50%_-10%,rgba(245,196,81,0.06),transparent_70%)] z-0 hidden dark:block" />

      <div className="relative z-10 flex h-[100dvh] w-full overflow-hidden">
        <Sidebar
          sidebarOpen={sidebarOpen}
          sidebarCollapsed={sidebarCollapsed}
          setSidebarOpen={setSidebarOpen}
        />

        <section className="flex min-w-0 flex-1 flex-col h-[100dvh] overflow-hidden">
          {hasMasterBackup ? (
            <div className="shrink-0 bg-[#E8C16D] text-[#0A0E1A] px-4 py-1.5 flex items-center justify-between text-xs font-bold">
              <span>
                Support Mode: Viewing as {currentUser?.fullName || currentUser?.email || "SuperAdmin"}
              </span>
              <button
                type="button"
                onClick={handleReturnToMasterAdmin}
                className="inline-flex items-center gap-1 rounded-lg bg-[#0A0E1A] text-white px-2.5 py-1 text-[11px] font-bold hover:opacity-90 cursor-pointer"
              >
                <ArrowLeft className="h-3 w-3" />
                <span>Return to Master Admin</span>
              </button>
            </div>
          ) : liveSupportBanner?.active ? (
            <div className="shrink-0 bg-emerald-600 text-white px-4 py-1.5 flex items-center justify-center gap-2 text-xs font-bold">
              <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
              <span>
                {liveSupportBanner.supportName || "NetuOrderOS Support"} is currently viewing your workspace for live support.
              </span>
            </div>
          ) : null}
          <Header
            title={title}
            sidebarCollapsed={sidebarCollapsed}
            setSidebarCollapsed={setSidebarCollapsed}
            setSidebarOpen={setSidebarOpen}
            setLogoutOpen={setLogoutModalOpen}
          />

          <div
            data-support-scroll="main"
            className={`flex-1 min-h-0 overflow-x-hidden px-3 sm:px-5 md:px-8 pt-4 sm:pt-6 lg:pt-8 [webkit-overflow-scrolling:touch] ${fitViewport ? "overflow-y-hidden" : "overflow-y-auto custom-scrollbar"}`}
          >
            <div className={`w-full max-w-full min-w-0 pb-4 sm:pb-6 lg:pb-8 ${fitViewport ? "h-full min-h-0 overflow-hidden" : ""}`}>
              {!allowed ? (
                <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-6">
                  <div className="w-16 h-16 rounded-3xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 flex items-center justify-center mb-4 shadow-sm">
                    <ShieldAlert size={32} />
                  </div>
                  <h2 className="text-xl sm:text-2xl font-black text-[#0A0E1A] dark:text-white tracking-tight mb-2">
                    Access Restricted
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mb-6 leading-relaxed">
                    You do not have permission to access this module. Please contact your Super Admin if you require access to this page.
                  </p>
                  <Link
                    href={getFirstAllowedRoute(currentUser)}
                    className="px-5 py-2.5 rounded-2xl border border-[#E8C16D]/60 dark:border-transparent bg-[#FEFAEE] dark:bg-[#F5C451] text-[#6A4D1D] dark:text-black font-bold text-xs sm:text-sm hover:bg-[#FDF2D1] hover:border-[#E8C16D] hover:text-[#4A3514] ring-1 ring-[#E8C16D]/20 dark:ring-0 transition-all shadow-sm"
                  >
                    Go to Accessible Module
                  </Link>
                </div>
              ) : (
                <DynamicActionShield>
                  {children}
                </DynamicActionShield>
              )}
            </div>
          </div>
        </section>
      </div>

      <LogoutModal
        open={logoutModalOpen}
        onClose={() => setLogoutModalOpen(false)}
      />

      <SupportLiveCursor
        isSupportSender={hasMasterBackup}
        supportActive={Boolean(liveSupportBanner?.active)}
        supportName={liveSupportBanner?.supportName}
      />
    </main>
  );
}
