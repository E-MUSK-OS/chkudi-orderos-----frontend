import { verifyClientActionPermission } from "@/services/api";
import {
  ensureCsrfToken,
  refreshAuthSession,
  requestStepUpAuth,
  wasLastRefreshNetworkError,
} from "@/utils/auth";

const CSRF_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export const fetchWithAuth = async (
  url: string,
  options: RequestInit = {},
  isRetry = false
): Promise<Response> => {
  const method = (options.method || "GET").toUpperCase();
  if (!verifyClientActionPermission(url, method)) {
    throw new Error(`Access denied. You do not have '${method}' permission for this module.`);
  }

  const isFormData =
    typeof FormData !== "undefined" && options.body instanceof FormData;

  const extraHeaders: Record<string, string> = {};
  if (CSRF_METHODS.has(method)) {
    const csrfToken = await ensureCsrfToken();
    if (csrfToken) {
      extraHeaders["X-CSRF-Token"] = csrfToken;
    }
  }

  const makeRequest = () =>
    fetch(url, {
      ...options,
      credentials: options.credentials ?? "include",
      headers: {
        ...(isFormData ? {} : { "Content-Type": "application/json" }),
        "ngrok-skip-browser-warning": "true",
        ...extraHeaders,
        ...(options.headers || {}),
      },
    });

  const response = await makeRequest();

  if (response.status === 401 && !isRetry) {
    const freshToken = await refreshAuthSession();
    if (freshToken) {
      return fetchWithAuth(url, options, true);
    }
    if (wasLastRefreshNetworkError()) {
      throw new Error("Network error. You appear to be offline.");
    }
    throw new Error("Session expired. Please log in again.");
  }

  if (response.status === 403 && !isRetry) {
    const cloned = response.clone();
    const errJson = await cloned.json().catch(() => null);
    if (errJson?.code === "STEP_UP_REQUIRED") {
      const freshToken = await requestStepUpAuth();
      if (freshToken) {
        return fetchWithAuth(url, options, true);
      }
    }
  }

  return response;
};
