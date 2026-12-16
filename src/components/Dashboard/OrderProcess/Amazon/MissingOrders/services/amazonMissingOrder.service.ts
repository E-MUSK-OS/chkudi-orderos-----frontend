import { api } from "@/services/api";

export interface AmazonMissingOrderItem {
  id: string;
  invoice: string;
  orderId: string;
  awb: string;
  asin: string;
  sellerSku: string;
  customer: string;
  packingScanStatus: string;
  missingFrom?: string;
  userId?: string;
  createdAt?: string;
  updatedAt?: string;
  expiresAt?: string;
  batchId?: string | null;
}

export interface SaveMissingOrderInput {
  invoice: string;
  orderId: string;
  awb: string;
  asin: string;
  sellerSku: string;
  customer: string;
  packingScanStatus?: string;
  missingFrom?: string;
}

export const amazonMissingOrderService = {
  async getMissingOrders(search?: string): Promise<AmazonMissingOrderItem[]> {
    const token =
      typeof window !== "undefined"
        ? localStorage.getItem("accessToken") ?? ""
        : "";
    const qs = search ? `?search=${encodeURIComponent(search)}` : "";
    const res = await api.get<{
      success: boolean;
      data: AmazonMissingOrderItem[];
    }>(`/amazon-orders/missing-orders${qs}`, token);
    return res.data || [];
  },

  async saveMissingOrders(
    orders: SaveMissingOrderInput[],
    batchId?: string
  ): Promise<{ count: number; skippedDuplicates: number }> {
    const token =
      typeof window !== "undefined"
        ? localStorage.getItem("accessToken") ?? ""
        : "";
    const res = await api.post<{
      success: boolean;
      data: { count: number; skippedDuplicates: number };
    }>("/amazon-orders/missing-orders", { orders, batchId }, token);
    return res.data || { count: 0, skippedDuplicates: 0 };
  },

  async deleteMissingOrder(id: string): Promise<void> {
    const token =
      typeof window !== "undefined"
        ? localStorage.getItem("accessToken") ?? ""
        : "";
    await api.delete(`/amazon-orders/missing-orders/${encodeURIComponent(id)}`, token);
  },

  async clearMissingOrders(): Promise<void> {
    const token =
      typeof window !== "undefined"
        ? localStorage.getItem("accessToken") ?? ""
        : "";
    await api.delete("/amazon-orders/missing-orders", token);
  },
};
