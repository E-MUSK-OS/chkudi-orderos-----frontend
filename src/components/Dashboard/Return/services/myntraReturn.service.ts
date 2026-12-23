import { api } from "@/services/api";

function getToken(): string {
  return typeof window !== "undefined"
    ? localStorage.getItem("accessToken") ?? ""
    : "";
}

export interface MyntraReturnRecord {
  id: string;
  returnId: string;
  sellerOrderId: string;
  packetId: string;
  sku: string;
  returnType: string;
  status: string;
  date: string;
  accountName: string;
  marketplaceAccountId?: string;
  raw?: Record<string, unknown>;
}

export const myntraReturnService = {
  async fetchReturnRecon(
    payload: Record<string, unknown> = {},
    marketplaceAccountId?: string | null
  ): Promise<unknown> {
    const qs = marketplaceAccountId
      ? `?marketplaceAccountId=${encodeURIComponent(marketplaceAccountId)}`
      : "";
    const res = await api.post<{ success: boolean; data: unknown }>(
      `/myntra-orders/partner/v4/returns/returnRecon${qs}`,
      payload,
      getToken()
    );
    return res.data;
  },

  async getReturnCreditNoteDetails(
    returnId: string,
    marketplaceAccountId?: string | null
  ): Promise<unknown> {
    const qs = marketplaceAccountId
      ? `?marketplaceAccountId=${encodeURIComponent(marketplaceAccountId)}`
      : "";
    const res = await api.get<{ success: boolean; data: unknown }>(
      `/myntra-orders/partner/v4/returns/${encodeURIComponent(returnId)}/creditNoteDetails${qs}`,
      getToken()
    );
    return res.data;
  },

  async downloadCreditNote(
    payload: Record<string, unknown> = {},
    marketplaceAccountId?: string | null
  ): Promise<unknown> {
    const qs = marketplaceAccountId
      ? `?marketplaceAccountId=${encodeURIComponent(marketplaceAccountId)}`
      : "";
    const res = await api.post<{ success: boolean; data: unknown }>(
      `/myntra-orders/partner/v4/returns/creditNote/download${qs}`,
      payload,
      getToken()
    );
    return res.data;
  },

  async uploadCreditNote(
    payload: Record<string, unknown> = {},
    marketplaceAccountId?: string | null
  ): Promise<unknown> {
    const qs = marketplaceAccountId
      ? `?marketplaceAccountId=${encodeURIComponent(marketplaceAccountId)}`
      : "";
    const res = await api.post<{ success: boolean; data: unknown }>(
      `/myntra-orders/partner/v4/returns/creditNote/upload${qs}`,
      payload,
      getToken()
    );
    return res.data;
  },

  async triggerMockReturn(payload: {
    type: "rto" | "rtv";
    packetId?: string;
    sellerOrderId?: string;
    orderLineId?: string;
    marketplaceAccountId?: string | null;
  }): Promise<unknown> {
    const res = await api.post<{ success: boolean; data: unknown }>(
      "/myntra-orders/mock/return",
      payload,
      getToken()
    );
    return res.data;
  },

  async updateMockReturn(
    returnKey: string,
    payload: Record<string, unknown> = {}
  ): Promise<unknown> {
    const res = await api.put<{ success: boolean; data: unknown }>(
      `/myntra-orders/mock/return/${encodeURIComponent(returnKey)}/update`,
      payload,
      getToken()
    );
    return res.data;
  },
};

export function extractMyntraReturnsFromResponse(
  raw: unknown,
  accountName: string,
  marketplaceAccountId?: string
): MyntraReturnRecord[] {
  const root =
    raw && typeof raw === "object" && "data" in (raw as Record<string, unknown>)
      ? (raw as Record<string, unknown>).data
      : raw;

  const rootObj =
    root && typeof root === "object" && !Array.isArray(root)
      ? (root as Record<string, unknown>)
      : null;

  const listCandidate = Array.isArray(root)
    ? root
    : rootObj
      ? (rootObj.returns as unknown[]) ||
        (rootObj.returnReconList as unknown[]) ||
        (rootObj.items as unknown[]) ||
        (Array.isArray(rootObj.data) ? (rootObj.data as unknown[]) : null)
      : null;

  const list: unknown[] = Array.isArray(listCandidate)
    ? listCandidate
    : rootObj &&
        (rootObj.returnId ||
          rootObj.return_id ||
          rootObj.id ||
          rootObj.cusReturnId ||
          rootObj.sellerOrderId ||
          rootObj.packetId)
      ? [rootObj]
      : [];

  if (!Array.isArray(list)) return [];

  return list
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((obj, idx) => {
      const returnId = String(
        obj.returnId || obj.return_id || obj.id || obj.cusReturnId || `RET-${idx + 1}`
      ).trim();
      const sellerOrderId = String(
        obj.sellerOrderId || obj.orderId || obj.seller_order_id || "—"
      ).trim();
      const packetId = String(obj.packetId || obj.packet_id || "—").trim();
      const sku = String(obj.sku || obj.skuCode || obj.sellerSkuCode || "—").trim();
      const returnType = String(
        obj.returnType || obj.type || (returnId.startsWith("cou_") ? "RTO" : "RTV")
      ).trim();
      const status = String(
        obj.status || obj.returnStatus || obj.state || "RECEIVED"
      ).trim();
      const date = String(
        obj.createdAt || obj.returnDate || obj.eventTime || obj.updatedAt || "—"
      ).trim();

      return {
        id: `${marketplaceAccountId || "acc"}-${returnId}-${idx}`,
        returnId,
        sellerOrderId,
        packetId,
        sku,
        returnType,
        status,
        date,
        accountName,
        marketplaceAccountId,
        raw: obj,
      };
    });
}
