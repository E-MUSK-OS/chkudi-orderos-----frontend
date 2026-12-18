import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface OutSideJobWorkOrderRecord {
  id: string;
  userId?: string;
  orderNo: string;
  orderDate: string;
  lotNo: string;
  productSku: string;
  partyId: string;
  partyName: string;
  partyMobile: string;
  orderQty: number;
  receivedQty: number;
  pendingQty: number;
  status: string;
  source: string;
  remarks: string;
  items?: unknown[];
  createdAt?: string;
  updatedAt?: string;
}

export interface OutSideJobWorkOrdersPayload {
  orders: OutSideJobWorkOrderRecord[];
  nextOrderNo: string;
}

async function parseJson<T>(res: Response, fallbackMsg: string): Promise<T> {
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json?.success === false) {
    throw new Error(json?.message || fallbackMsg);
  }
  return (json?.data ?? json) as T;
}

export const outSideJobWorkOrderService = {
  async getAll(): Promise<OutSideJobWorkOrdersPayload> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/out-side-job-work-orders`,
      { method: "GET" }
    );
    return parseJson<OutSideJobWorkOrdersPayload>(
      res,
      "Failed to load Job Work Orders"
    );
  },

  async create(
    payload: Partial<OutSideJobWorkOrderRecord>
  ): Promise<OutSideJobWorkOrderRecord> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/out-side-job-work-orders`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
    return parseJson<OutSideJobWorkOrderRecord>(
      res,
      "Failed to create Job Work Order"
    );
  },

  async update(
    id: string,
    payload: Partial<OutSideJobWorkOrderRecord>
  ): Promise<OutSideJobWorkOrderRecord> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/out-side-job-work-orders/${id}`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
    return parseJson<OutSideJobWorkOrderRecord>(
      res,
      "Failed to update Job Work Order"
    );
  },

  async remove(id: string): Promise<void> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/out-side-job-work-orders/${id}`,
      { method: "DELETE" }
    );
    await parseJson(res, "Failed to delete Job Work Order");
  },
};
