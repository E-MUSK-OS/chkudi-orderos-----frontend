import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import { CuttingLotOption, CuttingPartyOption } from "./cuttingOrder.service";
import { PsiUserOption } from "./preStitchingIssue.service";

export interface FpivLotEntry {
  lotNo: string;
  productSku: string;
  fprNo?: string;
  partyChallanNo?: string;
  qty?: number;
}

export interface FpivItemRow {
  returnId?: string;
  fprNo?: string;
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

export interface FpivAddLessBreakdown {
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

export interface FinishingInvoiceRecord {
  id: string;
  userId: string;
  fpivNo: string;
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
  lots: FpivLotEntry[];
  partyChallanNos: string[];
  returnIds: string[];
  items: FpivItemRow[];
  addLessBreakdown?: FpivAddLessBreakdown | null;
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

export interface FinishingInvoiceReturnRef {
  id: string;
  fprNo: string;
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
  stockInQty?: number;
  additionalExpense?: number;
  status?: string;
  lots?: Array<{ lotNo: string; productSku: string; returnQty: number; shortQty: number }>;
}

export interface FinishingInvoicesResponse {
  invoices: FinishingInvoiceRecord[];
  nextFpivNo: string;
  parties: CuttingPartyOption[];
  lots: CuttingLotOption[];
  finishingReturns: FinishingInvoiceReturnRef[];
  preparedBy: string;
  users?: PsiUserOption[];
}

export interface SaveFinishingInvoicePayload {
  fpivNo?: string;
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
  lots?: FpivLotEntry[];
  partyChallanNos?: string[];
  returnIds?: string[];
  items?: FpivItemRow[];
  addLessBreakdown?: FpivAddLessBreakdown;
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

export const finishingInvoiceService = {
  async getAll(): Promise<FinishingInvoicesResponse> {
    const res = await fetchWithAuth(`${API_BASE_URL}/finishing-invoices`, {
      method: "GET",
    });
    const json = await res.json();
    if (!res.ok || !json?.success) {
      throw new Error(json?.message || "Failed to fetch finishing invoices");
    }
    return json.data;
  },

  async create(payload: SaveFinishingInvoicePayload): Promise<FinishingInvoiceRecord> {
    const res = await fetchWithAuth(`${API_BASE_URL}/finishing-invoices`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok || !json?.success) {
      throw new Error(json?.message || "Failed to create finishing invoice");
    }
    return json.data;
  },

  async update(id: string, payload: SaveFinishingInvoicePayload): Promise<FinishingInvoiceRecord> {
    const res = await fetchWithAuth(`${API_BASE_URL}/finishing-invoices/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok || !json?.success) {
      throw new Error(json?.message || "Failed to update finishing invoice");
    }
    return json.data;
  },

  async remove(id: string): Promise<{ id: string }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/finishing-invoices/${id}`, {
      method: "DELETE",
    });
    const json = await res.json();
    if (!res.ok || !json?.success) {
      throw new Error(json?.message || "Failed to delete finishing invoice");
    }
    return json.data;
  },
};
