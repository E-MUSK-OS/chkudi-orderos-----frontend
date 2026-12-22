import { api } from "@/services/api";

import type {
  InventoryFilters,
  InventoryListResponse,
  InventoryResponse,
  UpdateInventoryPayload,
  AdjustInventoryPayload,
  ImportInventoryResponse,
} from "../types/inventory.types";

function getToken() {
  if (typeof window === "undefined") {
    return "";
  }

  return localStorage.getItem("accessToken") ?? "";
}

// ==================================================================================
// ============================== QUERY STRING ======================================
// ==================================================================================

const buildQueryString = (filters: InventoryFilters) => {
  const params = new URLSearchParams();

  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      params.append(key, String(value));
    }
  });

  return params.toString();
};

// ==================================================================================
// ============================== GET INVENTORIES ===================================
// ==================================================================================

export const getInventories = async (
  filters: InventoryFilters = {},
  token: string,
): Promise<InventoryListResponse> => {
  const query = buildQueryString(filters);

  return api.get<InventoryListResponse>(
    `/inventories${query ? `?${query}` : ""}`,
    token,
  );
};

type CountCatalog = {
  warehouses: { id: string; warehouseName: string; isActive: boolean; isDefault: boolean }[];
  variants: {
    id: string;
    productId: string;
    variantSku: string;
    asin: string | null;
    myntraSku: string | null;
    fsnCode: string | null;
    product: {
      id: string; masterSku: string; productName: string; asin: string | null;
      colors: string[]; sizeList: string | null;
    };
    attributes: { attributeValue: string; productAttribute: { attributeName: string } }[];
  }[];
};

export type CountStock = {
  id: string; totalStock: number; availableStock: number; reservedStock: number;
  productVariant: { id: string };
  warehouse: { id: string; warehouseName: string };
};

export async function getCountCatalog(token: string) {
  const result = await api.get<{ data: CountCatalog }>("/inventories/count-catalog", token);
  return result.data;
}

export async function getAllWarehouseInventories(warehouseId: string, token: string) {
  const load = (page: number) => api.get<{ data: CountStock[]; pagination: InventoryListResponse["pagination"] }>(
    `/inventories/count-stock?warehouseId=${encodeURIComponent(warehouseId)}&page=${page}`, token,
  );
  const first = await load(1);
  const rows = [...first.data];
  for (let page = 2; page <= first.pagination.totalPages; page++) {
    const next = await load(page);
    rows.push(...next.data);
  }
  if (rows.length !== first.pagination.total || new Set(rows.map((row) => row.id)).size !== rows.length) {
    throw new Error("Incomplete inventory results. Please retry.");
  }
  return rows;
}

// ==================================================================================
// =========================== GET INVENTORY BY ID ==================================
// ==================================================================================

export const getInventoryById = async (
  id: string,
  token: string,
): Promise<InventoryResponse> => {
  return api.get<InventoryResponse>(`/inventories/${id}`, token);
};

// ==================================================================================
// ============================= UPDATE INVENTORY ===================================
// ==================================================================================

export const updateInventory = async (
  id: string,
  payload: UpdateInventoryPayload,
  token: string,
): Promise<InventoryResponse> => {
  return api.patch<InventoryResponse>(`/inventories/${id}`, payload, token);
};

// ==================================================================================
// ============================= ADJUST INVENTORY ===================================
// ==================================================================================

export const adjustInventory = async (
  id: string,
  payload: AdjustInventoryPayload,
  token: string,
): Promise<InventoryResponse> => {
  return api.patch<InventoryResponse>(
    `/inventories/${id}/adjust`,
    payload,
    token,
  );
};

// ==================================================================================
// ============================= DELETE INVENTORY ===================================
// ==================================================================================

export const deleteInventory = async (
  id: string,
  token: string,
): Promise<{
  success: boolean;
  message: string;
}> => {
  return api.delete(`/inventories/${id}`, token);
};

export const exportInventory = async (
  filters: InventoryFilters,
  token: string,
): Promise<void> => {
  // const blob = await api.download("/inventories/export", token);
  const query = buildQueryString(filters);

  const blob = await api.download(
    `/inventories/export${query ? `?${query}` : ""}`,
    token,
  );

  const url = window.URL.createObjectURL(blob);

  const link = document.createElement("a");

  link.href = url;
  link.download = `Inventory-${new Date().toISOString().split("T")[0]}.xlsx`;

  document.body.appendChild(link);

  link.click();

  document.body.removeChild(link);

  window.URL.revokeObjectURL(url);
};

export const importInventory = async (
  file: File,
  token: string,
): Promise<ImportInventoryResponse> => {
  const formData = new FormData();

  formData.append("file", file);

  return api.post<ImportInventoryResponse>(
    "/inventories/import",
    formData,
    token,
  );
};

