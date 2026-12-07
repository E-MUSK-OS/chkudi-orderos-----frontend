import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import {
  StockAssessmentFiltersState,
  StockAssessmentMaterialCandidate,
  StockAssessmentParty,
  StockAssessmentRecord,
} from "../types/stockAssessment.types";

async function parseJsonSafe(res: Response, fallback: string): Promise<any> {
  const contentType = res.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    const text = await res.text();
    if (text.trim().startsWith("<")) {
      throw new Error(
        res.status === 404
          ? "Stock Assessment API not found (please restart backend server)."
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

export const stockAssessmentService = {
  async getAssessments(filters?: Partial<StockAssessmentFiltersState>): Promise<{
    data: {
      items: StockAssessmentRecord[];
      total: number;
      page: number;
      limit: number;
    };
  }> {
    const params = new URLSearchParams();
    if (filters?.search) params.set("search", filters.search);
    if (filters?.status && filters.status !== "All") params.set("status", filters.status);
    if (filters?.startDate) params.set("startDate", filters.startDate);
    if (filters?.endDate) params.set("endDate", filters.endDate);
    if (filters?.page) params.set("page", String(filters.page));
    if (filters?.limit) params.set("limit", String(filters.limit));

    const res = await fetchWithAuth(
      `${API_BASE_URL}/stock-assessments?${params.toString()}`
    );
    return parseJsonSafe(res, "Failed to load stock assessments");
  },

  async getParties(): Promise<{ data: StockAssessmentParty[] }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/stock-assessments/parties`);
    return parseJsonSafe(res, "Failed to load parties");
  },

  async getPartyMaterials(
    partyName?: string,
    partyId?: string
  ): Promise<{ data: StockAssessmentMaterialCandidate[] }> {
    const params = new URLSearchParams();
    if (partyName) params.set("partyName", partyName);
    if (partyId) params.set("partyId", partyId);
    const res = await fetchWithAuth(
      `${API_BASE_URL}/stock-assessments/party-materials?${params.toString()}`
    );
    return parseJsonSafe(res, "Failed to load party materials");
  },

  async createAssessments(payload: {
    assessmentDate: string;
    partyId?: string | null;
    partyName: string;
    department?: string;
    refNo?: string;
    items: Array<{
      materialId?: string;
      variantId?: string;
      sku: string;
      unit?: string;
      availableStock: number;
      realStock: number;
      remarks?: string;
    }>;
  }) {
    const res = await fetchWithAuth(`${API_BASE_URL}/stock-assessments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return parseJsonSafe(res, "Failed to save stock assessment");
  },

  async updateAssessment(
    id: string,
    payload: { realStock: number; remarks?: string }
  ) {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/stock-assessments/${encodeURIComponent(id)}`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
    return parseJsonSafe(res, "Failed to update stock assessment");
  },

  async updateStatus(
    id: string,
    status: "Pending" | "Accepted" | "Rejected",
    pin: string
  ) {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/stock-assessments/${encodeURIComponent(id)}/status`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, pin }),
      }
    );
    return parseJsonSafe(res, "Failed to update status");
  },

  async deleteAssessment(id: string) {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/stock-assessments/${encodeURIComponent(id)}`,
      {
        method: "DELETE",
      }
    );
    return parseJsonSafe(res, "Failed to delete stock assessment");
  },
};
