import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import {
  QcFiltersState,
  QcPendingItem,
  QcStaffUser,
  QualityCheckRecord,
} from "../types/qc.types";

async function parseJsonSafe(res: Response, fallback: string): Promise<any> {
  const contentType = res.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    const text = await res.text();
    if (text.trim().startsWith("<")) {
      throw new Error(
        res.status === 404
          ? "Quality Check API not found (please restart backend server)."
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

export const qcService = {
  async getPending(filters?: Partial<QcFiltersState> & { source?: string; materialSku?: string }): Promise<{
    data: {
      items: QcPendingItem[];
      total: number;
      page: number;
      limit: number;
      sources: string[];
      refNos: string[];
      materials: string[];
    };
  }> {
    const params = new URLSearchParams();
    if (filters?.category && filters.category !== "All") params.set("category", filters.category);
    if (filters?.takaNo) params.set("takaNo", filters.takaNo);
    if (filters?.refNo) params.set("refNo", filters.refNo);
    if (filters?.isIssued && filters.isIssued !== "All") params.set("isIssued", filters.isIssued);
    if (filters?.source) params.set("source", filters.source);
    if (filters?.materialSku) params.set("materialSku", filters.materialSku);
    if (filters?.startDate) params.set("startDate", filters.startDate);
    if (filters?.endDate) params.set("endDate", filters.endDate);
    if (filters?.search) params.set("search", filters.search);
    if (filters?.page) params.set("page", String(filters.page));
    if (filters?.limit) params.set("limit", String(filters.limit));

    const res = await fetchWithAuth(
      `${API_BASE_URL}/quality-checks/pending?${params.toString()}`
    );
    return parseJsonSafe(res, "Failed to load pending quality checks");
  },

  async getCompleted(filters?: Partial<QcFiltersState>): Promise<{
    data: {
      items: QualityCheckRecord[];
      total: number;
      page: number;
      limit: number;
    };
  }> {
    const params = new URLSearchParams();
    if (filters?.category && filters.category !== "All") params.set("category", filters.category);
    if (filters?.qcType && filters.qcType !== "All") params.set("qcType", filters.qcType);
    if (filters?.isIssued && filters.isIssued !== "All") params.set("isIssued", filters.isIssued);
    if (filters?.takaNo) params.set("takaNo", filters.takaNo);
    if (filters?.refNo) params.set("refNo", filters.refNo);
    if (filters?.startDate) params.set("startDate", filters.startDate);
    if (filters?.endDate) params.set("endDate", filters.endDate);
    if (filters?.search) params.set("search", filters.search);
    if (filters?.page) params.set("page", String(filters.page));
    if (filters?.limit) params.set("limit", String(filters.limit));

    const res = await fetchWithAuth(
      `${API_BASE_URL}/quality-checks/completed?${params.toString()}`
    );
    return parseJsonSafe(res, "Failed to load completed quality checks");
  },

  async getNextQcNo(): Promise<string> {
    const res = await fetchWithAuth(`${API_BASE_URL}/quality-checks/next-no`);
    const json = await parseJsonSafe(res, "Failed to fetch next QC number");
    return json?.data?.nextQcNo || "QC/2026-2027/1";
  },

  async getMeta(): Promise<{ staffUsers: QcStaffUser[] }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/quality-checks/meta`);
    const json = await parseJsonSafe(res, "Failed to load QC metadata");
    return json?.data || { staffUsers: [] };
  },

  async getQcById(id: string): Promise<QualityCheckRecord> {
    const res = await fetchWithAuth(`${API_BASE_URL}/quality-checks/${id}`);
    const json = await parseJsonSafe(res, "Failed to load quality check");
    return json.data;
  },

  async createQc(payload: any): Promise<QualityCheckRecord> {
    const res = await fetchWithAuth(`${API_BASE_URL}/quality-checks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await parseJsonSafe(res, "Failed to save quality check");
    return json.data;
  },

  async createBatchQc(items: any[]): Promise<QualityCheckRecord[]> {
    const res = await fetchWithAuth(`${API_BASE_URL}/quality-checks/batch`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items }),
    });
    const json = await parseJsonSafe(res, "Failed to save batch quality checks");
    return json.data || [];
  },

  async updateQc(id: string, payload: any): Promise<QualityCheckRecord> {
    const res = await fetchWithAuth(`${API_BASE_URL}/quality-checks/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await parseJsonSafe(res, "Failed to update quality check");
    return json.data;
  },

  async deleteQc(id: string): Promise<void> {
    const res = await fetchWithAuth(`${API_BASE_URL}/quality-checks/${id}`, {
      method: "DELETE",
    });
    await parseJsonSafe(res, "Failed to delete quality check");
  },
};
