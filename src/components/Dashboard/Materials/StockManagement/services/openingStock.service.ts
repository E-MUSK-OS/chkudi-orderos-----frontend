import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import {
  MaterialOpeningStockItem,
  OpeningStockFiltersState,
  OpeningStockStaffUser,
} from "../types/openingStock.types";

async function parseJsonSafe(res: Response, fallback: string): Promise<any> {
  const contentType = res.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    const text = await res.text();
    if (text.trim().startsWith("<")) {
      throw new Error(
        res.status === 404
          ? "Opening Stock API not found (please restart backend server)."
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

export const openingStockService = {
  async getOpeningStocks(filters?: Partial<OpeningStockFiltersState>): Promise<{
    data: {
      items: MaterialOpeningStockItem[];
      total: number;
      page: number;
      limit: number;
      groups: string[];
      units: string[];
      staffUsers: OpeningStockStaffUser[];
    };
  }> {
    const params = new URLSearchParams();
    if (filters?.mode) params.set("mode", filters.mode);
    if (filters?.search) params.set("search", filters.search);
    if (filters?.group && filters.group !== "All") params.set("group", filters.group);
    if (filters?.page) params.set("page", String(filters.page));
    if (filters?.limit) params.set("limit", String(filters.limit));

    const res = await fetchWithAuth(
      `${API_BASE_URL}/material-opening-stocks?${params.toString()}`
    );
    return parseJsonSafe(res, "Failed to load opening stock items");
  },

  async saveOpeningStock(payload: Partial<MaterialOpeningStockItem>) {
    const res = await fetchWithAuth(`${API_BASE_URL}/material-opening-stocks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await parseJsonSafe(res, "Failed to save opening stock");
    return json.data;
  },

  async updateOpeningStock(id: string, payload: Partial<MaterialOpeningStockItem>) {
    const res = await fetchWithAuth(`${API_BASE_URL}/material-opening-stocks/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await parseJsonSafe(res, "Failed to update opening stock");
    return json.data;
  },

  async deleteOpeningStock(id: string): Promise<void> {
    const res = await fetchWithAuth(`${API_BASE_URL}/material-opening-stocks/${id}`, {
      method: "DELETE",
    });
    await parseJsonSafe(res, "Failed to delete opening stock");
  },
};
