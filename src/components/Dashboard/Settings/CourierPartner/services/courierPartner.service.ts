import { api } from "@/services/api";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import { API_BASE_URL } from "@/lib/config";
import type {
  CourierPartner,
  CourierPartnerListResponse,
  CourierPartnerPayload,
  CourierTrackingListResponse,
} from "../types/courierPartner.types";

const BASE_PATH = "/courier-partners";

export const courierPartnerService = {
  async list(params: { search?: string; page?: number; limit?: number } = {}) {
    const query = new URLSearchParams();
    if (params.search?.trim()) query.set("search", params.search.trim());
    if (params.page) query.set("page", String(params.page));
    if (params.limit) query.set("limit", String(params.limit));
    const qs = query.toString();
    const res = await api.get<{ success: boolean; data: CourierPartnerListResponse }>(
      `${BASE_PATH}${qs ? `?${qs}` : ""}`
    );
    return res.data;
  },

  async getNextCode() {
    const res = await api.get<{ success: boolean; data: { code: number } }>(
      `${BASE_PATH}/next-code`
    );
    return res.data.code;
  },

  async create(payload: CourierPartnerPayload) {
    const res = await api.post<{
      success: boolean;
      message: string;
      data: CourierPartner;
    }>(BASE_PATH, payload);
    return res;
  },

  async update(id: string, payload: Partial<CourierPartnerPayload>) {
    const res = await api.put<{
      success: boolean;
      message: string;
      data: CourierPartner;
    }>(`${BASE_PATH}/${encodeURIComponent(id)}`, payload);
    return res;
  },

  async remove(id: string) {
    const res = await api.delete<{ success: boolean; message: string }>(
      `${BASE_PATH}/${encodeURIComponent(id)}`
    );
    return res;
  },

  async uploadLogo(file: File): Promise<string> {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("subfolder", "courier-partner");

    const res = await fetchWithAuth(`${API_BASE_URL}/media/upload-company-media`, {
      method: "POST",
      body: formData,
    });
    const json = await res.json();
    if (!res.ok || !json?.url) {
      throw new Error(json?.message || "Failed to upload logo.");
    }
    return json.url;
  },

  async uploadTrackingFile(id: string, file: File) {
    const formData = new FormData();
    formData.append("file", file);

    const res = await fetchWithAuth(
      `${API_BASE_URL}${BASE_PATH}/${encodeURIComponent(id)}/tracking-numbers`,
      {
        method: "POST",
        body: formData,
      }
    );
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || "Failed to upload tracking numbers.");
    }
    return json as {
      success: boolean;
      message: string;
      data: { partner: CourierPartner; insertedCount: number; skippedCount: number };
    };
  },

  async uploadTrackingList(id: string, trackingNumbers: string[]) {
    return api.post<{
      success: boolean;
      message: string;
      data: { partner: CourierPartner; insertedCount: number; skippedCount: number };
    }>(`${BASE_PATH}/${encodeURIComponent(id)}/tracking-numbers`, {
      trackingNumbers,
    });
  },

  async listTrackingNumbers(
    id: string,
    params: { status?: "all" | "free" | "used"; page?: number; limit?: number } = {}
  ) {
    const query = new URLSearchParams();
    if (params.status) query.set("status", params.status);
    if (params.page) query.set("page", String(params.page));
    if (params.limit) query.set("limit", String(params.limit));
    const qs = query.toString();
    const res = await api.get<{ success: boolean; data: CourierTrackingListResponse }>(
      `${BASE_PATH}/${encodeURIComponent(id)}/tracking-numbers${qs ? `?${qs}` : ""}`
    );
    return res.data;
  },
};
