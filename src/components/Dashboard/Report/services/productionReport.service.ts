import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface ProductionReportSkuMeta {
  sku: string;
  masterSku: string;
  category: string;
}

export interface ProductionReportOptions {
  categories: string[];
  masterSkus: string[];
  productSkus: string[];
  skuMeta: ProductionReportSkuMeta[];
}

export interface ProductionReportLotRow {
  lotNo: string;
  targetQty: number;
  cuttingQty: number;
  shortQty: number;
  shortPct: number;
  stockInQty: number;
  pendingQty: number;
  status: string;
}

export interface ProductionReportSizeRow {
  size: string;
  targetQty: number;
  cuttingQty: number;
  shortQty: number;
  shortPct: number;
  stockInQty: number;
  pendingQty: number;
}

export interface ProductionReportItem {
  sku: string;
  masterSku: string;
  category: string;
  imageUrl: string;
  lotsCount: number;
  targetQty: number;
  cuttingQty: number;
  shortQty: number;
  shortPct: number;
  stockInQty: number;
  pendingQty: number;
  cadPrograms: number;
  lots: ProductionReportLotRow[];
  sizes: ProductionReportSizeRow[];
}

export interface ProductionReportSummary {
  totalItems: number;
  lotsCount: number;
  targetQty: number;
  cuttingQty: number;
  shortQty: number;
  shortPct: number;
  stockInQty: number;
  pendingQty: number;
}

export interface ProductionReportResponse {
  items: ProductionReportItem[];
  summary: ProductionReportSummary;
}

export const productionReportService = {
  async getOptions(includeAllCompany = true): Promise<ProductionReportOptions> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/production-report/options?includeAllCompany=${includeAllCompany}`
    );
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || "Failed to load production report options");
    }
    return json.data;
  },

  async getReport(filters: {
    fromDate?: string;
    toDate?: string;
    category?: string;
    masterSku?: string;
    productSku?: string;
    includeAllCompany?: boolean;
  }): Promise<ProductionReportResponse> {
    const params = new URLSearchParams();
    if (filters.fromDate) params.set("fromDate", filters.fromDate);
    if (filters.toDate) params.set("toDate", filters.toDate);
    if (filters.category) params.set("category", filters.category);
    if (filters.masterSku) params.set("masterSku", filters.masterSku);
    if (filters.productSku) params.set("productSku", filters.productSku);
    if (filters.includeAllCompany !== undefined) {
      params.set("includeAllCompany", String(filters.includeAllCompany));
    }
    const qs = params.toString();
    const res = await fetchWithAuth(
      `${API_BASE_URL}/production-report${qs ? `?${qs}` : ""}`
    );
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || "Failed to load production report");
    }
    return json.data;
  },
};
