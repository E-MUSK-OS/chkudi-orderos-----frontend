export interface Inventory {
  id: string;

  totalStock?: number;
  availableStock: number;
  reservedStock: number;
  incomingStock: number;
  damagedStock: number;
  reorderLevel: number;

  createdAt: string;
  updatedAt: string;

  warehouse: {
    id: string;
    warehouseName: string;
    warehouseCode: string;
  };

  productVariant: {
    id: string;
    variantSku: string;
    isActive: boolean;
    asin?: string | null;
    myntraSku?: string | null;
    fsnCode?: string | null;

    product: {
      id: string;
      productName: string;
      masterSku: string;
      brand?: string;
      category: string;
      marketplace?: string;
      asin?: string | null;
      myntraSku?: string | null;
      fsnCode?: string | null;
    };

    attributes: {
      id: string;

      attributeValue: string;

      productAttribute: {
        id: string;
        attributeName: string;
      };
    }[];
  };
}

export interface InventoryPagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface InventoryListResponse {
  success: boolean;
  message: string;

  data: Inventory[];

  pagination: InventoryPagination;
}

export interface InventoryResponse {
  success: boolean;
  message: string;

  data: Inventory;
}

export interface UpdateInventoryPayload {
  reorderLevel: number;
}

export interface AdjustInventoryPayload {
  quantity: number;

  adjustmentType: "IN" | "OUT";

  reason: string;
}

export interface InventoryFilters {
  page?: number;

  limit?: number;

  search?: string;

  warehouseId?: string;

  marketplace?: string;

  productId?: string;

  variantStatus?: boolean;

  sortBy?: string;

  sortOrder?: "asc" | "desc";

  status?: string;
}

// export interface ImportInventoryResponse {
//   success: boolean;
//   message: string;
//   data: {
//     totalRows: number;
//     updated: number;
//     failed: number;
//     errors: {
//       row: number;
//       variantSku: string;
//       message: string;
//     }[];
//   };
// }

export interface ImportInventoryResponse {
  success: boolean;
  message: string;
  data: {
    totalRows: number;
    updated: number;
    failed: number;
    errors: {
      row: number;
      variantSku: string;
      message: string;
    }[];
  };
}