export interface UploadCurrentStockResponse {
  success: boolean;
  message: string;
  data: {
    totalRows: number;
    matchedVariantsCount: number;
    updatedCount: number;
    unmatchedAsins: string[];
    skippedMultiAsinCount?: number;
    missingAsinCount?: number;
  };
}

export const uploadCurrentStockExcel = async (
  file: File,
  warehouseId: string | undefined,
  token: string,
): Promise<UploadCurrentStockResponse> => {
  const formData = new FormData();
  formData.append("file", file);
  if (warehouseId) {
    formData.append("warehouseId", warehouseId);
  }

  return api.post<UploadCurrentStockResponse>(
    "/inventories/upload-current-stock",
    formData,
    token,
  );
};

export interface VariantTiming {
  variantId: string;
  sku: string;
  quantity: number;
  startedAt: string;
  endedAt: string;
  durationMs: number;
}

export function skuTotals(timings: VariantTiming[] = []) {
  const totals = new Map<string, VariantTiming>();
  for (const entry of timings) {
    const previous = totals.get(entry.variantId);
    totals.set(entry.variantId, {
      ...entry,
      startedAt: previous?.startedAt ?? entry.startedAt,
      durationMs: (previous?.durationMs ?? 0) + entry.durationMs,
    });
  }
  return totals;
}

export interface StockCountSession {
  variantTimings?: VariantTiming[];
  countedVariantIds?: string[];
  updatedAt?: string;
  id: string;
  ownerId: string;
  staffUserId: string;
  staffName?: string;
  staffEmail?: string;
  staffRole?: string;
  warehouseId?: string | null;
  warehouseName?: string | null;
  status: "IN_PROGRESS" | "COMPLETED";
  startedAt: string;
  completedAt?: string | null;
  durationSeconds: number;
  productsCounted: number;
  totalUnitsCounted: number;
}

export interface StockCountReportResponse {
  success: boolean;
  data: {
    sessions: StockCountSession[];
    staffUsers: Array<{ id: string; name: string }>;
    summary: {
      totalSessions: number;
      completedSessions: number;
      totalProductsCounted: number;
      totalDurationSeconds: number;
      avgDurationSeconds: number;
    };
  };
}

export const getActiveCountSession = async (
  token: string,
): Promise<{ success: boolean; data: StockCountSession | null }> => {
  return api.get<{ success: boolean; data: StockCountSession | null }>(
    "/inventories/count-sessions/active",
    token,
  );
};

export const startCountSession = async (
  payload: { warehouseId?: string; warehouseName?: string },
  token: string,
): Promise<{ success: boolean; message: string; data: StockCountSession }> => {
  return api.post<{ success: boolean; message: string; data: StockCountSession }>(
    "/inventories/count-sessions/start",
    payload,
    token,
  );
};

export const recordCountSessionVariant = async (
  sessionId: string,
  payload: { variantId: string; quantity: number },
  token: string,
): Promise<{ success: boolean; data: StockCountSession }> => {
  return api.post<{ success: boolean; data: StockCountSession }>(
    `/inventories/count-sessions/${sessionId}/record`,
    payload,
    token,
  );
};

export const completeCountSession = async (
  sessionId: string,
  token: string,
): Promise<{ success: boolean; message: string; data: StockCountSession }> => {
  return api.post<{ success: boolean; message: string; data: StockCountSession }>(
    `/inventories/count-sessions/${sessionId}/complete`,
    {},
    token,
  );
};

export const getStockCountReport = async (
  params: {
    startDate?: string;
    endDate?: string;
    staffUserId?: string;
    warehouseId?: string;
    status?: string;
  },
  token: string,
): Promise<StockCountReportResponse> => {
  const qs = new URLSearchParams();
  if (params.startDate) qs.append("startDate", params.startDate);
  if (params.endDate) qs.append("endDate", params.endDate);
  if (params.staffUserId) qs.append("staffUserId", params.staffUserId);
  if (params.warehouseId) qs.append("warehouseId", params.warehouseId);
  if (params.status) qs.append("status", params.status);
  const query = qs.toString();
  return api.get<StockCountReportResponse>(
    `/inventories/count-sessions/report${query ? `?${query}` : ""}`,
    token,
  );
};

export const deleteCountSession = async (
  sessionId: string,
  token: string,
): Promise<{ success: boolean; message: string }> => {
  return api.delete<{ success: boolean; message: string }>(
    `/inventories/count-sessions/${encodeURIComponent(sessionId)}`,
    token,
  );
};

