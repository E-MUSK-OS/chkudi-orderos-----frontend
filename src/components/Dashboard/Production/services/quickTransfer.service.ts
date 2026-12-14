import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface QuickTransferItem {
  id: string;
  barcode: string;
  lotNo: string;
  productSku: string;
  size: string;
  pieces: number;
}

export interface QuickTransferRecord {
  id: string;
  userId: string;
  transferNo: string;
  transferDate: string;
  mode: "Return + Issue" | "Return Only" | string;
  lotNo: string;
  productSku: string;
  stage: string;
  processName: string;
  worksiteType: string;
  partyId?: string | null;
  partyName: string;
  pieces: number;
  items: QuickTransferItem[];
  preparedBy: string;
  issuedBy: string;
  checkedBy: string;
  remarks: string;
  createdAt: string;
  updatedAt: string;
}

export interface QuickTransferLotOption {
  lotNo: string;
  productSku: string;
  totalQty: number;
  partyName: string;
  status: string;
}

export interface QuickTransferPartyOption {
  id: string;
  partyName: string;
  mobile: string;
}

export interface QuickTransferUserOption {
  id: string;
  name: string;
}

export interface QuickTransfersResponse {
  records: QuickTransferRecord[];
  lots: QuickTransferLotOption[];
  parties: QuickTransferPartyOption[];
  users: QuickTransferUserOption[];
  preparedBy: string;
  nextTransferNo: string;
}

export interface SaveQuickTransferPayload {
  transferNo?: string;
  transferDate?: string;
  mode: "Return + Issue" | "Return Only";
  lotNo: string;
  productSku: string;
  stage: string;
  processName: string;
  worksiteType: "In House" | "Out Side";
  partyId?: string | null;
  partyName: string;
  pieces: number;
  items: QuickTransferItem[];
  preparedBy: string;
  issuedBy: string;
  checkedBy: string;
  remarks?: string;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetchWithAuth(`${API_BASE_URL}/quick-transfer${path}`, init);
  const json = await res.json();
  if (!res.ok || !json?.success) {
    throw new Error(json?.message || "Quick Transfer request failed.");
  }
  return json.data as T;
}

export const quickTransferService = {
  getAll: () => request<QuickTransfersResponse>("/"),
  create: (payload: SaveQuickTransferPayload) =>
    request<QuickTransferRecord>("/", { method: "POST", body: JSON.stringify(payload) }),
  remove: (id: string) =>
    request<{ deletedId: string }>(`/${id}`, { method: "DELETE" }),
};
