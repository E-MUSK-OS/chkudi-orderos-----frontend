import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import { CuttingLotOption, CuttingPartyOption } from "./cuttingOrder.service";
import { CuttingReturnRecord } from "./cuttingReturn.service";

export interface PsiLotEntry {
  lotNo: string;
  productSku: string;
  qty?: number;
  bundleCount?: number;
}

export interface PsiBundleRow {
  selected?: boolean;
  bundleNo: string;
  lotNo: string;
  productSku: string;
  size: string;
  bundleQty?: number;
  pendingQty?: number;
  availableQty?: number;
  qty: number;
  cprNo?: string;
  remarks?: string;
}

export interface PsiMaterialRow {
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

export interface PsiUserOption {
  id: string;
  name: string;
}

export interface PreStitchingIssueRecord {
  id: string;
  userId: string;
  psiNo: string;
  issueDate: string;
  expDate?: string | null;
  worksiteType: string;
  processName: string;
  issueMode: string;
  lotNo: string;
  productSku: string;
  partyId?: string | null;
  partyName?: string | null;
  partyMobile?: string | null;
  partyAddress?: string | null;
  partyGstin?: string | null;
  lots: PsiLotEntry[];
  bundles: PsiBundleRow[];
  materials?: PsiMaterialRow[];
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

export interface PreStitchingIssuesResponse {
  issues: PreStitchingIssueRecord[];
  nextPsiNo: string;
  parties: CuttingPartyOption[];
  lots: CuttingLotOption[];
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
  users?: PsiUserOption[];
}

export interface SavePreStitchingIssuePayload {
  psiNo?: string;
  issueDate?: string;
  expDate?: string | null;
  worksiteType?: string;
  processName?: string;
  issueMode?: string;
  lotNo?: string;
  productSku?: string;
  partyId?: string | null;
  partyName?: string | null;
  partyMobile?: string | null;
  partyAddress?: string | null;
  partyGstin?: string | null;
  lots?: PsiLotEntry[];
  bundles?: PsiBundleRow[];
  materials?: PsiMaterialRow[];
  bundleCount?: number;
  qty?: number;
  remarks?: string;
  preparedBy?: string;
  issueBy?: string;
  checkedBy?: string;
  status?: string;
}

export const preStitchingIssueService = {
  async getAll(): Promise<PreStitchingIssuesResponse> {
    const res = await fetchWithAuth(`${API_BASE_URL}/pre-stitching-issues`, {
      method: "GET",
    });
    const json = await res.json();
    if (!res.ok || !json?.success) {
      throw new Error(json?.message || "Failed to fetch pre stitching issues");
    }
    return json.data;
  },

  async create(payload: SavePreStitchingIssuePayload): Promise<PreStitchingIssueRecord> {
    const res = await fetchWithAuth(`${API_BASE_URL}/pre-stitching-issues`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok || !json?.success) {
      throw new Error(json?.message || "Failed to create pre stitching issue");
    }
    return json.data;
  },

  async update(
    id: string,
    payload: SavePreStitchingIssuePayload
  ): Promise<PreStitchingIssueRecord> {
    const res = await fetchWithAuth(`${API_BASE_URL}/pre-stitching-issues/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok || !json?.success) {
      throw new Error(json?.message || "Failed to update pre stitching issue");
    }
    return json.data;
  },

  async remove(id: string): Promise<{ id: string }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/pre-stitching-issues/${id}`, {
      method: "DELETE",
    });
    const json = await res.json();
    if (!res.ok || !json?.success) {
      throw new Error(json?.message || "Failed to delete pre stitching issue");
    }
    return json.data;
  },
};
