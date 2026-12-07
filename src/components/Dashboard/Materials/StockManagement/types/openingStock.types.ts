export interface OpeningStockDetailEntry {
  id?: string;
  packets: number;
  qty: number;
  rate: number;
  totalQty: number;
  realQty: number;
  refName: string;
  takaNo?: string;
  width?: number;
  gsm?: number;
}

export interface MaterialOpeningStockItem {
  id: string;
  materialId?: string | null;
  variantId?: string | null;
  sku: string;
  manufacturingGroup: string;
  detailType: string;
  openingStock: number;
  unit: string;
  rate: number;
  amount: number;
  details: OpeningStockDetailEntry[];
  checkedBy?: string;
  hasDetailModal?: boolean;
  isSaved?: boolean;
}

export interface OpeningStockStaffUser {
  id: string;
  fullName: string;
  username: string;
}

export interface OpeningStockFiltersState {
  mode: "pending" | "completed";
  search: string;
  group: string;
  page: number;
  limit: number;
}
