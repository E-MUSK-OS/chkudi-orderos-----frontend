import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface RepairingRemunerationEntry {
  partyId?: string | null;
  partyName: string;
  returnQty: number;
  shortQty: number;
  penaltyAmount: number;
  amount: number;
}

export interface RepairingRemunerationRecord {
  id: string;
  userId: string;
  remunerationNo: string;
  remunerationDate: string;
  periodFrom: string;
  periodTo: string;
  entries: RepairingRemunerationEntry[];
  totalReturnQty: number;
  totalPenalty: number;
  totalAmount: number;
  preparedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface RepairingRemunerationsResponse {
  records: RepairingRemunerationRecord[];
  preparedBy: string;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetchWithAuth(
    `${API_BASE_URL}/repairing-remunerations${path}`,
    init
  );
  const json = await res.json();
  if (!res.ok || !json?.success) {
    throw new Error(json?.message || "Repairing Remuneration request failed.");
  }
  return json.data as T;
}

export const repairingRemunerationService = {
  getAll: () => request<RepairingRemunerationsResponse>("/"),
  create: (payload: { periodFrom: string; periodTo: string; preparedBy?: string }) =>
    request<RepairingRemunerationRecord>("/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  remove: (id: string) =>
    request<{ deletedId: string }>(`/${id}`, { method: "DELETE" }),
};
