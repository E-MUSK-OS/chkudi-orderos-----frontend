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

export interface StockCountSession {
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
