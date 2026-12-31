import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface LotReportStage {
  active: boolean;
  issued: number;
  completed: number;
  short: number;
  pending: number;
}

export type LotReportStageKey =
  | "cutting"
  | "jobWork"
  | "preStitching"
  | "stitching"
  | "preFinishing"
  | "repairing"
  | "finishing";

export interface LotReportItem {
  lotNo: string;
  productSku: string;
  imageUrl: string;
  worksiteType: string;
  status: string;
  startDate: string;
  expCompletionDate: string;
  rawStartDate: string;
  targetQty: number;
  stockInQty: number;
  stockInPct: number;
  stages: Record<LotReportStageKey, LotReportStage>;
}

export interface LotReportTotals {
  count: number;
  targetQty: number;
  stockInQty: number;
  stockInPct: number;
  stages: Record<
    LotReportStageKey,
    { issued: number; completed: number; short: number; pending: number }
  >;
}

export interface LotReportResponse {
  items: LotReportItem[];
  totals: LotReportTotals;
  filterOptions: {
    statuses: string[];
    sites: string[];
  };
}

export const lotReportService = {
  async getReport(filters?: {
    search?: string;
    status?: string;
    site?: string;
    fromDate?: string;
    toDate?: string;
  }): Promise<LotReportResponse> {
    const params = new URLSearchParams();
    if (filters?.search) params.set("search", filters.search);
    if (filters?.status) params.set("status", filters.status);
    if (filters?.site) params.set("site", filters.site);
    if (filters?.fromDate) params.set("fromDate", filters.fromDate);
    if (filters?.toDate) params.set("toDate", filters.toDate);
    const qs = params.toString();
    const res = await fetchWithAuth(`${API_BASE_URL}/lot-report${qs ? `?${qs}` : ""}`);
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || "Failed to load lot report");
    }
    return json.data;
  },
};
