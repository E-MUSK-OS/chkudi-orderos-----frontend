import axios from "axios";

import { API_BASE_URL } from "@/lib/config";
import { verifyClientActionPermission } from "./api";
import { handleAuthFailure, refreshAuthSession, requestStepUpAuth } from "@/utils/auth";

const axiosInstance = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    "Bypass-Tunnel-Reminder": "true",
    "ngrok-skip-browser-warning": "true",
  },
});

axiosInstance.interceptors.request.use((config) => {
  const method = (config.method || "get").toUpperCase();
  const url = config.url || "";
  if (!verifyClientActionPermission(url, method)) {
    return Promise.reject(
      new Error(`Access denied. You do not have '${method}' permission for this module.`)
    );
  }

  return config;
});

axiosInstance.interceptors.response.use(
  (response) => {
    // If a request succeeds, the backend is up
    import("@/store/useConnectionStore").then(({ useConnectionStore }) => {
      if (useConnectionStore.getState().isBackendDown) {
        useConnectionStore.getState().setBackendDown(false);
      }
    });
    return response;
  },
  async (error) => {
    // Switching reports or unmounting a view can cancel a healthy request.
    if (axios.isCancel(error)) return Promise.reject(error);

    const originalRequest = error.config as (typeof error.config & { _retry?: boolean }) | undefined;
    const url = originalRequest?.url || "";
    const isAuthAttempt =
      url.includes("/auth/login") ||
      url.includes("/auth/verify-login-otp") ||
      url.includes("/auth/remember-login") ||
      url.includes("/auth/step-up") ||
      url.includes("/auth/refresh-token");

    if (error.response?.status === 401 && !isAuthAttempt) {
      if (originalRequest && !originalRequest._retry) {
        originalRequest._retry = true;
        const freshToken = await refreshAuthSession();
        if (freshToken) {
          return axiosInstance(originalRequest);
        }
      } else {
        handleAuthFailure();
      }
    }

    if (
      error.response?.status === 403 &&
      error.response?.data?.code === "STEP_UP_REQUIRED" &&
      originalRequest &&
      !originalRequest._retry
    ) {
      originalRequest._retry = true;
      const freshToken = await requestStepUpAuth();
      if (freshToken) {
        return axiosInstance(originalRequest);
      }
    }

    if (
      !error.response || // Network Error / Timeout
      error.response.status >= 500 // 5xx Server Error
    ) {
      import("@/store/useConnectionStore").then(({ useConnectionStore }) => {
        useConnectionStore.getState().setBackendDown(true);
      });
    }
    return Promise.reject(error);
  }
);

export default axiosInstance;
