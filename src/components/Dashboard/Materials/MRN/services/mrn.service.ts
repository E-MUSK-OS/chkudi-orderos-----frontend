import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import {
  MaterialReturnNote,
  MrnFiltersState,
  MrnMetaData,
} from "../types/mrn.types";

async function parseJsonSafe(res: Response, fallback: string): Promise<any> {
  const contentType = res.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    const text = await res.text();
    if (text.trim().startsWith("<")) {
      throw new Error(
        res.status === 404
          ? "MRN API not found (please restart backend server)."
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

export const mrnService = {
  async getMrns(filters?: Partial<MrnFiltersState>): Promise<{
    data: {
      notes: MaterialReturnNote[];
      total: number;
      sumReturnQty: number;
      sumTotalAmount: number;
      page: number;
      limit: number;
    };
  }> {
    const params = new URLSearchParams();
    if (filters?.search) params.set("search", filters.search);
    if (filters?.party) params.set("party", filters.party);
    if (filters?.department && filters.department !== "All") {
      params.set("department", filters.department);
    }
    if (filters?.startDate) params.set("startDate", filters.startDate);
    if (filters?.endDate) params.set("endDate", filters.endDate);
    if (filters?.page) params.set("page", String(filters.page));
    if (filters?.limit) params.set("limit", String(filters.limit));

    const res = await fetchWithAuth(
      `${API_BASE_URL}/material-return-notes?${params.toString()}`
    );
    return parseJsonSafe(res, "Failed to load Material Return Notes");
  },

  async getNextMrnNo(): Promise<string> {
    const res = await fetchWithAuth(`${API_BASE_URL}/material-return-notes/next-no`);
    const json = await parseJsonSafe(res, "Failed to fetch next MRN number");
    return json?.data?.nextMrnNo || "MRN/2026-2027/1";
  },

  async getMeta(): Promise<MrnMetaData> {
    const res = await fetchWithAuth(`${API_BASE_URL}/material-return-notes/meta`);
    const json = await parseJsonSafe(res, "Failed to load MRN metadata");
    return (
      json?.data || {
        departments: [],
        baskets: [],
        lots: [],
        staffUsers: [],
      }
    );
  },

  async getMrnById(id: string): Promise<MaterialReturnNote> {
    const res = await fetchWithAuth(`${API_BASE_URL}/material-return-notes/${id}`);
    const json = await parseJsonSafe(res, "Failed to load Material Return Note");
    return json.data;
  },

  async createMrn(payload: any): Promise<MaterialReturnNote> {
    const res = await fetchWithAuth(`${API_BASE_URL}/material-return-notes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await parseJsonSafe(res, "Failed to create Material Return Note");
    return json.data;
  },

  async updateMrn(id: string, payload: any): Promise<MaterialReturnNote> {
    const res = await fetchWithAuth(`${API_BASE_URL}/material-return-notes/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await parseJsonSafe(res, "Failed to update Material Return Note");
    return json.data;
  },

  async deleteMrn(id: string): Promise<void> {
    const res = await fetchWithAuth(`${API_BASE_URL}/material-return-notes/${id}`, {
      method: "DELETE",
    });
    await parseJsonSafe(res, "Failed to delete Material Return Note");
  },
};
