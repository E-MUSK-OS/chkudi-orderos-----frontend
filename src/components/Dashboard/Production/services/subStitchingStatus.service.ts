import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface SubStitchingStatusRecord {
  id: string;
  userId: string;
  rowKey: string;
  lotNo: string;
  productSku: string;
  imageUrl?: string | null;
  masterId?: string | null;
  masterName: string;
  workerId?: string | null;
  workerName: string;
  processName: string;
  issueQty: number;
  receivedQty: number;
  shortQty: number;
  pendingQty: number;
  status: string;
  lastEntryDate?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface SubStitchingStatusSummary {
  totalRows: number;
  totalIssueQty: number;
  totalReceivedQty: number;
  totalShortQty: number;
  totalPendingQty: number;
}

export interface SubStitchingStatusResponse {
  records: SubStitchingStatusRecord[];
  summary: SubStitchingStatusSummary;
}

export const subStitchingStatusService = {
  async getAll(): Promise<SubStitchingStatusResponse> {
    const res = await fetchWithAuth(`${API_BASE_URL}/sub-stitching-status`);
    const json = await res.json();
    if (!res.ok) {
      throw new Error(
        json?.message || "Failed to fetch Sub Stitching status"
      );
    }
    return json.data;
  },
};
