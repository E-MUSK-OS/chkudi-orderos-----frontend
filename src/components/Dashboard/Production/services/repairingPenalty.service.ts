import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface RepairingPenaltyDetail {
  bundleNo: string;
  qty: number;
  penaltyAmount: number;
  penaltyReason: string;
}

export interface RepairingPenaltyRecord {
  id: string;
  userId: string;
  penaltyNo: string;
  penaltyDate: string;
  returnId?: string | null;
  returnNo: string;
  partyName: string;
  productSku: string;
  lotNo: string;
  department: string;
  totalQty: number;
  totalAmt: number;
  details: RepairingPenaltyDetail[];
  createdAt: string;
  updatedAt: string;
}

export interface RepairingPenaltiesResponse {
  records: RepairingPenaltyRecord[];
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetchWithAuth(`${API_BASE_URL}/repairing-penalties${path}`, init);
  const json = await res.json();
  if (!res.ok || !json?.success) {
    throw new Error(json?.message || "Repairing Penalty request failed.");
  }
  return json.data as T;
}

export const repairingPenaltyService = {
  getAll: () => request<RepairingPenaltiesResponse>("/"),
  remove: (id: string) =>
    request<{ deletedId: string }>(`/${id}`, { method: "DELETE" }),
};
