import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import type { ReturnAnalysisChartPoint } from "@/components/Dashboard/Report/services/returnReport.service";

export type PurchaseAnalysisTab = "party" | "month" | "sku";

export interface PurchaseAnalysisFilterParams {
  tab: PurchaseAnalysisTab;
  startDate?: string;
  endDate?: string;
  supplierName?: string;
}

export interface PurchaseAnalysisResponse {
  tab: PurchaseAnalysisTab;
  chartData: ReturnAnalysisChartPoint[];
}

export const purchaseAnalysisService = {
  async getPurchaseAnalysis(
    params: PurchaseAnalysisFilterParams
  ): Promise<PurchaseAnalysisResponse> {
    const qs = new URLSearchParams();
    qs.set("tab", params.tab);
    if (params.startDate) qs.set("startDate", params.startDate);
    if (params.endDate) qs.set("endDate", params.endDate);
    if (params.supplierName) qs.set("supplierName", params.supplierName);

    const res = await fetchWithAuth(
      `${API_BASE_URL}/reports/purchase/analysis?${qs.toString()}`
    );
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.message || "Failed to load purchase analysis.");
    }
    const json = await res.json();
    return json.data;
  },

  async exportPurchaseAnalysisExcel(
    params: PurchaseAnalysisFilterParams
  ): Promise<Blob> {
    const qs = new URLSearchParams();
    qs.set("tab", params.tab);
    if (params.startDate) qs.set("startDate", params.startDate);
    if (params.endDate) qs.set("endDate", params.endDate);
    if (params.supplierName) qs.set("supplierName", params.supplierName);

    const res = await fetchWithAuth(
      `${API_BASE_URL}/reports/purchase/analysis/export?${qs.toString()}`
    );
    if (!res.ok) {
      throw new Error("Failed to export purchase analysis.");
    }
    return await res.blob();
  },

  async exportReceivedChallansExcel(params: {
    startDate?: string;
    endDate?: string;
    supplierName?: string;
  }): Promise<Blob> {
    const qs = new URLSearchParams();
    if (params.startDate) qs.set("startDate", params.startDate);
    if (params.endDate) qs.set("endDate", params.endDate);
    if (params.supplierName) qs.set("supplierName", params.supplierName);

    const res = await fetchWithAuth(
      `${API_BASE_URL}/reports/purchase/received-challans/export?${qs.toString()}`
    );
    if (!res.ok) {
      throw new Error("Failed to export received challans.");
    }
    return await res.blob();
  },
};
