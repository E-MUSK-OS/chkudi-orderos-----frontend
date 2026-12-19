"use client";

import { useEffect, useState, type FormEvent } from "react";
import api from "@/services/axios";
import VendorReportTable from "./VendorReportTable";
import { endpoint, message, type VendorScope } from "./vendorOperationsApi";

type Order = {
  poNumber: string; revision: string; vendor: string; destination: string; billing: string; state: string;
  items: { sequence: string; sku: string; asin: string; ordered: number; limit: number; cost: number; gst: string; hsn: string }[];
};
type Review = { review: string; lines: number; units: number; payload: unknown; draft: Record<string, string | number | object> };
const input = "min-w-0 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-normal dark:border-white/15 dark:bg-[#131622] dark:[color-scheme:dark]";
const grid = "grid gap-3 @lg:grid-cols-2 @3xl:grid-cols-3";
const primary = "rounded-xl bg-[#F5C451] px-4 py-2.5 text-sm font-bold text-slate-950 disabled:opacity-50";
const secondary = "rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold dark:border-white/15";

function Field({ name, label, optional, ...props }: { name: string; label: string; optional?: boolean } & React.InputHTMLAttributes<HTMLInputElement>) {
  return <label className="grid min-w-0 gap-1 text-xs font-medium">{label}
    <input name={name} className={input} required={!optional} {...props} />
  </label>;
}

function Address({ prefix, title, tax }: { prefix: string; title: string; tax: boolean }) {
  return (
    <fieldset className="space-y-2">
      <legend className="font-semibold">{title}</legend>
      <div className={grid}>
        <Field name={prefix + ".name"} label="Registered name" />
        <Field name={prefix + ".street"} label="Street address" />
        <Field name={prefix + ".city"} label="City" />
        <Field name={prefix + ".state"} label="State ISO code" pattern="[A-Z]{2}" placeholder="GJ" />
        <Field name={prefix + ".pin"} label="PIN code" pattern="[0-9]{6}" />
        {tax && <Field name={prefix + ".gstin"} label="GSTIN" pattern="[A-Z0-9]{15}" />}
      </div>
    </fieldset>
  );
}

