import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface CourierExpenseRecord {
  id: string;
  userId: string;
  date: string;
  courierPartner: string;
  orderNo: string;
  invoiceNo?: string | null;
  trackingNo?: string | null;
  weight: number;
  amount: number;
  mode: string;
  preparedBy?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface CourierExpenseListResponse {
  records: CourierExpenseRecord[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  totalWeight: number;
  totalAmount: number;
  courierPartners: string[];
}

export interface CourierExpensePayload {
  date: string;
  courierPartner: string;
  orderNo: string;
  invoiceNo?: string;
  trackingNo?: string;
  weight: number;
  amount: number;
}

export interface CourierExpenseUploadResult {
  totalRows: number;
  processed: number;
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

export const courierExpenseService = {
  async getAll(params: {
    search?: string;
    courierPartner?: string;
    startDate?: string;
    endDate?: string;
    page?: number;
    limit?: number;
  }): Promise<CourierExpenseListResponse> {
    const qs = new URLSearchParams({
      page: String(params.page ?? 1),
      limit: String(params.limit ?? 10),
    });
    if (params.search?.trim()) qs.set("search", params.search.trim());
    if (params.courierPartner?.trim()) qs.set("courierPartner", params.courierPartner.trim());
    if (params.startDate?.trim()) qs.set("startDate", params.startDate.trim());
    if (params.endDate?.trim()) qs.set("endDate", params.endDate.trim());

    const res = await fetchWithAuth(`${API_BASE_URL}/courier-expenses?${qs.toString()}`);
    return handleJson<CourierExpenseListResponse>(res);
  },

  async getById(id: string): Promise<{
    record: CourierExpenseRecord;
    courierPartners: string[];
  }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/courier-expenses/${id}`);
    return handleJson<{ record: CourierExpenseRecord; courierPartners: string[] }>(res);
  },

  async create(payload: CourierExpensePayload): Promise<CourierExpenseRecord> {
    const res = await fetchWithAuth(`${API_BASE_URL}/courier-expenses`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return handleJson<CourierExpenseRecord>(res);
  },

  async update(id: string, payload: CourierExpensePayload): Promise<CourierExpenseRecord> {
    const res = await fetchWithAuth(`${API_BASE_URL}/courier-expenses/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return handleJson<CourierExpenseRecord>(res);
  },

  async remove(id: string): Promise<{ id: string }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/courier-expenses/${id}`, {
      method: "DELETE",
    });
    return handleJson<{ id: string }>(res);
  },

  async downloadSellerShippingOrders(courierPartner: string): Promise<void> {
    const qs = new URLSearchParams();
    if (courierPartner?.trim()) qs.set("courierPartner", courierPartner.trim());

    const res = await fetchWithAuth(
      `${API_BASE_URL}/courier-expenses/download-orders?${qs.toString()}`
    );
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      throw new Error(json?.message || `Download failed (${res.status})`);
    }
    const blob = await res.blob();
    const disposition = res.headers.get("Content-Disposition") || "";
    const match = disposition.match(/filename="?([^"]+)"?/i);
    const filename = match?.[1] || "seller-shipping-orders.xlsx";

    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  },

  async uploadSheet(
    courierPartner: string,
    file: File
  ): Promise<CourierExpenseUploadResult> {
    const formData = new FormData();
    formData.append("courierPartner", courierPartner);
    formData.append("file", file);

    const res = await fetchWithAuth(`${API_BASE_URL}/courier-expenses/upload-sheet`, {
      method: "POST",
      body: formData,
    });
    return handleJson<CourierExpenseUploadResult>(res);
  },
};
