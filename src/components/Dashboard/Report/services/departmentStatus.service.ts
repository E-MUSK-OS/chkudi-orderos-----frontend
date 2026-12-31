import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface DeptStageMetrics {
  active: boolean;
  worksiteType: string;
  status?: string;
  issueDate: string;
  lastReturnDate: string;
  issued: number;
  completed: number;
  inProcess: number;
  short: number;
  readyForNext: number;
  issuedInNext: number;
  inJobWork: number;
  progressPct: number;
  orderQty?: number;
  cutQty?: number;
  orderPendingQty?: number;
  stockInQty?: number;
  pendingStockInQty?: number;
}

export interface DepartmentLotItem extends DeptStageMetrics {
  lotNo: string;
  productSku: string;
  masterSku: string;
  imageUrl: string;
  date: string;
  expDate: string;
  targetQty: number;
  orderQty: number;
  cutQty: number;
  orderPendingQty: number;
  shortQty: number;
  stockInQty: number;
  pendingStockInQty: number;
}

export interface DepartmentBucket {
  name: string;
  lotCount: number;
  summary: {
    issued: number;
    inProcess: number;
    completed: number;
    short: number;
    shortPct: number;
    completionPct: number;
  };
  items: DepartmentLotItem[];
}

export interface PipelineLotRow {
  lotNo: string;
  productSku: string;
  masterSku: string;
  imageUrl: string;
  worksiteType: string;
  date: string;
  expDate: string;
  targetQty: number;
  orderQty: number;
  cutQty: number;
  orderPendingQty: number;
  shortQty: number;
  stockInQty: number;
  pendingStockInQty: number;
  progressPct: number;
  stages: Record<string, DeptStageMetrics>;
}

export interface DepartmentStatusResponse {
  departments: DepartmentBucket[];
  pipelineLots: PipelineLotRow[];
  filterOptions: {
    departments: string[];
    masterSkus: string[];
    productSkus: string[];
    lotNos: string[];
  };
}

export interface DepartmentStatusFilters {
  department?: string;
  masterSku?: string;
  productSku?: string;
  lotNo?: string;
  maxPendingQty?: string;
}

export interface PlanningFabricItem {
  id: string;
  sku: string;
  color: string;
  perUnitQty: number;
  unit: string;
  requiredQty: number;
  realStock: number;
  availableStock: number;
  shortSurplus: number;
  isPrimary?: boolean;
}

export interface PlanningTrimItem {
  id: string;
  sku: string;
  department: string;
  perUnitQty: number;
  unit: string;
  requiredQty: number;
  realStock: number;
  availableStock: number;
  shortSurplus: number;
}

export interface PlanningUserOption {
  id: string;
  name: string;
  email: string;
}

export interface LotPlanningResponse {
  lotNo: string;
  productSku: string;
  targetQty: number;
  status: string;
  isPlanningComplete: boolean;
  fabrics: PlanningFabricItem[];
  trims: PlanningTrimItem[];
  users: PlanningUserOption[];
}

export interface CuttingSizeRow {
  size: string;
  targetQty: number;
  orderQty: number;
  returnQty: number;
  bundleCount: number;
  shortQty: number;
  pendingQty: number;
}

export interface CuttingMaterialRow {
  sku: string;
  unit: string;
  requiredQty: number;
  issuedQty: number;
  usedQty: number;
  returnQty: number;
  shortQty: number;
  balanceQty: number;
}

export interface LotCuttingDetailResponse {
  lotNo: string;
  productSku: string;
  imageUrl: string;
  targetQty: number;
  orderQty: number;
  returnQty: number;
  shortQty: number;
  pendingQty: number;
  worksiteType: string;
  partyName: string;
  expCompletionDate: string;
  overdueDays: number;
  sizeRows: CuttingSizeRow[];
  materialRows: CuttingMaterialRow[];
}

export interface StageSizeRow {
  size: string;
  issueQty: number;
  returnQty: number;
  shortQty: number;
  pendingQty: number;
}

export interface StagePartyCard {
  worksiteType: string;
  partyName: string;
  processName: string;
  expCompletionDate: string;
  isCompleted: boolean;
  overdueDays: number;
  daysLeft?: number;
  issueQty: number;
  returnQty: number;
  shortQty: number;
  pendingQty: number;
  sizeRows: StageSizeRow[];
}

export interface LotStageDetailResponse {
  department: string;
  title: string;
  lotNo: string;
  productSku: string;
  imageUrl: string;
  issueQty: number;
  returnQty: number;
  stockInQty?: number;
  shortQty: number;
  surplusQty: number;
  pendingQty?: number;
  partyCards: StagePartyCard[];
}

export const departmentStatusService = {
  async getStatus(filters: DepartmentStatusFilters = {}): Promise<DepartmentStatusResponse> {
    const params = new URLSearchParams();
    if (filters.department) params.set("department", filters.department);
    if (filters.masterSku) params.set("masterSku", filters.masterSku);
    if (filters.productSku) params.set("productSku", filters.productSku);
    if (filters.lotNo) params.set("lotNo", filters.lotNo);
    if (filters.maxPendingQty !== undefined && filters.maxPendingQty !== "") {
      params.set("maxPendingQty", filters.maxPendingQty);
    }
    const qs = params.toString();
    const res = await fetchWithAuth(`${API_BASE_URL}/department-status${qs ? `?${qs}` : ""}`);
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(json?.message || json?.error || `Request failed (${res.status})`);
    }
    return (json?.data ?? json) as DepartmentStatusResponse;
  },

  async getLotPlanning(lotNo: string): Promise<LotPlanningResponse> {
    const res = await fetchWithAuth(`${API_BASE_URL}/department-status/planning/${encodeURIComponent(lotNo)}`);
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(json?.message || json?.error || `Request failed (${res.status})`);
    }
    return (json?.data ?? json) as LotPlanningResponse;
  },

  async togglePlanningComplete(lotNo: string, isPlanningComplete: boolean): Promise<{ lotNo: string; isPlanningComplete: boolean }> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/department-status/planning/${encodeURIComponent(lotNo)}/complete`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPlanningComplete }),
      }
    );
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(json?.message || json?.error || `Request failed (${res.status})`);
    }
    return (json?.data ?? json) as { lotNo: string; isPlanningComplete: boolean };
  },

  async notifyPlanningUser(
    lotNo: string,
    payload: { targetUserId: string; section: string; skus: string[] }
  ): Promise<{ sent: boolean; count: number }> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/department-status/planning/${encodeURIComponent(lotNo)}/notify`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(json?.message || json?.error || `Request failed (${res.status})`);
    }
    return (json?.data ?? json) as { sent: boolean; count: number };
  },

  async getLotCuttingDetail(lotNo: string): Promise<LotCuttingDetailResponse> {
    const res = await fetchWithAuth(`${API_BASE_URL}/department-status/cutting/${encodeURIComponent(lotNo)}`);
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(json?.message || json?.error || `Request failed (${res.status})`);
    }
    return (json?.data ?? json) as LotCuttingDetailResponse;
  },

  async getLotStageDetail(department: string, lotNo: string): Promise<LotStageDetailResponse> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/department-status/stage/${encodeURIComponent(department)}/${encodeURIComponent(lotNo)}`
    );
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(json?.message || json?.error || `Request failed (${res.status})`);
    }
    return (json?.data ?? json) as LotStageDetailResponse;
  },
};
