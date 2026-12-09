import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import { CuttingLotOption, CuttingPartyOption } from "./cuttingOrder.service";
import { StitchingIssueRecord } from "./stitchingIssue.service";
import {
  SsirBundleRow,
  SsirLotEntry,
  SsirUserOption,
  SubStitchingIssueReturnRecord,
} from "./subStitchingIssueReturn.service";

export interface SubStitchingReadyToReturnRecord
  extends SubStitchingIssueReturnRecord {}

export interface SubStitchingReadyToReturnResponse {
  records: SubStitchingReadyToReturnRecord[];
  nextSrNo: string;
  parties: CuttingPartyOption[];
  stitchingIssues: StitchingIssueRecord[];
  subStitchingRecords?: SubStitchingIssueReturnRecord[];
  lots: CuttingLotOption[];
  preparedBy: string;
  users?: SsirUserOption[];
}

export interface SaveSubStitchingReadyToReturnPayload {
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

export const subStitchingReadyToReturnService = {
  async getAll(): Promise<SubStitchingReadyToReturnResponse> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/sub-stitching-ready-to-return`
    );
    const json = await res.json();
    if (!res.ok) {
      throw new Error(
        json?.message || "Failed to fetch Ready To Return records"
      );
    }
    return json.data;
  },

  async create(
    payload: SaveSubStitchingReadyToReturnPayload
  ): Promise<SubStitchingReadyToReturnRecord> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/sub-stitching-ready-to-return`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
    const json = await res.json();
    if (!res.ok) {
      throw new Error(
        json?.message || "Failed to create Ready To Return record"
      );
    }
    return json.data;
  },

  async update(
    id: string,
    payload: SaveSubStitchingReadyToReturnPayload
  ): Promise<SubStitchingReadyToReturnRecord> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/sub-stitching-ready-to-return/${id}`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
    const json = await res.json();
    if (!res.ok) {
      throw new Error(
        json?.message || "Failed to update Ready To Return record"
      );
    }
    return json.data;
  },

  async remove(id: string): Promise<{ id: string }> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/sub-stitching-ready-to-return/${id}`,
      { method: "DELETE" }
    );
    const json = await res.json();
    if (!res.ok) {
      throw new Error(
        json?.message || "Failed to delete Ready To Return record"
      );
    }
    return json.data;
  },
};
