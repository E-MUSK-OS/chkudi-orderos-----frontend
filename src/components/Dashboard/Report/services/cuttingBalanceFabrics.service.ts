import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface CuttingBalanceFabricLot {
  lotNo: string;
  productSku: string;
  cutQty: number;
  cutPcs: number;
  issuedAlloc: number;
  usedQty: number;
  shortQty: number;
  returnQty: number;
}

export interface CuttingBalanceFabricRow {
  id: string;
  materialSku: string;
  unit: string;
  issueQty: number;
  balanceQty: number;
  lots: CuttingBalanceFabricLot[];
}

export interface CuttingBalanceUnitTotal {
  unit: string;
  issueQty: number;
  usedQty: number;
  shortQty: number;
  returnQty: number;
  balanceQty: number;
}

export interface CuttingBalanceFabricsResponse {
  items: CuttingBalanceFabricRow[];
  totalsByUnit: CuttingBalanceUnitTotal[];
  filterOptions: {
    lotNumbers: string[];
    materials: string[];
  };
}

export async function getCuttingBalanceFabrics(filters?: {
  lotNo?: string;
  materialSku?: string;
}): Promise<CuttingBalanceFabricsResponse> {
  const params = new URLSearchParams();
  if (filters?.lotNo) params.set("lotNo", filters.lotNo);
  if (filters?.materialSku) params.set("materialSku", filters.materialSku);

  const query = params.toString();
  const url = `${API_BASE_URL}/cutting-balance-fabrics${query ? `?${query}` : ""}`;
  const res = await fetchWithAuth(url);
  if (!res.ok) {
    throw new Error(`Failed to fetch cutting balance fabrics (${res.status})`);
  }
  const json = await res.json();
  if (!json?.success || !json?.data) {
    throw new Error(json?.message || "Invalid response from cutting-balance-fabrics API");
  }
  return json.data as CuttingBalanceFabricsResponse;
}
