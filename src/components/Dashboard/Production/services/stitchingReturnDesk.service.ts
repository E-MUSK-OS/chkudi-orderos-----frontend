import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import { StitchingIssueRecord } from "./stitchingIssue.service";
import { StitchingReturnRecord } from "./stitchingReturn.service";

export interface ReturnDeskBundleRow {
  bundleNo: string;
  lotNo: string;
  productSku: string;
  partyId?: string | null;
  partyName?: string | null;
  size: string;
  issuedQty: number;
  pendingQty: number;
  receivedQty: number;
  shortQty: number;
  remark: string;
}

export interface StitchingReturnDeskRecord {
  id: string;
  userId: string;
  deskNo: string;
  entryDate: string;
  scanMode: string;
  lotNo: string;
  productSku: string;
  partyId?: string | null;
  partyName?: string | null;
  bundles: ReturnDeskBundleRow[];
  receivedQty: number;
  shortQty: number;
  remarks: string;
  preparedBy: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface StitchingReturnDeskResponse {
  records: StitchingReturnDeskRecord[];
  nextDeskNo: string;
  stitchingIssues: StitchingIssueRecord[];
  stitchingReturns: StitchingReturnRecord[];
  preparedBy: string;
}

export interface SaveStitchingReturnDeskPayload {
  deskNo?: string;
  entryDate?: string;
  scanMode?: string;
  lotNo?: string;
  productSku?: string;
  partyId?: string | null;
  partyName?: string | null;
  bundles: ReturnDeskBundleRow[];
  receivedQty: number;
  shortQty: number;
  remarks?: string;
  preparedBy?: string;
  status?: string;
}

export const stitchingReturnDeskService = {
  async getAll(): Promise<StitchingReturnDeskResponse> {
    const res = await fetchWithAuth(`${API_BASE_URL}/stitching-return-desk`);
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || "Failed to fetch Return Desk data");
    }
    return json.data;
  },

  async create(
    payload: SaveStitchingReturnDeskPayload
  ): Promise<StitchingReturnDeskRecord> {
    const res = await fetchWithAuth(`${API_BASE_URL}/stitching-return-desk`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || "Failed to save Return Desk entry");
    }
    return json.data;
  },

  async remove(id: string): Promise<void> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/stitching-return-desk/${id}`,
      { method: "DELETE" }
    );
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(json?.message || "Failed to delete Return Desk entry");
    }
  },
};
