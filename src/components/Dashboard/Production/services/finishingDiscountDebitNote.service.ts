import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import { CuttingPartyOption } from "./cuttingOrder.service";

export interface FpddnInvoiceItem {
  returnId?: string;
  fprNo?: string;
  frNo?: string;
  returnNo?: string;
  pfrNo?: string;
  partyChallanNo?: string;
  lotNo: string;
  productSku: string;
  processName?: string;
  hsnCode?: string;
  qty: number;
  rate: number;
  amount: number;
}

export interface FpddnInvoiceRef {
  id: string;
  invoiceNo: string;
  invoiceDate: string;
  invoiceType: string;
  partyBillNo: string;
  partyId: string;
  partyName: string;
  totalQty: number;
  items: FpddnInvoiceItem[];
}

export interface FpddnItemRow {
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

export interface FpddnTaxation {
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

export interface FinishingDiscountDebitNoteRecord {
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
  items: FpddnItemRow[];
  taxation: Partial<FpddnTaxation>;
  createdAt: string;
  updatedAt: string;
}

export interface FinishingDiscountDebitNotePayload {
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
  items: FpddnItemRow[];
  taxation: FpddnTaxation;
}

export interface FinishingDiscountDebitNoteListResponse {
  debitNotes: FinishingDiscountDebitNoteRecord[];
  nextDdnNo: string;
  invoices: FpddnInvoiceRef[];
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

const BASE = `${API_BASE_URL}/finishing-discount-debit-notes`;

export const finishingDiscountDebitNoteService = {
  async getAll(): Promise<FinishingDiscountDebitNoteListResponse> {
    const res = await fetchWithAuth(BASE);
    return parseJson<FinishingDiscountDebitNoteListResponse>(res);
  },

  async create(
    payload: FinishingDiscountDebitNotePayload
  ): Promise<FinishingDiscountDebitNoteRecord> {
    const res = await fetchWithAuth(BASE, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return parseJson<FinishingDiscountDebitNoteRecord>(res);
  },

  async update(
    id: string,
    payload: FinishingDiscountDebitNotePayload
  ): Promise<FinishingDiscountDebitNoteRecord> {
    const res = await fetchWithAuth(`${BASE}/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return parseJson<FinishingDiscountDebitNoteRecord>(res);
  },

  async remove(id: string): Promise<{ id: string; deleted: boolean }> {
    const res = await fetchWithAuth(`${BASE}/${id}`, { method: "DELETE" });
    return parseJson<{ id: string; deleted: boolean }>(res);
  },
};
