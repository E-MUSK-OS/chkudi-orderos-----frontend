import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface MPITaxBreakdown {
  addPercent: number;
  addAmount: number;
  lessPercent: number;
  lessAmount: number;
  beforeGstAmount: number;
  gstPercent: number;
  gstAmount: number;
  sgstAmount: number;
  cgstAmount: number;
  igstAmount: number;
  afterGstAmount: number;
  tdsPercent: number;
  tdsAmount: number;
  tcsPercent: number;
  tcsAmount: number;
}

export interface MPIItemRow {
  id: string;
  returnId?: string | null;
  mprNo: string;
  designMaterial: string;
  materialName: string;
  processName: string;
  hsnCode: string;
  partyChallanNo: string;
  qty: number;
  processRate: number;
  amt: number;
  unit: string;
}

export interface MillProcessInvoiceRecord {
  id: string;
  userId: string;
  invoiceNo: string;
  invoiceDate: string;
  invoiceType: string;
  partyBillNo: string;
  dueDays: number;
  partyId?: string | null;
  partyName: string;
  partyMobile: string;
  partyAddress: string;
  partyGst: string;
  returnId?: string | null;
  mprNo: string;
  partyChallanNos: string;
  items: MPIItemRow[];
  qty: number;
  grossAmount: number;
  addLessAmount: number;
  roundOff: number;
  roundOffValue: number;
  netAmount: number;
  debitNoteAmount: number;
  paidAmount: number;
  pendingAmount: number;
  paymentStatus: string;
  dnStatus: string;
  brokerName: string;
  remarks: string;
  preparedBy: string;
  taxBreakdown?: MPITaxBreakdown;
  createdAt: string;
  updatedAt: string;
}

export interface MPIPartyOption {
  id: string;
  partyName: string;
  mobile: string;
  gst: string;
  address: string;
}

export interface MPIReturnOption {
  id: string;
  mprNo: string;
  returnDate: string;
  partyId?: string | null;
  partyName: string;
  partyMobile: string;
  partyAddress: string;
  partyGst: string;
  partyChallanNo: string;
  returnQty: number;
  items: Array<{
    id: string;
    designMaterial: string;
    materialName: string;
    processName: string;
    processRate: number;
    retQty: number;
    unit?: string;
  }>;
}

export interface MillProcessInvoicesResponse {
  records: MillProcessInvoiceRecord[];
  parties: MPIPartyOption[];
  returns: MPIReturnOption[];
  preparedBy: string;
  nextInvoiceNo: string;
}

export interface SaveMPIPayload {
  invoiceNo?: string;
  invoiceDate: string;
  invoiceType: string;
  partyBillNo?: string;
  dueDays?: number;
  partyId?: string | null;
  partyName: string;
  partyMobile?: string;
  partyAddress?: string;
  partyGst?: string;
  returnId?: string | null;
  mprNo?: string;
  partyChallanNos?: string;
  items: MPIItemRow[];
  addLessAmount?: number;
  roundOff?: number;
  debitNoteAmount?: number;
  paidAmount?: number;
  paymentStatus?: string;
  dnStatus?: string;
  brokerName?: string;
  remarks?: string;
  preparedBy?: string;
  taxBreakdown?: MPITaxBreakdown;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetchWithAuth(`${API_BASE_URL}/mill-process-invoices${path}`, init);
  const json = await res.json();
  if (!res.ok || !json?.success) {
    throw new Error(json?.message || "Mill Process Invoice request failed.");
  }
  return json.data as T;
}

export const millProcessInvoiceService = {
  getAll: () => request<MillProcessInvoicesResponse>("/"),
  create: (payload: SaveMPIPayload) =>
    request<MillProcessInvoiceRecord>("/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  update: (id: string, payload: Partial<SaveMPIPayload>) =>
    request<MillProcessInvoiceRecord>(`/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  remove: (id: string) =>
    request<{ deletedId: string }>(`/${id}`, { method: "DELETE" }),
};
