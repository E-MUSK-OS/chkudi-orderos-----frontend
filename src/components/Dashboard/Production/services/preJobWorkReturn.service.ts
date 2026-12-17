import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import type { PreJobWorkPartyOption } from "./preJobWorkOrder.service";

export interface PreJobWorkTakaRow {
  id: string;
  stnNo: string;
  originalTakaNo: string;
  pendingIssueQty: number;
  baseRate: number;
  returnTakaNo: string;
  width: string;
  gsm: string;
  returnQty: number;
  pendingQty: number;
  shortQty: number;
  shortPercent: number;
  finalRate: number;
}

export interface PreJobWorkReturnItem {
  id: string;
  pjwoNo: string;
  designMaterial: string;
  color: string;
  lotNo: string;
  processName?: string;
  processRate?: number;
  orderQty: number;
  pastReturnQty?: number;
  pendingQty: number;
  returnQty: number;
  consumeQty?: number;
  shortQty: number;
  shortPercent: number;
  rate: number;
  amount: number;
  unit: string;
  takas?: PreJobWorkTakaRow[];
}

export interface PreJobWorkReturnExpense {
  id: string;
  name?: string;
  particulars: string;
  serviceProviderId?: string | null;
  serviceProviderName: string;
  lrNo: string;
  amount: number;
}

export interface PreJobWorkReturnRecord {
  id: string;
  userId?: string;
  pjwrNo: string;
  returnDate: string;
  partyId: string;
  partyName: string;
  partyMobile: string;
  partyAddress: string;
  partyGst: string;
  partyChallanNo: string;
  partyGatePassNo: string;
  pjwoNos: string;
  preparedBy: string;
  checkedBy: string;
  remarks: string;
  status: string;
  totalReturnQty: number;
  totalShortQty: number;
  totalAmount: number;
  additionalExpenseTotal: number;
  items: PreJobWorkReturnItem[];
  expenses: PreJobWorkReturnExpense[];
  createdAt?: string;
  updatedAt?: string;
}

export interface PreJobWorkOrderLookup {
  id: string;
  orderNo: string;
  orderDate: string;
  partyId: string;
  partyName: string;
  totalOrderQty: number;
  totalReturnQty: number;
  status: string;
  items: Array<{
    id: string;
    designMaterial: string;
    color: string;
    lotNo: string;
    orderQty: number;
    unit: string;
  }>;
}

export interface PreJobWorkReturnsPayload {
  returns: PreJobWorkReturnRecord[];
  nextPjwrNo: string;
  orders: PreJobWorkOrderLookup[];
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

export const preJobWorkReturnService = {
  async getAll(): Promise<PreJobWorkReturnsPayload> {
    const res = await fetchWithAuth(`${API_BASE_URL}/pre-job-work-returns`, {
      method: "GET",
    });
    return parseJson<PreJobWorkReturnsPayload>(
      res,
      "Failed to load Pre Job Work Returns"
    );
  },

  async create(
    payload: Partial<PreJobWorkReturnRecord>
  ): Promise<PreJobWorkReturnRecord> {
    const res = await fetchWithAuth(`${API_BASE_URL}/pre-job-work-returns`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return parseJson<PreJobWorkReturnRecord>(
      res,
      "Failed to create Pre Job Work Return"
    );
  },

  async update(
    id: string,
    payload: Partial<PreJobWorkReturnRecord>
  ): Promise<PreJobWorkReturnRecord> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/pre-job-work-returns/${id}`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
    return parseJson<PreJobWorkReturnRecord>(
      res,
      "Failed to update Pre Job Work Return"
    );
  },

  async remove(id: string): Promise<void> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/pre-job-work-returns/${id}`,
      {
        method: "DELETE",
      }
    );
    await parseJson(res, "Failed to delete Pre Job Work Return");
  },
};
