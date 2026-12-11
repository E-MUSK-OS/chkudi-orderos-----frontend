import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface CommissionStructureRow {
  categoryName: string;
  commissionPct: number;
  taxOnCommissionPct: number;
  appliedFrom: string;
}

export interface MarketplaceAllInfoOption {
  id: string;
  marketplacename: string;
  logoUrl?: string | null;
  avtarUrl?: string | null;
}

export interface MarketplacePolicy {
  id: string;
  userId: string;
  marketPlaceInfoId?: string | null;
  code: string;
  marketplaceName: string;
  category?: string | null;
  marketplaceLogo?: string | null;
  marketplaceAvtar?: string | null;
  zonalShippingCharge: number;
  localShippingCharge: number;
  nationalShippingCharge: number;
  taxOnShipping: number;
  pgCharge: number;
  taxOnPg: number;
  fullfillmentCharge: number;
  taxOnFullfillment: number;
  otherCharge: number;
  taxOnOther: number;
  paymentDueDuration: number;
  returnPendingDues: number;
  paymentSchedule: number;
  claimReturnDeliveredDays: number;
  claimRtoDispatchedDays: number;
  claimBuyerReturnApproveDays: number;
  commissionStructures: CommissionStructureRow[];
  createdAt?: string;
  updatedAt?: string;
}

export type MarketplacePolicyPayload = Omit<
  MarketplacePolicy,
  "id" | "userId" | "marketPlaceInfoId" | "marketplaceLogo" | "marketplaceAvtar" | "createdAt" | "updatedAt"
>;

export interface MarketplacePoliciesResponse {
  policies: MarketplacePolicy[];
  marketplaces: string[];
  marketplaceInfos?: MarketplaceAllInfoOption[];
  categories?: string[];
}

export const marketplacePolicyService = {
  async getPolicies(): Promise<MarketplacePoliciesResponse> {
    const res = await fetchWithAuth(`${API_BASE_URL}/marketplace-policies`);
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || "Failed to load marketplace policies");
    }
    return json.data;
  },

  async createPolicy(
    payload: MarketplacePolicyPayload
  ): Promise<MarketplacePolicy> {
    const res = await fetchWithAuth(`${API_BASE_URL}/marketplace-policies`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || "Failed to save marketplace policy");
    }
    return json.data;
  },

  async updatePolicy(
    id: string,
    payload: MarketplacePolicyPayload
  ): Promise<MarketplacePolicy> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/marketplace-policies/${id}`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || "Failed to update marketplace policy");
    }
    return json.data;
  },

  async deletePolicy(id: string): Promise<void> {
    const res = await fetchWithAuth(
      `${API_BASE_URL}/marketplace-policies/${id}`,
      {
        method: "DELETE",
      }
    );
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || "Failed to delete marketplace policy");
    }
  },
};
