import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import type { PreJobWorkPartyOption } from "./preJobWorkOrder.service";

export interface PreJobWorkInvoiceItem {
  id: string;
  returnId?: string;
  pjwrNo: string;
  designMaterial: string;
  materialName: string;
  processName: string;
  hsnCode: string;
  partyChallanNo: string;
  qty: number;
  unit: string;
  processRate: number;
  amount: number;
}

export interface PreJobWorkAddLessItem {
  id: string;
  label: string;
  type: "Add" | "Less";
  percent: number;
  amount: number;
}

export interface PreJobWorkInvoiceRecord {
  id: string;
  userId?: string;
  invoiceNo: string;
  voucherNo: string;
  invoiceDate: string;
  invoiceType: string;
  partyBillNo: string;
  partyChallanNos: string;
  partyId: string;
  partyName: string;
  partyMobile: string;
  partyAddress: string;
  partyGst: string;
  partyStateCode: string;
  brokerName: string;
  preparedBy: string;
  remarks: string;
  paymentStatus: string;
  dnStatus: string;
  totalQty: number;
  grossAmount: number;
  addLessAmount: number;
  roundOff: number;
  netAmount: number;
  debitNoteAmount: number;
  paidAmount: number;
  pendingAmount: number;
  items: PreJobWorkInvoiceItem[];
  addLessItems: PreJobWorkAddLessItem[];
  returnIds: string[];
  createdAt?: string;
  updatedAt?: string;
}

export interface PreJobWorkPendingReturn {
  id: string;
  pjwrNo: string;
  returnDate: string;
  partyId: string;
  partyName: string;
  partyChallanNo: string;
  totalReturnQty: number;
  status: string;
  items: Array<{
    id: string;
    pjwoNo?: string;
    designMaterial?: string;
    color?: string;
    processName?: string;
    processRate?: number;
    returnQty?: number;
    rate?: number;
    unit?: string;
  }>;
}

export interface PreJobWorkInvoicesPayload {
  invoices: PreJobWorkInvoiceRecord[];
  nextInvoiceNo: string;
  nextVoucherNo: string;
  returns: PreJobWorkPendingReturn[];
  parties: PreJobWorkPartyOption[];
  preparedBy: string;
}

async function parseJson<T>(res: Response, fallbackMsg: string): Promise<T> {
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json?.success === false) {
    throw new Error(json?.message || fallbackMsg);
  }
  return (json?.data ?? json) as T;
}

export const preJobWorkInvoiceService = {
  async getAll(): Promise<PreJobWorkInvoicesPayload> {
    const res = await fetchWithAuth(`${API_BASE_URL}/pre-job-work-invoices`, {
      method: "GET",
    });
    return parseJson<PreJobWorkInvoicesPayload>(
      res,
      "Failed to load Pre Job Work Invoices"
    );
  },

  async create(
    payload: Partial<PreJobWorkInvoiceRecord>
  ): Promise<PreJobWorkInvoiceRecord> {
    const res = await fetchWithAuth(`${API_BASE_URL}/pre-job-work-invoices`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return parseJson<PreJobWorkInvoiceRecord>(
      res,
      "Failed to create Pre Job Work Invoice"
    );
  },

  async update(
    id: string,
    payload: Partial<PreJobWorkInvoiceRecord>
  ): Promise<PreJobWorkInvoiceRecord> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/pre-job-work-invoices/${id}`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
    return parseJson<PreJobWorkInvoiceRecord>(
      res,
      "Failed to update Pre Job Work Invoice"
    );
  },

  async remove(id: string): Promise<void> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/pre-job-work-invoices/${id}`,
      {
        method: "DELETE",
      }
    );
    await parseJson(res, "Failed to delete Pre Job Work Invoice");
  },
};
