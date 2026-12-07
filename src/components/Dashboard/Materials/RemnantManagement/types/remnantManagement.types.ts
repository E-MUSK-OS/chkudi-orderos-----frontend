export interface RemnantInwardRecord {
  id: string;
  basketId: string;
  materialId?: string;
  sku: string;
  unit: string;
  basketName: string;
  basketGroup: string;
  rackNo?: string;
  barcode?: string;
  source: string;
  refNo: string;
  qty: number;
  createdAt?: string;
}

export interface RemnantBasketItem {
  id: string;
  sku: string;
  unit: string;
  source: string;
  refNo: string;
  qty: number;
}

export interface RemnantBasket {
  id: string;
  basketName: string;
  basketGroup: string;
  rackNo: string;
  barcode: string;
  isFull: boolean;
  items: RemnantBasketItem[];
  totalQty: number;
  unit: string;
}

export interface RemnantMaterialOption {
  id: string;
  materialId: string;
  sku: string;
  unit: string;
}

export interface RemnantInwardFiltersState {
  search: string;
  source: string;
  page: number;
  limit: number;
}
