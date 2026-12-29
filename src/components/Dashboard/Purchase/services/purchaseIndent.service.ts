import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface PurchaseIndentItem {
  id: string;
  userId: string;
  variantId: string;
  productId: string;
  productSku: string;
  productName: string;
  category: string;
  currentStock: number;
  roStock: number;
  cost: number;
  selected: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PurchaseIndentListResponse {
  items: PurchaseIndentItem[];
  categories: string[];
}

export interface PurchaseIndentHistoryRow {
  docNo: string;
  docDate: string;
  partyName: string;
  qty: number;
  rate: number;
  amount: number;
  source: string;
}

async function parseJson<T>(res: Response): Promise<T> {
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json?.message || json?.error || `Request failed (${res.status})`);
  }
  return (json?.data ?? json) as T;
}

const BASE = `${API_BASE_URL}/purchase-indents`;

export const purchaseIndentService = {
  async getAll(): Promise<PurchaseIndentListResponse> {
    const res = await fetchWithAuth(BASE);
    return parseJson<PurchaseIndentListResponse>(res);
  },

  async update(
    id: string,
    payload: { roStock?: number; selected?: boolean }
  ): Promise<PurchaseIndentItem> {
    const res = await fetchWithAuth(`${BASE}/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return parseJson<PurchaseIndentItem>(res);
  },

  async getHistory(sku: string): Promise<PurchaseIndentHistoryRow[]> {
    const res = await fetchWithAuth(
      `${BASE}/history?sku=${encodeURIComponent(sku)}`
    );
    return parseJson<PurchaseIndentHistoryRow[]>(res);
  },
};
