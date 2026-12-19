export type VendorScope = { accountId: string; kind: "asn" | "invoice" };
export const endpoint = "/amazon/connect/vendor-operations";
export function message(err: unknown) {
  return (err as { response?: { data?: { message?: string } } })?.response?.data?.message || "Request interrupted. Check submission history before retrying.";
}