export default function VendorDocumentForm({ scope, po, back, done }: {
  scope: VendorScope; po: string; back: () => void; done: (status: string) => void;
}) {
  const [order, setOrder] = useState<Order>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [billing, setBilling] = useState(false);
  const [remit, setRemit] = useState(false);
  const [review, setReview] = useState<Review>();
  const [confirm, setConfirm] = useState("");
  const [collect, setCollect] = useState(false);
  const [query, setQuery] = useState("");
  const { kind, accountId } = scope;
  const invoice = kind === "invoice";
  const title = invoice ? "invoice" : "ASN";

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    api.post<Order>(endpoint, { action: "load", accountId, kind, poNumber: po }, { signal })
      .then(({ data }) => { if (!signal.aborted) setOrder(data); })
      .catch(err => { if (!signal.aborted) setError(message(err)); });
    return () => controller.abort();
  }, [po, accountId, kind]);

  async function preview(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!order || busy) return;
    const fields = new FormData(e.currentTarget);
    const values = Object.fromEntries(fields);
    const addresses: Record<string, Record<string, FormDataEntryValue>> = {};
    for (const [key, value] of fields) {
      if (!key.includes(".")) continue;
      const [prefix, field] = key.split(".");
      if (["origin", "destination", "billing", "remit"].includes(prefix)) {
        (addresses[prefix] ??= {})[field] = value;
      }
      delete values[key];
    }
    const items = order.items.map((item, i) => ({
      sequence: item.sequence, amount: Number(fields.get("qty." + i)),
      gst: fields.get("gst." + i), hsn: fields.get("hsn." + i),
    }));
    const draft = { ...values, ...scope, poNumber: order.poNumber, revision: order.revision, items, addresses };
    setError("");
    setBusy(true);
    setConfirm("");
    try {
      const { data } = await api.post(endpoint, { ...draft, action: "preview" });
      setReview({ ...data, draft });
    } catch (err) { setError(message(err)); }
    finally { setBusy(false); }
  }

  async function submit() {
    if (!review || busy || confirm !== review.draft.number) return;
    setError("");
    setBusy(true);
    try {
      const { data } = await api.post(endpoint, { ...review.draft, action: "submit", confirm, review: review.review });
      done(data.status);
    } catch (err) { setError(message(err)); setConfirm(""); }
    finally { setBusy(false); }
  }

  const ready = order && ["Accepted", "Partially accepted"].includes(order.state);
  const matches = (item: Order["items"][number]) =>
    [item.sku, item.asin, item.sequence].some(v => v.toLowerCase().includes(query.trim().toLowerCase()));
  const search = order && <div className="flex flex-wrap items-center gap-2">
    <input type="search" aria-label="Find PO line" placeholder="SKU, ASIN or line number"
      className={input + " max-w-xs"} value={query} onChange={e => setQuery(e.target.value)}
      onKeyDown={e => { if (e.key === "Enter") e.preventDefault(); }} />
    <span className="text-xs">{order.items.filter(matches).length} of {order.items.length} lines</span>
  </div>;
  return (
    <div className="space-y-4 rounded-2xl border border-[#E7E0D2] bg-white p-4 dark:border-white/10 dark:bg-[#0F1626]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold">New {title} · PO {po}</h2>
        <button type="button" className={secondary} disabled={busy} onClick={back}>Back to orders</button>
      </div>
      {!order && !error && <p>Checking PO and accepted quantities with Amazon…</p>}
      {order && <p className="text-xs">Vendor {order.vendor} · Ship to {order.destination} · {order.state}</p>}
      {order && !ready && <>
        <p>Choose an open PO with accepted quantities. Check its acknowledgement in Vendor Central.</p>
        {search}
        <VendorReportTable key={query} title="PO lines" rows={order.items.filter(matches)} columns={[
          { field: "sku", label: "SKU" }, { field: "asin", label: "ASIN", text: true },
          { field: "sequence", label: "Line" }, { field: "ordered", label: "Ordered units" },
          { field: "cost", label: "Unit cost (INR)" },
        ]} />
      </>}
      {ready && (
        <form onSubmit={preview} hidden={!!review}>
          <fieldset disabled={busy || !!review} className="min-w-0 space-y-5">
            <p className="text-xs leading-5 text-slate-500 dark:text-slate-400">
              {invoice ? "Use an issued INR invoice for one PO with GST and no extra charges or cess. Enter the full GST rate per line."
                : "For road shipments with loose cartons and no pallets. Use the actual departure date and time."}
              {" "}Check earlier submissions in Vendor Central before entering quantities.
            </p>
            <div className={grid}>
              <Field name="number" label={invoice ? "Invoice number" : "Shipment ID"} maxLength={50} />
              <Field name="date" label={invoice ? "Invoice date and time (IST)" : "Departed (IST)"} type="datetime-local" />
              <Field name="originId" label="Ship-from party ID" defaultValue={order.vendor} />
              {invoice ? <>
                <Field name="irn" label="Invoice reference number (IRN)" pattern="[0-9a-fA-F]{64}" />
                <Field name="total" label="Issued total including tax (INR)" type="number" min="0.01" step="0.01" />
                <label className="grid gap-1 text-xs font-medium">Tax components
                  <select className={input} name="taxMode" required defaultValue="">
                    <option value="">Select components</option><option value="IGST">IGST</option>
                    <option value="SGST">CGST + SGST</option><option value="UTGST">CGST + UTGST</option>
                  </select>
                </label>
              </> : <>
                <Field name="bol" label="Bill of lading number" />
                <Field name="tracking" label="Carrier tracking reference" />
                <Field name="scac" label="Carrier SCAC (optional)" optional pattern="[A-Z]{2,4}" />
                <Field name="cartons" label="Carton count" type="number" min={1} />
                <label className="grid gap-1 text-xs font-medium">Shipment type
                  <select className={input} name="mode" required defaultValue="">
                    <option value="">Select type</option><option value="SmallParcel">Small parcel</option>
                    <option value="LessThanTruckLoad">Less than truckload</option><option value="TruckLoad">Truckload</option>
                  </select>
                </label>
                <label className="grid gap-1 text-xs font-medium">Freight terms
                  <select className={input} name="freight" required defaultValue="" onChange={e => setCollect(e.target.value === "Collect")}>
                    <option value="">Select freight terms</option><option value="Prepaid">Prepaid</option><option value="Collect">Collect / WePay</option>
                  </select>
                </label>
                {collect && <Field name="arn" label="Amazon reference number" />}
              </>}
            </div>
            <Address prefix="origin" title="Ship from" tax={invoice} />
            {invoice && <>
              <label className="flex items-center gap-2"><input type="checkbox" checked={remit} onChange={e => setRemit(e.target.checked)} />
                Use a separate remit-to address for {order.vendor}</label>
              {remit && <Address prefix="remit" title="Remit to" tax />}
              <Address prefix="destination" title={"Ship to · " + order.destination} tax={!billing} />
              <label className="flex items-center gap-2"><input type="checkbox" checked={billing} onChange={e => setBilling(e.target.checked)} />
                Use a separate billing address for {order.billing}</label>
              {billing && <Address prefix="billing" title="Bill to" tax />}
            </>}
            <div className="space-y-2">
              <h3 className="font-semibold">PO lines · enter units, leave unused lines at zero</h3>
              {search}
              <p className="text-xs">Search keeps quantities entered on other lines. Review all selected lines before sending.</p>
              <div className="max-h-[52vh] space-y-2 overflow-auto">
              {order.items.map((item, i) => (
                <div key={item.sequence} className={matches(item) ? "grid grid-cols-2 items-center gap-3 rounded-xl bg-slate-50 p-3 @2xl:grid-cols-5 dark:bg-white/5" : "hidden"}>
                  <div className="col-span-2 text-xs [overflow-wrap:anywhere]">
                    <strong>{item.sku} · {item.asin}</strong>
                    <p>Line {item.sequence} · {item.limit} accepted · ₹{item.cost} per unit</p>
                  </div>
                  <Field name={"qty." + i} label="Units" type="number" min={0} max={item.limit} defaultValue={0} />
                  {invoice && <>
                    <Field name={"hsn." + i} label="HSN" optional defaultValue={item.hsn} />
                    <Field name={"gst." + i} label="GST %" optional defaultValue={item.gst} />
                  </>}
                </div>
              ))}
              </div>
            </div>
            <button disabled={busy} className={primary}>{busy ? "Checking…" : "Review " + title}</button>
          </fieldset>
        </form>
      )}
      {review && <div className="space-y-3">
        <h3 className="font-semibold">Review {title} {String(review.draft.number)}</h3>
        <p>{review.lines} lines · {review.units} units · {invoice
          ? "INR " + review.draft.total : review.draft.cartons + " cartons · " + review.draft.tracking}</p>
        <details open>
          <summary className="cursor-pointer py-2 text-xs font-semibold">Exact document for Amazon</summary>
          <pre className="max-h-96 overflow-auto rounded-xl bg-slate-50 p-3 text-xs dark:bg-black/20">{JSON.stringify(review.payload, null, 2)}</pre>
        </details>
        <label className="grid max-w-md gap-2 text-xs">Type {String(review.draft.number)} to confirm this live submission
          <input className={input} value={confirm} onChange={e => setConfirm(e.target.value)} autoComplete="off" />
        </label>
        <div className="flex flex-wrap gap-2">
          <button className={secondary} disabled={busy} onClick={() => { setReview(undefined); setError(""); }}>Edit</button>
          <button className={primary} disabled={busy || confirm !== review.draft.number} onClick={submit}>
            {busy ? "Sending…" : "Send " + title + " to Amazon"}
          </button>
        </div>
      </div>}
      {error && <p role="alert" className="text-sm text-rose-600 dark:text-rose-300">{error}</p>}
    </div>
  );
}
