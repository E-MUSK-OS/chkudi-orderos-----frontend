import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import type { MPITaxBreakdown } from "./millProcessInvoice.service";

export interface MPDNItemRow {
  id: string;
  designMaterial: string;
  materialName: string;
  processName: string;
  mprNo: string;
  invoiceQty: number;
  invoiceRate: number;
  invoiceAmount: number;
  dnQty: number;
  dnRate: number;
  dnAmount: number;
  unit: string;
}

export interface MillProcessDebitNoteRecord {
  id: string;
  userId: string;
  dnNo: string;
  dnDate: string;
  invoiceType: string;
  invoiceId?: string | null;
  invoiceNo: string;
  partyBillNo: string;
  partyId?: string | null;
  partyName: string;
  partyMobile: string;
  partyAddress: string;
  partyGst: string;
  items: MPDNItemRow[];
  qty: number;
  grossAmount: number;
  addLessAmount: number;
  roundOff: number;
  roundOffValue: number;
  netAmount: number;
  taxBreakdown?: MPITaxBreakdown;
  remarks: string;
  preparedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface MPDNPartyOption {
  id: string;
  partyName: string;
  mobile: string;
  gst: string;
  address: string;
}

export interface MPDNInvoiceOption {
  id: string;
  invoiceNo: string;
  invoiceDate: string;
  invoiceType: string;
  partyBillNo: string;
  partyId?: string | null;
  partyName: string;
  partyMobile: string;
  partyAddress: string;
  partyGst: string;
  qty: number;
  items: Array<{
    id: string;
    mprNo?: string;
    designMaterial: string;
    materialName: string;
    processName: string;
    qty: number;
    processRate: number;
    amt: number;
    unit?: string;
  }>;
}

export interface MillProcessDebitNotesResponse {
  records: MillProcessDebitNoteRecord[];
  parties: MPDNPartyOption[];
  invoices: MPDNInvoiceOption[];
  preparedBy: string;
  nextDnNo: string;
}

export interface SaveMPDNPayload {
  dnNo?: string;
  dnDate: string;
  invoiceType: string;
  invoiceId?: string | null;
  invoiceNo?: string;
  partyBillNo?: string;
  partyId?: string | null;
  partyName: string;
  partyMobile?: string;
  partyAddress?: string;
  partyGst?: string;
  items: MPDNItemRow[];
  addLessAmount?: number;
  roundOff?: number;
  taxBreakdown?: MPITaxBreakdown;
  remarks?: string;
  preparedBy?: string;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetchWithAuth(`${API_BASE_URL}/mill-process-debit-notes${path}`, init);
  const json = await res.json();
  if (!res.ok || !json?.success) {
    throw new Error(json?.message || "Mill Process Debit Note request failed.");
  }
  return json.data as T;
}

export const millProcessDebitNoteService = {
  getAll: () => request<MillProcessDebitNotesResponse>("/"),
  create: (payload: SaveMPDNPayload) =>
    request<MillProcessDebitNoteRecord>("/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  update: (id: string, payload: Partial<SaveMPDNPayload>) =>
    request<MillProcessDebitNoteRecord>(`/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  remove: (id: string) =>
    request<{ deletedId: string }>(`/${id}`, { method: "DELETE" }),
};
