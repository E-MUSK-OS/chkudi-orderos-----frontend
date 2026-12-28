import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import type { MarketplaceAllInfoOption } from "./marketplacePolicy.service";

export interface MarketplaceProductCategoryRecord {
  id: string;
  userId: string;
  marketplaceName: string;
  marketplaceCategoryName: string;
  productCategory: string;
  marketplaceLogo?: string | null;
  marketplaceAvtar?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface MarketplaceProductCategoryPayload {
  marketplaceName: string;
  marketplaceCategoryName: string;
  productCategory: string;
}

export interface MarketplaceProductCategoryListResponse {
  records: MarketplaceProductCategoryRecord[];
  marketplaces: string[];
  marketplaceInfos?: MarketplaceAllInfoOption[];
  subCategories: string[];
}

async function handleJson<T>(res: Response): Promise<T> {
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json?.success === false) {
    throw new Error(json?.message || `Request failed (${res.status})`);
  }
  return (json?.data ?? json) as T;
}

export const marketplaceProductCategoryService = {
  async getAll(marketplaceName?: string): Promise<MarketplaceProductCategoryListResponse> {
    const query = marketplaceName?.trim()
      ? `?marketplaceName=${encodeURIComponent(marketplaceName.trim())}`
      : "";
    const res = await fetchWithAuth(`${API_BASE_URL}/marketplace-product-categories${query}`);
    return handleJson<MarketplaceProductCategoryListResponse>(res);
  },

  async create(
    payload: MarketplaceProductCategoryPayload
  ): Promise<MarketplaceProductCategoryRecord> {
    const res = await fetchWithAuth(`${API_BASE_URL}/marketplace-product-categories`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return handleJson<MarketplaceProductCategoryRecord>(res);
  },

  async update(
    id: string,
    payload: MarketplaceProductCategoryPayload
  ): Promise<MarketplaceProductCategoryRecord> {
    const res = await fetchWithAuth(`${API_BASE_URL}/marketplace-product-categories/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return handleJson<MarketplaceProductCategoryRecord>(res);
  },

  async remove(id: string): Promise<{ id: string }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/marketplace-product-categories/${id}`, {
      method: "DELETE",
    });
    return handleJson<{ id: string }>(res);
  },
};
