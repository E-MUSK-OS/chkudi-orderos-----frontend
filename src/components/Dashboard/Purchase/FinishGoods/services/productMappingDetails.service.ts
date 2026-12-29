import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface ProductMappingDetailItem {
  id: string;
  partyName: string;
  partyProductSku: string;
  productSku: string;
  addDate: string;
  addedBy: string;
}

export interface ProductMappingDetailsResponse {
  items: ProductMappingDetailItem[];
  parties: string[];
  productSkus: string[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export const productMappingDetailsService = {
  async list(params: {
    partyName?: string;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<ProductMappingDetailsResponse> {
    const qs = new URLSearchParams();
    if (params.partyName) qs.set("partyName", params.partyName);
    if (params.search) qs.set("search", params.search);
    qs.set("page", String(params.page ?? 1));
    qs.set("limit", String(params.limit ?? 10));

    const res = await fetchWithAuth(
      `${API_BASE_URL}/reports/purchase/product-mapping?${qs.toString()}`
    );
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.message || "Failed to load product mapping details.");
    }
    const json = await res.json();
    return json.data;
  },

  async exportExcel(params: { partyName?: string; search?: string }): Promise<Blob> {
    const qs = new URLSearchParams();
    if (params.partyName) qs.set("partyName", params.partyName);
    if (params.search) qs.set("search", params.search);

    const res = await fetchWithAuth(
      `${API_BASE_URL}/reports/purchase/product-mapping/export?${qs.toString()}`
    );
    if (!res.ok) {
      throw new Error("Failed to export product mapping details.");
    }
    return await res.blob();
  },

  async updateProductSku(id: string, productSku: string): Promise<void> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/reports/purchase/product-mapping/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productSku }),
      }
    );
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.message || "Failed to update product mapping.");
    }
  },

  async remove(id: string): Promise<void> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/reports/purchase/product-mapping/${encodeURIComponent(id)}`,
      {
        method: "DELETE",
      }
    );
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.message || "Failed to delete product mapping.");
    }
  },
};
