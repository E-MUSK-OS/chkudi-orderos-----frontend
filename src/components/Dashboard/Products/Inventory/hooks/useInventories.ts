import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import {
  getInventories,
  getAllWarehouseInventories,
  getCountCatalog,
  getInventoryById,
  updateInventory,
  adjustInventory,
  deleteInventory,
  exportInventory,
  importInventory,
  uploadCurrentStockExcel,
  type UploadCurrentStockResponse,
} from "../services/inventory.service";

import type {
  InventoryFilters,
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
// ================================= QUERY KEYS =====================================
// ==================================================================================

export const inventoryKeys = {
  all: ["inventories"] as const,

  lists: () => [...inventoryKeys.all, "list"] as const,

  list: (filters: InventoryFilters) =>
    [...inventoryKeys.lists(), filters] as const,

  details: () => [...inventoryKeys.all, "detail"] as const,

  detail: (id: string) => [...inventoryKeys.details(), id] as const,
};

// ==================================================================================
// ============================== GET INVENTORIES ===================================
// ==================================================================================

export const useCountCatalog = () => useQuery({
  queryKey: ["product-variants", "inventory-count-catalog"],
  queryFn: () => getCountCatalog(getToken()),
});

export const useWarehouseStock = (warehouseId: string) => useQuery({
  queryKey: [...inventoryKeys.lists(), "warehouse-stock", warehouseId],
  queryFn: () => getAllWarehouseInventories(warehouseId, getToken()),
  enabled: !!warehouseId,
});

export const useInventories = (filters: InventoryFilters) => {
  return useQuery({
    queryKey: inventoryKeys.list(filters),

    queryFn: () => getInventories(filters, getToken()),
  });
};

// ==================================================================================
// =========================== GET INVENTORY BY ID ==================================
// ==================================================================================

export const useInventory = (id: string) => {
  return useQuery({
    queryKey: inventoryKeys.detail(id),

    queryFn: () => getInventoryById(id, getToken()),

    enabled: !!id,
  });
};

// ==================================================================================
// ============================= UPDATE INVENTORY ===================================
// ==================================================================================

export const useUpdateInventory = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: UpdateInventoryPayload;
    }) => updateInventory(id, payload, getToken()),

    onSuccess: (response, variables) => {
      queryClient.invalidateQueries({
        queryKey: inventoryKeys.lists(),
      });

      queryClient.invalidateQueries({
        queryKey: inventoryKeys.detail(variables.id),
      });

      toast.success(response?.message || "Inventory updated successfully");
    },

    onError: (error: any) => {
      toast.error(
        error?.response?.data?.message || "Failed to update inventory",
      );
    },
  });
};

// ==================================================================================
// ============================= ADJUST INVENTORY ===================================
// ==================================================================================

export const useAdjustInventory = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: AdjustInventoryPayload;
    }) => adjustInventory(id, payload, getToken()),

    onSuccess: (response, variables) => {
      queryClient.invalidateQueries({
        queryKey: inventoryKeys.lists(),
      });

      queryClient.invalidateQueries({
        queryKey: inventoryKeys.detail(variables.id),
      });

      if ((response as { pendingApproval?: boolean })?.pendingApproval) {
        toast.warning(
          response?.message ||
            "Stock variation exceeds threshold. Sent for Admin/SuperAdmin approval."
        );
        return;
      }

      toast.success(response?.message || "Inventory adjusted successfully");
    },

    onError: (error: any) => {
      toast.error(
        error?.response?.data?.message || "Failed to adjust inventory",
      );
    },
  });
};

// ==================================================================================
// ============================= DELETE INVENTORY ===================================
// ==================================================================================

export const useDeleteInventory = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => deleteInventory(id, getToken()),

    onSuccess: (response) => {
      queryClient.invalidateQueries({
        queryKey: inventoryKeys.lists(),
      });

      toast.success(response?.message || "Inventory deleted successfully");
    },

    onError: (error: any) => {
      toast.error(
        error?.response?.data?.message || "Failed to delete inventory",
      );
    },
  });
};

// ==================================================================================
// ============================= EXPORT INVENTORY ===================================
// ==================================================================================

export const useExportInventory = () => {
  return useMutation({
    // mutationFn: () => exportInventory(getToken()),
    mutationFn: (filters: InventoryFilters) =>
      exportInventory(filters, getToken()),

    onSuccess: () => {
      toast.success("Inventory exported successfully");
    },

    onError: (error: Error) => {
      toast.error(error.message || "Failed to export inventory");
    },
  });
};

export const useImportInventory = () => {
  const queryClient = useQueryClient();

  return useMutation<ImportInventoryResponse, Error, File>({
    mutationFn: (file) => importInventory(file, getToken()),

    onSuccess: (response) => {
      toast.success(response.message);

      queryClient.invalidateQueries({
        queryKey: ["inventories"],
      });
    },

    onError: (error) => {
      toast.error(error.message || "Failed to import inventory.");
    },
  });
};

export const useUploadCurrentStock = () => {
  const queryClient = useQueryClient();

  return useMutation<
    UploadCurrentStockResponse,
    Error,
    { file: File; warehouseId?: string }
  >({
    mutationFn: ({ file, warehouseId }) =>
      uploadCurrentStockExcel(file, warehouseId, getToken()),

    onSuccess: async (response) => {
      const { updatedCount, matchedVariantsCount } = response.data;
      if (!updatedCount) {
        toast.error("No stock was updated. Check the variant ASIN, Current Stock and warehouse.");
        return;
      }
      try {
        await queryClient.invalidateQueries(
          { queryKey: inventoryKeys.all },
          { throwOnError: true },
        );
      } catch {
        toast.warning("Stock was saved, but inventory could not refresh. Retry loading the page.");
        return;
      }
      if (updatedCount < matchedVariantsCount) {
        toast.warning(`Updated ${updatedCount} of ${matchedVariantsCount} matched variants in this warehouse.`);
      } else {
        toast.success(response.message);
      }
    },

    onError: (error) => {
      toast.error(error.message || "Failed to upload current stock Excel.");
    },
  });
};

// ==================================================================================
// ============================ SEARCH INVENTORY ====================================
// ==================================================================================

export const useSearchInventory = () => {
  return useMutation({
    mutationFn: (filters: InventoryFilters) =>
      getInventories(filters, getToken()),
  });
};
