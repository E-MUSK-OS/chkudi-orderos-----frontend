import { api } from "@/services/api";
import type { MyntraOrderLineEntry, Order } from "../types";

type OrderFailure = { sellerOrderId: string; message: string };

export interface MyntraOrderApiRecord {
  id: string;
  userId: string;
  marketplaceAccountId?: string | null;
  sellerOrderId: string;
  picklistId?: string | null;
  packetId?: string | null;
  trackingNumber?: string | null;
  warehouse?: string | null;
  sku?: string | null;
  itemsCount: number;
  quantity: number;
  status: "OPEN" | "PRIORITY" | "PICKING" | "TRANSIT" | "CANCELLED" | string;
  onHold: boolean;
  tagLoopRequired?: boolean;
  assignedTag?: string | null;
  orderLineIds?: MyntraOrderLineEntry[] | null;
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
  const isValidDate = !Number.isNaN(orderedDate.getTime());
  const timeStr = isValidDate
    ? orderedDate.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      })
    : "—";
  const monthDayStr = isValidDate
    ? orderedDate.toLocaleDateString("en-US", {
        month: "short",
        day: "2-digit",
      })
    : "—";
  const dayMonthYearStr = isValidDate
    ? orderedDate.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "2-digit",
      })
    : "—";
  const formattedOrderedOn = isValidDate ? `${monthDayStr} - ${timeStr}` : "—";
  const formattedProcessStart = isValidDate
    ? `${dayMonthYearStr} - ${timeStr}`
    : "—";

  const allowedStatuses = ["OPEN", "PRIORITY", "PICKING", "DISPATCH", "TRANSIT", "CANCELLED"] as const;
  const rawNormalized = item.status;
  const normalizedStatus = allowedStatuses.includes(
    rawNormalized as (typeof allowedStatuses)[number]
  )
    ? (rawNormalized as Order["status"])
    : "OPEN";

  const rawLines: Record<string, unknown>[] = Array.isArray(item.orderLineIds) && item.orderLineIds.length > 0
    ? (item.orderLineIds as unknown as Record<string, unknown>[])
    : Array.isArray(item.rawPayload)
      ? (item.rawPayload as Record<string, unknown>[])
      : Array.isArray((item.rawPayload as Record<string, unknown> | undefined)?.orderLineIds)
        ? ((item.rawPayload as Record<string, unknown>).orderLineIds as Record<string, unknown>[])
        : Array.isArray((item.rawPayload as Record<string, unknown> | undefined)?.orderLines)
          ? ((item.rawPayload as Record<string, unknown>).orderLines as Record<string, unknown>[])
          : [];

  const isFlagTrue = (val: unknown) =>
    val === true || val === 1 || (typeof val === "string" && ["true", "1", "yes"].includes(val.trim().toLowerCase()));

  const hasLineTagRequired = rawLines.some(
    (l) =>
      isFlagTrue(l?.tagloopRequired) ||
      isFlagTrue(l?.tagLoopRequired) ||
      isFlagTrue(l?.isTagLoopRequired) ||
      isFlagTrue(l?.tag_loop_required)
  );

  return {
    id: index + 1,
    orderId: item.sellerOrderId,
    sku: item.sku || "—",
    orderedOn: formattedOrderedOn,
    orderedOnIso: item.orderedOn || "",
    onHold: Boolean(item.onHold),
    items: item.itemsCount || 1,
    quantity: item.quantity || 1,
    processStartTime: formattedProcessStart,
    store: item.warehouse || "",
    status: normalizedStatus === "PICKING" && !item.picklistId && !item.packetId ? "OPEN" : normalizedStatus,
    tagLoopRequired: Boolean(
      isFlagTrue(item.tagLoopRequired) ||
        isFlagTrue((item.rawPayload as Record<string, unknown> | undefined)?.tagLoopRequired) ||
        isFlagTrue((item.rawPayload as Record<string, unknown> | undefined)?.tagloopRequired) ||
        hasLineTagRequired
    ),
    picklistId: item.picklistId || null,
    packetId: item.packetId || null,
    trackingNumber: item.trackingNumber || null,
    assignedTag:
      item.assignedTag ??
      (typeof item.rawPayload?.assignedTag === "string"
        ? item.rawPayload.assignedTag
        : null),
    orderLineIds: Array.isArray(item.orderLineIds)
      ? item.orderLineIds
      : (rawLines as unknown as Order["orderLineIds"]),
    rawPayload:
      item.rawPayload && typeof item.rawPayload === "object"
        ? item.rawPayload
        : undefined,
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
    tagLoopRequired?: boolean;
  }): Promise<{ mockResponse: unknown; order: MyntraOrderApiRecord | null }> {
    const res = await api.post<{
      success: boolean;
      data: { mockResponse: unknown; order: MyntraOrderApiRecord | null };
    }>("/myntra-orders/mock-order", params || {}, getToken());
    return res.data;
  },

  async updateOrdersStatus(
    sellerOrderIds: string[],
    targetStatus: "OPEN" | "PRIORITY" | "PICKING" | "DISPATCH" | "TRANSIT",
    options?: {
      trackingByOrderId?: Record<string, string>;
      packetByOrderId?: Record<string, string>;
    }
  ): Promise<{
    updatedCount: number;
    status: string;
    picklistAssignments?: Record<string, string>;
    failures?: OrderFailure[];
  }> {
    const res = await api.patch<{
      success: boolean;
      data: {
        updatedCount: number;
        status: string;
        picklistAssignments?: Record<string, string>;
        failures?: OrderFailure[];
      };
    }>(
      "/myntra-orders/status",
      {
        sellerOrderIds,
        targetStatus,
        ...(options?.trackingByOrderId
          ? { trackingByOrderId: options.trackingByOrderId }
          : {}),
        ...(options?.packetByOrderId
          ? { packetByOrderId: options.packetByOrderId }
          : {}),
      },
      getToken()
    );
    return res.data;
  },

  async processPicking(
    sellerOrderIds: string[],
    tagLoopId?: string | null,
    sellerInvoice?: {
      invoiceNumber: string;
      invoiceDate: string;
      unitTotalAmount: number;
      taxEntries?: Array<{
        taxRate: number;
        taxType: string;
        unitTaxAmount: number;
        unitTaxableAmount: number;
      }>;
    } | null
  ): Promise<{
    processedCount: number;
    failures?: OrderFailure[];
    processedOrders: ProcessedPickingOrderResult[];
  }> {
    const res = await api.post<{
      success: boolean;
      data: {
        processedCount: number;
        failures?: OrderFailure[];
        processedOrders: ProcessedPickingOrderResult[];
      };
    }>(
      "/myntra-orders/process-picking",
      {
        sellerOrderIds,
        tagLoopId: tagLoopId || null,
        ...(sellerInvoice ? { sellerInvoice } : {}),
      },
      getToken()
    );
    return res.data;
  },

  async dispatchPackets(
    sellerOrderIds: string[],
    tagLoopId?: string | null
  ): Promise<{
    orders: ProcessedPickingOrderResult[];
    failures?: OrderFailure[];
  }> {
    const res = await api.post<{
      success: boolean;
      data: {
        orders: ProcessedPickingOrderResult[];
        failures?: OrderFailure[];
      };
    }>(
      "/myntra-orders/dispatch-packets",
      {
        action: "PREPARE",
        sellerOrderIds,
        tagLoopId: tagLoopId || null,
      },
      getToken()
    );
    return res.data || { orders: [] };
  },

  async readyToShipTracking(
    trackingNumber: string
  ): Promise<{ status: string }> {
    const res = await api.put<{
      success: boolean;
      data: { status: string };
    }>(
      `/myntra-orders/partner/v4/trackingNumber/${encodeURIComponent(trackingNumber)}/readyToShip`,
      {},
      getToken()
    );
    return res.data || { status: "TRANSIT" };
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

  async getOrderList(params?: {
    statusCode?: string;
    status?: string;
    page?: number;
    pageSize?: number;
  }): Promise<unknown> {
    const qs = new URLSearchParams();
    const resolvedStatusCode = params?.statusCode || params?.status;
    if (resolvedStatusCode) qs.set("statusCode", resolvedStatusCode);
    if (params?.page !== undefined) qs.set("page", String(params.page));
    if (params?.pageSize !== undefined) qs.set("pageSize", String(params.pageSize));
    const query = qs.toString();
    const res = await api.get<{ success: boolean; data: unknown }>(
      `/myntra-orders/partner/v4/order/getOrderList${query ? `?${query}` : ""}`,
      getToken()
    );
    return res.data;
  },

  async rejectOrder(
    sellerOrderId: string,
    payload: {
      warehouse?: string;
      orderLineEntries?: Array<{
        orderLineId: string | number;
        rejectionReasonId?: number;
        imgUrl?: Record<string, string>;
      }>;
      eventTime?: string;
    }
  ): Promise<unknown> {
    const res = await api.put<{ success: boolean; data: unknown }>(
      `/myntra-orders/partner/v4/order/${encodeURIComponent(sellerOrderId)}/reject`,
      payload,
      getToken()
    );
    return res.data;
  },

  async triggerMockPacketEvent(
    packetId: string,
    action: "shipped" | "delivered" | "lost",
    orderLineIds: string[] = []
  ): Promise<unknown> {
    const res = await api.put<{ success: boolean; data: unknown }>(
      `/myntra-orders/mock/packet/${encodeURIComponent(packetId)}/${action}`,
      { orderLineIds },
      getToken()
    );
    return res.data;
  },

  async triggerMockOrderEvent(
    sellerOrderId: string,
    action: "itemCancellation" | "onhold" | "unhold" | "assignmentUpdate",
    orderLineIds: Array<string | number> = []
  ): Promise<unknown> {
    const res = await api.put<{ success: boolean; data: unknown }>(
      `/myntra-orders/mock/order/${encodeURIComponent(sellerOrderId)}/${action}`,
      { orderLineIds },
      getToken()
    );
    return res.data;
  },

  async updateOrderAssignment(
    sellerOrderId: string,
    payload: Record<string, unknown> = {}
  ): Promise<unknown> {
    const res = await api.put<{ success: boolean; data: unknown }>(
      `/myntra-orders/partner/v4/order/${encodeURIComponent(sellerOrderId)}/assignmentUpdate`,
      payload,
      getToken()
    );
    return res.data;
  },

  async cancelOrderItems(
    sellerOrderId: string,
    items: Array<Record<string, unknown>>
  ): Promise<unknown> {
    const res = await api.put<{ success: boolean; data: unknown }>(
      `/myntra-orders/partner/v4/order/${encodeURIComponent(sellerOrderId)}/cancelItems`,
      { items },
      getToken()
    );
    return res.data;
  },

  async getPacketInvoiceDetails(packetId: string): Promise<unknown> {
    const res = await api.get<{ success: boolean; data: unknown }>(
      `/myntra-orders/partner/v4/packet/${encodeURIComponent(packetId)}/invoice-details`,
      getToken()
    );
    return res.data;
  },

  async getPacketCreditNoteDetails(packetId: string): Promise<unknown> {
    const res = await api.get<{ success: boolean; data: unknown }>(
      `/myntra-orders/partner/v4/packet/${encodeURIComponent(packetId)}/creditNoteDetails`,
      getToken()
    );
    return res.data;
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
