"use client";

import { useEffect } from "react";
import { toast } from "sonner";
import { usePathname } from "next/navigation";

import { handleAuthFailure, isPublicRoute, logout } from "@/utils/auth";
import { authService } from "@/services/auth/auth.service";
import { setCurrentUserPermissions } from "@/utils/pagePermissions";

export default function AccountLockChecker() {
  const pathname = usePathname();

  useEffect(() => {
    const checkAccountServer = async () => {
      if (typeof window === "undefined") return;
      if (typeof navigator !== "undefined" && !navigator.onLine) return;
      if (isPublicRoute(window.location.pathname)) return;

      try {
        const response = await authService.getMe("");
        if (response?.data) {
          setCurrentUserPermissions(response.data);
        }
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Something went wrong";
        const lowerMsg = message.toLowerCase();

        if (lowerMsg.includes("locked") || lowerMsg.includes("account is inactive")) {
          toast.error(message);
          setTimeout(() => {
            logout();
          }, 1000);
        } else if (
          lowerMsg.includes("401") ||
          lowerMsg.includes("unauthorized") ||
          lowerMsg.includes("jwt") ||
          lowerMsg.includes("token") ||
          lowerMsg.includes("session expired")
        ) {
          handleAuthFailure();
        }
      }
    };

    // Periodic server-side check (every 30s)
    const serverInterval = setInterval(checkAccountServer, 30 * 1000);

    // Immediate check on tab focus or visibility change
    const handleFocus = () => {
      checkAccountServer();
    };

    window.addEventListener("focus", handleFocus);
    window.addEventListener("online", handleFocus);
    document.addEventListener("visibilitychange", handleFocus);

    return () => {
      clearInterval(serverInterval);
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener("online", handleFocus);
      document.removeEventListener("visibilitychange", handleFocus);
    };
  }, [pathname]);

  return null;
}
