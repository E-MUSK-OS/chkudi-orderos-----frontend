import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import { CuttingPartyOption } from "./cuttingOrder.service";

export interface PfddnInvoiceItem {
  returnId?: string;
  pfrNo?: string;
  partyChallanNo?: string;
  lotNo: string;
  productSku: string;
  processName: string;
  hsnCode?: string;
  qty: number;
  rate: number;
  amount: number;
}

export interface PfddnInvoiceRef {
  id: string;
  invoiceNo: string;
  invoiceDate: string;
  invoiceType: string;
  partyBillNo: string;
  partyId: string;
  partyName: string;
  totalQty: number;
  items: PfddnInvoiceItem[];
}

export interface PfddnItemRow {
  lotNo: string;
  productSku: string;
  returnNo: string;
  processName: string;
  partyChallanNo: string;
  hsnCode: string;
  invQty: number;
  invRate: number;
  invAmount: number;
  dnQty: number;
  dnPerPct: number;
  dnRate: number;
  dnAmount: number;
}

export interface PfddnTaxation {
  gstPercent: number;
  gstType: "intra" | "inter";
  gstAmount: number;
  sgstAmount: number;
  cgstAmount: number;
  igstAmount: number;
  tdsPercent: number;
  tdsAmount: number;
  tcsPercent: number;
  tcsAmount: number;
  taxAmount: number;
}

export interface PreFinishingDiscountDebitNoteRecord {
  id: string;
  userId: string;
  ddnNo: string;
  ddnDate: string;
  invoiceType: string;
  invoiceId: string;
  invoiceNo: string;
  partyBillNo: string;
  partyId: string;
  partyName: string;
  partyMobile: string;
  partyAddress: string;
  partyGst: string;
  partyStateCode: string;
  preparedBy: string;
  remarks: string;
  totalQty: number;
  grossAmount: number;
  taxAmount: number;
  roundOff: number;
  netAmount: number;
  items: PfddnItemRow[];
  taxation: Partial<PfddnTaxation>;
  createdAt: string;
  updatedAt: string;
}

export interface PreFinishingDiscountDebitNotePayload {
  ddnNo?: string;
  ddnDate: string;
  invoiceType: string;
  invoiceId: string;
  invoiceNo: string;
  partyBillNo: string;
  partyId: string;
  partyName: string;
  partyMobile: string;
  partyAddress: string;
  partyGst: string;
  partyStateCode: string;
  preparedBy: string;
  remarks: string;
  taxAmount: number;
  roundOff: number;
  items: PfddnItemRow[];
  taxation: PfddnTaxation;
}

export interface PreFinishingDiscountDebitNoteListResponse {
  debitNotes: PreFinishingDiscountDebitNoteRecord[];
  nextDdnNo: string;
  invoices: PfddnInvoiceRef[];
  parties: CuttingPartyOption[];
  preparedBy: string;
}

async function parseJson<T>(res: Response): Promise<T> {
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json?.message || json?.error || `Request failed (${res.status})`);
  }
  return (json?.data ?? json) as T;
}

const BASE = `${API_BASE_URL}/pre-finishing-discount-debit-notes`;

export const preFinishingDiscountDebitNoteService = {
  async getAll(): Promise<PreFinishingDiscountDebitNoteListResponse> {
    const res = await fetchWithAuth(BASE);
    return parseJson<PreFinishingDiscountDebitNoteListResponse>(res);
  },

  async create(
    payload: PreFinishingDiscountDebitNotePayload
  ): Promise<PreFinishingDiscountDebitNoteRecord> {
    const res = await fetchWithAuth(BASE, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return parseJson<PreFinishingDiscountDebitNoteRecord>(res);
  },

  async update(
    id: string,
    payload: PreFinishingDiscountDebitNotePayload
  ): Promise<PreFinishingDiscountDebitNoteRecord> {
    const res = await fetchWithAuth(`${BASE}/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return parseJson<PreFinishingDiscountDebitNoteRecord>(res);
  },

  async remove(id: string): Promise<{ id: string; deleted: boolean }> {
    const res = await fetchWithAuth(`${BASE}/${id}`, { method: "DELETE" });
    return parseJson<{ id: string; deleted: boolean }>(res);
  },
};
