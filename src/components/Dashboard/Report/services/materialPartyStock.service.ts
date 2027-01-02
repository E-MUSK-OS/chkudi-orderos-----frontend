import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface MaterialPartyStockRow {
  sku: string;
  masterSku: string;
  category: string;
  issueMode: string;
  unit: string;
  imageUrl: string;
  grnQty: number;
  rgrnQty: number;
  issueQty: number;
  returnQty: number;
  stnQty: number;
  rstnQty: number;
  cuttingReturnQty: number;
  currentStock: number;
}

export interface MaterialPartyStockTotals {
  count: number;
  totalGrn: number;
  totalRgrn: number;
  totalIssue: number;
  totalReturn: number;
  totalStn: number;
  totalRstn: number;
  totalCuttingReturn: number;
  totalStock: number;
}

export interface MaterialPartyStockResponse {
  rows: MaterialPartyStockRow[];
  totals: MaterialPartyStockTotals;
}

export async function getMaterialPartyStock(params: {
  materialSku?: string;
  globalSearch?: string;
}): Promise<MaterialPartyStockResponse> {
  const qs = new URLSearchParams();
  if (params.materialSku) qs.set("materialSku", params.materialSku);
  if (params.globalSearch) qs.set("globalSearch", params.globalSearch);

  const url = `${API_BASE_URL}/material-party-stock${qs.toString() ? `?${qs.toString()}` : ""}`;
  const res = await fetchWithAuth(url, { method: "GET" });
  const json = await res.json();
  if (!res.ok || !json?.success) {
    throw new Error(json?.message || "Failed to fetch job work stock report");
  }
  return json.data;
}
