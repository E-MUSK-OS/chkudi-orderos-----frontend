import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import { CuttingLotOption, CuttingPartyOption } from "./cuttingOrder.service";
import { StitchingIssueRecord } from "./stitchingIssue.service";

export interface SrLotEntry {
  lotNo: string;
  productSku: string;
  spiNo?: string;
  bundleCount?: number;
  returnQty?: number;
  shortQty?: number;
}

export interface SrBundleRow {
  selected?: boolean;
  bundleNo: string;
  lotNo: string;
  productSku: string;
  size: string;
  spiNo?: string;
  issuedQty?: number;
  pendingQty?: number;
  availableQty?: number;
  returnQty: number;
  shortQty: number;
  rate?: number;
  amount?: number;
  remarks?: string;
}

export interface SrUserOption {
  id: string;
  name: string;
}

export interface StitchingReturnRecord {
  id: string;
  userId: string;
  sprNo: string;
  returnDate: string;
  worksiteType: string;
  processName: string;
  partyChallanNo?: string;
  processRate?: number;
  returnMode: string;
  lotNo: string;
  productSku: string;
  partyId?: string | null;
  partyName?: string | null;
  partyMobile?: string | null;
  partyAddress?: string | null;
  partyGstin?: string | null;
  lots: SrLotEntry[];
  bundles: SrBundleRow[];
  bundleCount: number;
  returnQty: number;
  shortQty: number;
  totalAmount?: number;
  remarks: string;
  preparedBy: string;
  checkedBy?: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface StitchingReturnsResponse {
  returns: StitchingReturnRecord[];
  nextSprNo: string;
  parties: CuttingPartyOption[];
  lots: CuttingLotOption[];
  stitchingIssues: StitchingIssueRecord[];
  processOptions: string[];
  preparedBy: string;
  users?: SrUserOption[];
}

export interface SaveStitchingReturnPayload {
  sprNo?: string;
  returnDate?: string;
  worksiteType?: string;
  processName?: string;
  partyChallanNo?: string;
  processRate?: number;
  returnMode?: string;
  lotNo?: string;
  productSku?: string;
  partyId?: string | null;
  partyName?: string | null;
  partyMobile?: string | null;
  partyAddress?: string | null;
  partyGstin?: string | null;
  lots?: SrLotEntry[];
  bundles?: SrBundleRow[];
  bundleCount?: number;
  returnQty?: number;
  shortQty?: number;
  totalAmount?: number;
  remarks?: string;
  preparedBy?: string;
  checkedBy?: string;
  status?: string;
}

export const stitchingReturnService = {
  async getAll(): Promise<StitchingReturnsResponse> {
    const res = await fetchWithAuth(`${API_BASE_URL}/stitching-returns`);
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || "Failed to fetch Stitching Returns");
    }
    return json.data;
  },

  async create(payload: SaveStitchingReturnPayload): Promise<StitchingReturnRecord> {
    const res = await fetchWithAuth(`${API_BASE_URL}/stitching-returns`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || "Failed to create Stitching Return");
    }
    return json.data;
  },

  async update(
    id: string,
    payload: SaveStitchingReturnPayload
  ): Promise<StitchingReturnRecord> {
    const res = await fetchWithAuth(`${API_BASE_URL}/stitching-returns/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || "Failed to update Stitching Return");
    }
    return json.data;
  },

  async remove(id: string): Promise<void> {
    const res = await fetchWithAuth(`${API_BASE_URL}/stitching-returns/${id}`, {
      method: "DELETE",
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(json?.message || "Failed to delete Stitching Return");
    }
  },
};
