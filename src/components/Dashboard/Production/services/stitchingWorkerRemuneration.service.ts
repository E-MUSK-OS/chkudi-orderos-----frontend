import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface WorkerRemunerationItem {
  lotNo: string;
  productSku: string;
  returnDate?: string | null;
  source?: string;
  returnedQty: number;
  shortQty: number;
  rate: number;
  earning: number;
  shortDeduction: number;
}

export interface StitchingWorkerRemunerationRecord {
  id: string;
  userId: string;
  remunerationNo: string;
  entryDate: string;
  periodStart?: string | null;
  periodEnd?: string | null;
  partyId?: string | null;
  partyName: string;
  partyMobile: string;
  lotNo?: string;
  productSku?: string;
  rateMode?: "Part Rate" | "Full Rate" | string;
  items: WorkerRemunerationItem[];
  totalLots: number;
  totalReturnedQty: number;
  totalShortQty: number;
  grossEarning: number;
  bonusAmount: number;
  deductionAmount: number;
  advanceAmount: number;
  netPayable: number;
  paidAmount: number;
  paymentMode: string;
  paymentDate?: string | null;
  status: "Pending" | "Partial" | "Paid" | string;
  remarks: string;
  preparedBy: string;
  checkedBy?: string;
  matrixData?: {
    processes: { processName: string; rate: number }[];
    bundles: { bundleNo: string; qty: number }[];
    allocations: Record<string, Record<string, { workerName: string; qty: number }[]>>;
  } | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateMetaResponse {
  nextRemunerationNo: string;
  preparedBy: string;
  lots: {
    lotNo: string;
    productSku: string;
    category: string;
    imageUrl?: string | null;
    partyName: string;
  }[];
  workers: WorkerOption[];
  checkedByUsers: string[];
}

export interface LotBundleDataResponse {
  lotMeta: {
    lotNo: string;
    productSku: string;
    category: string;
    partyName: string;
    brand: string;
    imageUrl?: string | null;
  } | null;
  bundles: { bundleNo: string; qty: number }[];
  processes: { processName: string; rate: number }[];
  pastQtyMap: Record<string, Record<string, number>>;
}

export interface StitchingWorkerRemunerationSummary {
  totalVouchers: number;
  totalReturnedQty: number;
  totalShortQty: number;
  totalGrossEarning: number;
  totalNetPayable: number;
  totalPaidAmount: number;
  totalPendingAmount: number;
}

export interface WorkerOption {
  id: string | null;
  name: string;
  mobile: string;
}

export const stitchingWorkerRemunerationService = {
  async getAll(): Promise<{
    records: StitchingWorkerRemunerationRecord[];
    summary: StitchingWorkerRemunerationSummary;
    nextRemunerationNo: string;
  }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/stitching-worker-remuneration`);
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || "Failed to fetch Worker Remunerations");
    }
    return json.data;
  },

  async getById(id: string): Promise<{
    record: StitchingWorkerRemunerationRecord;
    lotMeta: {
      lotNo: string;
      productSku: string;
      category: string;
      color: string;
      partyName: string;
      brand: string;
      imageUrl?: string | null;
    };
  }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/stitching-worker-remuneration/${id}`);
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || "Failed to fetch Worker Remuneration");
    }
    return json.data;
  },

  async getCreateMeta(): Promise<CreateMetaResponse> {
    const res = await fetchWithAuth(`${API_BASE_URL}/stitching-worker-remuneration/create-meta`);
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || "Failed to fetch create metadata");
    }
    return json.data;
  },

  async getLotBundleData(lotNo: string, excludeId?: string): Promise<LotBundleDataResponse> {
    const qs = new URLSearchParams({ lotNo });
    if (excludeId) qs.set("excludeId", excludeId);
    const res = await fetchWithAuth(
      `${API_BASE_URL}/stitching-worker-remuneration/lot-bundle-data?${qs.toString()}`
    );
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || "Failed to fetch lot bundle data");
    }
    return json.data;
  },

  async getWorkSummary(params: {
    partyName?: string;
    partyId?: string | null;
    startDate?: string;
    endDate?: string;
  }): Promise<{
    parties: WorkerOption[];
    items: WorkerRemunerationItem[];
    lots: { lotNo: string; productSku: string; partyName: string }[];
  }> {
    const qs = new URLSearchParams();
    if (params.partyName) qs.set("partyName", params.partyName);
    if (params.partyId) qs.set("partyId", params.partyId);
    if (params.startDate) qs.set("startDate", params.startDate);
    if (params.endDate) qs.set("endDate", params.endDate);
    const res = await fetchWithAuth(
      `${API_BASE_URL}/stitching-worker-remuneration/work-summary?${qs.toString()}`
    );
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || "Failed to fetch worker work summary");
    }
    return json.data;
  },

  async create(payload: Partial<StitchingWorkerRemunerationRecord>) {
    const res = await fetchWithAuth(`${API_BASE_URL}/stitching-worker-remuneration`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || "Failed to create Worker Remuneration");
    }
    return json.data as StitchingWorkerRemunerationRecord;
  },

  async autoGenerate(payload: {
    lotNos?: string[];
    rateMode?: "Part Rate" | "Full Rate";
    startDate?: string;
    endDate?: string;
    remunerationDate?: string;
    defaultRate?: number;
  }) {
    const res = await fetchWithAuth(`${API_BASE_URL}/stitching-worker-remuneration/auto-generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || "Failed to auto-generate Worker Remuneration");
    }
    return json.data as { createdCount: number; records: StitchingWorkerRemunerationRecord[] };
  },

  async update(id: string, payload: Partial<StitchingWorkerRemunerationRecord>) {
    const res = await fetchWithAuth(`${API_BASE_URL}/stitching-worker-remuneration/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || "Failed to update Worker Remuneration");
    }
    return json.data as StitchingWorkerRemunerationRecord;
  },

  async remove(id: string) {
    const res = await fetchWithAuth(`${API_BASE_URL}/stitching-worker-remuneration/${id}`, {
      method: "DELETE",
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || "Failed to delete Worker Remuneration");
    }
    return json.data;
  },
};
