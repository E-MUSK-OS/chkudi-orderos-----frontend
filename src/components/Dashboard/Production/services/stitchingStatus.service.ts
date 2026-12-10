import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface StitchingLotStatusRecord {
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
  readyForFinishing: number;
  issuedInFinishing: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface StitchingStatusSummary {
  totalLots: number;
  totalIssueQty: number;
  totalReturnedQty: number;
  totalShortQty: number;
  totalPendingQty: number;
  totalReadyForFinishing: number;
  totalIssuedInFinishing: number;
}

export interface StitchingStatusResponse {
  records: StitchingLotStatusRecord[];
  summary: StitchingStatusSummary;
}

export const stitchingStatusService = {
  async getAll(): Promise<StitchingStatusResponse> {
    const res = await fetchWithAuth(`${API_BASE_URL}/stitching-status`);
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || "Failed to fetch Stitching Status");
    }
    return json.data;
  },
};
