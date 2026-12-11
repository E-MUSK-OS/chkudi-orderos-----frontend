import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface PreFinishingLotStatusRecord {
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
  createdAt: string;
  updatedAt: string;
}

export interface PreFinishingStatusResponse {
  records: PreFinishingLotStatusRecord[];
}

export const preFinishingStatusService = {
  async getAll(): Promise<PreFinishingStatusResponse> {
    const res = await fetchWithAuth(`${API_BASE_URL}/pre-finishing-status`);
    const json = await res.json();
    if (!res.ok || !json?.success) {
      throw new Error(json?.message || "Failed to fetch Pre Finishing Status");
    }
    return json.data;
  },
};