export interface MyntraInventoryUpdateEntry {
  sku: string;
  store_code: string;
  quantity: number;
  processingSla?: number;
}

export const searchMyntraInventory = async (
  skus: string[],
  token: string,
): Promise<{ success: boolean; data: unknown }> => {
  return api.post<{ success: boolean; data: unknown }>(
    "/myntra-orders/partner/v4/inventory/search",
    { skus },
    token,
  );
};

export const updateMyntraInventory = async (
  entries: MyntraInventoryUpdateEntry[],
  token: string,
): Promise<{ success: boolean; data: unknown }> => {
  return api.put<{ success: boolean; data: unknown }>(
    "/myntra-orders/partner/v4/inventory/update",
    { entries },
    token,
  );
};

export const updateMyntraAsyncInventory = async (
  entries: MyntraInventoryUpdateEntry[],
  token: string,
): Promise<{ success: boolean; data: unknown }> => {
  return api.put<{ success: boolean; data: unknown }>(
    "/myntra-orders/partner/v4/inventory/async/update",
    { entries },
    token,
  );
};

export const registerMyntraFailureInventory = async (
  payload: { url: string; headers?: Record<string, string>; method?: string },
  token: string,
): Promise<{ success: boolean; data: unknown }> => {
  return api.post<{ success: boolean; data: unknown }>(
    "/myntra-orders/failureinventory/update",
    payload,
    token,
  );
};

export const overrideMyntraDiscount = async (
  payload: {
    startDate: string;
    endDate: string;
    discountType?: string;
    discountEntries: Array<{ sku: string; discount: number }>;
  },
  token: string,
): Promise<{ success: boolean; data: unknown }> => {
  return api.put<{ success: boolean; data: unknown }>(
    "/myntra-orders/partner/v4/discount/override",
    payload,
    token,
  );
};

export const updateMyntraExpiry = async (
  entries: Array<{ sku: string; expiryDate: string }>,
  token: string,
): Promise<{ success: boolean; data: unknown }> => {
  return api.put<{ success: boolean; data: unknown }>(
    "/myntra-orders/partner/v4/expiry/update",
    { entries },
    token,
  );
};

export const upsertMyntraSkus = async (
  skus: Array<{ sku: string; price: number }>,
  token: string,
): Promise<{ success: boolean; data: unknown }> => {
  return api.put<{ success: boolean; data: unknown }>(
    "/myntra-orders/sku",
    { skus },
    token,
  );
};

export const upsertMyntraWarehouseSkus = async (
  warehouses: Array<{ warehouseName: string; skus: string[] }>,
  token: string,
): Promise<{ success: boolean; data: unknown }> => {
  return api.put<{ success: boolean; data: unknown }>(
    "/myntra-orders/warehouse",
    { warehouses },
    token,
  );
};

export const getStockVariationThreshold = async (
  token: string,
): Promise<number> => {
  const res = await api.get<{
    success: boolean;
    data: { stockVariationThreshold: number };
  }>("/inventories/variation-threshold", token);
  return Number(res.data?.stockVariationThreshold ?? 0);
};

export const updateStockVariationThreshold = async (
  stockVariationThreshold: number,
  token: string,
): Promise<number> => {
  const res = await api.patch<{
    success: boolean;
    data: { stockVariationThreshold: number };
  }>("/inventories/variation-threshold", { stockVariationThreshold }, token);
  return Number(res.data?.stockVariationThreshold ?? 0);
};

export type StockVariationApproval = {
  id: string;
  ownerId: string;
  inventoryId: string;
  productVariantId: string;
  warehouseId: string;
  requestedByUserId: string;
  requestedByName: string;
  sku: string | null;
  masterSku: string | null;
  productName: string | null;
  warehouseName: string | null;
  sheetStock: number;
  previousStock: number;
  requestedStock: number;
  difference: number;
  variationThreshold: number;
  reason: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
};

export const getPendingVariationApprovals = async (
  token: string,
): Promise<StockVariationApproval[]> => {
  const res = await api.get<{
    success: boolean;
    data: StockVariationApproval[];
  }>("/inventories/variation-approvals", token);
  return Array.isArray(res.data) ? res.data : [];
};

export const approveVariationApproval = async (
  approvalId: string,
  token: string,
): Promise<{ success: boolean; message?: string }> => {
  return api.post<{ success: boolean; message?: string }>(
    `/inventories/variation-approvals/${approvalId}/approve`,
    {},
    token,
  );
};

export const rejectVariationApproval = async (
  approvalId: string,
  token: string,
): Promise<{ success: boolean; message?: string }> => {
  return api.post<{ success: boolean; message?: string }>(
    `/inventories/variation-approvals/${approvalId}/reject`,
    {},
    token,
  );
};
