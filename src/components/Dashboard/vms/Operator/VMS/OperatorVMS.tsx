"use client";

import { useEffect, useState } from "react";

import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";

import OperatorContent from "./OperatorContent";
import OperatorLoginForm from "../auth/components/OperatorLoginForm";
import { Account } from "@/components/Dashboard/vms/Admin/Account/types/account";
import { operatorLogout } from "@/services/operatorAuth.service";
import { toast } from "sonner";
import Swal from "sweetalert2";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useVMSStore } from "./store/vmsStore";

const OperatorVMS = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const pathname = usePathname();

  // Reactive state for whether Flipkart account is locked on login
  const [isFlipkartLocked, setIsFlipkartLocked] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    const searchStr = window.location.search || "";
    const params = new URLSearchParams(searchStr);
    const fromSearch =
      /(flip|filp)[kc]art/i.test(params.get("source") || "") ||
      params.get("from") === "order_process";
    const fromSession =
      /(flip|filp)[kc]art/i.test(sessionStorage.getItem("vms_source") || "") ||
      sessionStorage.getItem("vms_from_order_process") === "true";
    const fromLocal =
      /(flip|filp)[kc]art/i.test(localStorage.getItem("vms_source") || "") ||
      localStorage.getItem("vms_from_order_process") === "true";
    return Boolean(fromSearch || fromSession || fromLocal);
  });

  // Keep lock state synchronized if searchParams specifically indicates Flipkart from order process
  useEffect(() => {
    const fromSearch =
      /(flip|filp)[kc]art/i.test(searchParams?.get("source") || "") ||
      searchParams?.get("from") === "order_process";
    if (fromSearch) {
      setIsFlipkartLocked(true);
    }
  }, [searchParams]);

  // On mount: detect new tab vs refresh using sessionStorage "tab marker"
  useEffect(() => {
    const isExistingTab = sessionStorage.getItem("operatorTabActive");

    if (!isExistingTab) {
      // New tab opened — wipe operator session from localStorage and notify backend
      const token = localStorage.getItem("operatorAccessToken");
      if (token) {
        void operatorLogout(token).catch(() => {});
      }
      localStorage.removeItem("operatorAccessToken");
      localStorage.removeItem("operator");
      localStorage.removeItem("selectedAccount");
      setIsAuthenticated(false);
    } else {
      // Same tab (refresh) — check if token still exists
      const token = localStorage.getItem("operatorAccessToken");
      setIsAuthenticated(!!token);
    }
  }, []);

  const hasActiveUploads = () =>
    useVMSStore
      .getState()
      .uploadQueue.some(
        (item) => item.status === "pending" || item.status === "uploading",
      );

  // Warn before closing/reloading tab while uploads are pending or in progress
  useEffect(() => {
    if (!isAuthenticated) return;

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasActiveUploads()) {
        e.preventDefault();
        e.returnValue = "";
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isAuthenticated]);

  const handleLogout = async () => {
    if (hasActiveUploads()) {
      const isDark =
        typeof document !== "undefined" &&
        document.documentElement.classList.contains("dark");

      await Swal.fire({
        html: `
          <div class="flex flex-col items-center text-center">
            <div class="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 border border-amber-200/80 shadow-xs dark:bg-[#E8C16D]/10 dark:text-[#E8C16D] dark:border-[#E8C16D]/25 dark:shadow-[0_0_20px_rgba(232,193,109,0.18)]">
              <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/>
                <line x1="12" y1="9" x2="12" y2="13"/>
                <line x1="12" y1="17" x2="12.01" y2="17"/>
              </svg>
            </div>

            <h2 class="text-xl sm:text-2xl font-bold tracking-tight text-[#0A0E1A] dark:text-white">
              Uploads in Progress
            </h2>

            <p class="mt-2.5 text-xs sm:text-sm leading-6 text-slate-500 dark:text-slate-400 max-w-sm">
              Please wait for all video uploads to complete before logging out.
            </p>
          </div>
        `,
        confirmButtonText: "OK",
        buttonsStyling: false,
        background: isDark ? "#0F1626" : "#ffffff",
        color: isDark ? "#ffffff" : "#0A0E1A",
        customClass: {
          popup:
            "!rounded-3xl !border !border-[#E7E0D2] !bg-white !p-6 sm:!p-8 !shadow-2xl dark:!border-white/[0.1] dark:!bg-[#0F1626] !max-w-md !w-full",
          htmlContainer: "!m-0 !p-0 !overflow-visible",
          actions:
            "!flex !items-center !justify-end !gap-3 !w-full !mt-6 !pt-4 !border-t !border-[#E7E0D2] dark:!border-white/[0.08]",
          confirmButton:
            "h-11 px-6 rounded-2xl bg-[#0A0E1A] text-[#E8C16D] font-semibold text-sm shadow-sm hover:bg-[#161e33] active:scale-[0.98] transition-all dark:bg-[#E8C16D] dark:text-[#0A0E1A] dark:hover:bg-[#f0cf85] cursor-pointer",
        },
      });
      return;
    }

    // 1. Capture the operator access token BEFORE wiping storage so we can notify backend
    const token =
      typeof window !== "undefined"
        ? localStorage.getItem("operatorAccessToken")
        : null;

    // 2. Instantly release Flipkart lock in real time so login screen unlocks immediately
    setIsFlipkartLocked(false);

    // 3. Clear all credentials & order-process routing flags from storage
    localStorage.removeItem("operatorAccessToken");
    localStorage.removeItem("operator");
    localStorage.removeItem("selectedAccount");
    localStorage.removeItem("vms_source");
    localStorage.removeItem("vms_from_order_process");
    sessionStorage.removeItem("operatorTabActive");
    sessionStorage.removeItem("vms_source");
    sessionStorage.removeItem("vms_from_order_process");

    // 4. Immediately strip query parameters (?source=flipkart&from=order_process) from URL bar
    if (typeof window !== "undefined") {
      const cleanPath = window.location.pathname;
      window.history.replaceState(null, "", cleanPath);
    }

    // 5. Update Next.js router
    router.replace(pathname || "/vms/operator/vms");

    // 6. Instantly transition UI to unauthenticated (login form)
    setIsAuthenticated(false);

    // 7. Notify backend of logout with the captured token to clear sessionId & lastSeen in DB!
    if (token) {
      try {
        const response = await operatorLogout(token);
        if (response?.message) {
          toast.success(response.message);
        }
      } catch (error) {
        console.error("Backend logout error:", error);
      }
    }
  };

  // Route change cleanup: if operator navigates away from VMS, auto-logout
  useEffect(() => {
    if (
      isAuthenticated &&
      pathname !== "/dashboard/vms/operator/vms" &&
      pathname !== "/vms/operator/vms"
    ) {
      void handleLogout();
    }
  }, [pathname, isAuthenticated]);

  // Unmount cleanup: if operator leaves page without explicit logout, release session
  useEffect(() => {
    return () => {
      const token = localStorage.getItem("operatorAccessToken");
      if (token) {
        void operatorLogout(token).catch(() => {});
        localStorage.removeItem("operatorAccessToken");
        localStorage.removeItem("operator");
        localStorage.removeItem("selectedAccount");
        sessionStorage.removeItem("operatorTabActive");
      }
    };
  }, []);

  return (
    <DashboardLayout title="Operator VMS">
      {isAuthenticated === null ? (
        <div className="flex h-96 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#E8C16D] border-t-transparent" />
        </div>
      ) : !isAuthenticated ? (
        <div className="flex min-h-[70vh] items-center justify-center py-6 sm:py-10">
          <div className="w-full max-w-md overflow-hidden rounded-2xl sm:rounded-3xl border border-[#E7E0D2] bg-white shadow-xl dark:border-white/[0.08] dark:bg-[#0F1626]">
            <div className="border-b border-[#EFE5D5] bg-gradient-to-b from-[#FDE8B5]/60 via-[#FFF4DD]/40 to-white px-5 sm:px-6 py-4 sm:py-5 text-center dark:border-white/[0.08] dark:bg-none dark:bg-[#080B11]">
              <h2 className="text-lg sm:text-xl md:text-2xl font-bold text-[#111827] dark:text-[#E8C16D]">
                Operator Login
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-300">
                Login to start barcode scanning and video recording.
              </p>
            </div>
            <div className="p-5 sm:p-7">
              <OperatorLoginForm
                isFlipkartSource={isFlipkartLocked}
                onSuccess={(account: Account) => {
                  localStorage.setItem("selectedAccount", JSON.stringify(account));
                  sessionStorage.setItem("operatorTabActive", "true");
                  setIsAuthenticated(true);
                }}
              />
            </div>
          </div>
        </div>
      ) : (
        <OperatorContent onLogout={handleLogout} />
      )}
    </DashboardLayout>
  );
};

export default OperatorVMS;
