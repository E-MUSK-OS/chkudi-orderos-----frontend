import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface SetMakingSizeRow {
  size: string;
  setQty: number;
  stockInQty: number;
}

export interface SetMakingRecord {
  id: string;
  userId: string;
  batchId: string;
  setDate: string;
  productId?: string | null;
  productSku: string;
  marketplace: string;
  companyName: string;
  brand: string;
  childProducts: string[];
  sizes: SetMakingSizeRow[];
  setQty: number;
  stockInQty: number;
  remarks: string;
  preparedBy: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface SetMakingProductOption {
  id: string;
  sku: string;
  name: string;
  brand: string;
  category: string;
  imageUrl?: string | null;
  sizes: string[];
  childSkus: string[];
}

export interface SetMakingStockInRow {
  key: string;
  marketplace: string;
  companyName: string;
  brand: string;
  productSku: string;
  size: string;
  setQty: number;
  preStockInQty: number;
  pendingQty: number;
}

export interface SetMakingsResponse {
  records: SetMakingRecord[];
  products: SetMakingProductOption[];
  stockInRows: SetMakingStockInRow[];
  defaultCompanyName: string;
  preparedBy: string;
}

export interface SaveSetMakingPayload {
  batchId?: string;
  setDate?: string;
  productId?: string | null;
  productSku: string;
  marketplace?: string;
  companyName?: string;
  brand?: string;
  childProducts: string[];
  sizes: SetMakingSizeRow[];
  remarks?: string;
  preparedBy?: string;
  status?: string;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetchWithAuth(`${API_BASE_URL}/set-making${path}`, init);
  const json = await res.json();
  if (!res.ok || !json?.success) {
    throw new Error(json?.message || "Set Making request failed.");
  }
  return json.data as T;
}

export const setMakingService = {
  getAll: () => request<SetMakingsResponse>("/"),
  create: (payload: SaveSetMakingPayload) =>
    request<SetMakingRecord>("/", { method: "POST", body: JSON.stringify(payload) }),
  update: (id: string, payload: Partial<SaveSetMakingPayload>) =>
    request<SetMakingRecord>(`/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
  remove: (id: string) =>
    request<{ deletedId: string }>(`/${id}`, { method: "DELETE" }),
  submitStockIn: (mode: "Accept" | "Remove", entries: Array<{ productSku: string; size: string; qty: number }>) =>
    request<SetMakingsResponse>("/stock-in", {
      method: "POST",
      body: JSON.stringify({ mode, entries }),
    }),
};
