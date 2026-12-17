import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import type { PreJobWorkPartyOption } from "./preJobWorkOrder.service";
import type { PreJobWorkAddLessItem } from "./preJobWorkInvoice.service";

export interface PreJobWorkDebitNoteItem {
  id: string;
  designMaterial: string;
  materialName: string;
  processName: string;
  pjwrNo: string;
  unit: string;
  invoiceQty: number;
  invoiceRate: number;
  invoiceAmount: number;
  dnQty: number;
  dnRate: number;
  dnAmount: number;
}

export interface PreJobWorkDebitNoteRecord {
  id: string;
  userId?: string;
  dnNo: string;
  dnDate: string;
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
  addLessAmount: number;
  roundOff: number;
  netAmount: number;
  items: PreJobWorkDebitNoteItem[];
  addLessItems: PreJobWorkAddLessItem[];
  createdAt?: string;
  updatedAt?: string;
}

export interface PreJobWorkInvoiceLookup {
  id: string;
  invoiceNo: string;
  invoiceDate: string;
  invoiceType: string;
  partyBillNo: string;
  partyId: string;
  partyName: string;
  totalQty: number;
  items: Array<{
    id: string;
    pjwrNo?: string;
    designMaterial?: string;
    materialName?: string;
    processName?: string;
    qty?: number;
    unit?: string;
    processRate?: number;
    amount?: number;
  }>;
}

export interface PreJobWorkDebitNotesPayload {
  debitNotes: PreJobWorkDebitNoteRecord[];
  nextDnNo: string;
  invoices: PreJobWorkInvoiceLookup[];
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

export const preJobWorkDebitNoteService = {
  async getAll(): Promise<PreJobWorkDebitNotesPayload> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/pre-job-work-debit-notes`,
      { method: "GET" }
    );
    return parseJson<PreJobWorkDebitNotesPayload>(
      res,
      "Failed to load Pre Job Work Debit Notes"
    );
  },

  async create(
    payload: Partial<PreJobWorkDebitNoteRecord>
  ): Promise<PreJobWorkDebitNoteRecord> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/pre-job-work-debit-notes`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
    return parseJson<PreJobWorkDebitNoteRecord>(
      res,
      "Failed to create Pre Job Work Debit Note"
    );
  },

  async update(
    id: string,
    payload: Partial<PreJobWorkDebitNoteRecord>
  ): Promise<PreJobWorkDebitNoteRecord> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/pre-job-work-debit-notes/${id}`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
    return parseJson<PreJobWorkDebitNoteRecord>(
      res,
      "Failed to update Pre Job Work Debit Note"
    );
  },

  async remove(id: string): Promise<void> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/pre-job-work-debit-notes/${id}`,
      { method: "DELETE" }
    );
    await parseJson(res, "Failed to delete Pre Job Work Debit Note");
  },
};
