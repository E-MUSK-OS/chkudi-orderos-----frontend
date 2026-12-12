import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import type {
  PreFinishingIssueRecord,
  PreFinishingIssuesResponse,
  StitchingReturnRecord,
  SavePreFinishingIssuePayload,
} from "./preFinishingIssue.service";

export type FinishingBundleIssueRecord = Omit<PreFinishingIssueRecord, "pfiNo"> & {
  fpiNo: string;
};

export type SaveFinishingBundleIssuePayload = Omit<SavePreFinishingIssuePayload, "pfiNo"> & {
  fpiNo?: string;
};

export type FinishingBundleIssuesResponse = Omit<PreFinishingIssuesResponse, "issues" | "nextPfiNo" | "stitchingReturns"> & {
  issues: FinishingBundleIssueRecord[];
  nextFpiNo: string;
  preFinishingReturns: StitchingReturnRecord[];
};

export const finishingBundleIssueService = {
  async getAll(): Promise<FinishingBundleIssuesResponse> {
    const res = await fetchWithAuth(`${API_BASE_URL}/finishing-bundle-issues`);
    const json = await res.json();
    if (!res.ok || !json?.success) {
      throw new Error(json?.message || "Failed to fetch Finishing Bundle Issues");
    }
    return json.data;
  },

  async create(payload: SaveFinishingBundleIssuePayload): Promise<FinishingBundleIssueRecord> {
    const res = await fetchWithAuth(`${API_BASE_URL}/finishing-bundle-issues`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok || !json?.success) {
      throw new Error(json?.message || "Failed to create Finishing Bundle Issue");
    }
    return json.data;
  },

  async update(id: string, payload: SaveFinishingBundleIssuePayload): Promise<FinishingBundleIssueRecord> {
    const res = await fetchWithAuth(`${API_BASE_URL}/finishing-bundle-issues/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok || !json?.success) {
      throw new Error(json?.message || "Failed to update Finishing Bundle Issue");
    }
    return json.data;
  },

  async remove(id: string): Promise<{ id: string }> {
    const res = await fetchWithAuth(`${API_BASE_URL}/finishing-bundle-issues/${id}`, {
      method: "DELETE",
    });
    const json = await res.json();
    if (!res.ok || !json?.success) {
      throw new Error(json?.message || "Failed to delete Finishing Bundle Issue");
    }
    return json.data;
  },
};
