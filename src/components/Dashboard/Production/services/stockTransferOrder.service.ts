import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface StockTransferItem {
  materialId?: string;
  materialName: string;
  rate: number;
  quantity: number;
  realStock: number;
  availableStock: number;
  partyAvailableStock: number;
  unit: string;
  amount: number;
}

export interface StockTransferOrderRecord {
  id: string;
  userId: string;
  stnOrderNo: string;
  orderDate: string;
  expReqDate?: string | null;
  department: string;
  lotNo: string;
  productSku: string;
  referenceNo: string;
  partyId?: string | null;
  partyName?: string | null;
  partyMobile?: string | null;
  partyAddress?: string | null;
  partyGstin?: string | null;
  items: StockTransferItem[];
  orderQty: number;
  stnQty: number;
  totalAmount: number;
  remarks: string;
  preparedBy: string;
  status: "Pending" | "Partial" | "Completed" | string;
  createdAt?: string;
  updatedAt?: string;
}

export interface StnMaterialOption {
  id: string;
  materialName: string;
  sku: string;
  rate: number;
  realStock: number;
  availableStock: number;
  unit: string;
}

export interface StnPartyOption {
  id: string;
  partyName: string;
  mobile: string;
  address: string;
  gstin: string;
}

export interface StnLotOption {
  lotNo: string;
  productSku: string;
}

export interface StockTransferOrderListResponse {
  orders: StockTransferOrderRecord[];
  nextStnOrderNo: string;
  materials: StnMaterialOption[];
  parties: StnPartyOption[];
  lots: StnLotOption[];
  departments: string[];
  preparedBy: string;
}

export interface CreateStockTransferOrderPayload {
  stnOrderNo?: string;
  orderDate?: string;
  expReqDate?: string | null;
  department: string;
  lotNo: string;
  productSku: string;
  referenceNo: string;
  partyId?: string | null;
  partyName?: string | null;
  partyMobile?: string | null;
  partyAddress?: string | null;
  partyGstin?: string | null;
  items: StockTransferItem[];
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

export const stockTransferOrderService = {
  async getAll(): Promise<StockTransferOrderListResponse> {
    const res = await fetchWithAuth(`${API_BASE_URL}/stock-transfer-orders`);
    return handleJson<StockTransferOrderListResponse>(res);
  },

  async create(
    payload: CreateStockTransferOrderPayload
  ): Promise<StockTransferOrderRecord> {
    const res = await fetchWithAuth(`${API_BASE_URL}/stock-transfer-orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return handleJson<StockTransferOrderRecord>(res);
  },

  async update(
    id: string,
    payload: Partial<StockTransferOrderRecord> & Partial<CreateStockTransferOrderPayload>
  ): Promise<StockTransferOrderRecord> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/stock-transfer-orders/${id}`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
    return handleJson<StockTransferOrderRecord>(res);
  },

  async remove(id: string): Promise<{ id: string }> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/stock-transfer-orders/${id}`,
      {
        method: "DELETE",
      }
    );
    return handleJson<{ id: string }>(res);
  },
};
