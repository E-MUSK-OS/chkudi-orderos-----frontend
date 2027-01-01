export interface MarketingSaasUser {
  id: string;
  name: string;
  email: string;
  role: "ADMIN" | "USER";
}

export interface MarketingSaasImportResult {
  total: number;
  imported: number;
  duplicates: number;
  failed: number;
}

export interface MarketingSaasOrderRecord {
  id: string;
  orderId: string;
  warehouseCode: string;
  shipToName: string;
  shipToState: string;
  phoneNumber: string;
  sku: string;
  asin?: string | null;
  orderPlaceDate: string;
  orderPlacedDate?: string;
  uploadDate?: string;
  userId?: string | null;
  batchId?: string | null;
}

const OAUTH_STATE_KEY = "msa_oauth_state";
const SESSION_EVENT_NAME = "msa-user-changed";
const inFlightCodeExchanges = new Map<string, Promise<MarketingSaasUser>>();

export const MARKETING_SAAS_URL =
  process.env.NEXT_PUBLIC_MARKETING_SAAS_URL ||
  "https://marketing-saas-frontend-alpha.vercel.app";

// Route through OrderOS backend (/api/v1/marketing-saas) so Remote Address
// matches OrderOS API (port 5000 locally) and HttpOnly msa_token cookie is managed server-side.
export const MARKETING_SAAS_API_URL = `${(
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api/v1"
).replace(/\/+$/, "")}/marketing-saas`;

function notifyUserChanged(user: MarketingSaasUser | null) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(SESSION_EVENT_NAME, { detail: user }));
  if (typeof BroadcastChannel !== "undefined") {
    try {
      const ch = new BroadcastChannel("msa_auth_channel");
      ch.postMessage(user);
      ch.close();
    } catch {
      // Ignore BroadcastChannel errors
    }
  }
}

function getOrderOsAuthHeaders(): Record<string, string> {
  if (typeof window === "undefined") return {};
  const token = localStorage.getItem("accessToken") || "";
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function parseApiJson<T>(res: Response): Promise<T> {
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const message =
      json?.message || json?.error || `Request failed (${res.status})`;
    throw new Error(message);
  }
  return json as T;
}

