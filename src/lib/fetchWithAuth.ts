import { verifyClientActionPermission } from "@/services/api";
import {
  refreshAuthSession,
  requestStepUpAuth,
} from "@/utils/auth";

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

  const makeRequest = () =>
    fetch(url, {
      ...options,
      credentials: options.credentials ?? "include",
      headers: {
        ...(isFormData ? {} : { "Content-Type": "application/json" }),
        "ngrok-skip-browser-warning": "true",
        ...(options.headers || {}),
      },
    });

  const response = await makeRequest();

  if (response.status === 401 && !isRetry) {
    const freshToken = await refreshAuthSession();
    if (freshToken) {
      return fetchWithAuth(url, options, true);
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
