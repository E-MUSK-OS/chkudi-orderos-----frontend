import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface MPRTakaDetailRow {
  id: string;
  stnNo: string;
  originalTakaNo: string;
  pendingIssueQty: number;
  baseRate: number;
  designSku: string;
  width: string;
  gsm: string;
  returnQty: number;
  pendingQty: number;
  shortQty: number;
  shortPercent: number;
  finalRate: number;
}

export interface MPRItemRow {
  id: string;
  designMaterial: string;
  materialName: string;
  mpoNo: string;
  stnNo: string;
  orderQty: number;
  processName: string;
  processRate: number;
  pastRetQty: number;
  pendingQty: number;
  retQty: number;
  conQty: number;
  shortPercent: number;
  rate: number;
  unit: string;
  takaDetails?: MPRTakaDetailRow[];
}

export interface MPRExpenseRow {
  id: string;
  particulars: string;
  serviceProviderId?: string | null;
  serviceProviderName: string;
  lrNo: string;
  amount: number;
}

export interface MPRLinkedInvoice {
  id: string;
  invoiceNo: string;
  partyName: string;
}

export interface MillProcessReturnRecord {
  id: string;
  userId: string;
  mprNo: string;
  returnDate: string;
  partyId?: string | null;
  partyName: string;
  partyMobile: string;
  partyAddress: string;
  partyGst: string;
  partyChallanNo: string;
  partyGatePassNo: string;
  items: MPRItemRow[];
  additionalExpenses: MPRExpenseRow[];
  returnQty: number;
  consumeQty: number;
  shortQty: number;
  avgShortPercent: number;
  avgRate: number;
  additionalExpenseTotal: number;
  mpoNos: string;
  stnNos: string;
  remarks: string;
  checkedBy: string;
  preparedBy: string;
  status: string;
  invoices?: MPRLinkedInvoice[];
  createdAt: string;
  updatedAt: string;
}

export interface MPRPartyOption {
  id: string;
  partyName: string;
  mobile: string;
  gst: string;
  address: string;
}

export interface MPROrderOption {
  id: string;
  orderNo: string;
  millProcess: string;
  partyId?: string | null;
  partyName: string;
  orderQty: number;
  returnQty: number;
  shortQty: number;
  pendingQty: number;
  orderStns: string;
  items: Array<{
    id: string;
    designMaterial: string;
    color?: string;
    stnNo?: string;
    lotNo?: string;
    orderQty: number;
    unit?: string;
  }>;
  consumptionDetails: Array<{
    id: string;
    designMaterial: string;
    materialName: string;
    color?: string;
  }>;
}

export interface MPRUserOption {
  id: string;
  name: string;
}

export interface MPRMaterialOption {
  id: string;
  label: string;
  materialName: string;
  color: string;
  unit: string;
}

export interface MillProcessReturnsResponse {
  records: MillProcessReturnRecord[];
  parties: MPRPartyOption[];
  materials?: MPRMaterialOption[];
  orders: MPROrderOption[];
  users: MPRUserOption[];
  preparedBy: string;
  nextMprNo: string;
}

export interface SaveMPRPayload {
  mprNo?: string;
  returnDate: string;
  partyId?: string | null;
  partyName: string;
  partyMobile?: string;
  partyAddress?: string;
  partyGst?: string;
  partyChallanNo?: string;
  partyGatePassNo?: string;
  items: MPRItemRow[];
  additionalExpenses: MPRExpenseRow[];
  remarks?: string;
  checkedBy?: string;
  preparedBy?: string;
  status?: string;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetchWithAuth(`${API_BASE_URL}/mill-process-returns${path}`, init);
  const json = await res.json();
  if (!res.ok || !json?.success) {
    throw new Error(json?.message || "Mill Process Return request failed.");
  }
  return json.data as T;
}

export const millProcessReturnService = {
  getAll: () => request<MillProcessReturnsResponse>("/"),
  create: (payload: SaveMPRPayload) =>
    request<MillProcessReturnRecord>("/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  update: (id: string, payload: Partial<SaveMPRPayload>) =>
    request<MillProcessReturnRecord>(`/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  remove: (id: string) =>
    request<{ deletedId: string }>(`/${id}`, { method: "DELETE" }),
};
