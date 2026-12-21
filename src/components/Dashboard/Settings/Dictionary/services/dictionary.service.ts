import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export type DictionaryEntryType =
  | "PINCODE_STATE"
  | "MARKETPLACE_PREFIX"
  | "AMAZON_PAYMENT_DESC"
  | "MARKETPLACE_COMMISSION_PARTICULAR"
  | "OC_MARKETPLACE_STATE"
  | "CATEGORY_HSN";

export interface DictionaryEntry {
  id: string;
  userId: string;
  type: DictionaryEntryType;
  key1: string;
  value1: string;
  value2?: string | null;
  numericValue?: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface DictionaryDataResponse {
  entries: DictionaryEntry[];
  states: string[];
  marketplaces: string[];
  amazonFeeTypes: string[];
}

export const dictionaryService = {
  async getDictionaryData(): Promise<DictionaryDataResponse> {
    const res = await fetchWithAuth(`${API_BASE_URL}/dictionary`);
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || "Failed to load dictionary data");
    }
    return json.data;
  },

  async saveEntry(payload: {
    type: DictionaryEntryType;
    key1: string;
    value1: string;
    value2?: string;
    numericValue?: number;
  }): Promise<DictionaryEntry> {
    const res = await fetchWithAuth(`${API_BASE_URL}/dictionary`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || "Failed to save dictionary entry");
    }
    return json.data;
  },

  async deleteEntry(id: string): Promise<void> {
    const res = await fetchWithAuth(`${API_BASE_URL}/dictionary/${id}`, {
      method: "DELETE",
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.message || "Failed to delete dictionary entry");
    }
  },
};
