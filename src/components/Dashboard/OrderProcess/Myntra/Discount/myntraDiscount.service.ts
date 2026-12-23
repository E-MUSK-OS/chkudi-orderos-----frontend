import { api } from "@/services/api";

export interface MyntraDiscountRecord {
  id: string;
  userId: string;
  marketplaceAccountId?: string | null;
  accountLabel?: string | null;
  sku: string;
  discountType: string;
  discount: number;
  startDate: string;
  endDate: string;
  startDateStr: string;
  endDateStr: string;
  status: "ACTIVE" | "SCHEDULED" | "EXPIRED" | string;
  syncStatus: string;
  syncMessage?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MyntraDiscountAccountOption {
  id: string;
  accountName: string;
  merchantId: string;
  environment?: string | null;
}

export interface MyntraDiscountSkuOption {
  id: string;
  myntraSku: string;
  sellerSku: string;
  productName?: string | null;
  marketplace?: string | null;
  brandName?: string | null;
}

export interface ListMyntraDiscountsResponse {
  success: boolean;
  records: MyntraDiscountRecord[];
  accounts: MyntraDiscountAccountOption[];
  skus: MyntraDiscountSkuOption[];
}

export interface ApplyMyntraDiscountPayload {
  marketplaceAccountId?: string | null;
  startDate: string;
  endDate: string;
  discountType?: string;
  entries: Array<{ sku: string; discount: number }>;
}

function getToken(): string {
  if (typeof window === "undefined") return "";
  return localStorage.getItem("accessToken") ?? "";
}

export const myntraDiscountService = {
  list: async (): Promise<ListMyntraDiscountsResponse> => {
    return api.get<ListMyntraDiscountsResponse>("/myntra-orders/discounts", getToken());
  },

  apply: async (
    payload: ApplyMyntraDiscountPayload
  ): Promise<{ success: boolean; records: MyntraDiscountRecord[]; myntraResponse?: unknown }> => {
    return api.post("/myntra-orders/discounts", payload, getToken());
  },

  resync: async (
    id: string
  ): Promise<{ success: boolean; record: MyntraDiscountRecord; myntraResponse?: unknown }> => {
    return api.post(`/myntra-orders/discounts/${encodeURIComponent(id)}/resync`, {}, getToken());
  },

  remove: async (id: string, zeroOverride = false): Promise<{ success: boolean }> => {
    const qs = zeroOverride ? "?zeroOverride=true" : "";
    return api.delete(`/myntra-orders/discounts/${encodeURIComponent(id)}${qs}`, getToken());
  },
};
