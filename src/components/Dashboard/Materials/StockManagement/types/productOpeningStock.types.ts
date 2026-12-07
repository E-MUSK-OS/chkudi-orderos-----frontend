export interface ProductOpeningSizeDetail {
  size: string;
  receivedQty: number;
  rate: number;
}

export interface ProductOpeningStockItem {
  id: string;
  productId: string;
  variantId?: string;
  sku: string;
  masterSku: string;
  productName: string;
  category: string;
  sizeList: string;
  imageUrl?: string;
  openingStock: number;
  openingRate: number;
  marketplace: string;
  label: string;
  companyName: string;
  brandName: string;
  sizeDetails: ProductOpeningSizeDetail[];
  checkedBy?: string;
  isSaved?: boolean;
}

export interface ProductOpeningStockFiltersState {
  mode: "pending" | "completed";
  search: string;
  category: string;
  page: number;
  limit: number;
}
