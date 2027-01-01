import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface ProductionHistorySubWorker {
  name: string;
  code: string;
  photoUrl: string;
  processName: string;
  pieces: number;
}

export interface ProductionHistoryRecord {
  id: string;
  processName: string;
  masterName: string;
  masterCode: string;
  masterPhoto: string;
  issuedQty: number;
  returnedQty: number;
  shortQty: number;
  pendingQty: number;
  issuedDate: string;
  returnedDate: string | null;
  days: number | null;
  status: "Active" | "Done";
  subWorkers: ProductionHistorySubWorker[];
}

export interface ProductionHistoryStage {
  key: string;
  label: string;
  status: "Active" | "Done" | "Not Started";
  doneCount: number;
  totalCount: number;
  records: ProductionHistoryRecord[];
}

export interface ProductionHistorySummary {
  sku: string;
  barcode: string;
  bundleBarcode: string;
  productBarcode: string;
  bundleNo: string;
  size: string;
  bundleQty: number;
  brand: string;
  category: string;
  lotNo: string;
  lotQuantity: number;
  startDate: string;
  expiryDate: string;
  short: number;
  repairs: number;
  imageUrl: string;
}

export interface ProductionHistoryResponse {
  summary: ProductionHistorySummary;
  stages: ProductionHistoryStage[];
}

export async function getProductionHistory(barcode: string): Promise<ProductionHistoryResponse> {
  const clean = barcode.trim();
  const res = await fetchWithAuth(
    `${API_BASE_URL}/production-history?barcode=${encodeURIComponent(clean)}`
  );
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json?.success || !json?.data) {
    throw new Error(json?.message || `Failed to load production history (${res.status})`);
  }
  return json.data as ProductionHistoryResponse;
}
