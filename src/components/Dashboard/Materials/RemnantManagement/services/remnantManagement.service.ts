import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import { OpeningStockStaffUser } from "../../StockManagement/types/openingStock.types";
import {
  RemnantBasket,
  RemnantInwardFiltersState,
  RemnantInwardRecord,
  RemnantMaterialOption,
} from "../types/remnantManagement.types";

async function parseJsonSafe(res: Response, fallback: string): Promise<any> {
  const contentType = res.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    const text = await res.text();
    if (text.trim().startsWith("<")) {
      throw new Error(
        res.status === 404
          ? "Remnant Management API not found (please restart backend server)."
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

export const remnantManagementService = {
  async getInwards(filters?: Partial<RemnantInwardFiltersState>): Promise<{
    data: {
      items: RemnantInwardRecord[];
      total: number;
      page: number;
      limit: number;
      sources: string[];
    };
  }> {
    const params = new URLSearchParams();
    if (filters?.search) params.set("search", filters.search);
    if (filters?.source && filters.source !== "All") params.set("source", filters.source);
    if (filters?.page) params.set("page", String(filters.page));
    if (filters?.limit) params.set("limit", String(filters.limit));

    const res = await fetchWithAuth(
      `${API_BASE_URL}/remnant-management/inwards?${params.toString()}`
    );
    return parseJsonSafe(res, "Failed to load remnant inward entries");
  },

  async getBaskets(query?: { sku?: string; barcode?: string }): Promise<{
    data: {
      baskets: RemnantBasket[];
      emptyBaskets: RemnantBasket[];
      racks: string[];
      staffUsers: OpeningStockStaffUser[];
      materials: RemnantMaterialOption[];
    };
  }> {
    const params = new URLSearchParams();
    if (query?.sku) params.set("sku", query.sku);
    if (query?.barcode) params.set("barcode", query.barcode);
    const res = await fetchWithAuth(
      `${API_BASE_URL}/remnant-management/baskets?${params.toString()}`
    );
    return parseJsonSafe(res, "Failed to load baskets");
  },

  async createBasket(payload: {
    basketName: string;
    basketGroup?: string;
    rackNo?: string;
  }) {
    const res = await fetchWithAuth(`${API_BASE_URL}/remnant-management/baskets`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return parseJsonSafe(res, "Failed to create basket");
  },

  async toggleBasketFull(id: string, isFull?: boolean) {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/remnant-management/baskets/${encodeURIComponent(id)}/toggle-full`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isFull }),
      }
    );
    return parseJsonSafe(res, "Failed to update basket status");
  },

  async createInward(payload: {
    basketId: string;
    materialId?: string;
    sku: string;
    unit?: string;
    source?: string;
    refNo?: string;
    rackNo?: string;
    checkedBy?: string;
    qty?: number;
    entries?: Array<{ qty: number; pcs: number }>;
  }) {
    const res = await fetchWithAuth(`${API_BASE_URL}/remnant-management/inwards`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return parseJsonSafe(res, "Failed to add inward entry");
  },

  async updateInwardQty(id: string, qty: number) {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/remnant-management/inwards/${encodeURIComponent(id)}`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ qty }),
      }
    );
    return parseJsonSafe(res, "Failed to update inward quantity");
  },

  async deleteInward(id: string) {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/remnant-management/inwards/${encodeURIComponent(id)}`,
      {
        method: "DELETE",
      }
    );
    return parseJsonSafe(res, "Failed to delete inward entry");
  },

  async getOutwards(filters?: Partial<RemnantInwardFiltersState>): Promise<{
    data: {
      items: RemnantInwardRecord[];
      total: number;
      page: number;
      limit: number;
      sources: string[];
    };
  }> {
    const params = new URLSearchParams();
    if (filters?.search) params.set("search", filters.search);
    if (filters?.source && filters.source !== "All") params.set("source", filters.source);
    if (filters?.page) params.set("page", String(filters.page));
    if (filters?.limit) params.set("limit", String(filters.limit));

    const res = await fetchWithAuth(
      `${API_BASE_URL}/remnant-management/outwards?${params.toString()}`
    );
    return parseJsonSafe(res, "Failed to load remnant outward entries");
  },

  async createOutward(payload: {
    basketId: string;
    source?: string;
    refNo?: string;
    rackNo?: string;
    checkedBy?: string;
    entries: Array<{ inwardItemId: string; qty: number }>;
  }) {
    const res = await fetchWithAuth(`${API_BASE_URL}/remnant-management/outwards`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return parseJsonSafe(res, "Failed to save outward entry");
  },

  async updateOutwardQty(id: string, qty: number) {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/remnant-management/outwards/${encodeURIComponent(id)}`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ qty }),
      }
    );
    return parseJsonSafe(res, "Failed to update outward quantity");
  },

  async deleteOutward(id: string) {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/remnant-management/outwards/${encodeURIComponent(id)}`,
      {
        method: "DELETE",
      }
    );
    return parseJsonSafe(res, "Failed to delete outward entry");
  },
};
