"use client";

import { useState } from "react";
import { Check, CheckCircle2, CircleSlash, Split, Search, Send, Loader2, AlertCircle } from "lucide-react";
import api from "@/services/axios";
import type { RequestedPO } from "../types/requestedPo.types";

type Decision = { sequence?: string; accepted: number; reason: string };
export type Result = {
  status: string;
  transactionId?: string;
  amazonState?: string;
  reviewRequired?: boolean;
};
const control =
  "rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-white/20 dark:bg-slate-900";
const card =
  "min-w-0 rounded-2xl border border-[#E7E0D2] bg-white shadow-sm dark:border-white/10 dark:bg-[#0F1626]";
const modes = [
  { name: "Accept all", icon: CheckCircle2 },
  { name: "Partial accept", icon: Split },
  { name: "Reject all", icon: CircleSlash },
];
const reasons = [
  ["TemporarilyUnavailable", "Temporarily unavailable"],
  ["InvalidProductIdentifier", "Invalid product identifier"],
  ["ObsoleteProduct", "Obsolete product"],
];
const format = (n?: number | null) => (n != null && Number.isFinite(n) ? n.toLocaleString("en-IN") : "—");
const messages: Record<string, string> = {
  PROCESSING: "Submitted to Amazon. Processing is still in progress. Refresh status before packing.",
  SENDING: "Submission in progress. Check Vendor Central if this persists.",
  SUCCESS: "Amazon processed the transaction. Use the confirmed line quantities below.",
  FAILED: "Amazon declined the previous submission. Check Vendor Central before retrying.",
  UNKNOWN: "Amazon did not confirm receipt. Verify the PO in Vendor Central. Resubmission is blocked.",
};

