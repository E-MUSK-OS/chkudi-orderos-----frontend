import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import type {
  UserHistoryResponse,
  UserHistoryUserSummary,
} from "../types/userHistory.types";

const BASE = `${API_BASE_URL}/user-history`;
const recentClientEvents = new Map<string, number>();

function isDuplicateClientEvent(key: string, windowMs = 2500): boolean {
  const now = Date.now();
  const prev = recentClientEvents.get(key);
  if (prev && now - prev < windowMs) {
    return true;
  }
  recentClientEvents.set(key, now);
  if (recentClientEvents.size > 200) {
    for (const [k, ts] of recentClientEvents.entries()) {
      if (now - ts > 20000) recentClientEvents.delete(k);
    }
  }
  return false;
}

function buildDateParams(params: URLSearchParams, opts: {
  dates?: string[];
  startDate?: string;
  endDate?: string;
}) {
  if (opts.dates && opts.dates.length > 0) {
    params.set("dates", opts.dates.join(","));
  } else {
    if (opts.startDate) params.set("startDate", opts.startDate);
    if (opts.endDate) params.set("endDate", opts.endDate);
  }
}

export const userHistoryService = {
  async getUsersSummary(opts: {
    dates?: string[];
    startDate?: string;
    endDate?: string;
  }): Promise<UserHistoryUserSummary[]> {
    const params = new URLSearchParams();
    buildDateParams(params, opts);
    const response = await fetchWithAuth(`${BASE}/users?${params.toString()}`);
    const res = await response.json().catch(() => null);
    if (!response.ok || !res?.success) {
      throw new Error(res?.message || "Failed to fetch users summary");
    }
    return res.data || [];
  },

  async getLogs(opts: {
    userId?: string;
    dates?: string[];
    startDate?: string;
    endDate?: string;
    action?: string;
    module?: string;
    search?: string;
    page?: number;
    pageSize?: number;
  }): Promise<UserHistoryResponse> {
    const params = new URLSearchParams();
    if (opts.userId && opts.userId !== "ALL") params.set("userId", opts.userId);
    buildDateParams(params, opts);
    if (opts.action && opts.action !== "ALL") params.set("action", opts.action);
    if (opts.module && opts.module !== "ALL") params.set("module", opts.module);
    if (opts.search?.trim()) params.set("search", opts.search.trim());
    params.set("page", String(opts.page || 1));
    params.set("pageSize", String(opts.pageSize || 10));

    const response = await fetchWithAuth(`${BASE}?${params.toString()}`);
    const res = await response.json().catch(() => null);
    if (!response.ok || !res?.success) {
      throw new Error(res?.message || "Failed to fetch user history");
    }
    return res.data;
  },

  async trackActivity(payload: {
    action?: string;
    module: string;
    entityId?: string;
    entityNo?: string;
    path?: string;
    description: string;
    details?: Record<string, any>;
  }): Promise<void> {
    try {
      const actionType = payload.action || "VIEW";
      const dedupKey =
        actionType === "EXPORT" || actionType === "PRINT"
          ? actionType
          : `${actionType}:${payload.entityNo || payload.path || payload.module}`;
      const windowMs = actionType === "VIEW" ? 15000 : 3000;
      if (isDuplicateClientEvent(dedupKey, windowMs)) return;

      await fetchWithAuth(`${BASE}/track`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
    } catch {
      // Non-blocking
    }
  },
};
