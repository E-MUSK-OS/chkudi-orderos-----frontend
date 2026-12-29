import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import { CuttingPartyOption } from "../../Production/services/cuttingOrder.service";

export interface PurchaseIndraftOrderItem {
  id: string;
  sku: string;
  name: string;
  size: string;
  orderedQty: number;
  receivedQty: number;
  pendingQty: number;
  rate: number;
  amount: number;
}

export interface PurchaseIndraftPendingOrder {
  id: string;
  orderNo: string;
  orderDate: string;
  partyId: string;
  partyName: string;
  status: string;
  totalOrderedQty: number;
  totalPendingQty: number;
  items: PurchaseIndraftOrderItem[];
}

export interface PurchaseIndraftItemRow {
  orderId: string;
  orderNo: string;
  productSku: string;
  size: string;
  receivableQty: number;
  pendingQty: number;
  receivedQty: number;
  rate: number;
  amount: number;
}

export interface PurchaseIndraftBarcodeRow {
  barcode: string;
  sku?: string;
  size?: string;
  qty?: number;
}

export interface PurchaseIndraftRecord {
  id: string;
  userId: string;
  indraftNo: string;
  indraftDate: string;
  partyChallanNo: string;
  partyId: string;
  partyName: string;
  partyMobile: string;
  partyAddress: string;
  partyGst: string;
  orderIds: string[];
  orderNos: string[];
  salesQty: number;
  receivedQty: number;
  totalAmount: number;
  status: string;
  preparedBy: string;
  remarks: string;
  items: PurchaseIndraftItemRow[];
  barcodes: PurchaseIndraftBarcodeRow[];
  createdAt: string;
  updatedAt: string;
}

export interface PurchaseIndraftPayload {
  indraftNo?: string;
  indraftDate: string;
  partyChallanNo: string;
  partyId: string;
  partyName: string;
  partyMobile: string;
  partyAddress: string;
  partyGst: string;
  orderIds: string[];
  orderNos: string[];
  preparedBy: string;
  remarks: string;
  items: PurchaseIndraftItemRow[];
  barcodes: PurchaseIndraftBarcodeRow[];
}

export interface PurchaseIndraftListResponse {
  indrafts: PurchaseIndraftRecord[];
  nextIndraftNo: string;
  pendingOrders: PurchaseIndraftPendingOrder[];
  parties: CuttingPartyOption[];
  preparedBy: string;
}

async function parseJson<T>(res: Response): Promise<T> {
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json?.message || json?.error || `Request failed (${res.status})`);
  }
  return (json?.data ?? json) as T;
}

const BASE = `${API_BASE_URL}/purchase-indrafts`;

export const purchaseIndraftService = {
  async getAll(): Promise<PurchaseIndraftListResponse> {
    const res = await fetchWithAuth(BASE);
    return parseJson<PurchaseIndraftListResponse>(res);
  },

  async create(payload: PurchaseIndraftPayload): Promise<PurchaseIndraftRecord> {
    const res = await fetchWithAuth(BASE, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return parseJson<PurchaseIndraftRecord>(res);
  },

  async update(
    id: string,
    payload: PurchaseIndraftPayload
  ): Promise<PurchaseIndraftRecord> {
    const res = await fetchWithAuth(`${BASE}/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return parseJson<PurchaseIndraftRecord>(res);
  },

  async remove(id: string): Promise<{ id: string; deleted: boolean }> {
    const res = await fetchWithAuth(`${BASE}/${id}`, { method: "DELETE" });
    return parseJson<{ id: string; deleted: boolean }>(res);
  },
};