export default function VendorDecision({
  po,
  status,
  onSending,
}: {
  po: RequestedPO;
  status: Result;
  onSending: (value: boolean) => void;
}) {
  const [search, setSearch] = useState("");
  const [issuesOnly, setIssuesOnly] = useState(false);
  const [decisions, setDecisions] = useState<Decision[]>([]);
  const [busy, setBusy] = useState(false);
  const [submission, setSubmission] = useState<{ source: Result; result: Result }>();
  const result = submission?.source === status ? submission.result : status;
  const setResult = (value: Result) => setSubmission({ source: status, result: value });
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [shipDate, setShip] = useState("");
  const [deliveryDate, setDelivery] = useState("");
  const [mode, setMode] = useState("");
  const editable =
    po.amazonState === "Pending acceptance" &&
    po.status === "Uploaded" &&
    !po.items.some((i) => i.scannedQuantity) &&
    !result?.reviewRequired &&
    (!result?.amazonState || result.amazonState === po.amazonState) &&
    (!result || ["NONE", "FAILED"].includes(result.status));
  const editing = editable && !!mode;
  const known = po.items.every((i) => i.acceptedQuantity != null && i.rejectedQuantity != null);
  const accepted = editing
    ? decisions.reduce((n, d) => n + d.accepted, 0)
    : known
      ? po.items.reduce((n, i) => n + (i.acceptedQuantity ?? 0), 0)
      : null;
  const rejected = editing
    ? po.totalQuantity - (accepted ?? 0)
    : known
      ? po.items.reduce((n, i) => n + (i.rejectedQuantity ?? 0), 0)
      : null;
  const lines = po.items.map((item, index) => {
    const d = editing ? decisions[index] : undefined;
    const pack = Number(item.rawData?.["Pack size"] || 1);
    const badQty =
      !!d &&
      (!Number.isSafeInteger(d.accepted) ||
        d.accepted < 0 ||
        d.accepted > item.quantity ||
        d.accepted % pack !== 0);
    const missing = !!d && !badQty && d.accepted < item.quantity && !d.reason;
    return { item, index, d, pack, badQty, missing };
  });
  const issues = lines.filter((l) => l.badQty || l.missing).length;
  const visible = lines.filter(
    ({ item, badQty, missing }) =>
      (!issuesOnly || badQty || missing) &&
      [item.sku, item.asin, item.productTitle, item.rawData?.["Vendor SKU"]].some((v) =>
        String(v ?? "")
          .toLowerCase()
          .includes(search.trim().toLowerCase()),
      ),
  );
  const warning = issues
    ? issues + " lines need a quantity or rejection reason."
    : mode === "Partial accept" && (!accepted || !rejected)
      ? "Enter both accepted and rejected units for partial acceptance."
      : mode !== "Reject all" && shipDate && deliveryDate && deliveryDate < shipDate
        ? "Delivery cannot be before shipping."
        : "";
  function choose(name: string) {
    setMode(name);
    setIssuesOnly(false);
    setSearch("");
    setConfirm(false);
    setError("");
    setDecisions(
      po.items.map((i) => ({
        sequence: i.sequence,
        accepted: name === "Reject all" ? 0 : i.quantity,
        reason: "",
      })),
    );
  }
  function edit(index: number, update: Partial<Decision>) {
    setDecisions((ds) => ds.map((d, i) => (i === index ? { ...d, ...update } : d)));
    setConfirm(false);
  }
  async function submit() {
    if (busy || !confirm || !editing || warning) return;
    onSending(true);
    setError("");
    setBusy(true);
    try {
      const { data } = await api.post<Result>("/amazon/connect/po/acknowledge", {
        poId: po.id,
        revision: po.amazonRevision,
        confirm: po.poNumber,
        decisions,
        shipDate: mode === "Reject all" ? "" : shipDate,
        deliveryDate: mode === "Reject all" ? "" : deliveryDate,
      });
      setResult(data);
      setMode("");
      setDecisions([]);
      setConfirm(false);
      setIssuesOnly(false);
      setSearch("");
    } catch (e) {
      setResult({ status: "UNKNOWN" });
      setIssuesOnly(false);
      setConfirm(false);
      setMode("");
      setDecisions([]);
      setError(
        (e as { response?: { data?: { message?: string } } }).response?.data?.message ||
          "Could not verify the result. Refresh status before retrying.",
      );
    } finally {
      setBusy(false);
      onSending(false);
    }
  }
  return (
    <fieldset disabled={busy} className="min-w-0 space-y-4">
      {error && submission?.source === status && (
        <p
          role="alert"
          className="rounded-xl bg-rose-50 p-4 text-rose-800 dark:bg-rose-950 dark:text-rose-200"
        >
          {error}
        </p>
      )}
      {messages[result.status] && (
        <div
          role="status"
          className="break-words rounded-xl border border-amber-400/30 bg-amber-50 p-4 text-amber-950 dark:bg-amber-400/10 dark:text-amber-100"
        >
          {messages[result.status]}{" "}
          {result.transactionId && (
            <span className="block mt-1 font-mono text-xs">Transaction {result.transactionId}</span>
          )}
        </div>
      )}
      {result.reviewRequired && (
        <p role="alert">Line details changed. Fetch this PO again from PO history to review the changes.</p>
      )}
      {editable && (
        <div className={card + " flex flex-wrap items-center justify-between gap-3 p-4"}>
          <h2 className="font-bold">Choose your response</h2>
          <div className="grid w-full grid-cols-3 gap-2 sm:w-auto">
            {modes.map(({ name, icon: Icon }) => (
              <button
                type="button"
                key={name}
                aria-pressed={name === mode}
                onClick={() => {
                  if (name !== mode) choose(name);
                }}
                className={
                  "inline-flex items-center justify-center gap-1.5 rounded-xl border px-1 py-2.5 text-xs font-semibold transition sm:px-4 " +
                  (mode === name
                    ? "border-amber-400 bg-[#F5C451] text-slate-950"
                    : "border-slate-200 hover:border-amber-400 dark:border-white/15 dark:hover:border-amber-400")
                }
              >
                <Icon
                  size={16}
                  className={
                    mode === name
                      ? ""
                      : name === "Reject all"
                        ? "text-rose-500"
                        : name === "Accept all"
                          ? "text-emerald-600"
                          : "text-amber-600"
                  }
                />
                {name}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_310px]">
        <section className={card + " overflow-hidden"}>
          <div className="flex flex-wrap items-center gap-3 p-4">
            <h2 className="mr-auto font-bold">
              Line items{" "}
              <span className="ml-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                {visible.length} of {po.items.length}
              </span>
            </h2>
            {editing && (
              <button
                type="button"
                aria-pressed={issuesOnly}
                onClick={() => {
                  setIssuesOnly(!issuesOnly);
                  setSearch("");
                }}
                className={control + (issuesOnly ? " ring-2 ring-amber-400" : "")}
              >
                Needs review ({issues})
              </button>
            )}
            <label className={control + " flex grow items-center gap-2 sm:max-w-64"}>
              <Search size={15} className="text-slate-500" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search SKU, ASIN or product"
                aria-label="Search line items"
                className="min-w-0 flex-1 bg-transparent py-0.5 outline-none"
              />
            </label>
          </div>
          <div className="max-h-[62vh] overflow-auto">
            <table className="w-full text-left text-xs tabular-nums">
              <thead className="sticky top-0 z-10 bg-[#FEF7E6] text-[#745520] dark:bg-[#201E19] dark:text-[#F5C451]">
                <tr>
                  {[
                    "Product / SKU",
                    "Unit cost",
                    "Ordered",
                    editing ? "Accept" : "Accepted",
                    editing ? "Reject" : "Rejected",
                    editing ? "Rejection reason" : "Packable",
                  ].map((h, i) => (
                    <th
                      key={h}
                      className={
                        "whitespace-nowrap px-3 py-3 " +
                        (i !== 0 && (i !== 5 || !editing) ? "text-right" : "")
                      }
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/10">
                {visible.map(({ item: i, index: idx, d, pack, badQty, missing }) => (
                  <tr
                    key={i.id}
                    className={
                      badQty || missing
                        ? "bg-rose-50/70 dark:bg-rose-950/20"
                        : "hover:bg-slate-50 dark:hover:bg-white/5"
                    }
                  >
                    <td className="min-w-44 max-w-72 break-words px-3 py-3">
                      <p className="font-semibold">{i.sku}</p>
                      {i.productTitle && (
                        <p
                          title={i.productTitle}
                          className="mt-1 line-clamp-2 text-slate-600 dark:text-slate-300"
                        >
                          {i.productTitle}
                        </p>
                      )}
                      <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                        {i.asin} {pack > 1 && " · Pack of " + pack}
                      </p>
                    </td>
                    <td className="whitespace-nowrap p-3 text-right">
                      ₹
                      {i.unitPrice?.toLocaleString("en-IN", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 4,
                      })}
                    </td>
                    <td className="p-3 text-right font-semibold">{format(i.quantity)}</td>
                    <td className="p-3 text-right font-semibold text-emerald-700 dark:text-emerald-400">
                      {d && mode === "Partial accept" ? (
                        <>
                          <input
                            type="number"
                            aria-label={"Accept " + i.sku}
                            aria-invalid={badQty}
                            className={
                              control +
                              " w-20 text-right text-slate-900 focus:ring-2 focus:ring-amber-400 dark:text-white " +
                              (badQty ? "ring-1 ring-rose-500" : "")
                            }
                            min={0}
                            max={i.quantity}
                            step={pack}
                            value={Number.isNaN(d.accepted) ? "" : d.accepted}
                            onChange={(e) => edit(idx, { accepted: e.target.valueAsNumber })}
                          />
                          {badQty && (
                            <p className="mt-1 text-[11px] text-rose-500">
                              0–{i.quantity}, step {pack}
                            </p>
                          )}
                        </>
                      ) : (
                        format(d ? d.accepted : i.acceptedQuantity)
                      )}
                    </td>
                    <td className="p-3 text-right font-semibold text-rose-600 dark:text-rose-400">
                      {format(d ? (badQty ? null : i.quantity - d.accepted) : i.rejectedQuantity)}
                    </td>
                    <td className={"p-3 " + (!editing ? "text-right" : "")}>
                      {!d ? (
                        format(i.packableQuantity)
                      ) : !badQty && d.accepted < i.quantity ? (
                        <select
                          aria-label={"Rejection reason " + i.sku}
                          aria-invalid={missing}
                          className={control + " w-40 " + (missing ? "ring-1 ring-rose-500" : "")}
                          value={d.reason}
                          onChange={(e) => edit(idx, { reason: e.target.value })}
                        >
                          <option value="">Choose reason</option>
                          {reasons.map(([value, label]) => (
                            <option key={value} value={value}>
                              {label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!visible.length && (
              <p className="p-8 text-center text-slate-500">No lines match the current filters.</p>
            )}
          </div>
        </section>
        <aside className={card + " space-y-4 p-5 xl:sticky xl:top-3"}>
          <h2 className="font-bold">{editing ? "Response summary" : "Order summary"}</h2>
          <dl className="space-y-3 tabular-nums">
            <div className="flex justify-between">
              <dt>Ordered units</dt>
              <dd className="font-bold">{format(po.totalQuantity)}</dd>
            </div>
            <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
              <dt>{editing ? "To accept" : "Accepted"}</dt>
              <dd className="font-bold">{format(accepted)}</dd>
            </div>
            <div className="flex justify-between text-rose-600 dark:text-rose-400">
              <dt>{editing ? "To reject" : "Rejected"}</dt>
              <dd className="font-bold">{format(rejected)}</dd>
            </div>
          </dl>
          {editing && (
            <>
              {mode !== "Reject all" && (
                <div className="space-y-3 border-t border-slate-200 pt-4 text-xs dark:border-white/10">
                  <label className="grid gap-1.5">
                    Ship date (IST)
                    <input
                      type="date"
                      className={control + " w-full"}
                      value={shipDate}
                      onChange={(e) => {
                        setShip(e.target.value);
                        setConfirm(false);
                      }}
                    />
                  </label>
                  <label className="grid gap-1.5">
                    Delivery date (IST)
                    <input
                      type="date"
                      min={shipDate}
                      className={control + " w-full"}
                      value={deliveryDate}
                      onChange={(e) => {
                        setDelivery(e.target.value);
                        setConfirm(false);
                      }}
                    />
                  </label>
                  <p className="text-slate-500 dark:text-slate-400">
                    Enter dates if required by your freight terms.
                  </p>
                </div>
              )}
              {warning ? (
                <p className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-900 dark:bg-amber-400/10 dark:text-amber-200">
                  <AlertCircle size={16} className="mt-0.5 shrink-0" />
                  {warning}
                </p>
              ) : (
                <label className="flex items-start gap-2 border-t border-slate-200 pt-4 text-xs leading-5 dark:border-white/10">
                  <input
                    type="checkbox"
                    checked={confirm}
                    onChange={(e) => setConfirm(e.target.checked)}
                    className="mt-1 accent-amber-500"
                  />
                  <span>
                    Confirm all {po.items.length} lines for PO #{po.poNumber}. Accept {format(accepted)} units
                    and reject {format(rejected)} on Amazon. Rejected lines cannot be accepted later here.
                  </span>
                </label>
              )}
              <button
                disabled={!!warning || !confirm || busy}
                onClick={submit}
                type="button"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#F5C451] py-3 font-bold text-slate-950 hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}{" "}
                {busy ? "Submitting…" : "Submit to Amazon"}
              </button>
            </>
          )}
          {!editing && (
            <p className="flex gap-2 border-t border-slate-200 pt-4 text-xs leading-5 text-slate-600 dark:border-white/10 dark:text-slate-300">
              <Check size={16} className="mt-0.5 shrink-0" />
              {editable
                ? "Choose a response to review quantities before sending your decision."
                : "Packable units are based on Amazon’s confirmed quantities."}
            </p>
          )}
        </aside>
      </div>
    </fieldset>
  );
}
