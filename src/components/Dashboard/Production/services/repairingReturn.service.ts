import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import type { RepairingIssueItemRow } from "./repairingIssue.service";

export interface RepairingReturnItemRow {
  id: string;
  bundleNo: string;
  issueQty: number;
  issuedRemark: string;
  pendingQty: number;
  receivedQty: number;
  shortQty: number;
  returnRemark: string;
  penaltyAmount: number;
  penaltyReason: string;
}

export interface RepairingReturnRecord {
  id: string;
  userId: string;
  returnNo: string;
  returnDate: string;
  issueId?: string | null;
  issueNo: string;
  partyId?: string | null;
  partyName: string;
  partyMobile: string;
  partyAddress: string;
  partyGst: string;
  lotNo: string;
  productSku: string;
  items: RepairingReturnItemRow[];
  totalIssueQty: number;
  totalPendingQty: number;
  totalReturnQty: number;
  totalShortQty: number;
  totalPenalty: number;
  preparedBy: string;
  checkedBy: string;
  remark: string;
  createdAt: string;
  updatedAt: string;
}

export interface RepairingReturnPendingIssue {
  id: string;
  repairingNo: string;
  issueDate: string;
  partyId?: string | null;
  partyName: string;
  productSku: string;
  lotNo: string;
  items: RepairingIssueItemRow[];
  issueQty: number;
  receivedQty: number;
  shortQty: number;
  pendingQty: number;
  remark: string;
}

export interface RepairingReturnPartyOption {
  id: string;
  partyName: string;
  mobile: string;
  gst: string;
  address: string;
}

export interface RepairingReturnUserOption {
  id: string;
  name: string;
  username: string;
}

export interface RepairingReturnsResponse {
  records: RepairingReturnRecord[];
  issues: RepairingReturnPendingIssue[];
  parties: RepairingReturnPartyOption[];
  users: RepairingReturnUserOption[];
  preparedBy: string;
  nextReturnNo: string;
}

export interface SaveRepairingReturnPayload {
  returnNo?: string;
  returnDate: string;
  issueId?: string | null;
  issueNo: string;
  partyId?: string | null;
  partyName: string;
  partyMobile?: string;
  partyAddress?: string;
  partyGst?: string;
  lotNo: string;
  productSku: string;
  items: RepairingReturnItemRow[];
  preparedBy?: string;
  checkedBy?: string;
  remark?: string;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetchWithAuth(`${API_BASE_URL}/repairing-returns${path}`, init);
  const json = await res.json();
  if (!res.ok || !json?.success) {
    throw new Error(json?.message || "Repairing Return request failed.");
  }
  return json.data as T;
}

export const repairingReturnService = {
  getAll: () => request<RepairingReturnsResponse>("/"),
  create: (payload: SaveRepairingReturnPayload) =>
    request<RepairingReturnRecord>("/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  update: (id: string, payload: Partial<SaveRepairingReturnPayload>) =>
    request<RepairingReturnRecord>(`/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  remove: (id: string) =>
    request<{ deletedId: string }>(`/${id}`, { method: "DELETE" }),
};
