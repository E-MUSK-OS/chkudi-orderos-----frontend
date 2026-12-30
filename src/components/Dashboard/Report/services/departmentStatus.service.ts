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
};
