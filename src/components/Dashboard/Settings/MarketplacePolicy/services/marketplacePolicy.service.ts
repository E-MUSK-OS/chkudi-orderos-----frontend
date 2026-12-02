import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export interface CommissionStructureRow {
  categoryName: string;
  commissionPct: number;
  taxOnCommissionPct: number;
  appliedFrom: string;
}

export interface MarketplacePolicy {
  id: string;
  userId: string;
  code: string;
  marketplaceName: string;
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
  "id" | "userId" | "createdAt" | "updatedAt"
>;

export interface MarketplacePoliciesResponse {
  policies: MarketplacePolicy[];
  marketplaces: string[];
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
