import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import {
  CuttingLotOption,
  CuttingMaterialOption,
  CuttingOrderRecord,
  CuttingPartyOption,
} from "./cuttingOrder.service";

export interface CplrLotEntry {
  lotNo: string;
  productSku: string;
  cuttingOrderNo?: string;
  batches?: number;
  layers?: number;
  pcs?: number;
}

export interface CplrLayerRow {
  batchNo?: string;
  receivedDate?: string;
  lotNo?: string;
  productSku?: string;
  size?: string;
  materialId?: string;
  materialName: string;
  unit: string;
  takaTukda?: string;
  widthInch?: number;
  lengthMtr?: number;
  weightKg?: number;
  pcsPerLayer: number;
  layerCount: number;
  totalPcs: number;
  usedQty?: number;
  shortQty?: number;
  balanceQty?: number;
  layers?: number;
  pcs?: number;
  sizeConfig?: Record<string, Record<string, number>>;
  remarks?: string;
}

export interface CplrTakaEntry {
  selected?: boolean;
  takaNo: string;
  issuedTaka: string;
  qty: number;
  returnType: string;
  basket: string;
  rackAddress: string;
  autoQc: boolean;
}

export interface CplrReturnMaterialRow {
  materialId?: string;
  materialName: string;
  unit?: string;
  issuedQty: number;
  usedQty: number;
  shortQty: number;
  returnQty: number;
  consumptionPerPcs: number;
  balanceQty: number;
  isReturned?: boolean;
  takaDetails?: CplrTakaEntry[];
  wastageQty?: number;
  remarks?: string;
}

export interface CuttingLayerReturnRecord {
  id: string;
  userId: string;
  cplrNo: string;
  entryDate: string;
  worksiteType: string;
  lotNo: string;
  productSku: string;
  partyId?: string | null;
  partyName?: string | null;
  partyMobile?: string | null;
  partyAddress?: string | null;
  partyGstin?: string | null;
  lots: CplrLotEntry[];
  layerDetails: CplrLayerRow[];
  returnMaterials: CplrReturnMaterialRow[];
  noOfBatch: number;
  noOfLayers: number;
  noOfPcs: number;
  remarks: string;
  preparedBy: string;
  checkedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CuttingLayerReturnListResponse {
  records: CuttingLayerReturnRecord[];
  nextCplrNo: string;
  materials: CuttingMaterialOption[];
  parties: CuttingPartyOption[];
  lots: CuttingLotOption[];
  cuttingOrders: CuttingOrderRecord[];
  preparedBy: string;
}

export interface CreateCuttingLayerReturnPayload {
  cplrNo?: string;
  entryDate?: string;
  worksiteType?: string;
  lotNo?: string;
  productSku?: string;
  partyId?: string | null;
  partyName?: string | null;
  partyMobile?: string | null;
  partyAddress?: string | null;
  partyGstin?: string | null;
  lots: CplrLotEntry[];
  layerDetails: CplrLayerRow[];
  returnMaterials: CplrReturnMaterialRow[];
  noOfBatch?: number;
  noOfLayers?: number;
  noOfPcs?: number;
  remarks?: string;
  preparedBy?: string;
  checkedBy?: string;
}

export const cuttingLayerReturnService = {
  async getAll(): Promise<CuttingLayerReturnListResponse> {
    const res = await fetchWithAuth(`${API_BASE_URL}/cutting-layer-returns`);
    const json = await res.json();
    if (!res.ok)
      throw new Error(json?.message || "Failed to fetch Layer & Return records");
    return json.data;
  },

  async create(
    payload: CreateCuttingLayerReturnPayload
  ): Promise<CuttingLayerReturnRecord> {
    const res = await fetchWithAuth(`${API_BASE_URL}/cutting-layer-returns`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok)
      throw new Error(json?.message || "Failed to create Layer & Return record");
    return json.data;
  },

  async update(
    id: string,
    payload: Partial<CreateCuttingLayerReturnPayload>
  ): Promise<CuttingLayerReturnRecord> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/cutting-layer-returns/${id}`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
    const json = await res.json();
    if (!res.ok)
      throw new Error(json?.message || "Failed to update Layer & Return record");
    return json.data;
  },

  async remove(id: string): Promise<void> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/cutting-layer-returns/${id}`,
      {
        method: "DELETE",
      }
    );
    const json = await res.json();
    if (!res.ok)
      throw new Error(json?.message || "Failed to delete Layer & Return record");
  },
};