export const marketingSaasService = {
  clearLegacyLocalSession(): void {
    if (typeof window === "undefined") return;
    localStorage.removeItem("msa_auth_session");
  },

  subscribeUser(
    listener: (user: MarketingSaasUser | null) => void
  ): () => void {
    if (typeof window === "undefined") return () => {};

    const handleCustom = (e: Event) => {
      listener((e as CustomEvent<MarketingSaasUser | null>).detail ?? null);
    };

    window.addEventListener(SESSION_EVENT_NAME, handleCustom);

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      try {
        channel = new BroadcastChannel("msa_auth_channel");
        channel.onmessage = (e) => {
          listener((e.data as MarketingSaasUser | null) ?? null);
        };
      } catch {
        channel = null;
      }
    }

    return () => {
      window.removeEventListener(SESSION_EVENT_NAME, handleCustom);
      channel?.close();
    };
  },

  async verifySession(): Promise<MarketingSaasUser | null> {
    // If a code exchange is already in flight (e.g. React Strict Mode remount after URL params were stripped),
    // wait for it instead of prematurely returning null and flashing the unauthenticated UI.
    const pendingExchange = inFlightCodeExchanges.values().next().value;
    if (pendingExchange) {
      try {
        return await pendingExchange;
      } catch {
        return null;
      }
    }

    const res = await fetch(`${MARKETING_SAAS_API_URL}/auth/me`, {
      method: "GET",
      credentials: "include",
      headers: {
        ...getOrderOsAuthHeaders(),
      },
    });
    if (res.status === 401 || res.status === 404) {
      return null;
    }
    const payload = await parseApiJson<{
      success: boolean;
      data: MarketingSaasUser;
    }>(res);
    notifyUserChanged(payload.data);
    return payload.data;
  },

  async logoutSession(): Promise<void> {
    await fetch(`${MARKETING_SAAS_API_URL}/auth/logout`, {
      method: "POST",
      credentials: "include",
      headers: {
        ...getOrderOsAuthHeaders(),
      },
    }).catch(() => {});
    notifyUserChanged(null);
  },

  async checkAccountExists(email: string): Promise<boolean> {
    const res = await fetch(`${MARKETING_SAAS_API_URL}/auth/check-account`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...getOrderOsAuthHeaders(),
      },
      body: JSON.stringify({ email: email.trim().toLowerCase() }),
    });
    const payload = await parseApiJson<{
      success: boolean;
      data: { exists: boolean };
    }>(res);
    return Boolean(payload.data?.exists);
  },

  redirectToMarketingSaas(mode: "login" | "signup", email?: string): void {
    if (typeof window === "undefined") return;
    const state =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}_${Math.random().toString(36).slice(2)}`;

    sessionStorage.setItem(OAUTH_STATE_KEY, state);

    const returnUrl = new URL(window.location.href);
    returnUrl.searchParams.delete("msa_code");
    returnUrl.searchParams.delete("state");

    const target = new URL(`${MARKETING_SAAS_URL}/${mode}`);
    target.searchParams.set("returnUrl", returnUrl.toString());
    target.searchParams.set("state", state);
    if (mode === "login") {
      target.searchParams.set("prompt", "login");
    }
    if (email && email.trim()) {
      target.searchParams.set("email", email.trim().toLowerCase());
    }

    window.location.href = target.toString();
  },

  async exchangeAuthCode(
    code: string,
    returnedState: string | null
  ): Promise<MarketingSaasUser> {
    const existing = inFlightCodeExchanges.get(code);
    if (existing) return existing;

    const promise = (async () => {
      if (typeof window !== "undefined") {
        const expectedState = sessionStorage.getItem(OAUTH_STATE_KEY);
        if (expectedState && returnedState !== expectedState) {
          throw new Error(
            "Security state mismatch. Please try authenticating again."
          );
        }
        sessionStorage.removeItem(OAUTH_STATE_KEY);
      }

      const res = await fetch(`${MARKETING_SAAS_API_URL}/auth/exchange-code`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...getOrderOsAuthHeaders(),
        },
        body: JSON.stringify({ code }),
      });

      const payload = await parseApiJson<{
        success: boolean;
        data: { user: MarketingSaasUser };
      }>(res);

      const user = payload.data.user;
      notifyUserChanged(user);
      return user;
    })().finally(() => {
      inFlightCodeExchanges.delete(code);
    });

    inFlightCodeExchanges.set(code, promise);
    return promise;
  },

  async uploadExcelFiles(files: File[]): Promise<MarketingSaasImportResult> {
    const formData = new FormData();
    files.forEach((file) => {
      formData.append("files", file);
    });

    const res = await fetch(`${MARKETING_SAAS_API_URL}/import/orders`, {
      method: "POST",
      credentials: "include",
      headers: {
        ...getOrderOsAuthHeaders(),
      },
      body: formData,
    });

    const payload = await parseApiJson<{
      success: boolean;
      data: MarketingSaasImportResult;
    }>(res);
    return payload.data;
  },

  async uploadMatchedOrderRows(
    rows: Record<string, unknown>[],
    batchId?: string
  ): Promise<MarketingSaasImportResult> {
    const CHUNK_SIZE = 500;
    const summary: MarketingSaasImportResult = {
      total: 0,
      imported: 0,
      duplicates: 0,
      failed: 0,
    };

    for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
      const chunk = rows.slice(i, i + CHUNK_SIZE);
      const res = await fetch(`${MARKETING_SAAS_API_URL}/import/matched-orders`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...getOrderOsAuthHeaders(),
        },
        body: JSON.stringify({
          rows: chunk,
          ...(batchId ? { batchId } : {}),
        }),
      });

      const payload = await parseApiJson<{
        success: boolean;
        data: MarketingSaasImportResult;
      }>(res);

      summary.total += payload.data?.total ?? 0;
      summary.imported += payload.data?.imported ?? 0;
      summary.duplicates += payload.data?.duplicates ?? 0;
      summary.failed += payload.data?.failed ?? 0;
    }

    return summary;
  },

  async fetchMyOrders(
    userId?: string,
    options?: {
      onPageChunk?: (
        ordersSoFar: MarketingSaasOrderRecord[],
        meta: { loadedPages: number; totalPages: number; done: boolean }
      ) => void;
      signal?: AbortSignal;
    }
  ): Promise<MarketingSaasOrderRecord[]> {
    const fetchPage = async (pageNum: number) => {
      const params = new URLSearchParams({
        page: String(pageNum),
        limit: "100",
      });
      if (userId) {
        params.set("userId", userId);
      }

      const res = await fetch(
        `${MARKETING_SAAS_API_URL}/orders?${params.toString()}`,
        {
          method: "GET",
          credentials: "include",
          headers: {
            ...getOrderOsAuthHeaders(),
          },
          signal: options?.signal,
        }
      );

      return parseApiJson<{
        success: boolean;
        data: {
          orders: MarketingSaasOrderRecord[];
          pagination: { totalPages: number };
        };
      }>(res);
    };

    const firstPayload = await fetchPage(1);
    const allOrders: MarketingSaasOrderRecord[] = [
      ...(firstPayload.data?.orders || []),
    ];
    const totalPages = firstPayload.data?.pagination?.totalPages || 1;
    let loadedPages = 1;

    options?.onPageChunk?.([...allOrders], {
      loadedPages,
      totalPages,
      done: totalPages <= 1,
    });

    if (totalPages > 1 && !options?.signal?.aborted) {
      const remainingPages = Array.from(
        { length: totalPages - 1 },
        (_, idx) => idx + 2
      );
      const CONCURRENCY = 8;
      for (let i = 0; i < remainingPages.length; i += CONCURRENCY) {
        if (options?.signal?.aborted) break;
        const chunk = remainingPages.slice(i, i + CONCURRENCY);
        const settled = await Promise.allSettled(chunk.map((p) => fetchPage(p)));
        let added = false;
        for (const result of settled) {
          if (result.status === "fulfilled") {
            const pageOrders = result.value.data?.orders || [];
            if (pageOrders.length > 0) {
              allOrders.push(...pageOrders);
              added = true;
            }
          }
        }
        loadedPages += chunk.length;
        const done = i + CONCURRENCY >= remainingPages.length;
        if (added || done) {
          options?.onPageChunk?.([...allOrders], {
            loadedPages: Math.min(loadedPages, totalPages),
            totalPages,
            done,
          });
        }
      }
    }

    return allOrders;
  },
};
