import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface CuttingLotStatusRecord {
  id: string;
  userId: string;
  lotNo: string;
  productSku: string;
  imageUrl?: string | null;
  partyId?: string | null;
  partyName: string;
  status: string;
  hasCuttingOrder: boolean;
  hasLayerReturn: boolean;
  hasCuttingReturn: boolean;
  issueDate?: string | null;
  lastReturnDate?: string | null;
  orderQty: number;
  returnedQty: number;
  shortQty: number;
  pendingQty: number;
  readyForStitching: number;
  issuedInStitching: number;
  issuedInJobWork: number;
  worksiteType: string;
  createdAt: string;
  updatedAt: string;
}

export interface CuttingStatusResponse {
  records: CuttingLotStatusRecord[];
}

export const cuttingStatusService = {
  async getAll(): Promise<CuttingStatusResponse> {
    const res = await fetchWithAuth(`${API_BASE_URL}/cutting-status`);
    const json = await res.json();
    if (!res.ok)
      throw new Error(json?.message || "Failed to fetch Cutting Status");
    return json.data;
  },

  async updateStatus(
    lotNo: string,
    status: string
  ): Promise<{ lotNo: string; status: string }> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/cutting-status/${encodeURIComponent(lotNo)}/status`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      }
    );
    const json = await res.json();
    if (!res.ok)
      throw new Error(json?.message || "Failed to update lot status");
    return json.data;
  },
};
