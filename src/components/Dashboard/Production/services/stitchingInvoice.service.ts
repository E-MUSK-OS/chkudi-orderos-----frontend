import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import { CuttingLotOption, CuttingPartyOption } from "./cuttingOrder.service";
import { SrUserOption, StitchingReturnRecord } from "./stitchingReturn.service";

export interface SivLotEntry {
  lotNo: string;
  productSku: string;
  sprNo?: string;
  partyChallanNo?: string;
  qty?: number;
}

export interface SivItemRow {
  returnId?: string;
  sprNo?: string;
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

export interface StitchingInvoiceRecord {
  id: string;
  userId: string;
  sivNo: string;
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
  lots: SivLotEntry[];
  partyChallanNos: string[];
  returnIds: string[];
  items: SivItemRow[];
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

export interface StitchingInvoicesResponse {
  invoices: StitchingInvoiceRecord[];
  nextSivNo: string;
  parties: CuttingPartyOption[];
  lots: CuttingLotOption[];
  stitchingReturns: StitchingReturnRecord[];
  preparedBy: string;
  users?: SrUserOption[];
}

export interface SaveStitchingInvoicePayload {
  sivNo?: string;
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
  lots?: SivLotEntry[];
  partyChallanNos?: string[];
  returnIds?: string[];
  items?: SivItemRow[];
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

export const stitchingInvoiceService = {
  async getAll(): Promise<StitchingInvoicesResponse> {
    const res = await fetchWithAuth(`${API_BASE_URL}/stitching-invoices`);
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || "Failed to fetch Stitching Invoices");
    }
    return json.data;
  },

  async create(payload: SaveStitchingInvoicePayload): Promise<StitchingInvoiceRecord> {
    const res = await fetchWithAuth(`${API_BASE_URL}/stitching-invoices`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || "Failed to create Stitching Invoice");
    }
    return json.data;
  },

  async update(
    id: string,
    payload: SaveStitchingInvoicePayload
  ): Promise<StitchingInvoiceRecord> {
    const res = await fetchWithAuth(`${API_BASE_URL}/stitching-invoices/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || "Failed to update Stitching Invoice");
    }
    return json.data;
  },

  async remove(id: string): Promise<void> {
    const res = await fetchWithAuth(`${API_BASE_URL}/stitching-invoices/${id}`, {
      method: "DELETE",
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(json?.message || "Failed to delete Stitching Invoice");
    }
  },
};
