import { API_BASE_URL } from "@/lib/config";
import { getCurrentUser, setCurrentUserPermissions } from "@/utils/pagePermissions";

let isRedirecting = false;
let isExplicitLogout = false;
let rememberRestorePromise: Promise<string | null> | null = null;
let refreshSessionPromise: Promise<string | null> | null = null;
let lastRefreshFailedDueToNetwork = false;

export const isNetworkOrOfflineError = (err?: unknown): boolean => {
  if (typeof navigator !== "undefined" && !navigator.onLine) return true;
  if (!err) return false;
  if (err instanceof TypeError) return true;
  const msg = String(
    err instanceof Error ? err.message : err
  ).toLowerCase();
  return (
    msg.includes("failed to fetch") ||
    msg.includes("networkerror") ||
    msg.includes("network error") ||
    msg.includes("load failed") ||
    msg.includes("internet_disconnected") ||
    msg.includes("net::err_") ||
    msg.includes("temporarily unavailable") ||
    msg.includes("can't reach database")
  );
};

export const wasLastRefreshNetworkError = (): boolean =>
  lastRefreshFailedDueToNetwork ||
  (typeof navigator !== "undefined" && !navigator.onLine);

export const STEP_UP_EVENT = "orderos:step-up-required";
export const SKIP_AUTO_LOGIN_KEY = "orderos_skip_auto_login";

const readCsrfFromDocument = (): string => {
  if (typeof document === "undefined") return "";
  const pairs = document.cookie.split(";").map((c) => c.trim());
  for (const pair of pairs) {
    if (pair.startsWith("__Host-csrf=")) {
      return decodeURIComponent(pair.slice("__Host-csrf=".length));
    }
    if (pair.startsWith("csrf_token=")) {
      return decodeURIComponent(pair.slice("csrf_token=".length));
    }
  }
  return "";
};

const fetchFreshCsrfToken = async (): Promise<string> => {
  if (typeof window === "undefined") return "";
  try {
    const res = await fetch(`${API_BASE_URL}/auth/csrf-token`, {
      method: "GET",
      credentials: "include",
      headers: { "ngrok-skip-browser-warning": "true" },
    });
    const json = await res.json().catch(() => null);
    return json?.data?.csrfToken || readCsrfFromDocument() || "";
  } catch {
    return "";
  }
};

export const ensureCsrfToken = async (): Promise<string> => {
  const existing = readCsrfFromDocument();
  if (existing) return existing;
  return fetchFreshCsrfToken();
};

/**
 * Attempts to restore a session once using the HttpOnly Remember Me cookie.
 * Uses an in-flight singleton mutex so parallel 401 requests never trigger duplicate rotations.
 */
export const tryRememberMeRestore = async (): Promise<string | null> => {
  if (typeof window === "undefined" || isExplicitLogout) return null;
  if (rememberRestorePromise) return rememberRestorePromise;

  rememberRestorePromise = (async () => {
    try {
      let csrfToken = await ensureCsrfToken();
      const postRememberLogin = (token: string) =>
        fetch(`${API_BASE_URL}/auth/remember-login`, {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
            "ngrok-skip-browser-warning": "true",
            ...(token ? { "X-CSRF-Token": token } : {}),
          },
          body: JSON.stringify({}),
        });

      let res = await postRememberLogin(csrfToken);
      if (res.status === 403) {
        csrfToken = await fetchFreshCsrfToken();
        if (csrfToken) {
          res = await postRememberLogin(csrfToken);
        }
      }

      if (!res.ok) return null;
      const json = await res.json().catch(() => null);
      const data = json?.data;
      if (!data?.accessToken && !data?.user) return null;

      setToken("");
      if (data.user) {
        setCurrentUserPermissions(data.user);
      }
      return (data.accessToken as string) || "cookie-session";
    } catch {
      return null;
    } finally {
      rememberRestorePromise = null;
    }
  })();

  return rememberRestorePromise;
};

/**
 * Shared singleton session-refresh mutex used by api.ts, fetchWithAuth, and axios.ts.
 * Prevents parallel 401 responses from racing against single-use refresh token rotation.
 */
