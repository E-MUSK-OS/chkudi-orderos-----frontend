import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface SizeDetailItem {
  size: string;
  qty: number;
}

export interface ProductionTargetRecord {
  id: string;
  userId: string;
  lotNo: string;
  masterSku: string;
  productSku: string;
  color: string;
  category: string;
  imageUrl?: string | null;
  sizeDetails: SizeDetailItem[];
  totalQty: number;
  isUrgent: boolean;
  status: "In Progress" | "Completed" | string;
  startDate: string;
  expCompletionDate?: string | null;
  partyId?: string | null;
  partyName?: string | null;
  soRefNo?: string | null;
  refPartySku?: string | null;
  preparedBy?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface SkuOptionItem {
  sku: string;
  masterSku: string;
  color: string;
  category: string;
  imageUrl?: string | null;
  sizes: string[];
}

export interface PartyOptionItem {
  id: string;
  partyName: string;
}

export interface ProductionTargetListResponse {
  targets: ProductionTargetRecord[];
  nextLotNo: string;
  skuOptions: SkuOptionItem[];
  parties: PartyOptionItem[];
  preparedBy: string;
}

export interface CreateProductionTargetPayload {
  lotNo?: string;
  masterSku: string;
  productSku: string;
  color: string;
  category: string;
  imageUrl?: string | null;
  sizeDetails: SizeDetailItem[];
  isUrgent: boolean;
  startDate?: string;
  expCompletionDate?: string | null;
  partyId?: string | null;
  partyName?: string | null;
  soRefNo?: string | null;
  refPartySku?: string | null;
  preparedBy?: string | null;
}

async function handleJson<T>(res: Response): Promise<T> {
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json?.success === false) {
    throw new Error(json?.message || `Request failed (${res.status})`);
  }
  return (json?.data ?? json) as T;
}

export const productionTargetService = {
  async getAll(): Promise<ProductionTargetListResponse> {
    const res = await fetchWithAuth(`${API_BASE_URL}/production-targets`);
    return handleJson<ProductionTargetListResponse>(res);
  },

  async create(
    payload: CreateProductionTargetPayload
  ): Promise<ProductionTargetRecord> {
    const res = await fetchWithAuth(`${API_BASE_URL}/production-targets`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return handleJson<ProductionTargetRecord>(res);
  },

  async update(
    id: string,
    payload: Partial<ProductionTargetRecord>
  ): Promise<ProductionTargetRecord> {
    const res = await fetchWithAuth(`${API_BASE_URL}/production-targets/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return handleJson<ProductionTargetRecord>(res);
  },

  async remove(id: string): Promise<{ id: string }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/production-targets/${id}`, {
      method: "DELETE",
    });
    return handleJson<{ id: string }>(res);
  },
};
