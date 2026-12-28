import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import { CuttingPartyOption } from "./cuttingOrder.service";

export interface JwdnInvoiceItem {
  challanId?: string;
  challanNo?: string;
  partyChallanNo?: string;
  lotNo?: string;
  productSku?: string;
  sku?: string;
  size?: string;
  hsnCode?: string;
  qty?: number;
  rate?: number;
  amount?: number;
}

export interface JwdnInvoiceRef {
  id: string;
  invoiceNo: string;
  invoiceDate: string;
  invoiceType: string;
  partyBillNo: string;
  partyId: string;
  partyName: string;
  totalQty: number;
  items: JwdnInvoiceItem[];
}

export interface JwdnItemRow {
  productSku: string;
  lotNo: string;
  partyChallanNo: string;
  size: string;
  hsnCode: string;
  invQty: number;
  invRate: number;
  invAmount: number;
  dnQty: number;
  dnPerPct: number;
  dnRate: number;
  dnAmount: number;
}

export interface JwdnTaxation {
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

export interface OutSideJobWorkDiscountDebitNoteRecord {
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
  items: JwdnItemRow[];
  taxation: Partial<JwdnTaxation>;
  createdAt: string;
  updatedAt: string;
}

export interface OutSideJobWorkDiscountDebitNotePayload {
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
  items: JwdnItemRow[];
  taxation: JwdnTaxation;
}

export interface OutSideJobWorkDiscountDebitNoteListResponse {
  debitNotes: OutSideJobWorkDiscountDebitNoteRecord[];
  nextDdnNo: string;
  invoices: JwdnInvoiceRef[];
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

const BASE = `${API_BASE_URL}/out-side-job-work-discount-debit-notes`;

export const outSideJobWorkDiscountDebitNoteService = {
  async getAll(): Promise<OutSideJobWorkDiscountDebitNoteListResponse> {
    const res = await fetchWithAuth(BASE);
    return parseJson<OutSideJobWorkDiscountDebitNoteListResponse>(res);
  },

  async create(
    payload: OutSideJobWorkDiscountDebitNotePayload
  ): Promise<OutSideJobWorkDiscountDebitNoteRecord> {
    const res = await fetchWithAuth(BASE, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return parseJson<OutSideJobWorkDiscountDebitNoteRecord>(res);
  },

  async update(
    id: string,
    payload: OutSideJobWorkDiscountDebitNotePayload
  ): Promise<OutSideJobWorkDiscountDebitNoteRecord> {
    const res = await fetchWithAuth(`${BASE}/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return parseJson<OutSideJobWorkDiscountDebitNoteRecord>(res);
  },

  async remove(id: string): Promise<{ id: string; deleted: boolean }> {
    const res = await fetchWithAuth(`${BASE}/${id}`, { method: "DELETE" });
    return parseJson<{ id: string; deleted: boolean }>(res);
  },
};
