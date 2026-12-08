import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import { CuttingLotOption, CuttingPartyOption } from "./cuttingOrder.service";
import {
  PreStitchingIssueRecord,
  PsiUserOption,
} from "./preStitchingIssue.service";

export interface PsrLotEntry {
  lotNo: string;
  productSku: string;
  psiNo?: string;
  bundleCount?: number;
  returnQty?: number;
  shortQty?: number;
}

export interface PsrBundleRow {
  selected?: boolean;
  bundleNo: string;
  lotNo: string;
  productSku: string;
  size: string;
  psiNo?: string;
  issuedQty?: number;
  pendingQty?: number;
  availableQty?: number;
  returnQty: number;
  shortQty: number;
  rate?: number;
  amount?: number;
  remarks?: string;
}

export interface PreStitchingReturnRecord {
  id: string;
  userId: string;
  psrNo: string;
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
  lots: PsrLotEntry[];
  bundles: PsrBundleRow[];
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

export interface PreStitchingReturnsResponse {
  returns: PreStitchingReturnRecord[];
  nextPsrNo: string;
  parties: CuttingPartyOption[];
  lots: CuttingLotOption[];
  preStitchingIssues: PreStitchingIssueRecord[];
  processOptions: string[];
  preparedBy: string;
  users?: PsiUserOption[];
}

export interface SavePreStitchingReturnPayload {
  psrNo?: string;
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
  lots?: PsrLotEntry[];
  bundles?: PsrBundleRow[];
  bundleCount?: number;
  returnQty?: number;
  shortQty?: number;
  totalAmount?: number;
  remarks?: string;
  preparedBy?: string;
  checkedBy?: string;
  status?: string;
}

export const preStitchingReturnService = {
  async getAll(): Promise<PreStitchingReturnsResponse> {
    const res = await fetchWithAuth(`${API_BASE_URL}/pre-stitching-returns`, {
      method: "GET",
    });
    const json = await res.json();
    if (!res.ok || !json?.success) {
      throw new Error(json?.message || "Failed to fetch pre stitching returns");
    }
    return json.data;
  },

  async create(
    payload: SavePreStitchingReturnPayload
  ): Promise<PreStitchingReturnRecord> {
    const res = await fetchWithAuth(`${API_BASE_URL}/pre-stitching-returns`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok || !json?.success) {
      throw new Error(json?.message || "Failed to create pre stitching return");
    }
    return json.data;
  },

  async update(
    id: string,
    payload: SavePreStitchingReturnPayload
  ): Promise<PreStitchingReturnRecord> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/pre-stitching-returns/${id}`,
      {
        method: "PUT",
        body: JSON.stringify(payload),
      }
    );
    const json = await res.json();
    if (!res.ok || !json?.success) {
      throw new Error(json?.message || "Failed to update pre stitching return");
    }
    return json.data;
  },

  async remove(id: string): Promise<{ id: string }> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/pre-stitching-returns/${id}`,
      {
        method: "DELETE",
      }
    );
    const json = await res.json();
    if (!res.ok || !json?.success) {
      throw new Error(json?.message || "Failed to delete pre stitching return");
    }
    return json.data;
  },
};
