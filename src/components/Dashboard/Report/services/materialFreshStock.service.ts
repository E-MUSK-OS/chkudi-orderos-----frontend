import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface MaterialFreshStockItem {
  id: string;
  materialId: string | null;
  variantId: string | null;
  sku: string;
  masterSku: string;
  mainMaterial: string;
  category: string;
  subCategory: string;
  manufacturingGroup: string;
  purchaseType: string;
  color: string;
  unit: string;
  imageUrl: string;
  opStock: number;
  purQty: number;
  grnQty: number;
  dnQty: number;
  issueQty: number;
  returnQty: number;
  stnQty: number;
  rstnQty: number;
  pjwQty: number;
  mpQty: number;
  cuttingReturnQty: number;
  salesQty: number;
  cnQty: number;
  currentStock: number;
  rate: number;
  amount: number;
  hasPlanning: boolean;
}

export interface MaterialFreshStockTotals {
  count: number;
  opStock: number;
  purQty: number;
  grnQty: number;
  dnQty: number;
  issueQty: number;
  returnQty: number;
  stnQty: number;
  rstnQty: number;
  pjwQty: number;
  mpQty: number;
  cuttingReturnQty: number;
  salesQty: number;
  cnQty: number;
  currentStock: number;
  avgRate: number;
  amount: number;
}

export interface MaterialFreshStockResponse {
  items: MaterialFreshStockItem[];
  totals: MaterialFreshStockTotals;
  filterOptions: {
    categories: string[];
    manufacturingGroups: string[];
    purchaseTypes: string[];
    mainMaterials: string[];
  };
}

export async function getMaterialFreshStock(filters?: {
  materialSku?: string;
  masterSku?: string;
  category?: string;
  manufacturingGroup?: string;
  purchaseType?: string;
  stock?: string;
  mainMaterial?: string;
  globalSearch?: string;
  sync?: boolean;
}): Promise<MaterialFreshStockResponse> {
  const params = new URLSearchParams();
  if (filters?.materialSku) params.set("materialSku", filters.materialSku);
  if (filters?.masterSku) params.set("masterSku", filters.masterSku);
  if (filters?.category) params.set("category", filters.category);
  if (filters?.manufacturingGroup) params.set("manufacturingGroup", filters.manufacturingGroup);
  if (filters?.purchaseType) params.set("purchaseType", filters.purchaseType);
  if (filters?.stock) params.set("stock", filters.stock);
  if (filters?.mainMaterial) params.set("mainMaterial", filters.mainMaterial);
  if (filters?.globalSearch) params.set("globalSearch", filters.globalSearch);
  if (filters?.sync) params.set("sync", "true");

  const qs = params.toString();
  const res = await fetchWithAuth(`${API_BASE_URL}/material-fresh-stock${qs ? `?${qs}` : ""}`);
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json?.success || !json?.data) {
    throw new Error(json?.message || `Failed to load material fresh stock (${res.status})`);
  }
  return json.data as MaterialFreshStockResponse;
}

export interface MaterialRollDetailRow {
  no: number;
  rollSize: string;
  totalRoll: number;
}

export interface MaterialRollDetailsResponse {
  sku: string;
  unit: string;
  currentStock: number;
  rolls: MaterialRollDetailRow[];
}

export async function getMaterialRollDetails(sku: string): Promise<MaterialRollDetailsResponse> {
  const res = await fetchWithAuth(
    `${API_BASE_URL}/material-fresh-stock/roll-details?sku=${encodeURIComponent(sku)}`
  );
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json?.success || !json?.data) {
    throw new Error(json?.message || `Failed to load roll details (${res.status})`);
  }
  return json.data as MaterialRollDetailsResponse;
}

export interface MaterialPlanningProduct {
  productSku: string;
  masterSku: string;
  avgCons: number;
  sizes: string[];
  otherFabrics: {
    sku: string;
    category: string;
    unit: string;
    avgCons: number;
  }[];
}

export interface MaterialPlanningResponse {
  material: {
    sku: string;
    masterSku: string;
    category: string;
    manufacturingGroup: string;
    unit: string;
    imageUrl: string;
    currentStock: number;
  };
  products: MaterialPlanningProduct[];
}

export async function getMaterialPlanning(sku: string): Promise<MaterialPlanningResponse> {
  const res = await fetchWithAuth(
    `${API_BASE_URL}/material-fresh-stock/planning?sku=${encodeURIComponent(sku)}`
  );
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json?.success || !json?.data) {
    throw new Error(json?.message || `Failed to load material planning (${res.status})`);
  }
  return json.data as MaterialPlanningResponse;
}
