import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import { CuttingPartyOption } from "./cuttingOrder.service";

export interface PsddnInvoiceItem {
  returnId?: string;
  psrNo?: string;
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

export interface PsddnInvoiceRef {
  id: string;
  invoiceNo: string;
  invoiceDate: string;
  invoiceType: string;
  partyBillNo: string;
  partyId: string;
  partyName: string;
  totalQty: number;
  items: PsddnInvoiceItem[];
}

export interface PsddnItemRow {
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

export interface PsddnTaxation {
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

export interface PreStitchingDiscountDebitNoteRecord {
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
  items: PsddnItemRow[];
  taxation: Partial<PsddnTaxation>;
  createdAt: string;
  updatedAt: string;
}

export interface PreStitchingDiscountDebitNotePayload {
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
  items: PsddnItemRow[];
  taxation: PsddnTaxation;
}

export interface PreStitchingDiscountDebitNoteListResponse {
  debitNotes: PreStitchingDiscountDebitNoteRecord[];
  nextDdnNo: string;
  invoices: PsddnInvoiceRef[];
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

const BASE = `${API_BASE_URL}/pre-stitching-discount-debit-notes`;

export const preStitchingDiscountDebitNoteService = {
  async getAll(): Promise<PreStitchingDiscountDebitNoteListResponse> {
    const res = await fetchWithAuth(BASE);
    return parseJson<PreStitchingDiscountDebitNoteListResponse>(res);
  },

  async create(
    payload: PreStitchingDiscountDebitNotePayload
  ): Promise<PreStitchingDiscountDebitNoteRecord> {
    const res = await fetchWithAuth(BASE, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return parseJson<PreStitchingDiscountDebitNoteRecord>(res);
  },

  async update(
    id: string,
    payload: PreStitchingDiscountDebitNotePayload
  ): Promise<PreStitchingDiscountDebitNoteRecord> {
    const res = await fetchWithAuth(`${BASE}/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return parseJson<PreStitchingDiscountDebitNoteRecord>(res);
  },

  async remove(id: string): Promise<{ id: string; deleted: boolean }> {
    const res = await fetchWithAuth(`${BASE}/${id}`, { method: "DELETE" });
    return parseJson<{ id: string; deleted: boolean }>(res);
  },
};
