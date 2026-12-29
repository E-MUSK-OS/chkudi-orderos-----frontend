import { api } from "@/services/api";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import { API_BASE_URL } from "@/lib/config";
import type {
  RackImportResponse,
  RackStructure,
  RackStructureListResponse,
  RackStructurePayload,
} from "../types/rackStructure.types";

const BASE_PATH = "/rack-structures";

export const rackStructureService = {
  async list(params: { search?: string; page?: number; limit?: number } = {}) {
    const query = new URLSearchParams();
    if (params.search?.trim()) query.set("search", params.search.trim());
    if (params.page) query.set("page", String(params.page));
    if (params.limit) query.set("limit", String(params.limit));
    const qs = query.toString();
    const res = await api.get<{
      success: boolean;
      data: RackStructureListResponse;
    }>(`${BASE_PATH}${qs ? `?${qs}` : ""}`);
    return res.data;
  },

  async getNextCode() {
    const res = await api.get<{ success: boolean; data: { code: number } }>(
      `${BASE_PATH}/next-code`
    );
    return res.data.code;
  },

  async create(payload: RackStructurePayload) {
    return api.post<{
      success: boolean;
      message: string;
      data: RackStructure;
    }>(BASE_PATH, payload);
  },

  async update(id: string, payload: Partial<RackStructurePayload>) {
    return api.put<{
      success: boolean;
      message: string;
      data: RackStructure;
    }>(`${BASE_PATH}/${encodeURIComponent(id)}`, payload);
  },

  async remove(id: string) {
    return api.delete<{ success: boolean; message: string }>(
      `${BASE_PATH}/${encodeURIComponent(id)}`
    );
  },

  async bulkDelete(ids: string[]) {
    return api.post<{
      success: boolean;
      message: string;
      data: { deletedCount: number };
    }>(`${BASE_PATH}/bulk-delete`, { ids });
  },

  async downloadBlankTemplate() {
    const res = await fetchWithAuth(`${API_BASE_URL}${BASE_PATH}/blank-template`, {
      method: "GET",
    });
    if (!res.ok) {
      throw new Error("Failed to download blank template.");
    }
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "rack-structure-blank-template.xlsx";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },

  async importExcel(file: File) {
    const formData = new FormData();
    formData.append("file", file);

    const res = await fetchWithAuth(`${API_BASE_URL}${BASE_PATH}/import-excel`, {
      method: "POST",
      body: formData,
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || "Failed to import rack Excel file.");
    }
    return json as {
      success: boolean;
      message: string;
      data: RackImportResponse;
    };
  },
};
