"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import Button from "@/components/ui/Button";
import { API_BASE_URL } from "@/lib/config";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import type { MarketplaceAccount } from "@/services/marketplaceAccount/marketplaceAccount.types";

const endpoint = API_BASE_URL + "/marketplace-accounts/snapdeal";
const labels = {
  verified: "Verified",
  denied: "Access denied. Check partner credentials and seller consent.",
  unavailable: "Verification unavailable. Retry later.",
  mismatch: "Seller email changed or account mismatch.",
};
type Details = {
  enabled: string[];
  connection: null | {
    company: string;
    environment: string;
    status: keyof typeof labels;
    checkedAt: string;
    verifiedAt: string;
  };
};

export default function SnapdealForm({ account, onClose, onSuccess }: {
  account: MarketplaceAccount;
  onClose: () => void;
  onSuccess?: () => void;
}) {
  const [details, setDetails] = useState<Details>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const url = endpoint + "/" + account.id;

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const response = await fetchWithAuth(url, { cache: "no-store" });
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (active) setDetails(data);
      } catch {
        if (active) setError("Unable to access this seller connection. Check your account and try again.");
      }
    }
    void load();
    return () => { active = false; };
  }, [url]);

  async function change(action: "authorize" | "verify" | "disconnect", form?: FormData) {
    if (action === "disconnect" && !window.confirm("Remove this seller’s local credentials? Snapdeal permissions may remain active.")) return;
    setBusy(true);
    try {
      const response = await fetchWithAuth(
        form ? endpoint + "/authorize" : url + (action === "verify" ? "/verify" : ""),
        {
          method: form ? "POST" : action === "verify" ? "PATCH" : "DELETE",
          body: form ? JSON.stringify({ marketplaceAccountId: account.id, ...Object.fromEntries(form) }) : undefined,
        },
      );
      if (form && response.status === 409) {
        toast.error("This seller is already linked. Check your Marketplace Accounts.");
        return;
      }
      if (!response.ok) throw new Error();
      if (form) {
        window.location.assign((await response.json()).url);
        return;
      }
      onSuccess?.();
      if (action === "verify") {
        const latest = await fetchWithAuth(url, { cache: "no-store" });
        if (!latest.ok) throw new Error();
        setDetails(await latest.json());
      } else {
        toast.success("Snapdeal disconnected.");
        onClose();
      }
    } catch {
      toast.error("Could not complete the request. Reopen the connection to check its status.");
    } finally {
      setBusy(false);
    }
  }

  if (!details) return <p role="status">{error || "Loading Snapdeal connection…"}</p>;
  const row = details.connection;
  if (row) return (
    <div className="space-y-3 text-sm" role="status">
      <p className="font-semibold">{row.company} · {row.environment}</p>
      <p>{labels[row.status]} · Checked {new Date(row.checkedAt).toLocaleString()}</p>
      {row.status !== "verified" && <p>Last verified {new Date(row.verifiedAt).toLocaleString()}. To renew access, disconnect and connect again.</p>}
      {!details.enabled.includes(row.environment) && <p>Partner configuration is unavailable.</p>}
      <div className="flex justify-end gap-3">
        <Button fullWidth={false} disabled={busy || !details.enabled.includes(row.environment)} onClick={() => change("verify")}>Verify</Button>
        <Button variant="danger" fullWidth={false} disabled={busy} onClick={() => change("disconnect")}>Disconnect</Button>
      </div>
    </div>
  );
  if (!account.isActive) return <p>Activate this seller account before connecting.</p>;
  if (!details.enabled.length) return <p>Snapdeal partner credentials are not configured. Contact your administrator.</p>;
  return (
    <form className="grid gap-4 text-sm" onSubmit={event => {
      event.preventDefault();
      void change("authorize", new FormData(event.currentTarget));
    }}>
      <label className="grid gap-2 font-semibold">Environment
        <select className="rounded-xl border border-[#E7E0D2] p-3 capitalize dark:bg-slate-800" name="environment">
          {details.enabled.map(env => <option key={env} value={env}>{env}</option>)}
        </select>
      </label>
      <label className="grid gap-2 font-semibold">Primary Snapdeal seller email
        <input name="email" placeholder="seller@example.com" type="email" autoComplete="off" required maxLength={254} className="rounded-xl border border-[#E7E0D2] p-3 font-normal" />
      </label>
      <p>We’ll match this email with the seller profile after you sign in on Snapdeal.</p>
      <Button type="submit" loading={busy}>Continue to Snapdeal</Button>
    </form>
  );
}
