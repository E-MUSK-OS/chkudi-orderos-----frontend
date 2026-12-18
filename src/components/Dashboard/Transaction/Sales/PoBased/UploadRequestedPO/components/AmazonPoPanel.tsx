"use client";

import { useState } from "react";
import { ChevronDown, RefreshCw, Warehouse } from "lucide-react";
import { toast } from "sonner";
import api from "@/services/axios";

type Link = { accountId: string; vendorCode: string; autoSync: boolean };
type Settings = {
  vendors: { id: string; sellerCode: string }[];
  link: Link | null;
  scheduler: boolean;
  history: {
    startedAt: string;
    status: string;
    triggeredBy: string;
    itemsCreated: number;
    itemsProcessed: number;
    itemsUpdated: number;
    errorMessage?: string;
  }[];
};
type Row = {
  poNumber: string;
  poDate?: string;
  vendorCode: string;
  amazonState?: string;
  state: string;
  revision?: string;
  count?: number;
  quantity?: number;
  oldQuantity?: number;
  amount?: number;
  unmapped?: number;
  previousRevision?: string;
  lines?: {
    line: number;
    sku: string;
    asin: string;
    quantity: number;
    unitPrice: number;
    mapping: string;
    accepted: number | null;
    rejected: number | null;
  }[];
};
type Result = { rows: Row[]; created: number; updated: number };
const root = "/amazon/connect/po/";
const input =
  "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/15 dark:bg-slate-900 dark:text-white";
const button =
  "rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold hover:bg-slate-100 disabled:opacity-50 dark:border-white/20 dark:hover:bg-white/10";
const primary =
  "rounded-lg bg-amber-300 px-4 py-2 font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-50";
const day = (offset: number) =>
  new Date(Date.now() + 19800000 + offset * 86400000).toISOString().slice(0, 10);

