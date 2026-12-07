import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface MaterialIssueItem {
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

export interface MaterialIssueOrderRecord {
  id: string;
  userId: string;
  miOrderNo: string;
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
  items: MaterialIssueItem[];
  orderQty: number;
  issueQty: number;
  totalAmount: number;
  remarks: string;
  preparedBy: string;
  status: "Pending" | "Partial" | "Completed" | string;
  createdAt: string;
  updatedAt: string;
}

export interface MioMaterialOption {
  id: string;
  materialName: string;
  sku: string;
  rate: number;
  realStock: number;
  availableStock: number;
  unit: string;
}

export interface MioPartyOption {
  id: string;
  partyName: string;
  mobile: string;
  address: string;
  gstin: string;
}

export interface MioLotOption {
  lotNo: string;
  productSku: string;
}

export interface MaterialIssueOrderListResponse {
  orders: MaterialIssueOrderRecord[];
  nextMiOrderNo: string;
  materials: MioMaterialOption[];
  parties: MioPartyOption[];
  lots: MioLotOption[];
  departments: string[];
  preparedBy: string;
}

export interface CreateMaterialIssueOrderPayload {
  miOrderNo?: string;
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
  items: MaterialIssueItem[];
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

export const materialIssueOrderService = {
  async getAll(): Promise<MaterialIssueOrderListResponse> {
    const res = await fetchWithAuth(`${API_BASE_URL}/material-issue-orders`);
    return handleJson<MaterialIssueOrderListResponse>(res);
  },

  async create(
    payload: CreateMaterialIssueOrderPayload
  ): Promise<MaterialIssueOrderRecord> {
    const res = await fetchWithAuth(`${API_BASE_URL}/material-issue-orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return handleJson<MaterialIssueOrderRecord>(res);
  },

  async update(
    id: string,
    payload: Partial<MaterialIssueOrderRecord> & Partial<CreateMaterialIssueOrderPayload>
  ): Promise<MaterialIssueOrderRecord> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/material-issue-orders/${id}`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
    return handleJson<MaterialIssueOrderRecord>(res);
  },

  async remove(id: string): Promise<{ id: string }> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/material-issue-orders/${id}`,
      {
        method: "DELETE",
      }
    );
    return handleJson<{ id: string }>(res);
  },
};
