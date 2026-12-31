import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";

export const operations = ["orders", "inventory", "pricing"] as const;
export type Operation = (typeof operations)[number];
export type Issue = {
  operation: string;
  startedAt: string;
  errorCode: string | null;
  httpStatus: number | null;
};
export type Log = Issue & {
  orderProgress?: {created:number;pages:number;items:number;retries:number;trigger:string; streams:Record<string,{page:number;error?:string;pending?:boolean}>};
  state: string;
  finishedAt: string | null;
  processed: number;
  failed: number;
  unlinked: number;
};
export type Seller = {
  id: string;
  sellerName: string;
  sellerCode: string;
  displayName: string | null;
  isActive: boolean;
  connectionStatus: string;
  connection: null | {
    company: string;
    status: string;
    environment: string;
    verifiedAt: string;
    checkedAt: string;
  };
  activity:
    | null
    | { blocked: true }
    | {
        blocked?: false;
        lastSuccess: string | null;
        lastError: Issue | null;
        logs: Log[];
        mapped: number;
        confirmed: string[];
      };
};
export type Settings = { marketplaceId: string | null; enabled: string[]; accounts: Seller[] };
export const name = (seller: Seller) => seller.displayName || seller.sellerName;
export const date = (value?: string | null) =>
  value
    ? new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })
    : "No successful sync";
export const verified = (s: Seller) =>
  s.connection?.status === "verified" && s.connectionStatus === "CONNECTED";
export const issueText = new Map([
  ["denied", "Profile access denied. Check seller consent and partner credentials."],
  ["mismatch", "The primary seller email does not match this connection."],
  ["unavailable", "Snapdeal profile verification was unavailable. Try verifying again."],
  ["BUSY","A sync is already running for this account."],
  ["MODE_UNAVAILABLE","No permitted workflow was found in this seller's Snapdeal configuration."],
  ["MODE_MISMATCH","The returned fulfillment mode did not match the requested mode."],
  ["STATE_NOT_ALLOWED","Refresh the order. Its current state does not permit this action."],
  ["ACTION_REJECTED","Snapdeal did not confirm this action. Check the current order before retrying."],
  ["SNS_CONFIGURATION","Ask your administrator to configure the seller notification topic."],
  ["INTERRUPTED","An interrupted run was recovered from its last page checkpoint."],
  ["DENIED", "Snapdeal denied this request. Verify the connection and review the selected capabilities."],
  ["NETWORK", "The gateway did not respond in time. Retry after checking connectivity."],
  ["INVALID_RESPONSE", "The response was incomplete or did not match the documented fields."],
  ["REMOTE", "Snapdeal returned an unsuccessful response. Review the HTTP status and retry later."],
  ["LIMIT", "This manual run reached its local page limit. Some orders remain unchecked."],
  ["DATABASE", "The local update failed. Check the product or order mapping before retrying."],
  ["NO_MAPPING", "Map a product to a Snapdeal SUPC before syncing."],
  ["invalid", "Authorization expired or was cancelled. Start again."],
  ["duplicate", "This seller is already connected."],
  ["session", "Sign in again to restart authorization."],
]);
export const describe = (issue: Issue) =>
  [
    issue.httpStatus && "HTTP " + issue.httpStatus,
    issueText.get(issue.errorCode || "") || "The operation did not complete. Verify the account and retry.",
  ]
    .filter(Boolean)
    .join(" · ");

export function lastIssue(seller: Seller): Issue | null {
  const { connection, activity } = seller;
  const sync = activity && !activity.blocked ? activity.lastError : null;
  if (connection && connection.status !== "verified" && (!sync || connection.checkedAt >= sync.startedAt)) {
    return {
      operation: "Verification",
      startedAt: connection.checkedAt,
      httpStatus: null,
      errorCode: connection.status,
    };
  }
  return sync;
}

const base = "/marketplace-accounts/snapdeal";
export async function request<T>(path: string, method = "GET", body?: object): Promise<T> {
  const response = await fetchWithAuth(API_BASE_URL + path, {
    method,
    cache: "no-store",
    body: body && JSON.stringify(body),
  });
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    const detail = issueText.get(data?.code);
    if (detail) throw new Error(detail);
    if (path.includes("/orders/") && data?.code) throw new Error(String(data.code).replaceAll("_", " "));
    if (response.status === 409)
      throw new Error(detail || "This seller is already linked. Refresh the account list.");
    if (response.status === 403) throw new Error("Access denied. Check your account permissions.");
    throw new Error(detail || "Unable to complete the request. Refresh and try again.");
  }
  return data;
}

export const api = {
  settings: () => request<Settings>(base + "/settings"),
  create: async (marketplaceId: string, sellerName: string, sellerCode: string) => {
    const response = await request<{ data: { id: string } }>("/marketplace-accounts", "POST", {
      marketplaceId,
      sellerName,
      sellerCode,
    });
    return response.data.id;
  },
  authorize: (marketplaceAccountId: string, environment: string, email: string) =>
    request<{ url: string }>(base + "/authorize", "POST", {
      marketplaceAccountId,
      environment,
      email,
      fromSettings: true,
    }),
  verify: (id: string) => request<void>(base + "/" + id + "/verify", "PATCH"),
  disconnect: (id: string) => request<void>(base + "/" + id, "DELETE"),
  sync: (id: string, operation: Operation) =>
    request<{ processed: number; unlinked: number; created?:number; pending?:boolean }>(base + "/" + id + "/sync/" + operation, "POST"),
};
