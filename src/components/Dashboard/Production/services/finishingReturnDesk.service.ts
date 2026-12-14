import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface FrdScannedItem {
  id: string;
  issueId?: string;
  fpiNo?: string;
  lotNo: string;
  productSku: string;
  processName: string;
  partyId?: string | null;
  partyName: string;
  size: string;
  issuedQty: number;
  pendingQty: number;
  receivedQty: number;
  shortQty: number;
  shortDetail?: string;
}

export interface FinishingReturnDeskRecord {
  id: string;
  userId: string;
  deskNo: string;
  entryDate: string;
  scanMode: string;
  lotNo: string;
  productSku: string;
  processName: string;
  partyId?: string | null;
  partyName?: string | null;
  items: FrdScannedItem[];
  receivedQty: number;
  shortQty: number;
  remarks: string;
  preparedBy: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface FinishingReturnDeskIssueRef {
  id: string;
  fpiNo: string;
  issueDate?: string;
  lotNo: string;
  productSku: string;
  processName: string;
  partyId?: string | null;
  partyName?: string | null;
  pcsDetails: Array<{ size: string; issueQty: number }>;
  qty: number;
  status: string;
}

export interface FinishingReturnDeskReturnRef {
  id: string;
  fprNo: string;
  returnDate?: string;
  issueId?: string | null;
  issueNo?: string;
  lotNo: string;
  productSku: string;
  processName: string;
  partyId?: string | null;
  partyName?: string | null;
  pcsDetails: Array<{
    sourceDetailId?: string;
    size: string;
    issuedQty: number;
    pastQty?: number;
    pastShortQty?: number;
    returnQty: number;
    shortQty: number;
    stockInQty?: number;
  }>;
  returnQty: number;
  shortQty: number;
  stockInQty: number;
  status: string;
}

export interface FinishingReturnDeskResponse {
  records: FinishingReturnDeskRecord[];
  nextDeskNo: string;
  finishingIssues: FinishingReturnDeskIssueRef[];
  finishingReturns: FinishingReturnDeskReturnRef[];
  preparedBy: string;
}

export const finishingReturnDeskService = {
  async getAll(): Promise<FinishingReturnDeskResponse> {
    const res = await fetchWithAuth(`${API_BASE_URL}/finishing-return-desk`, {
      method: "GET",
    });
    const json = await res.json();
    if (!res.ok || !json?.success) {
      throw new Error(json?.message || "Failed to load Finishing Return Desk");
    }
    return json.data;
  },

  async create(payload: {
    deskNo?: string;
    entryDate?: string;
    scanMode: "Receive" | "Short";
    lotNo: string;
    productSku: string;
    processName: string;
    partyId?: string | null;
    partyName?: string | null;
    items: FrdScannedItem[];
    receivedQty: number;
    shortQty: number;
    remarks?: string;
    preparedBy?: string;
    status?: string;
  }): Promise<FinishingReturnDeskRecord> {
    const res = await fetchWithAuth(`${API_BASE_URL}/finishing-return-desk`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok || !json?.success) {
      throw new Error(json?.message || "Failed to save Finishing Return Desk entry");
    }
    return json.data;
  },

  async remove(id: string): Promise<{ deletedId: string }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/finishing-return-desk/${id}`, {
      method: "DELETE",
    });
    const json = await res.json();
    if (!res.ok || !json?.success) {
      throw new Error(json?.message || "Failed to delete Finishing Return Desk entry");
    }
    return json.data;
  },
};
