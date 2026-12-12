import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface SellerDiscountRecord {
  id: string;
  userId: string;
  marketplaceName: string;
  marketplaceSubSku: string;
  isActive: boolean;
  fromDate: string | null;
  toDate: string | null;
  discountPercent: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface SellerDiscountPayload {
  marketplaceName: string;
  marketplaceSubSku: string;
  isActive: boolean;
  fromDate: string | null;
  toDate: string | null;
  discountPercent: number;
}

export interface SellerDiscountListResponse {
  records: SellerDiscountRecord[];
  marketplaces: string[];
  subSkus: string[];
}

async function handleJson<T>(res: Response): Promise<T> {
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json?.success === false) {
    throw new Error(json?.message || `Request failed (${res.status})`);
  }
  return (json?.data ?? json) as T;
}

export const sellerDiscountService = {
  async getAll(): Promise<SellerDiscountListResponse> {
    const res = await fetchWithAuth(`${API_BASE_URL}/seller-discounts`);
    return handleJson<SellerDiscountListResponse>(res);
  },

  async getSubSkus(marketplaceName: string): Promise<string[]> {
    const params = new URLSearchParams({ marketplaceName });
    const res = await fetchWithAuth(
      `${API_BASE_URL}/seller-discounts/sub-skus?${params.toString()}`
    );
    return handleJson<string[]>(res);
  },

  async create(payload: SellerDiscountPayload): Promise<SellerDiscountRecord> {
    const res = await fetchWithAuth(`${API_BASE_URL}/seller-discounts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return handleJson<SellerDiscountRecord>(res);
  },

  async update(
    id: string,
    payload: Partial<SellerDiscountPayload>
  ): Promise<SellerDiscountRecord> {
    const res = await fetchWithAuth(`${API_BASE_URL}/seller-discounts/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return handleJson<SellerDiscountRecord>(res);
  },

  async remove(id: string): Promise<{ id: string }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/seller-discounts/${id}`, {
      method: "DELETE",
    });
    return handleJson<{ id: string }>(res);
  },
};
