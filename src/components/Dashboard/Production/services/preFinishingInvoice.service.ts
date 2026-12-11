import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import { CuttingLotOption, CuttingPartyOption } from "./cuttingOrder.service";
import { PsiUserOption } from "./preStitchingIssue.service";

export interface PfivLotEntry {
  lotNo: string;
  productSku: string;
  pfrNo?: string;
  partyChallanNo?: string;
  qty?: number;
}

export interface PfivItemRow {
  returnId?: string;
  pfrNo?: string;
  partyChallanNo?: string;
  lotNo: string;
  productSku: string;
  processName: string;
  hsnCode?: string;
  qty: number;
  rate: number;
  grossAmount?: number;
  shortQty?: number;
  shortQtyRate?: number;
  deductAmount?: number;
  taxPct: number;
  amount: number;
}

export interface PfivAddLessBreakdown {
  addPercent: number;
  lessPercent: number;
  gstPercent: number;
  gstType: "intra" | "inter";
  tdsPercent: number;
  tcsPercent: number;
  addAmount: number;
  lessAmount: number;
  beforeGstAmount: number;
  gstAmount: number;
  sgstAmount: number;
  cgstAmount: number;
  igstAmount: number;
  afterGstAmount: number;
  tdsAmount: number;
  tcsAmount: number;
  adjustmentAmount: number;
}

export interface PreFinishingInvoiceRecord {
  id: string;
  userId: string;
  pfivNo: string;
  invoiceDate: string;
  dueDays?: number;
  dueDate?: string | null;
  partyBillNo: string;
  invoiceType: string;
  brokerName?: string;
  partyId?: string | null;
  partyName?: string | null;
  partyMobile?: string | null;
  partyAddress?: string | null;
  partyGstin?: string | null;
  lots: PfivLotEntry[];
  partyChallanNos: string[];
  returnIds: string[];
  items: PfivItemRow[];
  addLessBreakdown?: PfivAddLessBreakdown | null;
  qty: number;
  grossAmount?: number;
  deductAmount?: number;
  addLessAmount?: number;
  roundOff?: number;
  roundOffValue?: number;
  subTotal: number;
  taxAmount: number;
  additionalExpense: number;
  netAmount: number;
  paidAmount: number;
  paymentStatus: string;
  remarks: string;
  preparedBy: string;
  checkedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PreFinishingInvoiceReturnRef {
  id: string;
  pfrNo: string;
  returnDate?: string;
  processName: string;
  processRate: number;
  partyChallanNo?: string;
  lotNo: string;
  productSku: string;
  partyId?: string | null;
  partyName?: string | null;
  returnQty: number;
  shortQty: number;
  remarks?: string;
  lots?: Array<{ lotNo: string; productSku: string; returnQty: number; shortQty: number }>;
}

export interface PreFinishingInvoicesResponse {
  invoices: PreFinishingInvoiceRecord[];
  nextPfivNo: string;
  parties: CuttingPartyOption[];
  lots: CuttingLotOption[];
  preFinishingReturns: PreFinishingInvoiceReturnRef[];
  preparedBy: string;
  users?: PsiUserOption[];
}
export interface SavePreFinishingInvoicePayload {
  pfivNo?: string;
  invoiceDate?: string;
  dueDays?: number;
  dueDate?: string | null;
  partyBillNo?: string;
  invoiceType?: string;
  brokerName?: string;
  partyId?: string | null;
  partyName?: string | null;
  partyMobile?: string | null;
  partyAddress?: string | null;
  partyGstin?: string | null;
  lots?: PfivLotEntry[];
  partyChallanNos?: string[];
  returnIds?: string[];
  items?: PfivItemRow[];
  addLessBreakdown?: PfivAddLessBreakdown;
  qty?: number;
  grossAmount?: number;
  deductAmount?: number;
  addLessAmount?: number;
  roundOff?: number;
  roundOffValue?: number;
  subTotal?: number;
  taxAmount?: number;
  additionalExpense?: number;
  netAmount?: number;
  paidAmount?: number;
  paymentStatus?: string;
  remarks?: string;
  preparedBy?: string;
  checkedBy?: string;
}

export const preFinishingInvoiceService = {
  async getAll(): Promise<PreFinishingInvoicesResponse> {
    const res = await fetchWithAuth(`${API_BASE_URL}/pre-finishing-invoices`, {
      method: "GET",
    });
    const json = await res.json();
    if (!res.ok || !json?.success) {
      throw new Error(json?.message || "Failed to fetch pre finishing invoices");
    }
    return json.data;
  },

  async create(
    payload: SavePreFinishingInvoicePayload
  ): Promise<PreFinishingInvoiceRecord> {
    const res = await fetchWithAuth(`${API_BASE_URL}/pre-finishing-invoices`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok || !json?.success) {
      throw new Error(json?.message || "Failed to create pre finishing invoice");
    }
    return json.data;
  },

  async update(
    id: string,
    payload: SavePreFinishingInvoicePayload
  ): Promise<PreFinishingInvoiceRecord> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/pre-finishing-invoices/${id}`,
      {
        method: "PUT",
        body: JSON.stringify(payload),
      }
    );
    const json = await res.json();
    if (!res.ok || !json?.success) {
      throw new Error(json?.message || "Failed to update pre finishing invoice");
    }
    return json.data;
  },

  async remove(id: string): Promise<{ id: string }> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/pre-finishing-invoices/${id}`,
      {
        method: "DELETE",
      }
    );
    const json = await res.json();
    if (!res.ok || !json?.success) {
      throw new Error(json?.message || "Failed to delete pre finishing invoice");
    }
    return json.data;
  },
};
