import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import { OpeningStockStaffUser } from "../types/openingStock.types";
import {
  ProductOpeningStockFiltersState,
  ProductOpeningStockItem,
} from "../types/productOpeningStock.types";

async function parseJsonSafe(res: Response, fallback: string): Promise<any> {
  const contentType = res.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    const text = await res.text();
    if (text.trim().startsWith("<")) {
      throw new Error(
        res.status === 404
          ? "Product Opening Stock API not found (please restart backend server)."
          : `${fallback} (HTTP ${res.status})`
      );
    }
    try {
      return JSON.parse(text);
    } catch {
      throw new Error(`${fallback} (HTTP ${res.status})`);
    }
  }
  const json = await res.json();
  if (!res.ok) throw new Error(json?.message || fallback);
  return json;
}

export const productOpeningStockService = {
  async getProductOpeningStocks(
    filters?: Partial<ProductOpeningStockFiltersState>
  ): Promise<{
    data: {
      items: ProductOpeningStockItem[];
      total: number;
      page: number;
      limit: number;
      categories: string[];
      marketplaces: string[];
      labels: string[];
      companies: string[];
      brands: string[];
      staffUsers: OpeningStockStaffUser[];
    };
  }> {
    const params = new URLSearchParams();
    if (filters?.mode) params.set("mode", filters.mode);
    if (filters?.search) params.set("search", filters.search);
    if (filters?.category && filters.category !== "All") {
      params.set("category", filters.category);
    }
    if (filters?.page) params.set("page", String(filters.page));
    if (filters?.limit) params.set("limit", String(filters.limit));

    const res = await fetchWithAuth(
      `${API_BASE_URL}/product-opening-stocks?${params.toString()}`
    );
    return parseJsonSafe(res, "Failed to load product opening stock items");
  },

  async saveProductOpeningStock(payload: Partial<ProductOpeningStockItem>) {
    const res = await fetchWithAuth(`${API_BASE_URL}/product-opening-stocks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return parseJsonSafe(res, "Failed to save product opening stock");
  },

  async updateProductOpeningStock(
    id: string,
    payload: Partial<ProductOpeningStockItem>
  ) {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/product-opening-stocks/${encodeURIComponent(id)}`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
    return parseJsonSafe(res, "Failed to update product opening stock");
  },

  async deleteProductOpeningStock(id: string) {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/product-opening-stocks/${encodeURIComponent(id)}`,
      {
        method: "DELETE",
      }
    );
    return parseJsonSafe(res, "Failed to remove product opening stock");
  },
};
