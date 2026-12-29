import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export type ReturnAnalysisTab =
  | "summary"
  | "detail"
  | "reason"
  | "sku"
  | "month"
  | "state";

export interface CreatedMarketplaceOption {
  id: string;
  marketplaceName: string;
  marketplaceCode: string;
  isActive?: boolean;
}

export interface WebstoreOption {
  id: string;
  storeName: string;
  marketplaceName: string;
  isActive?: boolean;
}

export interface ReturnBatchDetailItem {
  id: string;
  orderNo: string;
  productSku: string;
  marketplaceSku: string;
  rackAddress?: string;
  returnQty: number;
  returnAmount: number;
  transferIn: string;
  reason: string;
}

export interface ReturnSummaryItem {
  id: string;
  returnBatchNo: string;
  ocReturnDate: string;
  marketplaceName: string;
  webstoreName: string;
  returnQty: number;
  returnAmount: number;
  returnedBy: string;
  details: ReturnBatchDetailItem[];
}

export interface ReturnSummaryResponse {
  items: ReturnSummaryItem[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
  totals: {
    totalReturnQty: number;
    totalReturnAmount: number;
  };
}

export interface ReturnAnalysisSummaryRow {
  id: string;
  productSku: string;
  productName: string;
  category: string;
  damagedQty: number;
  undamagedQty: number;
  quantity: number;
}

export interface ReturnAnalysisDetailRow {
  id: string;
  marketplaceName: string;
  webstoreName: string;
  orderNo: string;
  orderDate?: string | null;
  fwdCourierPartner: string;
  fwdTrackingNo: string;
  marketplaceSku: string;
  productSku: string;
  returnDate: string;
  transferIn: string;
  reason: string;
  returnQty: number;
  returnAmount: number;
  claimStatus?: string | null;
}

export interface ReturnAnalysisReasonRow {
  id: string;
  reason: string;
  units: number;
  returnPercent: number;
}

export interface ReturnAnalysisChartPoint {
  label: string;
  value: number;
  key?: string;
  productName?: string;
}

export interface ReturnAnalysisFilterParams {
  tab: ReturnAnalysisTab;
  channel?: string;
  webstore?: string;
  startDate?: string;
  endDate?: string;
  search?: string;
  productName?: string;
  category?: string;
  uploadStartDate?: string;
  uploadEndDate?: string;
  transferIn?: string;
  reason?: string;
  includeWarehouseReturns?: boolean;
  includeAllCompanies?: boolean;
  limitOption?: string;
  returnType?: string;
  state?: string;
  page?: number;
  limit?: number;
}

export interface ReturnAnalysisResponse {
  tab: ReturnAnalysisTab;
  items?: ReturnAnalysisSummaryRow[] | ReturnAnalysisDetailRow[] | ReturnAnalysisReasonRow[];
  chartData?: ReturnAnalysisChartPoint[];
  states?: string[];
  reasons?: string[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
  totals?: {
    damagedQty?: number;
    undamagedQty?: number;
    quantity?: number;
    returnQty?: number;
    returnAmount?: number;
    totalUnits?: number;
    highCount?: number;
    lowCount?: number;
  };
}

export const returnReportService = {
  async getCreatedMarketplaces(): Promise<CreatedMarketplaceOption[]> {
    try {
      const res = await fetchWithAuth(`${API_BASE_URL}/webstores?limit=500`);
      if (!res.ok) return [];
      const json = await res.json().catch(() => ({}));
      const webstores = Array.isArray(json?.data) ? json.data : [];
      const seen = new Set<string>();
      const uniqueMarketplaces: CreatedMarketplaceOption[] = [];
      for (const w of webstores as WebstoreOption[]) {
        const name = String(w?.marketplaceName || "").trim();
        if (!name) continue;
        const key = name.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        uniqueMarketplaces.push({
          id: key,
          marketplaceName: name,
          marketplaceCode: name.toUpperCase(),
          isActive: true,
        });
      }
      return uniqueMarketplaces;
    } catch {
      return [];
    }
  },

  async getWebstoresByMarketplace(marketplaceName: string): Promise<WebstoreOption[]> {
    if (!marketplaceName) return [];
    try {
      const params = new URLSearchParams({
        marketplaceName,
        limit: "200",
      });
      const res = await fetchWithAuth(`${API_BASE_URL}/webstores?${params.toString()}`);
      if (!res.ok) return [];
      const json = await res.json().catch(() => ({}));
      const list = Array.isArray(json?.data) ? json.data : [];
      return list.filter((w: WebstoreOption) => w && w.storeName);
    } catch {
      return [];
    }
  },

  async getReturnSummary(params: {
    channel?: string;
    webstore?: string;
    startDate?: string;
    endDate?: string;
    search?: string;
    productName?: string;
    category?: string;
    uploadStartDate?: string;
    uploadEndDate?: string;
    transferIn?: string;
    reason?: string;
    page?: number;
    limit?: number;
  }): Promise<ReturnSummaryResponse> {
    const qs = new URLSearchParams();
    if (params.channel) qs.set("channel", params.channel);
    if (params.webstore) qs.set("webstore", params.webstore);
    if (params.startDate) qs.set("startDate", params.startDate);
    if (params.endDate) qs.set("endDate", params.endDate);
    if (params.search) qs.set("search", params.search);
    if (params.productName) qs.set("productName", params.productName);
    if (params.category) qs.set("category", params.category);
    if (params.uploadStartDate) qs.set("uploadStartDate", params.uploadStartDate);
    if (params.uploadEndDate) qs.set("uploadEndDate", params.uploadEndDate);
    if (params.transferIn) qs.set("transferIn", params.transferIn);
    if (params.reason) qs.set("reason", params.reason);
    qs.set("page", String(params.page ?? 1));
    qs.set("limit", String(params.limit ?? 10));

    const res = await fetchWithAuth(`${API_BASE_URL}/reports/return/summary?${qs.toString()}`);
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.message || "Failed to load return summary.");
    }
    const json = await res.json();
    return json.data;
  },

