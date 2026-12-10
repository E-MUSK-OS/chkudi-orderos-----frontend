import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import { CuttingLotOption, CuttingPartyOption } from "./cuttingOrder.service";
import { CuttingReturnRecord } from "./cuttingReturn.service";

export interface PfiLotEntry {
  lotNo: string;
  productSku: string;
  qty?: number;
  bundleCount?: number;
}

export interface PfiBundleRow {
  selected?: boolean;
  bundleNo: string;
  lotNo: string;
  productSku: string;
  size: string;
  bundleQty?: number;
  pendingQty?: number;
  availableQty?: number;
  qty: number;
  sprNo?: string;
  cprNo?: string;
  remarks?: string;
}

export interface PfiMaterialRow {
  materialSku: string;
  width?: number | string;
  gsm?: number | string;
  avgConsumptionQty?: number;
  totalIssueQty?: number;
  requiredQty?: number;
  partyAvailableStock?: number;
  realStock?: number;
  availableStock?: number;
  issueQty?: number;
}

export interface PfiUserOption {
  id: string;
  name: string;
}

export interface StitchingReturnRecord {
  id: string;
  sprNo: string;
  returnDate?: string;
  worksiteType?: string;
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
    returnQty?: number;
    qty?: number;
    remarks?: string;
  }>;
  bundleCount?: number;
  returnQty?: number;
  status?: string;
}

export interface PreFinishingIssueRecord {
  id: string;
  userId: string;
  pfiNo: string;
  issueDate: string;
  expDate?: string | null;
  worksiteType: string;
  processName: string;
  issueMode: string;
  sourceType: string;
  lotNo: string;
  productSku: string;
  partyId?: string | null;
  partyName?: string | null;
  partyMobile?: string | null;
  partyAddress?: string | null;
  partyGstin?: string | null;
  lots: PfiLotEntry[];
  bundles: PfiBundleRow[];
  materials?: PfiMaterialRow[];
  bundleCount: number;
  qty: number;
  remarks: string;
  preparedBy: string;
  issueBy?: string;
  checkedBy?: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface PreFinishingIssuesResponse {
  issues: PreFinishingIssueRecord[];
  nextPfiNo: string;
  parties: CuttingPartyOption[];
  lots: CuttingLotOption[];
  stitchingReturns: StitchingReturnRecord[];
  cuttingReturns: CuttingReturnRecord[];
  cuttingOrders?: Array<{
    id: string;
    orderNo: string;
    lotNo: string;
    productSku: string;
    items: Array<Record<string, unknown>>;
    partyName?: string;
    status?: string;
  }>;
  processOptions: string[];
  preparedBy: string;
  users?: PfiUserOption[];
}

export interface SavePreFinishingIssuePayload {
  pfiNo?: string;
  issueDate?: string;
  expDate?: string | null;
  worksiteType?: string;
  processName?: string;
  issueMode?: string;
  sourceType?: string;
  lotNo?: string;
  productSku?: string;
  partyId?: string | null;
  partyName?: string | null;
  partyMobile?: string | null;
  partyAddress?: string | null;
  partyGstin?: string | null;
  lots?: PfiLotEntry[];
  bundles?: PfiBundleRow[];
  materials?: PfiMaterialRow[];
  bundleCount?: number;
  qty?: number;
  remarks?: string;
  preparedBy?: string;
  issueBy?: string;
  checkedBy?: string;
  status?: string;
}

export const preFinishingIssueService = {
  async getAll(): Promise<PreFinishingIssuesResponse> {
    const res = await fetchWithAuth(`${API_BASE_URL}/pre-finishing-issues`, {
      method: "GET",
    });
    const json = await res.json();
    if (!res.ok || !json?.success) {
      throw new Error(json?.message || "Failed to fetch pre finishing issues");
    }
    return json.data;
  },

  async create(payload: SavePreFinishingIssuePayload): Promise<PreFinishingIssueRecord> {
    const res = await fetchWithAuth(`${API_BASE_URL}/pre-finishing-issues`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok || !json?.success) {
      throw new Error(json?.message || "Failed to create pre finishing issue");
    }
    return json.data;
  },

  async update(
    id: string,
    payload: SavePreFinishingIssuePayload
  ): Promise<PreFinishingIssueRecord> {
    const res = await fetchWithAuth(`${API_BASE_URL}/pre-finishing-issues/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok || !json?.success) {
      throw new Error(json?.message || "Failed to update pre finishing issue");
    }
    return json.data;
  },

  async remove(id: string): Promise<{ id: string }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/pre-finishing-issues/${id}`, {
      method: "DELETE",
    });
    const json = await res.json();
    if (!res.ok || !json?.success) {
      throw new Error(json?.message || "Failed to delete pre finishing issue");
    }
    return json.data;
  },
};
