import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface BarcodeListItem {
  id: string;
  lotNo: string;
  productSku: string;
  bundleNo: string;
  size: string;
  bundleQty: number;
  bundleBarcode: string;
  productBarcode: string;
  pieceBarcodes: string[];
  scannedBarcodes: string[];
  printStatus: "Printed" | "Not Printed" | string;
  status: string;
  createdAt?: string;
}

export interface BarcodeListFilterOptions {
  lotNumbers: string[];
  productSkus: string[];
  lotSkuMap: Record<string, string[]>;
}

export interface BarcodeListResponse {
  items: BarcodeListItem[];
  total: number;
  filterOptions: BarcodeListFilterOptions;
}

export interface ScanBarcodeResult {
  lotNo: string;
  bundleNo: string;
  barcode: string;
  action: "scan" | "remove";
  scannedBarcodes: string[];
  totalBarcodes: number;
  receivedCount: number;
  missingCount: number;
}

export const barcodeListService = {
  async getList(filters?: {
    lotNo?: string;
    productSku?: string;
    bundleBarcode?: string;
    productBarcode?: string;
  }): Promise<BarcodeListResponse> {
    const params = new URLSearchParams();
    if (filters?.lotNo) params.set("lotNo", filters.lotNo);
    if (filters?.productSku) params.set("productSku", filters.productSku);
    if (filters?.bundleBarcode) params.set("bundleBarcode", filters.bundleBarcode);
    if (filters?.productBarcode) params.set("productBarcode", filters.productBarcode);
    const qs = params.toString();
    const res = await fetchWithAuth(`${API_BASE_URL}/barcode-list${qs ? `?${qs}` : ""}`);
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || "Failed to load barcode list");
    }
    return json.data;
  },

  async scanBarcode(payload: {
    lotNo: string;
    bundleNo: string;
    barcode?: string;
    action: "scan" | "remove" | "scan_all" | "remove_all";
  }): Promise<ScanBarcodeResult> {
    const res = await fetchWithAuth(`${API_BASE_URL}/barcode-list/scan`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || "Failed to update barcode scan");
    }
    return json.data;
  },

  async updatePrintStatus(id: string, printStatus: "Printed" | "Not Printed") {
    const res = await fetchWithAuth(`${API_BASE_URL}/barcode-list/print-status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, printStatus }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || "Failed to update print status");
    }
    return json.data;
  },
};
