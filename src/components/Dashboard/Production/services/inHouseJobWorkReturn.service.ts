import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import type { IHJWOItemRow } from "./inHouseJobWorkOrder.service";
import type { IHJWLRayerRow } from "./inHouseJobWorkLayerReturn.service";

export interface IHJWRBatchRow {
  id: string;
  selected: boolean;
  batchNo: string;
  date: string;
  noOfTaka: number;
  noOfLayer: number;
  layerPerPcs: number;
  layerConfig: string;
  cutQty: number;
}

export interface IHJWRBundleRow {
  id: string;
  noOfBundle: number;
  pcsPerBundle: number;
  totalQty: number;
  shortQty: number;
}

export interface IHJWRItemRow {
  id: string;
  size: string;
  orderQty: number;
  pendingQty: number;
  detail: string;
  noOfItems: number;
  receivedQty: number;
  shortQty: number;
  rate: number;
  amount: number;
  bundleDetails?: IHJWRBundleRow[];
}

export interface InHouseJobWorkReturnRecord {
  id: string;
  userId: string;
  returnNo: string;
  returnDate: string;
  entryMode: string;
  status?: string;
  orderId?: string | null;
  orderNo: string;
  designSku: string;
  partyId?: string | null;
  partyName: string;
  partyMobile: string;
  partyAddress: string;
  batches: IHJWRBatchRow[];
  items: IHJWRItemRow[];
  totalItems: number;
  totalReturnQty: number;
  totalShortQty: number;
  totalAmount: number;
  remarks: string;
  preparedBy: string;
  checkedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface IHJWRPendingOrder {
  id: string;
  orderNo: string;
  orderDate: string;
  partyId?: string | null;
  partyName: string;
  items: IHJWOItemRow[];
  orderQty: number;
  status: string;
}

export interface IHJWRLayerReturnSource {
  id: string;
  returnNo: string;
  returnDate: string;
  orderId?: string | null;
  orderNo: string;
  designSku: string;
  partyId?: string | null;
  partyName: string;
  layers: IHJWLRayerRow[];
}

export interface IHJWRPartyOption {
  id: string;
  partyName: string;
  mobile: string;
  address: string;
}

export interface IHJWRUserOption {
  id: string;
  name: string;
  username: string;
  email: string;
}

export interface InHouseJobWorkReturnsResponse {
  records: InHouseJobWorkReturnRecord[];
  orders: IHJWRPendingOrder[];
  layerReturns: IHJWRLayerReturnSource[];
  parties: IHJWRPartyOption[];
  users: IHJWRUserOption[];
  preparedBy: string;
  nextReturnNo: string;
}

export interface SaveIHJWRPayload {
  returnNo?: string;
  returnDate: string;
  entryMode?: string;
  status?: string;
  orderId?: string | null;
  orderNo: string;
  designSku: string;
  partyId?: string | null;
  partyName: string;
  partyMobile?: string;
  partyAddress?: string;
  batches: IHJWRBatchRow[];
  items: IHJWRItemRow[];
  remarks?: string;
  preparedBy?: string;
  checkedBy?: string;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetchWithAuth(`${API_BASE_URL}/in-house-job-work-returns${path}`, init);
  const json = await res.json();
  if (!res.ok || !json?.success) {
    throw new Error(json?.message || "Job Work Return request failed.");
  }
  return json.data as T;
}

export const inHouseJobWorkReturnService = {
  getAll: () => request<InHouseJobWorkReturnsResponse>("/"),
  create: (payload: SaveIHJWRPayload) =>
    request<InHouseJobWorkReturnRecord>("/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  update: (id: string, payload: Partial<SaveIHJWRPayload>) =>
    request<InHouseJobWorkReturnRecord>(`/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  remove: (id: string) =>
    request<{ deletedId: string }>(`/${id}`, { method: "DELETE" }),
};
