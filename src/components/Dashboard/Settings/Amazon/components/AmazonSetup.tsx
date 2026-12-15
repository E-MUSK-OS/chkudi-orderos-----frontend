"use client";

import { hasSavedIndiaConnection } from "../types/amazon.types";

import { useState } from "react";
import { RefreshCw, ShieldCheck } from "lucide-react";
import Button from "@/components/ui/Button";
import { amazonService } from "../services/amazon.service";
import type { AmazonSellerAccount } from "../types/amazon.types";

interface Props {
  accountId?: string;
  onRefresh?: (accounts: AmazonSellerAccount[]) => void;
}

export default function AmazonSetup({ accountId, onRefresh }: Props) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function refresh() {
    setBusy(true);
    setMessage("");
    try {
      const accounts = await amazonService.getAccounts();
      const connected = accounts.filter(account =>
        (!accountId || account.id === accountId) &&
        hasSavedIndiaConnection(account)
      );
      setMessage(connected.length
        ? "Connected on file for Amazon India: " + connected.map(a => a.displayName || a.sellerName).join(", ")
        : "No active Amazon India connection found. Ask your administrator to verify the seller setup.");
      onRefresh?.(accounts);
    } catch {
      setMessage("Could not load your Amazon connection status. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5 p-2 text-sm leading-6 text-slate-700 dark:text-slate-300">
      <div className="flex items-center gap-3 rounded-2xl border border-amber-300/40 bg-amber-500/5 p-4">
        <ShieldCheck className="shrink-0 text-amber-500" size={24} />
        <div>
          <h3 className="font-semibold text-slate-950 dark:text-white">Amazon.in &middot; EU region</h3>
          <p className="text-xs">Marketplace ID A21TJRUUN4KGV</p>
        </div>
      </div>
      <ol className="list-decimal space-y-3 pl-5 marker:font-semibold marker:text-amber-600">
        <li>Confirm your Amazon Seller ID with your organization&apos;s administrator.</li>
        <li>The administrator authorizes NetuOrderOS in Seller Central and imports the refresh token on the server. Never send tokens by email or paste them into this dashboard.</li>
        <li>After setup, refresh the saved connection status below. Your administrator can test live Amazon access on the server.</li>
      </ol>
      {accountId && <p className="break-all text-xs">NetuOrderOS marketplace account ID <code>{accountId}</code></p>}
      <p role="status" className="break-words font-medium">{message}</p>
      <div className="flex justify-end">
        <Button type="button" onClick={refresh} disabled={busy} fullWidth={false} className="flex items-center gap-2">
          <RefreshCw size={15} className={busy ? "animate-spin" : ""} />
          {busy ? "Checking..." : "Refresh connection status"}
        </Button>
      </div>
    </div>
  );
}
