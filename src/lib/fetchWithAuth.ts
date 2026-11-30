import { authService } from "@/services/auth/auth.service";
import { verifyClientActionPermission } from "@/services/api";
import {
  handleAuthFailure,
  requestStepUpAuth,
  setToken,
  tryRememberMeRestore,
} from "@/utils/auth";

export const fetchWithAuth = async (
  url: string,
  options: RequestInit = {}
): Promise<Response> => {
  const method = (options.method || "GET").toUpperCase();
  if (!verifyClientActionPermission(url, method)) {
    throw new Error(`Access denied. You do not have '${method}' permission for this module.`);
  }

  const makeRequest = () =>
    fetch(url, {
      ...options,
      credentials: options.credentials ?? "include",
      headers: {
        "Content-Type": "application/json",
        "ngrok-skip-browser-warning": "true",
        ...(options.headers || {}),
      },
    });

  let response = await makeRequest();

  if (response.status === 401) {
    try {
      await authService.refreshToken({ refreshToken: "" });
      setToken("");
      response = await makeRequest();
      if (response.status === 401) {
        handleAuthFailure();
      }
    } catch (error) {
      const restored = await tryRememberMeRestore();
      if (restored) {
        return makeRequest();
      }
      handleAuthFailure();
      throw error;
    }
  }

  if (response.status === 403) {
    const cloned = response.clone();
    const errJson = await cloned.json().catch(() => null);
    if (errJson?.code === "STEP_UP_REQUIRED") {
      const freshToken = await requestStepUpAuth();
      if (freshToken) {
        return makeRequest();
      }
    }
  }

  return response;
};
