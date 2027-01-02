import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface RemnantMaterialPiece {
  id: string;
  basketId: string;
  basketName: string;
  basketGroup?: string;
  rackNo: string;
  barcode: string;
  sku: string;
  unit: string;
  source: string;
  refNo: string;
  qty: number;
}

export interface RemnantMaterialWiseRow {
  sku: string;
  masterSku: string;
  category: string;
  unit: string;
  imageUrl: string;
  totalQty: number;
  count: number;
  items: RemnantMaterialPiece[];
}

export interface RemnantBasketWiseCard {
  id: string;
  basketName: string;
  basketGroup: string;
  rackNo: string;
  barcode: string;
  isFull: boolean;
  totalQty: number;
  unit: string;
  items: {
    id: string;
    sku: string;
    qty: number;
    unit: string;
  }[];
}

export interface MaterialRemnantStockResponse {
  materialWise: RemnantMaterialWiseRow[];
  materialTotals: {
    totalQty: number;
    totalCount: number;
  };
  basketWise: RemnantBasketWiseCard[];
}

export async function getMaterialRemnantStock(filters?: {
  materialSku?: string;
  basketName?: string;
  asOfDate?: string;
}): Promise<MaterialRemnantStockResponse> {
  const params = new URLSearchParams();
  if (filters?.materialSku) params.set("materialSku", filters.materialSku);
  if (filters?.basketName) params.set("basketName", filters.basketName);
  if (filters?.asOfDate) params.set("asOfDate", filters.asOfDate);

  const qs = params.toString();
  const res = await fetchWithAuth(`${API_BASE_URL}/material-remnant-stock${qs ? `?${qs}` : ""}`);
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json?.success || !json?.data) {
    throw new Error(json?.message || `Failed to load remnant stock (${res.status})`);
  }
  return json.data as MaterialRemnantStockResponse;
}

export async function toggleRemnantBasketFull(
  basketId: string,
  isFull: boolean
): Promise<{ id: string; isFull: boolean }> {
  const res = await fetchWithAuth(`${API_BASE_URL}/material-remnant-stock/basket-full`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ basketId, isFull }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json?.success || !json?.data) {
    throw new Error(json?.message || `Failed to update basket status (${res.status})`);
  }
  return json.data;
}
