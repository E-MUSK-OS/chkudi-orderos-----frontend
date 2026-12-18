"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Store, Warehouse } from "lucide-react";
import { toast } from "sonner";
import api from "@/services/axios";

type Kind = "SELLER" | "VENDOR";
type Status = { SELLER: boolean; VENDOR: boolean; redirectUri?: string; vendors: { id: string; sellerCode: string }[] };
type Pending = { kind: Kind; verifier: string; state: string; url: string };
const key = "amazon-consent";
const root = "/amazon/connect";
const programs = { PROCUREMENT: "Purchase Orders", DIRECT: "Direct Fulfillment" };

async function finishConsent() {
  const query = new URLSearchParams(location.search);
  if (!query.has("spapi_oauth_code") && !query.has("amazon_callback_uri") && !query.has("error")) return;
  history.replaceState(history.state, "", location.pathname);
  const saved = sessionStorage.getItem(key);
  sessionStorage.removeItem(key);
  if (!saved || query.has("error")) throw Error();
  const pending: Pending = JSON.parse(saved);
  const callback = query.get("amazon_callback_uri");
  if (callback) {
    const target = new URL(callback);
    const start = new URL(pending.url);
    const amazonState = query.get("amazon_state");
    if (!amazonState || target.username || target.password ||
        ![start.origin, "https://amazon.com", "https://www.amazon.com", "https://www.amazon.in"].includes(target.origin) ||
        target.pathname !== "/apps/authorize/confirm/" + start.searchParams.get("application_id")) throw Error();
    target.search = new URLSearchParams({ amazon_state: amazonState, state: pending.state }).toString();
    if (start.searchParams.has("version")) target.searchParams.set("version", "beta");
    sessionStorage.setItem(key, saved);
    location.assign(target.href);
    return;
  }
  if (pending.state !== query.get("state")) throw Error();
  await api.post(root + "/complete", {
    kind: pending.kind, verifier: pending.verifier, state: pending.state,
    code: query.get("spapi_oauth_code"), partnerId: query.get("selling_partner_id"),
    viaApi: query.get("via_api") === "1",
  });
  toast.success("Amazon account connected.");
}

function failure(error: unknown, fallback: string) {
  const message = (error as { response?: { data?: { message?: string } } })?.response?.data?.message;
  toast.error(message || fallback);
}

