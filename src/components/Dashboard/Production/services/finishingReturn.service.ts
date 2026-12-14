import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export type FinishingReturnExpense = {
  id: string;
  particular: string;
  serviceProviderId?: string | null;
  serviceProviderName: string;
  lrNo: string;
  amount: number;
};

export type FinishingReturnDetail = {
  sourceDetailId: string;
  size: string;
  issuedQty: number;
  pastQty?: number;
  pastShortQty?: number;
  returnQty: number;
  shortQty: number;
  stockIn?: boolean;
  stockInQty?: number;
  shortDetail?: string;
  remarks?: string;
};

export type FinishingReturnRecord = {
  id: string;
  fprNo: string;
  returnDate: string;
  issueId?: string | null;
  issueNo: string;
  worksiteType: string;
  processName: string;
  processRate: number;
  sourceType: string;
  lotNo: string;
  productSku: string;
  partyId?: string | null;
  partyName: string;
  partyChallanNo?: string;
  returnQty: number;
  shortQty: number;
  stockInQty: number;
  additionalExpense?: number;
  additionalExpenses?: FinishingReturnExpense[];
  pcsDetails: FinishingReturnDetail[];
  remarks: string;
  preparedBy: string;
  checkedBy: string;
  issueBy: string;
  repairingBy?: string;
  expectedRequiredDate: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
};

export type FinishingReturnSource = {
  id: string;
  fpiNo: string;
  issueDate: string;
  worksiteType: string;
  processName: string;
  sourceType: string;
  lotNo: string;
  productSku: string;
  partyId?: string | null;
  partyName: string;
  pcsDetails: Array<{
    sourceDetailId: string;
    size: string;
    issuedQty: number;
    pastQty: number;
    pastShortQty: number;
    returnedQty: number;
    pendingQty: number;
  }>;
};

export type FinishingReturnPayload = {
  fprNo?: string;
  returnDate: string;
  issueId?: string | null;
  issueNo?: string;
  worksiteType: string;
  processName: string;
  processRate: number;
  sourceType: string;
  lotNo: string;
  productSku: string;
  partyId?: string | null;
  partyName: string;
  partyChallanNo?: string;
  additionalExpense?: number;
  additionalExpenses?: FinishingReturnExpense[];
  pcsDetails: FinishingReturnDetail[];
  remarks: string;
  preparedBy: string;
  checkedBy: string;
  issueBy: string;
  repairingBy?: string;
  expectedRequiredDate: string | null;
  status?: string;
};

type FinishingReturnsResponse = {
  returns: FinishingReturnRecord[];
  sources: FinishingReturnSource[];
  nextFprNo: string;
  parties: Array<{ id: string; partyName: string; mobile: string; address: string }>;
  users: Array<{ id: string; name: string }>;
  preparedBy: string;
};

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetchWithAuth(`${API_BASE_URL}/finishing-returns${path}`, init);
  const json = await response.json();
  if (!response.ok || !json?.success) throw new Error(json?.message || "Finishing Return request failed.");
  return json.data as T;
}

export const finishingReturnService = {
  getAll: () => request<FinishingReturnsResponse>("/"),
  create: (payload: FinishingReturnPayload) => request<FinishingReturnRecord>("/", { method: "POST", body: JSON.stringify(payload) }),
  update: (id: string, payload: FinishingReturnPayload) => request<FinishingReturnRecord>(`/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
  remove: (id: string) => request<{ id: string }>(`/${id}`, { method: "DELETE" }),
};
