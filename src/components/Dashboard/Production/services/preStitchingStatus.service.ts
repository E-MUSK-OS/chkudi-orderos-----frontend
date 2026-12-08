import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface PreStitchingLotStatusRecord {
  id: string;
  userId: string;
  lotNo: string;
  productSku: string;
  imageUrl?: string | null;
  partyId?: string | null;
  partyName: string;
  worksiteType: string;
  processName: string;
  status: string;
  hasIssue: boolean;
  hasReturn: boolean;
  issueDate?: string | null;
  lastReturnDate?: string | null;
  issueQty: number;
  returnedQty: number;
  shortQty: number;
  pendingQty: number;
  readyForStitching: number;
  issuedInStitching: number;
  createdAt: string;
  updatedAt: string;
}

export interface PreStitchingStatusResponse {
  records: PreStitchingLotStatusRecord[];
}

export const preStitchingStatusService = {
  async getAll(): Promise<PreStitchingStatusResponse> {
    const res = await fetchWithAuth(`${API_BASE_URL}/pre-stitching-status`);
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || "Failed to fetch Pre Stitching Status");
    }
    return json.data;
  },

  async updateStatus(
    lotNo: string,
    status: string
  ): Promise<{ lotNo: string; status: string }> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/pre-stitching-status/${encodeURIComponent(lotNo)}/status`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      }
    );
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || "Failed to update lot status");
    }
    return json.data;
  },
};
