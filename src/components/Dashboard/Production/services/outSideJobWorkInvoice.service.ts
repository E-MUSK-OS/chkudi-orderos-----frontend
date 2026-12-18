import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import type { PreJobWorkPartyOption } from "./preJobWorkOrder.service";
import type { PreJobWorkAddLessItem } from "./preJobWorkInvoice.service";

export interface OutSideJobWorkInvoiceItem {
  id: string;
  challanId?: string;
  challanNo: string;
  productSku: string;
  lotNo: string;
  partyChallanNo: string;
  size: string;
  hsnCode: string;
  qty: number;
  unit: string;
  rate: number;
  shortQty: number;
  shortQtyRate: number;
  amount: number;
}

export interface OutSideJobWorkInvoiceRecord {
  id: string;
  userId?: string;
  invoiceNo: string;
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
  totalQty: number;
  grossAmount: number;
  addLessAmount: number;
  roundOff: number;
  netAmount: number;
  paidAmount: number;
  pendingAmount: number;
  items: OutSideJobWorkInvoiceItem[];
  addLessItems: PreJobWorkAddLessItem[];
  challanIds: string[];
  createdAt?: string;
  updatedAt?: string;
}

export interface OutSideJobWorkPendingChallan {
  id: string;
  challanNo: string;
  challanDate: string;
  partyId: string;
  partyName: string;
  partyChallanNo: string;
  totalQty: number;
  status: string;
  items: Array<{
    id: string;
    productSku?: string;
    lotNo?: string;
    size?: string;
    qty?: number;
    unit?: string;
    rate?: number;
    shortQty?: number;
    shortQtyRate?: number;
  }>;
}

export interface OutSideJobWorkInvoicesPayload {
  invoices: OutSideJobWorkInvoiceRecord[];
  nextInvoiceNo: string;
  challans: OutSideJobWorkPendingChallan[];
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

export const outSideJobWorkInvoiceService = {
  async getAll(): Promise<OutSideJobWorkInvoicesPayload> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/out-side-job-work-invoices`,
      { method: "GET" }
    );
    return parseJson<OutSideJobWorkInvoicesPayload>(
      res,
      "Failed to load Job Work Invoices"
    );
  },

  async create(
    payload: Partial<OutSideJobWorkInvoiceRecord>
  ): Promise<OutSideJobWorkInvoiceRecord> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/out-side-job-work-invoices`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
    return parseJson<OutSideJobWorkInvoiceRecord>(
      res,
      "Failed to create Job Work Invoice"
    );
  },

  async update(
    id: string,
    payload: Partial<OutSideJobWorkInvoiceRecord>
  ): Promise<OutSideJobWorkInvoiceRecord> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/out-side-job-work-invoices/${id}`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
    return parseJson<OutSideJobWorkInvoiceRecord>(
      res,
      "Failed to update Job Work Invoice"
    );
  },

  async remove(id: string): Promise<void> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/out-side-job-work-invoices/${id}`,
      { method: "DELETE" }
    );
    await parseJson(res, "Failed to delete Job Work Invoice");
  },
};
