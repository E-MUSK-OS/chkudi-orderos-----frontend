import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface UploadMappingStore {
  id: string;
  marketplaceName: string;
  storeName: string;
  marketplaceLogo?: string | null;
  marketplaceAvtar?: string | null;
  totalListing: number;
}

export interface UploadMappingRecord {
  id: string;
  userId: string;
  webstoreId: string;
  channelName: string;
  webStore: string;
  marketplaceSubSku: string;
  productSkus: string;
  quantity: number;
  isCombo: boolean;
  addDate: string;
  salesRate: number;
  wrongOrDefectiveReturnPrice: number;
  status: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface UploadMappingListResponse {
  records: UploadMappingRecord[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface UploadMappingPayload {
  webstoreId: string;
  marketplaceSubSku: string;
  productSkus: string;
  quantity: number;
  isCombo: boolean;
  salesRate: number;
  wrongOrDefectiveReturnPrice: number;
  status: string;
}

export interface UploadExcelResult {
  totalRows: number;
  processed?: number;
  updated?: number;
  skipped: number;
  errors: string[];
}

async function handleJson<T>(res: Response): Promise<T> {
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json?.success === false) {
    throw new Error(json?.message || `Request failed (${res.status})`);
  }
  return (json?.data ?? json) as T;
}

async function downloadBlob(url: string, fallbackName: string): Promise<void> {
  const res = await fetchWithAuth(url);
  if (!res.ok) {
    const json = await res.json().catch(() => ({}));
    throw new Error(json?.message || `Download failed (${res.status})`);
  }
  const blob = await res.blob();
  const disposition = res.headers.get("Content-Disposition") || "";
  const match = disposition.match(/filename="?([^"]+)"?/i);
  const filename = match?.[1] || fallbackName;

  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = objectUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(objectUrl);
}

export const uploadMappingService = {
  async getStores(): Promise<UploadMappingStore[]> {
    const res = await fetchWithAuth(`${API_BASE_URL}/upload-mappings/stores`);
    return handleJson<UploadMappingStore[]>(res);
  },

  async getMappings(params: {
    webstoreId: string;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<UploadMappingListResponse> {
    const qs = new URLSearchParams({
      webstoreId: params.webstoreId,
      page: String(params.page ?? 1),
      limit: String(params.limit ?? 10),
    });
    if (params.search?.trim()) {
      qs.set("search", params.search.trim());
    }
    const res = await fetchWithAuth(`${API_BASE_URL}/upload-mappings?${qs.toString()}`);
    return handleJson<UploadMappingListResponse>(res);
  },

  async downloadBlankTemplate(webstoreId: string): Promise<void> {
    const qs = new URLSearchParams({ webstoreId });
    await downloadBlob(
      `${API_BASE_URL}/upload-mappings/template/blank?${qs.toString()}`,
      "blank-mapping-template.xlsx"
    );
  },

  async downloadExistingListings(webstoreId: string): Promise<void> {
    const qs = new URLSearchParams({ webstoreId });
    await downloadBlob(
      `${API_BASE_URL}/upload-mappings/template/existing?${qs.toString()}`,
      "existing-listings.xlsx"
    );
  },

  async uploadNewMappings(webstoreId: string, file: File): Promise<UploadExcelResult> {
    const formData = new FormData();
    formData.append("webstoreId", webstoreId);
    formData.append("file", file);
    const res = await fetchWithAuth(`${API_BASE_URL}/upload-mappings/upload-new`, {
      method: "POST",
      body: formData,
    });
    return handleJson<UploadExcelResult>(res);
  },

  async uploadSalesRate(webstoreId: string, file: File): Promise<UploadExcelResult> {
    const formData = new FormData();
    formData.append("webstoreId", webstoreId);
    formData.append("file", file);
    const res = await fetchWithAuth(`${API_BASE_URL}/upload-mappings/upload-rate`, {
      method: "POST",
      body: formData,
    });
    return handleJson<UploadExcelResult>(res);
  },

  async create(payload: UploadMappingPayload): Promise<UploadMappingRecord> {
    const res = await fetchWithAuth(`${API_BASE_URL}/upload-mappings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return handleJson<UploadMappingRecord>(res);
  },

  async update(
    id: string,
    payload: Omit<UploadMappingPayload, "webstoreId">
  ): Promise<UploadMappingRecord> {
    const res = await fetchWithAuth(`${API_BASE_URL}/upload-mappings/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return handleJson<UploadMappingRecord>(res);
  },

  async remove(id: string): Promise<{ id: string }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/upload-mappings/${id}`, {
      method: "DELETE",
    });
    return handleJson<{ id: string }>(res);
  },
};
