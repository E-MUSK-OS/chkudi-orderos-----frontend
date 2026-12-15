import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import type { IHJWOItemRow, IHJWOConsumptionRow } from "./inHouseJobWorkOrder.service";

export interface IHJWLRayerRow {
  id: string;
  batchNo: string;
  materialName: string;
  unit: string;
  takaNo: string;
  widthInch: number;
  lengthMtr: number;
  weightKg: number;
  pcsPerLayer: number;
  layerCount: number;
  totalPcs: number;
  usedQty: number;
  shortQty: number;
  balanceQty: number;
  isPastBatch?: boolean;
}

export interface IHJWLTakaEntry {
  id: string;
  takaNo: string;
  issuedTaka: string;
  qty: number;
  returnType: string;
  basket: string;
  rackAddress: string;
  autoQc: boolean;
}

export interface IHJWLMaterialRow {
  id: string;
  materialName: string;
  unit: string;
  issuedQty: number;
  usedQty: number;
  shortQty: number;
  returnQty: number;
  stdConsumptionPerPcs: number;
  actualConsumptionPerPcs: number;
  balanceQty: number;
  remarks?: string;
  takaEntries?: IHJWLTakaEntry[];
}

export interface InHouseJobWorkLayerReturnRecord {
  id: string;
  userId: string;
  returnNo: string;
  returnDate: string;
  orderId?: string | null;
  orderNo: string;
  designSku: string;
  partyId?: string | null;
  partyName: string;
  partyMobile: string;
  partyAddress: string;
  layers: IHJWLRayerRow[];
  materials: IHJWLMaterialRow[];
  totalBatches: number;
  totalLayers: number;
  totalPcs: number;
  remarks: string;
  preparedBy: string;
  checkedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface IHJWLRPendingOrder {
  id: string;
  orderNo: string;
  orderDate: string;
  processName: string;
  partyId?: string | null;
  partyName: string;
  items: IHJWOItemRow[];
  consumptionDetails: IHJWOConsumptionRow[];
  orderQty: number;
  status: string;
}

export interface IHJWLRPartyOption {
  id: string;
  partyName: string;
  mobile: string;
  address: string;
}

export interface IHJWLRUserOption {
  id: string;
  name: string;
  username: string;
  email: string;
}

export interface InHouseJobWorkLayerReturnsResponse {
  records: InHouseJobWorkLayerReturnRecord[];
  orders: IHJWLRPendingOrder[];
  parties: IHJWLRPartyOption[];
  users: IHJWLRUserOption[];
  preparedBy: string;
  nextReturnNo: string;
}

export interface SaveIHJWLRPayload {
  returnNo?: string;
  returnDate: string;
  orderId?: string | null;
  orderNo: string;
  designSku: string;
  partyId?: string | null;
  partyName: string;
  partyMobile?: string;
  partyAddress?: string;
  layers: IHJWLRayerRow[];
  materials: IHJWLMaterialRow[];
  remarks?: string;
  preparedBy?: string;
  checkedBy?: string;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetchWithAuth(
    `${API_BASE_URL}/in-house-job-work-layer-returns${path}`,
    init
  );
  const json = await res.json();
  if (!res.ok || !json?.success) {
    throw new Error(json?.message || "Layer & Material Return request failed.");
  }
  return json.data as T;
}

export const inHouseJobWorkLayerReturnService = {
  getAll: () => request<InHouseJobWorkLayerReturnsResponse>("/"),
  create: (payload: SaveIHJWLRPayload) =>
    request<InHouseJobWorkLayerReturnRecord>("/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  update: (id: string, payload: Partial<SaveIHJWLRPayload>) =>
    request<InHouseJobWorkLayerReturnRecord>(`/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  remove: (id: string) =>
    request<{ deletedId: string }>(`/${id}`, { method: "DELETE" }),
};
