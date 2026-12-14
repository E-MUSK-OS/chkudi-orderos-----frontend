import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface IHJWOItemRow {
  id: string;
  designSku: string;
  unit: string;
  realStock: number;
  availableStock: number;
  orderQty: number;
  rate: number;
  amount: number;
}

export interface IHJWOConsumptionRow {
  id: string;
  designMaterial: string;
  materialName: string;
  color: string;
  consumptionRate: number;
  width: string;
  gsm: string;
  partyAvailableStock: number;
  realStock: number;
  availableStock: number;
}

export interface InHouseJobWorkOrderRecord {
  id: string;
  userId: string;
  orderNo: string;
  orderDate: string;
  processName: string;
  processType: string;
  partyId?: string | null;
  partyName: string;
  partyMobile: string;
  partyAddress: string;
  items: IHJWOItemRow[];
  consumptionDetails: IHJWOConsumptionRow[];
  orderQty: number;
  totalAmount: number;
  expRequiredDate?: string | null;
  status: string;
  remarks: string;
  preparedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface IHJWOPartyOption {
  id: string;
  partyName: string;
  mobile: string;
  address: string;
}

export interface InHouseJobWorkOrdersResponse {
  records: InHouseJobWorkOrderRecord[];
  parties: IHJWOPartyOption[];
  preparedBy: string;
  nextOrderNo: string;
}

export interface SaveIHJWOPayload {
  orderNo?: string;
  orderDate: string;
  processName: string;
  processType?: string;
  partyId?: string | null;
  partyName: string;
  partyMobile?: string;
  partyAddress?: string;
  items: IHJWOItemRow[];
  consumptionDetails: IHJWOConsumptionRow[];
  expRequiredDate?: string | null;
  status?: string;
  remarks?: string;
  preparedBy?: string;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetchWithAuth(`${API_BASE_URL}/in-house-job-work-orders${path}`, init);
  const json = await res.json();
  if (!res.ok || !json?.success) {
    throw new Error(json?.message || "Job Work Order request failed.");
  }
  return json.data as T;
}

export const inHouseJobWorkOrderService = {
  getAll: () => request<InHouseJobWorkOrdersResponse>("/"),
  create: (payload: SaveIHJWOPayload) =>
    request<InHouseJobWorkOrderRecord>("/", { method: "POST", body: JSON.stringify(payload) }),
  update: (id: string, payload: Partial<SaveIHJWOPayload>) =>
    request<InHouseJobWorkOrderRecord>(`/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
  remove: (id: string) =>
    request<{ deletedId: string }>(`/${id}`, { method: "DELETE" }),
};
