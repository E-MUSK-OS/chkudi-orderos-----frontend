import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface RepairingIssueItemRow {
  id: string;
  size: string;
  qty: number;
  remark: string;
}

export interface RepairingIssueRecord {
  id: string;
  userId: string;
  repairingNo: string;
  issueDate: string;
  sourceType: string;
  department: string;
  partyId?: string | null;
  partyName: string;
  productId?: string | null;
  productSku: string;
  lotNo: string;
  items: RepairingIssueItemRow[];
  sizesSummary: string;
  issueQty: number;
  receivedQty: number;
  shortQty: number;
  pendingQty: number;
  expRequiredDate?: string | null;
  issueBy: string;
  checkedBy: string;
  remark: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface RepairingPartyOption {
  id: string;
  partyName: string;
  mobile: string;
}

export interface RepairingProductOption {
  id: string;
  sku: string;
  productName: string;
}

export interface RepairingUserOption {
  id: string;
  name: string;
  username: string;
}

export interface RepairingIssuesResponse {
  records: RepairingIssueRecord[];
  parties: RepairingPartyOption[];
  products: RepairingProductOption[];
  users: RepairingUserOption[];
  nextRepairingNo: string;
}

export interface SaveRepairingIssuePayload {
  repairingNo?: string;
  issueDate: string;
  sourceType?: string;
  department: string;
  partyId?: string | null;
  partyName: string;
  productId?: string | null;
  productSku: string;
  lotNo: string;
  items: RepairingIssueItemRow[];
  receivedQty?: number;
  shortQty?: number;
  expRequiredDate?: string | null;
  issueBy?: string;
  checkedBy?: string;
  remark?: string;
  status?: string;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetchWithAuth(`${API_BASE_URL}/repairing-issues${path}`, init);
  const json = await res.json();
  if (!res.ok || !json?.success) {
    throw new Error(json?.message || "Repairing Issue request failed.");
  }
  return json.data as T;
}

export const repairingIssueService = {
  getAll: () => request<RepairingIssuesResponse>("/"),
  create: (payload: SaveRepairingIssuePayload) =>
    request<RepairingIssueRecord>("/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  update: (id: string, payload: Partial<SaveRepairingIssuePayload>) =>
    request<RepairingIssueRecord>(`/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  remove: (id: string) =>
    request<{ deletedId: string }>(`/${id}`, { method: "DELETE" }),
};
