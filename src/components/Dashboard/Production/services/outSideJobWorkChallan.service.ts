import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface OutSideJobWorkChallanItem {
  orderId?: string;
  orderNo?: string;
  lotNo: string;
  productSku: string;
  size: string;
  hsnCode: string;
  orderQty?: number;
  qty: number;
  shortQty: number;
  rate: number;
  amount: number;
  unit?: string;
  partyChallanNo?: string;
}

export interface OutSideJobWorkChallanRecord {
  id: string;
  challanNo: string;
  challanDate: string;
  partyChallanNo: string;
  partyId: string;
  partyName: string;
  partyMobile: string;
  partyAddress: string;
  partyGst: string;
  preparedBy: string;
  remarks: string;
  status: string;
  totalQty: number;
  items: OutSideJobWorkChallanItem[];
  createdAt?: string;
  updatedAt?: string;
}

export interface OutSideJobWorkPendingOrder {
  id: string;
  orderNo: string;
  orderDate: string;
  lotNo: string;
  productSku: string;
  partyId: string;
  partyName: string;
  orderQty: number;
  receivedQty: number;
  pendingQty: number;
  status: string;
  items: Array<{
    lotNo?: string;
    productSku?: string;
    sku?: string;
    size?: string;
    hsnCode?: string;
    orderQty?: number;
    receivedQty?: number;
    rate?: number;
    unit?: string;
  }>;
}

export interface OutSideJobWorkChallanBootstrap {
  challans: OutSideJobWorkChallanRecord[];
  nextChallanNo: string;
  pendingOrders: OutSideJobWorkPendingOrder[];
  parties: Array<{
    id: string;
    name: string;
    mobile?: string;
    gst?: string;
    address?: string;
  }>;
  preparedBy: Array<{ id: string; name: string }>;
}

export interface OutSideJobWorkChallanPayload {
  challanNo?: string;
  challanDate: string;
  partyChallanNo?: string;
  partyId: string;
  partyName: string;
  partyMobile?: string;
  partyAddress?: string;
  partyGst?: string;
  preparedBy?: string;
  remarks?: string;
  status?: string;
  totalQty?: number;
  items: OutSideJobWorkChallanItem[];
}

export const outSideJobWorkChallanService = {
  async getAll(): Promise<OutSideJobWorkChallanBootstrap> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/out-side-job-work-challans`,
      { method: "GET" }
    );
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json?.success === false) {
      throw new Error(json?.message || "Failed to load Job Work Challans");
    }
    return (json?.data ?? json) as OutSideJobWorkChallanBootstrap;
  },

  async getById(id: string): Promise<OutSideJobWorkChallanRecord> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/out-side-job-work-challans/${encodeURIComponent(id)}`,
      { method: "GET" }
    );
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json?.success === false) {
      throw new Error(json?.message || "Failed to load Job Work Challan");
    }
    return (json?.data ?? json) as OutSideJobWorkChallanRecord;
  },

  async create(
    payload: OutSideJobWorkChallanPayload
  ): Promise<OutSideJobWorkChallanRecord> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/out-side-job-work-challans`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json?.success === false) {
      throw new Error(json?.message || "Failed to create Job Work Challan");
    }
    return (json?.data ?? json) as OutSideJobWorkChallanRecord;
  },

  async update(
    id: string,
    payload: Partial<OutSideJobWorkChallanPayload>
  ): Promise<OutSideJobWorkChallanRecord> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/out-side-job-work-challans/${encodeURIComponent(id)}`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json?.success === false) {
      throw new Error(json?.message || "Failed to update Job Work Challan");
    }
    return (json?.data ?? json) as OutSideJobWorkChallanRecord;
  },

  async remove(id: string): Promise<void> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/out-side-job-work-challans/${encodeURIComponent(id)}`,
      { method: "DELETE" }
    );
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json?.success === false) {
      throw new Error(json?.message || "Failed to delete Job Work Challan");
    }
  },
};
