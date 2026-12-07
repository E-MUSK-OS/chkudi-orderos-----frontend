import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface CuttingSizeRow {
  size: string;
  target: number;
  pending: number;
  order: number;
}

export interface CuttingOrderItem {
  materialId?: string;
  materialName: string;
  rate: number;
  quantity: number;
  avgConsumption?: number;
  requiredQty?: number;
  realStock: number;
  availableStock: number;
  partyAvailableStock?: number;
  issueQty?: number;
  width?: number;
  gsm?: number;
  alteration?: number;
  unit: string;
  amount: number;
}

export interface CuttingOrderRecord {
  id: string;
  userId: string;
  orderNo: string;
  orderDate: string;
  expReqDate?: string | null;
  worksiteType?: string;
  lotNo: string;
  productSku: string;
  referenceNo: string;
  partyId?: string | null;
  partyName?: string | null;
  partyMobile?: string | null;
  partyAddress?: string | null;
  partyGstin?: string | null;
  sizes?: CuttingSizeRow[];
  items: CuttingOrderItem[];
  orderQty: number;
  cutQty: number;
  totalAmount: number;
  remarks: string;
  preparedBy: string;
  status: "Open" | "Paused" | "Closed" | "Pending" | "Partial" | "Completed" | string;
  createdAt: string;
  updatedAt: string;
}

export interface CuttingMaterialOption {
  id: string;
  materialName: string;
  sku: string;
  rate: number;
  realStock: number;
  availableStock: number;
  unit: string;
  width?: number;
  gsm?: number;
  brand?: string;
}

export interface CuttingPartyOption {
  id: string;
  partyName: string;
  mobile: string;
  address: string;
  gstin: string;
}

export interface CuttingLotOption {
  lotNo: string;
  productSku: string;
  category?: string;
  color?: string;
  imageUrl?: string | null;
  totalQty?: number;
  sizes?: Array<{ size: string; qty: number }>;
  partyName?: string;
  status?: string;
  startDate?: string | null;
}

export interface CuttingOrderListResponse {
  orders: CuttingOrderRecord[];
  nextOrderNo: string;
  materials: CuttingMaterialOption[];
  parties: CuttingPartyOption[];
  lots: CuttingLotOption[];
  preparedBy: string;
}

export interface CreateCuttingOrderPayload {
  orderNo?: string;
  orderDate?: string;
  expReqDate?: string | null;
  worksiteType?: string;
  lotNo: string;
  productSku: string;
  referenceNo: string;
  partyId?: string | null;
  partyName?: string | null;
  partyMobile?: string | null;
  partyAddress?: string | null;
  partyGstin?: string | null;
  sizes?: CuttingSizeRow[];
  items: CuttingOrderItem[];
  remarks: string;
  preparedBy: string;
}

async function handleJson<T>(res: Response): Promise<T> {
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json?.success === false) {
    throw new Error(json?.message || `Request failed (${res.status})`);
  }
  return (json?.data ?? json) as T;
}

export const cuttingOrderService = {
  async getAll(): Promise<CuttingOrderListResponse> {
    const res = await fetchWithAuth(`${API_BASE_URL}/cutting-orders`);
    return handleJson<CuttingOrderListResponse>(res);
  },

  async create(
    payload: CreateCuttingOrderPayload
  ): Promise<CuttingOrderRecord> {
    const res = await fetchWithAuth(`${API_BASE_URL}/cutting-orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return handleJson<CuttingOrderRecord>(res);
  },

  async update(
    id: string,
    payload: Partial<CuttingOrderRecord> & Partial<CreateCuttingOrderPayload>
  ): Promise<CuttingOrderRecord> {
    const res = await fetchWithAuth(`${API_BASE_URL}/cutting-orders/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return handleJson<CuttingOrderRecord>(res);
  },

  async remove(id: string): Promise<{ id: string }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/cutting-orders/${id}`, {
      method: "DELETE",
    });
    return handleJson<{ id: string }>(res);
  },
};
