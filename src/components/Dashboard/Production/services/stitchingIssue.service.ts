import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import { CuttingLotOption, CuttingPartyOption } from "./cuttingOrder.service";
import { CuttingReturnRecord } from "./cuttingReturn.service";
import { PreStitchingReturnRecord } from "./preStitchingReturn.service";

export interface SpiLotEntry {
  lotNo: string;
  productSku: string;
  qty?: number;
  bundleCount?: number;
}

export interface SpiBundleRow {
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
  rateMode?: string;
  workerCode?: string;
  labelSelected?: boolean;
  labelQty?: number;
  remarks?: string;
}

export interface SpiMaterialRow {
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

export interface SpiUserOption {
  id: string;
  name: string;
}

export interface StitchingIssueRecord {
  id: string;
  userId: string;
  spiNo: string;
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
  lots: SpiLotEntry[];
  bundles: SpiBundleRow[];
  materials?: SpiMaterialRow[];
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

export interface StitchingIssuesResponse {
  issues: StitchingIssueRecord[];
  nextSpiNo: string;
  parties: CuttingPartyOption[];
  lots: CuttingLotOption[];
  cuttingReturns: CuttingReturnRecord[];
  preStitchingReturns?: PreStitchingReturnRecord[];
  cuttingOrders?: Array<{
    id: string;
    orderNo: string;
    lotNo: string;
    productSku: string;
    items: Array<Record<string, unknown>>;
    partyName?: string;
    status?: string;
  }>;
  preparedBy: string;
  users?: SpiUserOption[];
}

export interface SaveStitchingIssuePayload {
  spiNo?: string;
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
  lots?: SpiLotEntry[];
  bundles?: SpiBundleRow[];
  materials?: SpiMaterialRow[];
  bundleCount?: number;
  qty?: number;
  remarks?: string;
  preparedBy?: string;
  issueBy?: string;
  checkedBy?: string;
  status?: string;
}

export const stitchingIssueService = {
  async getAll(): Promise<StitchingIssuesResponse> {
    const res = await fetchWithAuth(`${API_BASE_URL}/stitching-issues`);
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || "Failed to fetch Stitching Issues");
    }
    return json.data;
  },

  async create(payload: SaveStitchingIssuePayload): Promise<StitchingIssueRecord> {
    const res = await fetchWithAuth(`${API_BASE_URL}/stitching-issues`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || "Failed to create Stitching Issue");
    }
    return json.data;
  },

  async update(
    id: string,
    payload: SaveStitchingIssuePayload
  ): Promise<StitchingIssueRecord> {
    const res = await fetchWithAuth(`${API_BASE_URL}/stitching-issues/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || "Failed to update Stitching Issue");
    }
    return json.data;
  },

  async remove(id: string): Promise<{ id: string }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/stitching-issues/${id}`, {
      method: "DELETE",
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || "Failed to delete Stitching Issue");
    }
    return json.data;
  },
};
