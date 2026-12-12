import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export type FinishingPcsIssue = {
  id: string; fpiNo: string; issueDate: string; expDate?: string | null;
  previousProcess: string; processName: string; worksiteType: string; sourceType: string;
  lotNo: string; productSku: string; partyName: string; sizeDetails: Array<Record<string, unknown>>;
  pcsDetails: Array<Record<string, unknown>>; materials: Array<Record<string, unknown>>;
  qty: number; preparedBy: string; issueBy: string; checkedBy: string; status: string; remarks?: string;
};
export type PcsIssuePayload = Partial<Omit<FinishingPcsIssue, "id">> & { previousRecordId?: string; partyId?: string; partyMobile?: string; partyAddress?: string };
export type PcsIssueSource = { id: string; pfrNo: string; processName: string; worksiteType: string; lotNo: string; productSku: string; partyId?: string; partyName?: string; partyMobile?: string; partyAddress?: string; lots?: Array<Record<string, unknown>>; bundles?: Array<Record<string, unknown>>; returnQty: number };

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetchWithAuth(`${API_BASE_URL}/finishing-pcs-issues${path}`, init);
  const json = await response.json();
  if (!response.ok || !json?.success) throw new Error(json?.message || "Finishing Pcs Issue request failed");
  return json.data as T;
}
export const finishingPcsIssueService = {
  getAll: () => request<{ issues: FinishingPcsIssue[]; nextFpiNo: string; parties: Array<{id:string;partyName:string;mobile:string;address:string}>; preparedBy: string; returns: PcsIssueSource[]; users: Array<{id:string;name:string}>; processOptions: string[] }>("/"),
  create: (payload: PcsIssuePayload) => request<FinishingPcsIssue>("/", { method: "POST", body: JSON.stringify(payload) }),
  remove: (id: string) => request<{id:string}>(`/${id}`, { method: "DELETE" }),
};
