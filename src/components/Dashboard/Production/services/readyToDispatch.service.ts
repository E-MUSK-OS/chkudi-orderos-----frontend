import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface ReadyToDispatchRecord {
  id: string;
  userId: string;
  sourceKey: string;
  sourceType: "FinishingReturn" | "SetMaking" | string;
  sourceId: string;
  srNo: string;
  refDate: string;
  productSku: string;
  refParty: string;
  stockQty: number;
  partyName: string;
  refSource: string;
  status: "Ready" | "Dispatched" | string;
  dispatchedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ReadyToDispatchSummary {
  totalCount: number;
  readyCount: number;
  dispatchedCount: number;
  totalStockQty: number;
}

export interface ReadyToDispatchResponse {
  records: ReadyToDispatchRecord[];
  summary: ReadyToDispatchSummary;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetchWithAuth(`${API_BASE_URL}/ready-to-dispatch${path}`, init);
  const json = await res.json();
  if (!res.ok || !json?.success) {
    throw new Error(json?.message || "Ready to Dispatch request failed.");
  }
  return json.data as T;
}

export const readyToDispatchService = {
  getAll: () => request<ReadyToDispatchResponse>("/"),
  dispatch: (ids: string[], action: "dispatch" | "revert" = "dispatch") =>
    request<ReadyToDispatchResponse>("/dispatch", {
      method: "POST",
      body: JSON.stringify({ ids, action }),
    }),
};
