import { api } from "@/services/api";
import type {
  ProductTaxClass,
  ProductTaxClassListResponse,
  ProductTaxClassPayload,
  ServiceTds,
  ServiceTdsListResponse,
  ServiceTdsPayload,
} from "../types/taxClass.types";

const BASE_PATH = "/tax-class";

export const taxClassService = {
  // Product Tax Class
  async listProductTaxClasses(
    params: { search?: string; page?: number; limit?: number } = {}
  ) {
    const query = new URLSearchParams();
    if (params.search?.trim()) query.set("search", params.search.trim());
    if (params.page) query.set("page", String(params.page));
    if (params.limit) query.set("limit", String(params.limit));
    const qs = query.toString();
    const res = await api.get<{ success: boolean; data: ProductTaxClassListResponse }>(
      `${BASE_PATH}/product${qs ? `?${qs}` : ""}`
    );
    return res.data;
  },

  async getNextProductTaxClassCode() {
    const res = await api.get<{ success: boolean; data: { code: number } }>(
      `${BASE_PATH}/product/next-code`
    );
    return res.data.code;
  },

  async createProductTaxClass(payload: ProductTaxClassPayload) {
    return api.post<{
      success: boolean;
      message: string;
      data: ProductTaxClass;
    }>(`${BASE_PATH}/product`, payload);
  },

  async updateProductTaxClass(
    id: string,
    payload: Partial<ProductTaxClassPayload>
  ) {
    return api.put<{
      success: boolean;
      message: string;
      data: ProductTaxClass;
    }>(`${BASE_PATH}/product/${encodeURIComponent(id)}`, payload);
  },

  async deleteProductTaxClass(id: string) {
    return api.delete<{ success: boolean; message: string }>(
      `${BASE_PATH}/product/${encodeURIComponent(id)}`
    );
  },

  // Services & TDS
  async listServiceTds(
    params: {
      search?: string;
      page?: number;
      limit?: number;
      sortField?: string;
      sortDir?: "asc" | "desc";
    } = {}
  ) {
    const query = new URLSearchParams();
    if (params.search?.trim()) query.set("search", params.search.trim());
    if (params.page) query.set("page", String(params.page));
    if (params.limit) query.set("limit", String(params.limit));
    if (params.sortField) query.set("sortField", params.sortField);
    if (params.sortDir) query.set("sortDir", params.sortDir);
    const qs = query.toString();
    const res = await api.get<{ success: boolean; data: ServiceTdsListResponse }>(
      `${BASE_PATH}/service-tds${qs ? `?${qs}` : ""}`
    );
    return res.data;
  },

  async getNextServiceTdsCode() {
    const res = await api.get<{ success: boolean; data: { code: number } }>(
      `${BASE_PATH}/service-tds/next-code`
    );
    return res.data.code;
  },

  async createServiceTds(payload: ServiceTdsPayload) {
    return api.post<{
      success: boolean;
      message: string;
      data: ServiceTds;
    }>(`${BASE_PATH}/service-tds`, payload);
  },

  async updateServiceTds(id: string, payload: Partial<ServiceTdsPayload>) {
    return api.put<{
      success: boolean;
      message: string;
      data: ServiceTds;
    }>(`${BASE_PATH}/service-tds/${encodeURIComponent(id)}`, payload);
  },

  async deleteServiceTds(id: string) {
    return api.delete<{ success: boolean; message: string }>(
      `${BASE_PATH}/service-tds/${encodeURIComponent(id)}`
    );
  },
};
