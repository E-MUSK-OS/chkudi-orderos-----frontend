import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import {
  MaterialIssueNote,
  MinFiltersState,
  MinMetaData,
  MinTakaEntry,
} from "../types/min.types";

async function parseJsonSafe(res: Response, fallback: string): Promise<any> {
  const contentType = res.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    const text = await res.text();
    if (text.trim().startsWith("<")) {
      throw new Error(
        res.status === 404
          ? "MIN API not found (please restart backend server)."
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

export const minService = {
  async getMins(filters?: Partial<MinFiltersState>): Promise<{
    data: {
      notes: MaterialIssueNote[];
      total: number;
      sumIssueQty: number;
      sumTotalAmount: number;
      page: number;
      limit: number;
    };
  }> {
    const params = new URLSearchParams();
    if (filters?.search) params.set("search", filters.search);
    if (filters?.materialSku && filters.materialSku !== "All") {
      params.set("materialSku", filters.materialSku);
    }
    if (filters?.productSku) params.set("productSku", filters.productSku);
    if (filters?.lotNo) params.set("lotNo", filters.lotNo);
    if (filters?.party) params.set("party", filters.party);
    if (filters?.department && filters.department !== "All") {
      params.set("department", filters.department);
    }
    if (filters?.startDate) params.set("startDate", filters.startDate);
    if (filters?.endDate) params.set("endDate", filters.endDate);
    if (filters?.page) params.set("page", String(filters.page));
    if (filters?.limit) params.set("limit", String(filters.limit));

    const res = await fetchWithAuth(
      `${API_BASE_URL}/material-issue-notes?${params.toString()}`
    );
    return parseJsonSafe(res, "Failed to load Material Issue Notes");
  },

  async getNextMinNo(): Promise<string> {
    const res = await fetchWithAuth(`${API_BASE_URL}/material-issue-notes/next-no`);
    const json = await parseJsonSafe(res, "Failed to fetch next MIN number");
    return json?.data?.nextMinNo || "MIN/2026-2027/1";
  },

  async getMeta(): Promise<MinMetaData> {
    const res = await fetchWithAuth(`${API_BASE_URL}/material-issue-notes/meta`);
    const json = await parseJsonSafe(res, "Failed to load MIN metadata");
    return (
      json?.data || {
        departments: [],
        baskets: [],
        lots: [],
        staffUsers: [],
      }
    );
  },

  async getStockAndTakas(
    sku: string,
    excludeMinId?: string
  ): Promise<{
    realStock: number;
    availableStock: number;
    partyAvailableStock: number;
    availableTakas: MinTakaEntry[];
  }> {
    const params = new URLSearchParams();
    params.set("sku", sku);
    if (excludeMinId) params.set("excludeMinId", excludeMinId);
    const res = await fetchWithAuth(
      `${API_BASE_URL}/material-issue-notes/stock-takas?${params.toString()}`
    );
    const json = await parseJsonSafe(res, "Failed to load stock and takas");
    return (
      json?.data || {
        realStock: 0,
        availableStock: 0,
        partyAvailableStock: 0,
        availableTakas: [],
      }
    );
  },

  async getMinById(id: string): Promise<MaterialIssueNote> {
    const res = await fetchWithAuth(`${API_BASE_URL}/material-issue-notes/${id}`);
    const json = await parseJsonSafe(res, "Failed to load Material Issue Note");
    return json.data;
  },

  async createMin(payload: any): Promise<MaterialIssueNote> {
    const res = await fetchWithAuth(`${API_BASE_URL}/material-issue-notes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await parseJsonSafe(res, "Failed to create Material Issue Note");
    return json.data;
  },

  async updateMin(id: string, payload: any): Promise<MaterialIssueNote> {
    const res = await fetchWithAuth(`${API_BASE_URL}/material-issue-notes/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await parseJsonSafe(res, "Failed to update Material Issue Note");
    return json.data;
  },

  async deleteMin(id: string): Promise<void> {
    const res = await fetchWithAuth(`${API_BASE_URL}/material-issue-notes/${id}`, {
      method: "DELETE",
    });
    await parseJsonSafe(res, "Failed to delete Material Issue Note");
  },
};
