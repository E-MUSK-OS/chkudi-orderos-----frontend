import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import { CuttingLotOption, CuttingPartyOption } from "./cuttingOrder.service";
import { PsiUserOption } from "./preStitchingIssue.service";
import { PreStitchingReturnRecord } from "./preStitchingReturn.service";

export interface PsivLotEntry {
  lotNo: string;
  productSku: string;
  psrNo?: string;
  partyChallanNo?: string;
  qty?: number;
}

export interface PsivItemRow {
  returnId?: string;
  psrNo?: string;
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

export interface PreStitchingInvoiceRecord {
  id: string;
  userId: string;
  psivNo: string;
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
  lots: PsivLotEntry[];
  partyChallanNos: string[];
  returnIds: string[];
  items: PsivItemRow[];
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

export interface PreStitchingInvoicesResponse {
  invoices: PreStitchingInvoiceRecord[];
  nextPsivNo: string;
  parties: CuttingPartyOption[];
  lots: CuttingLotOption[];
  preStitchingReturns: PreStitchingReturnRecord[];
  preparedBy: string;
  users?: PsiUserOption[];
}

export interface SavePreStitchingInvoicePayload {
  psivNo?: string;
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
  lots?: PsivLotEntry[];
  partyChallanNos?: string[];
  returnIds?: string[];
  items?: PsivItemRow[];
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

export const preStitchingInvoiceService = {
  async getAll(): Promise<PreStitchingInvoicesResponse> {
    const res = await fetchWithAuth(`${API_BASE_URL}/pre-stitching-invoices`, {
      method: "GET",
    });
    const json = await res.json();
    if (!res.ok || !json?.success) {
      throw new Error(json?.message || "Failed to fetch pre stitching invoices");
    }
    return json.data;
  },

  async create(
    payload: SavePreStitchingInvoicePayload
  ): Promise<PreStitchingInvoiceRecord> {
    const res = await fetchWithAuth(`${API_BASE_URL}/pre-stitching-invoices`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok || !json?.success) {
      throw new Error(json?.message || "Failed to create pre stitching invoice");
    }
    return json.data;
  },

  async update(
    id: string,
    payload: SavePreStitchingInvoicePayload
  ): Promise<PreStitchingInvoiceRecord> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/pre-stitching-invoices/${id}`,
      {
        method: "PUT",
        body: JSON.stringify(payload),
      }
    );
    const json = await res.json();
    if (!res.ok || !json?.success) {
      throw new Error(json?.message || "Failed to update pre stitching invoice");
    }
    return json.data;
  },

  async remove(id: string): Promise<{ id: string }> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/pre-stitching-invoices/${id}`,
      {
        method: "DELETE",
      }
    );
    const json = await res.json();
    if (!res.ok || !json?.success) {
      throw new Error(json?.message || "Failed to delete pre stitching invoice");
    }
    return json.data;
  },
};