export default function AmazonConnections({ refresh }: { refresh: () => void }) {
  const [status, setStatus] = useState<Status>();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [orders, setOrders] = useState<{ id: string; label: string; numbers: string[]; truncated: boolean }>();
  const load = useCallback(async () => {
    try {
      setStatus((await api.get<Status>(root)).data);
      setError("");
    } catch {
      setError("Could not load account options. Sign in as the verified workspace owner and retry.");
    }
  }, []);

  useEffect(() => {
    const returning = /[?&](spapi_oauth_code|amazon_callback_uri|error)=/.test(location.search);
    finishConsent().then(() => { if (returning) refresh(); })
      .catch(err => failure(err, "Amazon authorization was cancelled or expired. Start again."))
      .finally(load);
  }, [load, refresh]);

  async function connect(kind: Kind) {
    setBusy(kind);
    try {
      const { data } = await api.post<Pending>(root + "/start", { kind });
      sessionStorage.setItem(key, JSON.stringify({ ...data, kind }));
      location.assign(data.url);
    } catch {
      setBusy("");
      toast.error("Unable to start Amazon authorization.");
    }
  }

  async function view(id: string, program: keyof typeof programs) {
    setBusy(id + program);
    setOrders(undefined);
    try {
      const { data } = await api.post(root + "/vendor-orders", { id, program });
      setOrders({ ...data, id, label: programs[program] });
    } catch (err) {
      failure(err, "Unable to read Vendor orders.");
    } finally { setBusy(""); }
  }

  async function disconnect(id: string) {
    if (!confirm("Disconnect this Vendor account from OrderOS? Seller accounts will stay connected.")) return;
    setBusy(id);
    try {
      await api.post(root + "/vendor-disconnect", { id });
      setOrders(undefined);
      await load();
    } catch { toast.error("Disconnect failed."); }
    finally { setBusy(""); }
  }

  // Amazon returns to the configured origin, where the verifier must still be in sessionStorage.
  const redirect = status?.redirectUri && new URL(status.redirectUri);
  const wrongOrigin = !!redirect && redirect.origin !== window.location.origin;
  return <section className="space-y-3 text-sm text-slate-900 dark:text-white" aria-label="Amazon connections">
    {wrongOrigin && <p role="alert" className="rounded-xl bg-amber-50 p-4 text-amber-900">
      Amazon returns to a different site. Open <a className="break-all font-semibold underline" href={status?.redirectUri}>Amazon settings on {redirect.origin}</a>,
      sign in as the workspace owner and start there. Stay in the same tab until Amazon returns.
    </p>}
    <div className="grid gap-4 md:grid-cols-2">
      {(["SELLER", "VENDOR"] as const).map(kind => {
        const seller = kind === "SELLER";
        const Icon = seller ? Store : Warehouse;
        const title = seller ? "Seller" : "Vendor";
        return <div key={kind} className="flex flex-wrap items-center gap-4 rounded-2xl border border-[#E7E0D2] bg-white p-5 dark:border-white/10 dark:bg-[#0F1626]">
          <Icon className="text-amber-600" size={24} />
          <div className="min-w-44 flex-1">
            <h2 className="font-bold">{title} Central</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">{seller ? "Customer orders, inventory and listings" : "Purchase orders and Direct Fulfillment"}</p>
          </div>
          <button id={seller ? "amazon-seller-connect" : "amazon-vendor-connect"} disabled={!status?.[kind] || wrongOrigin || !!busy} onClick={() => connect(kind)}
            className="rounded-xl bg-[#F5C451] px-4 py-2 font-semibold text-slate-950 disabled:opacity-50">
            {busy === kind ? "Opening Amazon…" : "Connect " + title}
          </button>
          {status && !status[kind] && <p className="w-full text-xs text-amber-700 dark:text-amber-300">The administrator needs to configure {title} OAuth before sign-in is available.</p>}
        </div>;
      })}
    </div>
    {error && <p role="alert">{error} <button className="underline" onClick={load}>Retry</button></p>}
    {status?.vendors.map(v => <div key={v.id} className="space-y-3 rounded-2xl border border-[#E7E0D2] bg-white p-5 dark:border-white/10 dark:bg-[#0F1626]">
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto"><h3 className="font-bold">Vendor · {v.sellerCode}</h3>
          <p className="text-xs text-slate-500">Live order numbers · Last 7 days</p></div>
        {(Object.keys(programs) as (keyof typeof programs)[]).map(p =>
          <button key={p} disabled={!!busy || !status.VENDOR} onClick={() => view(v.id, p)} className="rounded-xl border px-3 py-2 disabled:opacity-50">
            {busy === v.id + p ? "Checking…" : programs[p]}</button>)}
        <Link href={`/dashboard/inventory/amazon/vendor-inventory?accountId=${encodeURIComponent(v.id)}`}
          className="rounded-xl border px-3 py-2 hover:bg-slate-50 dark:hover:bg-white/5">
          Vendor Inventory
        </Link>
        <button disabled={!!busy} onClick={() => disconnect(v.id)} className="text-red-600">Disconnect</button>
      </div>
      {orders?.id === v.id && <div aria-live="polite"><strong>{orders.label} · {orders.numbers.length}{orders.truncated && "+"}</strong>
        {!orders.numbers.length && <p>No orders in the last 7 days.</p>}
        <ul className="grid max-h-52 grid-cols-2 gap-2 overflow-auto py-2 font-mono md:grid-cols-4">{orders.numbers.map(n => <li key={n}>{n}</li>)}</ul>
        {orders.truncated && <p>Only the first 10 pages are shown.</p>}
      </div>}
    </div>)}
  </section>;
}
