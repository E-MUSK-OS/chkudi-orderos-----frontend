import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface CostFilterOption {
  value: string;
  label: string;
  masterSku?: string;
  subLabel: string;
  qty: number;
  lotNo?: string;
  setSku?: string;
  batchKey?: string;
  batchIndex?: number;
}

export interface CostReportOptionsResponse {
  lots: CostFilterOption[];
  skus: CostFilterOption[];
  setSkus: CostFilterOption[];
  setLots?: CostFilterOption[];
}

export interface DeptMaterialLineItem {
  sku: string;
  processName: string;
  qty: number;
  unit: string;
  rate: number;
  totalCost: number;
}

export interface DeptProcessLineItem {
  processName: string;
  qty: number;
  rate: number;
  totalCost: number;
}

export interface DeptShortageLineItem {
  type: string;
  shortQty: number;
  department: string;
  totalCost: number;
}

export interface DepartmentCostBreakdown {
  department: string;
  fabricCost: number;
  trimCost: number;
  processCost: number;
  shortQty: number;
  shortPcsCost: number;
  totalCost: number;
  fabricItems?: DeptMaterialLineItem[];
  trimItems?: DeptMaterialLineItem[];
  processItems?: DeptProcessLineItem[];
  shortageItems?: DeptShortageLineItem[];
}

export interface CostReportItem {
  key: string;
  title: string;
  masterSku?: string;
  subTitle: string;
  imageUrl: string;
  worksiteType?: string;
  targetQty: number;
  cutQty: number;
  stockInQty: number;
  completedQty: number;
  shortQty: number;
  cuttingCost: number;
  jobWorkCost: number;
  preStitchingCost: number;
  stitchingCost: number;
  preFinishingCost: number;
  finishingCost: number;
  repairingCost: number;
  otherCost: number;
  formulaCostP: number;
  formulaCostF: number;
  costPerStockInUnit: number;
  costPerCutUnit: number;
  dealerRate: number;
  pnlAmount: number;
  fabricCost: number;
  trimCost: number;
  processCost: number;
  shortPcsCost: number;
  totalCost: number;
  costPerPiece: number;
  startDate?: string;
  sizeDetails?: Array<{ size?: string; name?: string; qty?: number; targetQty?: number }>;
  departmentBreakdown: DepartmentCostBreakdown[];
}

export interface CostReportSummary {
  totalTargetQty: number;
  totalCompletedQty: number;
  totalShortQty: number;
  totalFabricCost: number;
  totalTrimCost: number;
  totalProcessCost: number;
  totalShortPcsCost: number;
  grandTotalCost: number;
  avgCostPerPiece: number;
}

export interface CostReportResponse {
  items: CostReportItem[];
  summary: CostReportSummary;
}

async function parseJson<T>(res: Response): Promise<T> {
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json?.message || json?.error || `Request failed (${res.status})`);
  }
  return (json?.data ?? json) as T;
}

const BASE = `${API_BASE_URL}/production-cost-report`;

export const productionCostReportService = {
  async getOptions(): Promise<CostReportOptionsResponse> {
    const res = await fetchWithAuth(`${BASE}/options`);
    return parseJson<CostReportOptionsResponse>(res);
  },

  async getLotWise(lots: string[]): Promise<CostReportResponse> {
    const qs = new URLSearchParams({ lots: lots.join(",") }).toString();
    const res = await fetchWithAuth(`${BASE}/lot-wise?${qs}`);
    return parseJson<CostReportResponse>(res);
  },

  async getSkuWise(skus: string[], lots?: string[]): Promise<CostReportResponse> {
    const params: Record<string, string> = {};
    if (lots && lots.length > 0) params.lots = lots.join(",");
    else params.skus = skus.join(",");
    const qs = new URLSearchParams(params).toString();
    const res = await fetchWithAuth(`${BASE}/sku-wise?${qs}`);
    return parseJson<CostReportResponse>(res);
  },

  async getSetSkuWise(setSkus: string[], setLots?: string[]): Promise<CostReportResponse> {
    const params: Record<string, string> = {};
    if (setLots && setLots.length > 0) params.setLots = setLots.join(",");
    else params.setSkus = setSkus.join(",");
    const qs = new URLSearchParams(params).toString();
    const res = await fetchWithAuth(`${BASE}/set-sku-wise?${qs}`);
    return parseJson<CostReportResponse>(res);
  },
};
