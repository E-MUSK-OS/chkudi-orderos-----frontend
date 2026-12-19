import { api } from "@/services/api";
import type { Order } from "../types";

export interface MyntraOrderApiRecord {
  id: string;
  userId: string;
  marketplaceAccountId?: string | null;
  sellerOrderId: string;
  packetId?: string | null;
  trackingNumber?: string | null;
  warehouse?: string | null;
  sku?: string | null;
  itemsCount: number;
  quantity: number;
  status: "OPEN" | "PRIORITY" | "PICKING" | "DISPATCH" | "TRANSIT" | string;
  onHold: boolean;
  tagLoopRequired?: boolean;
  assignedTag?: string | null;
  rawPayload?: Record<string, unknown>;
  orderedOn: string;
  createdAt: string;
  updatedAt: string;
}

export function mapMyntraApiOrderToUi(
  item: MyntraOrderApiRecord,
  index: number
): Order {
  const orderedDate = item.orderedOn ? new Date(item.orderedOn) : new Date();
  const formattedDate = Number.isNaN(orderedDate.getTime())
    ? "—"
    : orderedDate.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
  const formattedTime = Number.isNaN(orderedDate.getTime())
    ? "—"
    : orderedDate.toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });

  const allowedStatuses = ["OPEN", "PRIORITY", "PICKING", "DISPATCH", "TRANSIT"] as const;
  const normalizedStatus = allowedStatuses.includes(
    item.status as (typeof allowedStatuses)[number]
  )
    ? (item.status as Order["status"])
    : "OPEN";

  return {
    id: index + 1,
    orderId: item.sellerOrderId,
    sku: item.sku || "—",
    orderedOn: formattedDate,
    onHold: Boolean(item.onHold),
    items: item.itemsCount || 1,
    quantity: item.quantity || 1,
    processStartTime: formattedTime,
    store: item.warehouse || "WH1",
    status: normalizedStatus,
    tagLoopRequired: Boolean(
      item.tagLoopRequired ?? item.rawPayload?.tagLoopRequired
    ),
    packetId: item.packetId || null,
    trackingNumber: item.trackingNumber || null,
    assignedTag:
      item.assignedTag ??
      (typeof item.rawPayload?.assignedTag === "string"
        ? item.rawPayload.assignedTag
        : null),
  };
}

function getToken(): string {
  return typeof window !== "undefined"
    ? localStorage.getItem("accessToken") ?? ""
    : "";
}

export const myntraOrderService = {
  async getOrders(params?: {
    search?: string;
    status?: string;
    page?: number;
    limit?: number;
  }): Promise<{ orders: MyntraOrderApiRecord[]; total: number }> {
    const qs = new URLSearchParams();
    if (params?.search) qs.set("search", params.search);
    if (params?.status) qs.set("status", params.status);
    if (params?.page) qs.set("page", String(params.page));
    if (params?.limit) qs.set("limit", String(params.limit));

    const query = qs.toString();
    const res = await api.get<{
      success: boolean;
      data: { orders: MyntraOrderApiRecord[]; total: number };
    }>(`/myntra-orders${query ? `?${query}` : ""}`, getToken());
    return res.data || { orders: [], total: 0 };
  },

  async fetchOrderById(
    sellerOrderId: string,
    marketplaceAccountId?: string
  ): Promise<MyntraOrderApiRecord> {
    const res = await api.post<{
      success: boolean;
      data: MyntraOrderApiRecord;
    }>(
      "/myntra-orders/fetch-by-id",
      { sellerOrderId, marketplaceAccountId },
      getToken()
    );
    return res.data;
  },

  async fetchOrderByPacketId(
    packetId: string,
    marketplaceAccountId?: string
  ): Promise<MyntraOrderApiRecord> {
    const res = await api.post<{
      success: boolean;
      data: MyntraOrderApiRecord;
    }>(
      "/myntra-orders/fetch-by-packet",
      { packetId, marketplaceAccountId },
      getToken()
    );
    return res.data;
  },

  async createMockOrder(params?: {
    skus?: string[];
    warehouse?: string;
    webhookUrl?: string;
    marketplaceAccountId?: string;
  }): Promise<{ mockResponse: unknown; order: MyntraOrderApiRecord | null }> {
    const res = await api.post<{
      success: boolean;
      data: { mockResponse: unknown; order: MyntraOrderApiRecord | null };
    }>("/myntra-orders/mock-order", params || {}, getToken());
    return res.data;
  },

  async updateOrdersStatus(
    sellerOrderIds: string[],
    targetStatus: "OPEN" | "PRIORITY" | "PICKING" | "DISPATCH" | "TRANSIT"
  ): Promise<{ updatedCount: number; status: string }> {
    const res = await api.patch<{
      success: boolean;
      data: { updatedCount: number; status: string };
    }>(
      "/myntra-orders/status",
      { sellerOrderIds, targetStatus },
      getToken()
    );
    return res.data;
  },

  async processPicking(
    sellerOrderIds: string[],
    tagLoopId?: string | null
  ): Promise<{
    processedCount: number;
    processedOrders: ProcessedPickingOrderResult[];
  }> {
    const res = await api.post<{
      success: boolean;
      data: {
        processedCount: number;
        processedOrders: ProcessedPickingOrderResult[];
      };
    }>(
      "/myntra-orders/process-picking",
      { sellerOrderIds, tagLoopId: tagLoopId || null },
      getToken()
    );
    return res.data;
  },

  async fetchDocuments(
    sellerOrderIds: string[]
  ): Promise<{ orders: ProcessedPickingOrderResult[] }> {
    const res = await api.post<{
      success: boolean;
      data: { orders: ProcessedPickingOrderResult[] };
    }>("/myntra-orders/fetch-documents", { sellerOrderIds }, getToken());
    return res.data || { orders: [] };
  },
};

export interface MyntraDocumentPayload {
  contentType: string;
  base64: string | null;
  json?: unknown;
  text?: string;
}

export interface ProcessedPickingOrderResult {
  sellerOrderId: string;
  sku: string;
  warehouse: string;
  quantity: number;
  packetId?: string | null;
  trackingNumber?: string | null;
  assignedTag?: string | null;
  invoiceDocument?: MyntraDocumentPayload | null;
  shippingLabelDocument?: MyntraDocumentPayload | null;
}
