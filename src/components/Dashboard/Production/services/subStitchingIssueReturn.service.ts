import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import { CuttingLotOption, CuttingPartyOption } from "./cuttingOrder.service";
import { StitchingIssueRecord } from "./stitchingIssue.service";

export interface SsirLotEntry {
  lotNo: string;
  productSku: string;
  qty?: number;
}

export interface SsirBundleRow {
  selected?: boolean;
  bundleNo: string;
  lotNo: string;
  productSku: string;
  size: string;
  bundleQty: number;
  mainReturnQty: number;
  pendingQty: number;
  issueQty: number;
  receivedQty: number;
  shortQty: number;
  remarks?: string;
}

export interface SsirUserOption {
  id: string;
  name: string;
}

export interface SubStitchingIssueReturnRecord {
  id: string;
  userId: string;
  srNo: string;
  entryDate: string;
  expDate?: string | null;
  recordType: string;
  entryMode: string;
  processName: string;
  lotNo: string;
  productSku: string;
  masterId?: string | null;
  masterName?: string | null;
  masterMobile?: string | null;
  masterAddress?: string | null;
  workerId?: string | null;
  workerName?: string | null;
  lots: SsirLotEntry[];
  bundles: SsirBundleRow[];
  issueQty: number;
  receivedQty: number;
  shortQty: number;
  remarks: string;
  preparedBy: string;
  issueBy?: string;
  checkedBy?: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface SubStitchingIssueReturnsResponse {
  records: SubStitchingIssueReturnRecord[];
  nextSrNo: string;
  parties: CuttingPartyOption[];
  stitchingIssues: StitchingIssueRecord[];
  lots: CuttingLotOption[];
  preparedBy: string;
  users?: SsirUserOption[];
}

export interface SaveSubStitchingIssueReturnPayload {
  srNo?: string;
  entryDate?: string;
  expDate?: string | null;
  recordType?: string;
  entryMode?: string;
  processName?: string;
  lotNo?: string;
  productSku?: string;
  masterId?: string | null;
  masterName?: string | null;
  masterMobile?: string | null;
  masterAddress?: string | null;
  workerId?: string | null;
  workerName?: string | null;
  lots?: SsirLotEntry[];
  bundles?: SsirBundleRow[];
  issueQty?: number;
  receivedQty?: number;
  shortQty?: number;
  remarks?: string;
  preparedBy?: string;
  issueBy?: string;
  checkedBy?: string;
  status?: string;
}

export const subStitchingIssueReturnService = {
  async getAll(): Promise<SubStitchingIssueReturnsResponse> {
    const res = await fetchWithAuth(`${API_BASE_URL}/sub-stitching-issue-returns`);
    const json = await res.json();
    if (!res.ok) {
      throw new Error(
        json?.message || "Failed to fetch Sub Stitching Issue & Return records"
      );
    }
    return json.data;
  },

  async create(
    payload: SaveSubStitchingIssueReturnPayload
  ): Promise<SubStitchingIssueReturnRecord> {
    const res = await fetchWithAuth(`${API_BASE_URL}/sub-stitching-issue-returns`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(
        json?.message || "Failed to create Sub Stitching Issue & Return record"
      );
    }
    return json.data;
  },

  async update(
    id: string,
    payload: SaveSubStitchingIssueReturnPayload
  ): Promise<SubStitchingIssueReturnRecord> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/sub-stitching-issue-returns/${id}`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
    const json = await res.json();
    if (!res.ok) {
      throw new Error(
        json?.message || "Failed to update Sub Stitching Issue & Return record"
      );
    }
    return json.data;
  },

  async remove(id: string): Promise<{ id: string }> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/sub-stitching-issue-returns/${id}`,
      { method: "DELETE" }
    );
    const json = await res.json();
    if (!res.ok) {
      throw new Error(
        json?.message || "Failed to delete Sub Stitching Issue & Return record"
      );
    }
    return json.data;
  },
};