export default function AmazonPoPanel({
  storeId,
  storeName,
  onImport,
}: {
  storeId: string;
  storeName: string;
  onImport: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [settings, setSettings] = useState<Settings>();
  const [accountId, setAccount] = useState("");
  const [vendorCode, setCode] = useState("");
  const [autoSync, setAuto] = useState(false);
  const [from, setFrom] = useState(() => day(-6));
  const [to, setTo] = useState(() => day(0));
  const [number, setNumber] = useState("");
  const [rows, setRows] = useState<Row[]>();
  const [chosen, setChosen] = useState<string[]>([]);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("");
  const link = settings?.link;
  const shown = (rows ?? []).filter((r) => !filter || r.vendorCode === filter);
  const selected = shown.filter((r) => chosen.includes(r.poNumber));
  const fresh = shown.filter((r) => r.state === "New");

  function reset() {
    setRows(undefined);
    setChosen([]);
    setFilter("");
    setError("");
  }

  async function perform(label: string, action: () => Promise<void>) {
    setBusy(label);
    setError("");
    try {
      await action();
    } catch (err) {
      const response = (err as { response?: { status?: number; data?: { message?: string } } }).response;
      setError(
        response?.data?.message ||
          (response?.status === 403
            ? "Sign in as the verified workspace owner to sync Amazon orders."
            : "Unable to load Amazon POs. Check the connection and try again."),
      );
    } finally {
      setBusy("");
    }
  }

  async function load(restore = true) {
    const { data } = await api.post<Settings>(root + "settings", { storeId });
    setSettings(data);
    if (restore) {
      setAccount(data.link?.accountId ?? data.vendors[0]?.id ?? "");
      setCode(data.link?.vendorCode ?? "");
      setAuto(data.link?.autoSync ?? false);
    }
  }

  function save(unlink: boolean) {
    void perform("Saving link", async () => {
      await api.post(root + "link", { storeId, accountId, vendorCode, autoSync, unlink });
      reset();
      await load();
      toast.success(unlink ? "Vendor unlinked. Imported POs are unchanged." : "Vendor link saved.");
    });
  }

  function sync(commit: boolean, all = false) {
    const targets = all ? shown.filter((r) => ["New", "Changed", "Locked"].includes(r.state)) : selected;
    const changed = targets.filter((r) => r.state === "Changed");
    if (
      all &&
      !window.confirm(
        "Sync " +
          targets.length +
          " eligible POs to " +
          storeName +
          "? This imports all statuses and preserves scanned quantities. No decisions will be sent to Amazon.",
      )
    )
      return;
    if (
      commit &&
      changed.length &&
      !window.confirm(
        "Replace the items in " +
          changed.map((r) => r.poNumber).join(", ") +
          " with the latest Amazon details?",
      )
    )
      return;
    void perform(commit ? "Importing" : "Fetching", async () => {
      if (!commit) reset();
      const selection = commit
        ? targets.map(({ poNumber, revision, previousRevision, state }) => ({
            poNumber,
            revision,
            previousRevision,
            state,
          }))
        : undefined;
      const { data } = await api.post<Result>(
        root + "sync",
        { storeId, accountId, from, to, number: number.trim().toUpperCase(), selection },
        { timeout: 90000 },
      );
      setRows(data.rows);
      setChosen([]);
      if (commit) {
        const skipped = targets.length - data.created - data.updated;
        toast.success(data.created + " imported · " + data.updated + " updated · " + skipped + " skipped");
        if (skipped) setError("Some selected POs changed or were unavailable. Review the latest preview.");
        onImport();
        await load(false);
      }
    });
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white text-sm text-slate-800 shadow-sm dark:border-white/10 dark:bg-slate-950/60 dark:text-slate-100">
      <button
        type="button"
        className="flex w-full items-center gap-3 p-4 text-left"
        aria-expanded={open}
        onClick={() => {
          if (!open && !settings && !busy) void perform("Loading", load);
          setOpen(!open);
        }}
      >
        <Warehouse size={20} className="text-amber-600 dark:text-amber-300" />
        <span className="flex-1 font-semibold">
          Sync Amazon PO{" "}
          <span className="ml-2 font-normal text-slate-500 dark:text-slate-400">{storeName}</span>
        </span>
        {link && (
          <span>
            {link.vendorCode} · {link.autoSync && settings?.scheduler ? "Auto" : "Manual"}
          </span>
        )}
        <ChevronDown className={open ? "rotate-180" : ""} size={18} />
      </button>
      {open && (
        <div className="space-y-4 border-t border-slate-200 p-4 dark:border-white/10">
          {busy && (
            <p role="status" className="flex items-center gap-2">
              <RefreshCw className="animate-spin" size={14} />
              {busy}…
            </p>
          )}
          {error && (
            <p role="alert" className="text-rose-600 dark:text-rose-300">
              {error}
            </p>
          )}
          {settings && !settings.vendors.length && (
            <a className="underline" href="/dashboard/settings/amazon">
              Connect Vendor Central in Amazon settings
            </a>
          )}
          {settings && (settings.vendors.length > 0 || link) && (
            <fieldset disabled={!!busy} className="min-w-0 space-y-4">
              <div className="flex flex-wrap items-end gap-3">
                <label className="grid gap-1">
                  Vendor account
                  <select
                    className={input}
                    disabled={!!link}
                    value={accountId}
                    onChange={(e) => {
                      reset();
                      setCode("");
                      setAccount(e.target.value);
                    }}
                  >
                    {link && !settings.vendors.some((v) => v.id === accountId) && (
                      <option value={accountId}>Disconnected</option>
                    )}
                    {settings.vendors.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.sellerCode}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1">
                  From (IST)
                  <input
                    className={input}
                    type="date"
                    disabled={!!number.trim()}
                    value={from}
                    max={to}
                    onChange={(e) => {
                      reset();
                      setFrom(e.target.value);
                    }}
                  />
                </label>
                <label className="grid gap-1">
                  To (IST)
                  <input
                    className={input}
                    type="date"
                    disabled={!!number.trim()}
                    min={from}
                    max={day(0)}
                    value={to}
                    onChange={(e) => {
                      reset();
                      setTo(e.target.value);
                    }}
                  />
                </label>
                <label className="grid gap-1">
                  Or PO number
                  <input
                    className={input}
                    placeholder="Exact PO number"
                    value={number}
                    onChange={(e) => {
                      reset();
                      setNumber(e.target.value);
                    }}
                  />
                </label>
                <button type="button" className={primary} disabled={!accountId} onClick={() => sync(false)}>
                  Fetch purchase orders
                </button>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-white/5">
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    aria-label="Ordering vendor code"
                    className={input}
                    placeholder="Ordering vendor code"
                    value={vendorCode}
                    readOnly={!!link}
                    onChange={(e) => setCode(e.target.value.trim().toUpperCase())}
                  />
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={autoSync}
                      disabled={!settings.scheduler && !autoSync}
                      onChange={(e) => setAuto(e.target.checked)}
                    />
                    Sync all PO statuses every 30 min
                  </label>
                  <button
                    type="button"
                    className={button}
                    disabled={!vendorCode || !accountId}
                    onClick={() => save(false)}
                  >
                    {link ? "Save sync settings" : "Link vendor to store"}
                  </button>
                  {link && (
                    <button type="button" className={button} onClick={() => save(true)}>
                      Unlink
                    </button>
                  )}
                </div>
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  {link
                    ? "Only the linked vendor code can be imported. Auto-import checks the last 7 days."
                    : "For one-time imports, select POs below. To save a link, choose a vendor code from the preview."}
                  {!settings.scheduler && " Background sync is disabled on this server."}
                </p>
              </div>
              {rows && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Filter by vendor code"
                      value={filter}
                      className={input}
                      onChange={(e) => {
                        setFilter(e.target.value);
                        setChosen([]);
                      }}
                    >
                      <option value="">All vendor codes</option>
                      {[...new Set(rows.map((r) => r.vendorCode).filter(Boolean))].map((code) => (
                        <option key={code}>{code}</option>
                      ))}
                    </select>
                    <span className="mr-auto">
                      {shown.length} POs · {selected.length} selected
                    </span>
                    <button
                      type="button"
                      className={button}
                      disabled={!fresh.length}
                      onClick={() => setChosen(fresh.map((r) => r.poNumber))}
                    >
                      Select all unimported ({fresh.length})
                    </button>
                    <button
                      type="button"
                      className={primary}
                      disabled={!selected.length}
                      onClick={() => sync(true)}
                    >
                      Import selected
                    </button>
                    <button
                      type="button"
                      className={button}
                      disabled={!shown.some((r) => ["New", "Changed", "Locked"].includes(r.state))}
                      onClick={() => sync(true, true)}
                    >
                      Sync all shown
                    </button>
                  </div>
                  {!shown.length ? (
                    <p>No purchase orders found.</p>
                  ) : (
                    <div className="max-h-96 overflow-auto rounded-lg border border-slate-200 dark:border-white/10">
                      <table className="w-full whitespace-nowrap text-left text-xs">
                        <thead className="sticky top-0 bg-slate-100 dark:bg-slate-800">
                          <tr>
                            {[
                              "PO number",
                              "Date",
                              "Vendor",
                              "Items",
                              "Units",
                              "Net cost",
                              "Amazon",
                              "Import status",
                            ].map((h) => (
                              <th key={h} className="p-3">
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {shown.map((r) => (
                            <tr key={r.poNumber} className="border-t border-slate-200 dark:border-white/10">
                              <td className="p-3">
                                <label className="flex gap-2 font-semibold">
                                  <input
                                    type="checkbox"
                                    disabled={!["New", "Changed"].includes(r.state)}
                                    checked={chosen.includes(r.poNumber)}
                                    onChange={(e) =>
                                      setChosen(
                                        e.target.checked
                                          ? [...chosen, r.poNumber]
                                          : chosen.filter((n) => n !== r.poNumber),
                                      )
                                    }
                                  />
                                  {r.poNumber}
                                </label>
                              </td>
                              <td className="p-3">{r.poDate}</td>
                              <td className="p-3">
                                {link ? (
                                  r.vendorCode
                                ) : (
                                  <button
                                    type="button"
                                    className="underline"
                                    onClick={() => setCode(r.vendorCode)}
                                  >
                                    {r.vendorCode}
                                  </button>
                                )}
                              </td>
                              <td className="p-3">
                                {r.lines ? (
                                  <details>
                                    <summary className="cursor-pointer font-medium underline">
                                      {r.count} items
                                      {!!r.unmapped && (
                                        <span className="ml-1 text-amber-700 dark:text-amber-300">
                                          ({r.unmapped} unmapped)
                                        </span>
                                      )}
                                    </summary>
                                    {r.lines.map((line, idx) => (
                                      <p key={idx} className="mt-2">
                                        {line.line}. {line.sku} · {line.asin} · {line.quantity} × ₹
                                        {line.unitPrice} · {line.mapping}
                                        {line.accepted != null && (
                                          <>
                                            {" "}
                                            · Accepted {line.accepted} · Rejected {line.rejected}
                                          </>
                                        )}
                                      </p>
                                    ))}
                                  </details>
                                ) : (
                                  r.count
                                )}
                              </td>
                              <td className="p-3">
                                {r.state === "Changed" && <span>{r.oldQuantity} → </span>}
                                {r.quantity}
                              </td>
                              <td className="p-3">
                                {r.amount?.toLocaleString("en-IN", { style: "currency", currency: "INR" })}
                              </td>
                              <td className="p-3">{r.amazonState}</td>
                              <td className="p-3">{r.state}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  <p className="text-xs">
                    Import saves to {storeName} only. Use Review PO in history to send a decision to Amazon.
                    Scanned or processed orders are locked against changes.
                  </p>
                </div>
              )}
            </fieldset>
          )}
          {!!settings?.history.length && (
            <details>
              <summary className="cursor-pointer">
                Sync history · Last run {new Date(settings.history[0].startedAt).toLocaleString("en-IN")}
              </summary>
              {settings.history.map((h) => (
                <p key={h.startedAt} className="mt-2 text-xs">
                  {new Date(h.startedAt).toLocaleString("en-IN")} · {h.triggeredBy} ·{" "}
                  {h.errorMessage ||
                    h.itemsCreated +
                      " imported · " +
                      h.itemsUpdated +
                      " updated · " +
                      (h.itemsProcessed - h.itemsCreated - h.itemsUpdated) +
                      " skipped"}
                </p>
              ))}
            </details>
          )}
        </div>
      )}
    </section>
  );
}