export const refreshAuthSession = async (): Promise<string | null> => {
  if (typeof window === "undefined" || isExplicitLogout) return null;
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    lastRefreshFailedDueToNetwork = true;
    return null;
  }
  if (refreshSessionPromise) return refreshSessionPromise;

  refreshSessionPromise = (async () => {
    lastRefreshFailedDueToNetwork = false;
    try {
      const res = await fetch(`${API_BASE_URL}/auth/refresh-token`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "ngrok-skip-browser-warning": "true",
        },
        body: JSON.stringify({}),
      });

      if (res.status === 502 || res.status === 503 || res.status === 504) {
        lastRefreshFailedDueToNetwork = true;
        return null;
      }

      if (!res.ok) {
        throw new Error("Refresh token expired or invalid");
      }

      await res.json().catch(() => null);
      setToken("");
      return "cookie-session";
    } catch (err) {
      if (isNetworkOrOfflineError(err)) {
        lastRefreshFailedDueToNetwork = true;
        return null;
      }
      const restored = await tryRememberMeRestore();
      if (restored) return restored;
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        lastRefreshFailedDueToNetwork = true;
        return null;
      }
      handleAuthFailure();
      return null;
    } finally {
      refreshSessionPromise = null;
    }
  })();

  return refreshSessionPromise;
};

/**
 * Prompts the user for password confirmation via StepUpAuthModal when a sensitive
 * action is attempted on a Remember Me session.
 */
export const requestStepUpAuth = (): Promise<string | null> => {
  if (typeof window === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    window.dispatchEvent(
      new CustomEvent(STEP_UP_EVENT, {
        detail: { resolve },
      })
    );
  });
};

const PUBLIC_AUTH_PATHS = [
  "/",
  "/features",
  "/marketplaces",
  "/about",
  "/about-us",
  "/contact",
  "/contact-us",
  "/privacy",
  "/privacy-policy",
  "/terms",
  "/terms-and-conditions",
  "/terms-conditions",
  "/login",
  "/forgot-password",
  "/reset-password",
  "/signup",
  "/verify-email",
  "/offline",
  "/printbridge",
];

const clearAuthCookie = () => {
  if (typeof document === "undefined") return;
  document.cookie = "accessToken=; path=/; max-age=0; SameSite=Lax";
};

const clearLegacyLocalAuth = () => {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem("accessToken");
    localStorage.removeItem("refreshToken");
    localStorage.removeItem("user");
  } catch {}
  clearAuthCookie();
};

export const getToken = (): string => {
  return "";
};

export const setToken = (_token?: string) => {
  if (typeof window === "undefined") {
    return;
  }

  isExplicitLogout = false;
  try {
    sessionStorage.removeItem(SKIP_AUTO_LOGIN_KEY);
  } catch {}
  clearLegacyLocalAuth();
};

export const removeToken = () => {
  if (typeof window === "undefined") {
    return;
  }

  setCurrentUserPermissions(null);
  clearLegacyLocalAuth();
};

export const logout = async () => {
  if (typeof window === "undefined") {
    return;
  }

  isExplicitLogout = true;
  try {
    sessionStorage.setItem(SKIP_AUTO_LOGIN_KEY, "1");
  } catch {}

  try {
    let csrfToken = await ensureCsrfToken();
    const postLogout = (token: string) =>
      fetch(`${API_BASE_URL}/auth/logout`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "ngrok-skip-browser-warning": "true",
          ...(token ? { "X-CSRF-Token": token } : {}),
        },
        body: JSON.stringify({}),
      });

    const res = await postLogout(csrfToken).catch(() => null);
    if (res && res.status === 403) {
      csrfToken = await fetchFreshCsrfToken();
      if (csrfToken) {
        await postLogout(csrfToken).catch(() => null);
      }
    }
  } catch {}

  setCurrentUserPermissions(null);
  clearLegacyLocalAuth();

  window.location.replace("/login");
};

export const isPublicRoute = (rawPath?: string): boolean => {
  const path = rawPath?.split("?")[0]?.replace(/\/+$/, "") || "/";
  if (path === "/" || path === "") return true;
  return PUBLIC_AUTH_PATHS.some((p) => p !== "/" && (path === p || path.startsWith(p + "/")));
};

export const handleAuthFailure = () => {
  if (typeof window === "undefined" || isRedirecting) return;
  if (typeof navigator !== "undefined" && !navigator.onLine) return;

  const rawPath = window.location.pathname;
  if (isPublicRoute(rawPath)) return;

  isRedirecting = true;

  setCurrentUserPermissions(null);
  clearLegacyLocalAuth();

  const currentPath = window.location.pathname + window.location.search;
  const redirectTarget = currentPath && currentPath !== "/" ? `/login?redirect=${encodeURIComponent(currentPath)}` : "/login";

  window.location.replace(redirectTarget);

  setTimeout(() => {
    isRedirecting = false;
  }, 2000);
};

export const getCurrentUserName = (fallback = "TOPLOT CK"): string => {
  if (typeof window === "undefined") {
    return fallback;
  }

  const user = getCurrentUser() as (Record<string, unknown> | null);
  const name =
    (typeof user?.fullName === "string" && user.fullName.trim()) ||
    (typeof user?.username === "string" && user.username.trim()) ||
    (typeof user?.name === "string" && user.name.trim()) ||
    "";
  return name || fallback;
};
