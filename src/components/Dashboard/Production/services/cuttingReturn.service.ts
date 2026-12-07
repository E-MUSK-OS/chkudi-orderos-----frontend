import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import {
  CuttingLotOption,
  CuttingOrderRecord,
  CuttingPartyOption,
} from "./cuttingOrder.service";

import { CuttingLayerReturnRecord } from "./cuttingLayerReturn.service";

export interface CprLotEntry {
  lotNo: string;
  productSku: string;
  cuttingOrderNo?: string;
}

export interface CprBundleRow {
  selected?: boolean;
  batchNo?: string;
  date?: string;
  noOfTaka?: number;
  noOfLayer?: number;
  layerPerPcs?: number;
  layerConfig?: string;
  sizeConfig?: Record<string, Record<string, number>>;
  cutQty?: number;
  bundleNo: string;
  lotNo: string;
  productSku: string;
  size: string;
  returnQty: number;
  shortQty: number;
  remarks?: string;
}

export interface CprSizeBundleEntry {
  bundleNo: string;
  qty: number;
  shortQty: number;
  remark: string;
}

export interface CprSizeDetailRow {
  size: string;
  orderQty: number;
  pendingQty: number;
  bundleCount: number;
  receivedQty: number;
  shortQty: number;
  rate: number;
  amount: number;
  bundleEntries?: CprSizeBundleEntry[];
}

export interface CprJobWorkDispatch {
  id: string;
  partyId?: string | null;
  partyName: string;
  worksiteType: string;
  processName: string;
  dispatchDate: string;
  bundleCount: number;
  qty: number;
  remarks?: string;
  createdAt: string;
}

export interface CuttingReturnRecord {
  id: string;
  userId: string;
  cprNo: string;
  returnDate: string;
  worksiteType: string;
  bundleMode?: string;
  lotNo: string;
  productSku: string;
  partyId?: string | null;
  partyName?: string | null;
  partyMobile?: string | null;
  partyAddress?: string | null;
  partyGstin?: string | null;
  lots: CprLotEntry[];
  bundles: CprBundleRow[];
  sizeDetails?: CprSizeDetailRow[];
  bundleCount: number;
  returnQty: number;
  shortQty: number;
  totalAmount?: number;
  remarks: string;
  preparedBy: string;
  checkedBy?: string;
  cuttingOrderStatus?: string;
  jobWorkDispatches?: CprJobWorkDispatch[];
  createdAt: string;
  updatedAt: string;
}

export interface CuttingReturnListResponse {
  records: CuttingReturnRecord[];
  nextCprNo: string;
  parties: CuttingPartyOption[];
  lots: CuttingLotOption[];
  cuttingOrders: CuttingOrderRecord[];
  layerReturns?: CuttingLayerReturnRecord[];
  preparedBy: string;
}

export interface CreateCuttingReturnPayload {
  cprNo?: string;
  returnDate?: string;
  worksiteType?: string;
  bundleMode?: string;
  lotNo?: string;
  productSku?: string;
  partyId?: string | null;
  partyName?: string | null;
  partyMobile?: string | null;
  partyAddress?: string | null;
  partyGstin?: string | null;
  lots: CprLotEntry[];
  bundles: CprBundleRow[];
  sizeDetails?: CprSizeDetailRow[];
  bundleCount?: number;
  returnQty?: number;
  shortQty?: number;
  totalAmount?: number;
  remarks?: string;
  preparedBy?: string;
  checkedBy?: string;
  cuttingOrderStatus?: string;
  jobWorkDispatches?: CprJobWorkDispatch[];
}

export const cuttingReturnService = {
  async getAll(): Promise<CuttingReturnListResponse> {
    const res = await fetchWithAuth(`${API_BASE_URL}/cutting-returns`);
    const json = await res.json();
    if (!res.ok)
      throw new Error(json?.message || "Failed to fetch Cutting Return records");
    return json.data;
  },

  async create(
    payload: CreateCuttingReturnPayload
  ): Promise<CuttingReturnRecord> {
    const res = await fetchWithAuth(`${API_BASE_URL}/cutting-returns`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok)
      throw new Error(json?.message || "Failed to create Cutting Return");
    return json.data;
  },

  async update(
    id: string,
    payload: Partial<CreateCuttingReturnPayload>
  ): Promise<CuttingReturnRecord> {
    const res = await fetchWithAuth(`${API_BASE_URL}/cutting-returns/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok)
      throw new Error(json?.message || "Failed to update Cutting Return");
    return json.data;
  },

  async remove(id: string): Promise<void> {
    const res = await fetchWithAuth(`${API_BASE_URL}/cutting-returns/${id}`, {
      method: "DELETE",
    });
    const json = await res.json();
    if (!res.ok)
      throw new Error(json?.message || "Failed to delete Cutting Return");
  },
};