  async getReturnAnalysis(params: ReturnAnalysisFilterParams): Promise<ReturnAnalysisResponse> {
    const qs = new URLSearchParams();
    qs.set("tab", params.tab);
    if (params.channel) qs.set("channel", params.channel);
    if (params.webstore) qs.set("webstore", params.webstore);
    if (params.startDate) qs.set("startDate", params.startDate);
    if (params.endDate) qs.set("endDate", params.endDate);
    if (params.search) qs.set("search", params.search);
    if (params.productName) qs.set("productName", params.productName);
    if (params.category) qs.set("category", params.category);
    if (params.uploadStartDate) qs.set("uploadStartDate", params.uploadStartDate);
    if (params.uploadEndDate) qs.set("uploadEndDate", params.uploadEndDate);
    if (params.transferIn) qs.set("transferIn", params.transferIn);
    if (params.reason) qs.set("reason", params.reason);
    if (params.limitOption) qs.set("limitOption", params.limitOption);
    if (params.returnType) qs.set("returnType", params.returnType);
    if (params.state) qs.set("state", params.state);
    if (typeof params.includeWarehouseReturns === "boolean") {
      qs.set("includeWarehouseReturns", String(params.includeWarehouseReturns));
    }
    if (typeof params.includeAllCompanies === "boolean") {
      qs.set("includeAllCompanies", String(params.includeAllCompanies));
    }
    if (params.limitOption) qs.set("limitOption", params.limitOption);
    if (params.returnType) qs.set("returnType", params.returnType);
    if (params.state) qs.set("state", params.state);
    qs.set("page", String(params.page ?? 1));
    qs.set("limit", String(params.limit ?? 10));

    const res = await fetchWithAuth(`${API_BASE_URL}/reports/return/analysis?${qs.toString()}`);
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.message || "Failed to load return analysis.");
    }
    const json = await res.json();
    return json.data;
  },

  async exportAnalysisExcel(params: ReturnAnalysisFilterParams): Promise<Blob> {
    const qs = new URLSearchParams();
    qs.set("tab", params.tab);
    if (params.channel) qs.set("channel", params.channel);
    if (params.webstore) qs.set("webstore", params.webstore);
    if (params.startDate) qs.set("startDate", params.startDate);
    if (params.endDate) qs.set("endDate", params.endDate);
    if (params.search) qs.set("search", params.search);
    if (params.productName) qs.set("productName", params.productName);
    if (params.category) qs.set("category", params.category);
    if (params.uploadStartDate) qs.set("uploadStartDate", params.uploadStartDate);
    if (params.uploadEndDate) qs.set("uploadEndDate", params.uploadEndDate);
    if (params.transferIn) qs.set("transferIn", params.transferIn);
    if (params.reason) qs.set("reason", params.reason);
    if (params.limitOption) qs.set("limitOption", params.limitOption);
    if (params.returnType) qs.set("returnType", params.returnType);
    if (params.state) qs.set("state", params.state);
    if (typeof params.includeWarehouseReturns === "boolean") {
      qs.set("includeWarehouseReturns", String(params.includeWarehouseReturns));
    }
    if (typeof params.includeAllCompanies === "boolean") {
      qs.set("includeAllCompanies", String(params.includeAllCompanies));
    }
    if (params.limitOption) qs.set("limitOption", params.limitOption);
    if (params.returnType) qs.set("returnType", params.returnType);
    if (params.state) qs.set("state", params.state);

    const res = await fetchWithAuth(`${API_BASE_URL}/reports/return/analysis/export?${qs.toString()}`);
    if (!res.ok) {
      throw new Error("Failed to export return analysis.");
    }
    return await res.blob();
  },

  async exportSummaryExcel(params: ReturnAnalysisFilterParams): Promise<Blob> {
    const qs = new URLSearchParams();
    if (params.tab) qs.set("tab", params.tab);
    if (params.channel) qs.set("channel", params.channel);
    if (params.webstore) qs.set("webstore", params.webstore);
    if (params.startDate) qs.set("startDate", params.startDate);
    if (params.endDate) qs.set("endDate", params.endDate);
    if (params.search) qs.set("search", params.search);
    if (params.productName) qs.set("productName", params.productName);
    if (params.category) qs.set("category", params.category);
    if (params.uploadStartDate) qs.set("uploadStartDate", params.uploadStartDate);
    if (params.uploadEndDate) qs.set("uploadEndDate", params.uploadEndDate);
    if (params.transferIn) qs.set("transferIn", params.transferIn);
    if (params.reason) qs.set("reason", params.reason);
    if (params.limitOption) qs.set("limitOption", params.limitOption);
    if (params.returnType) qs.set("returnType", params.returnType);
    if (params.state) qs.set("state", params.state);
    if (typeof params.includeWarehouseReturns === "boolean") {
      qs.set("includeWarehouseReturns", String(params.includeWarehouseReturns));
    }
    if (typeof params.includeAllCompanies === "boolean") {
      qs.set("includeAllCompanies", String(params.includeAllCompanies));
    }

    const res = await fetchWithAuth(`${API_BASE_URL}/reports/return/summary/export?${qs.toString()}`);
    if (!res.ok) {
      throw new Error("Failed to export return summary.");
    }
    return await res.blob();
  },

  async downloadClaimTemplate(): Promise<Blob> {
    const res = await fetchWithAuth(`${API_BASE_URL}/reports/return/claim-template`);
    if (!res.ok) {
      throw new Error("Failed to download claim template.");
    }
    return await res.blob();
  },

  async uploadClaimTemplate(file: File): Promise<{ totalRows: number; updatedCount: number }> {
    const formData = new FormData();
    formData.append("file", file);
    const res = await fetchWithAuth(`${API_BASE_URL}/reports/return/claim-template`, {
      method: "POST",
      body: formData,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.message || "Failed to upload claim template.");
    }
    const json = await res.json();
    return json.data;
  },
};
