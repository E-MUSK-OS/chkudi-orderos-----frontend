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
      if (isPublicRoute(window.location.pathname)) return;

      try {
        const response = await authService.getMe("");
        if (response?.data) {
          setCurrentUserPermissions(response.data);
        }
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Something went wrong";

        if (message === "Your account has been locked by administrator.") {
          toast.error(message);
          setTimeout(() => {
            logout();
          }, 1000);
        } else if (
          message.includes("401") ||
          message.includes("Unauthorized") ||
          message.includes("jwt") ||
          message.includes("token") ||
          message.includes("Session expired")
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
    document.addEventListener("visibilitychange", handleFocus);

    return () => {
      clearInterval(serverInterval);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleFocus);
    };
  }, [pathname]);

  return null;
}
