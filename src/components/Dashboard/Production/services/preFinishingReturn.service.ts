import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import { CuttingLotOption, CuttingPartyOption } from "./cuttingOrder.service";

export interface PfrLotEntry {
  lotNo: string;
  productSku: string;
  qty?: number;
  bundleCount?: number;
}

export interface PfrBundleRow {
  bundleNo: string;
  lotNo: string;
  productSku: string;
  size?: string;
  pfiNo?: string;
  issuedQty: number;
  pastReturnQty?: number;
  pastShortQty?: number;
  pendingQty: number;
  shortQty: number;
  returnQty: number;
  remarks?: string;
}

export interface PfrUserOption {
  id: string;
  name: string;
}

export interface PreFinishingReturnRecord {
  id: string;
  userId: string;
  pfrNo: string;
  returnDate: string;
  worksiteType: string;
  processName: string;
  processRate: number;
  returnMode: string;
  sourceType: string;
  lotNo: string;
  productSku: string;
  partyId?: string | null;
  partyName?: string | null;
  partyMobile?: string | null;
  partyAddress?: string | null;
  partyGstin?: string | null;
  lots: PfrLotEntry[];
  bundles: PfrBundleRow[];
  bundleCount: number;
  returnQty: number;
  shortQty: number;
  totalAmount: number;
  remarks: string;
  preparedBy: string;
  checkedBy?: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface PreFinishingIssueRef {
  id: string;
  pfiNo: string;
  issueDate?: string;
  worksiteType?: string;
  processName?: string;
  lotNo?: string;
  productSku?: string;
  partyId?: string;
  partyName?: string;
  lots?: Array<{ lotNo: string; productSku?: string }>;
  bundles?: Array<{
    bundleNo: string;
    lotNo?: string;
    productSku?: string;
    size?: string;
    qty?: number;
  }>;
  bundleCount?: number;
  qty?: number;
  status?: string;
}

export interface PreFinishingReturnsResponse {
  returns: PreFinishingReturnRecord[];
  nextPfrNo: string;
  parties: CuttingPartyOption[];
  lots: CuttingLotOption[];
  preFinishingIssues: PreFinishingIssueRef[];
  processOptions: string[];
  preparedBy: string;
  users?: PfrUserOption[];
}

export interface SavePreFinishingReturnPayload {
  pfrNo?: string;
  returnDate?: string;
  worksiteType?: string;
  processName?: string;
  processRate?: number;
  returnMode?: string;
  sourceType?: string;
  lotNo?: string;
  productSku?: string;
  partyId?: string | null;
  partyName?: string | null;
  partyMobile?: string | null;
  partyAddress?: string | null;
  partyGstin?: string | null;
  lots?: PfrLotEntry[];
  bundles?: PfrBundleRow[];
  bundleCount?: number;
  returnQty?: number;
  shortQty?: number;
  totalAmount?: number;
  remarks?: string;
  preparedBy?: string;
  checkedBy?: string;
  status?: string;
}

export const preFinishingReturnService = {
  async getAll(): Promise<PreFinishingReturnsResponse> {
    const res = await fetchWithAuth(`${API_BASE_URL}/pre-finishing-returns`, { method: "GET" });
    const json = await res.json();
    if (!res.ok || !json?.success) throw new Error(json?.message || "Failed to fetch pre finishing returns");
    return json.data;
  },

  async create(payload: SavePreFinishingReturnPayload): Promise<PreFinishingReturnRecord> {
    const res = await fetchWithAuth(`${API_BASE_URL}/pre-finishing-returns`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok || !json?.success) throw new Error(json?.message || "Failed to create pre finishing return");
    return json.data;
  },

  async update(id: string, payload: SavePreFinishingReturnPayload): Promise<PreFinishingReturnRecord> {
    const res = await fetchWithAuth(`${API_BASE_URL}/pre-finishing-returns/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok || !json?.success) throw new Error(json?.message || "Failed to update pre finishing return");
    return json.data;
  },

  async remove(id: string): Promise<{ id: string }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/pre-finishing-returns/${id}`, { method: "DELETE" });
    const json = await res.json();
    if (!res.ok || !json?.success) throw new Error(json?.message || "Failed to delete pre finishing return");
    return json.data;
  },
};
