import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface MPOItemRow {
  id: string;
  designMaterial: string;
  color: string;
  stnNo: string;
  lotNo: string;
  realStock: number;
  availableStock: number;
  requiredQty: number;
  shrinkPercent: number;
  orderQty: number;
  unit: string;
}

export interface MPOConsumptionRow {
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

export interface MillProcessOrderRecord {
  id: string;
  userId: string;
  orderNo: string;
  orderDate: string;
  millProcess: string;
  partyId?: string | null;
  partyName: string;
  partyMobile: string;
  partyAddress: string;
  partyGst: string;
  items: MPOItemRow[];
  consumptionDetails: MPOConsumptionRow[];
  totalRequiredQty: number;
  orderQty: number;
  stnQty: number;
  returnQty: number;
  shortQty: number;
  pendingQty: number;
  orderStns: string;
  consumeStns: string;
  orderStatus: string;
  stnStatus: string;
  expRequiredDate?: string | null;
  remarks: string;
  preparedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface MPOPartyOption {
  id: string;
  partyName: string;
  mobile: string;
  gst: string;
  address: string;
}

export interface MPOMaterialOption {
  id: string;
  label: string;
  materialName: string;
  color: string;
  unit: string;
  realStock: number;
  availableStock: number;
  width: string;
  gsm: string;
}

export interface MPOStnOption {
  id: string;
  stnNo: string;
  lotNo: string;
}

export interface MillProcessOrdersResponse {
  records: MillProcessOrderRecord[];
  parties: MPOPartyOption[];
  materials?: MPOMaterialOption[];
  stns?: MPOStnOption[];
  preparedBy: string;
  nextOrderNo: string;
}

export interface SaveMPOPayload {
  orderNo?: string;
  orderDate: string;
  millProcess: string;
  partyId?: string | null;
  partyName: string;
  partyMobile?: string;
  partyAddress?: string;
  partyGst?: string;
  items: MPOItemRow[];
  consumptionDetails: MPOConsumptionRow[];
  stnQty?: number;
  returnQty?: number;
  shortQty?: number;
  consumeStns?: string;
  orderStatus?: string;
  stnStatus?: string;
  expRequiredDate?: string | null;
  remarks?: string;
  preparedBy?: string;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetchWithAuth(`${API_BASE_URL}/mill-process-orders${path}`, init);
  const json = await res.json();
  if (!res.ok || !json?.success) {
    throw new Error(json?.message || "Mill Process Order request failed.");
  }
  return json.data as T;
}

export const millProcessOrderService = {
  getAll: () => request<MillProcessOrdersResponse>("/"),
  create: (payload: SaveMPOPayload) =>
    request<MillProcessOrderRecord>("/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  update: (id: string, payload: Partial<SaveMPOPayload>) =>
    request<MillProcessOrderRecord>(`/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  remove: (id: string) =>
    request<{ deletedId: string }>(`/${id}`, { method: "DELETE" }),
};
