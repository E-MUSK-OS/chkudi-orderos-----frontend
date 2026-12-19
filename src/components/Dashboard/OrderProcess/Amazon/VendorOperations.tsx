"use client";

import { useEffect, useState } from "react";
import { RefreshCw, Plus, ArrowLeft } from "lucide-react";
import api from "@/services/axios";
import VendorReportTable, { type VendorColumn } from "./VendorReportTable";
import VendorDocumentForm from "./VendorDocumentForm";

import { endpoint, message, type VendorScope } from "./vendorOperationsApi";
type Row = Record<string, string | number | null>;
type Page = { rows: Row[]; nextToken?: string };
const views = {
  shipments: { title: "Shipments", columns: {
    number: "Shipment ID", status: "Amazon status", purchaseOrders: "PO", tracking: "Tracking",
    carrier: "Carrier", shipped: "Shipped", eta: "ETA", delivered: "Delivered", reference: "Amazon reference", bol: "BOL", updated: "Updated",
  } },
  invoices: { title: "Invoices", columns: {
    number: "Invoice", status: "Amazon status", amount: "Amount", settlement: "Settlement", issued: "Issued", due: "Due", type: "Type", updated: "Updated",
  } },
  payments: { title: "Payments", columns: {
    number: "Payment", status: "Payment status", date: "Paid on", amount: "Amount", method: "Method", lines: "Invoice lines",
  } },
  lines: { title: "Payment details", columns: {
    number: "Invoice", issued: "Issued", total: "Total", withheld: "Withheld", paid: "Net paid", type: "Type",
  } },
  orders: { title: "Purchase orders", columns: {
    number: "PO number", status: "PO state", date: "Created", vendor: "Vendor", destination: "Ship to",
  } },
  history: { title: "Submissions", columns: {
    number: "Document", po: "PO", status: "Processing status", submitted: "Sent", transaction: "Transaction ID",
  } },
};
type View = keyof typeof views;
const control = "inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold hover:border-amber-400 disabled:opacity-50 dark:border-white/15 dark:bg-[#131622] dark:[color-scheme:dark]";
const link = "cursor-pointer font-semibold text-amber-800 underline underline-offset-4 dark:text-amber-300";
const day = (offset = 0) => new Date(Date.now() + 19800000 - offset * 86400000).toISOString().slice(0, 10);
export default function VendorOperations(scope: VendorScope) {
  const asn = scope.kind === "asn";
  const [view, setView] = useState<View>(asn ? "shipments" : "invoices");
  const [paymentId, setPaymentId] = useState("");
  const [po, setPo] = useState("");
  const [notice, setNotice] = useState("");
  const [range, setRange] = useState(() => ({ from: day(6), to: day() }));
  const options: View[] = asn ? ["shipments", "history"] : ["invoices", "payments", "history"];
  function navigate(next: View) {
    setPo("");
    setNotice("");
    setView(next);
  }

  return (
    <section className="min-w-0 space-y-4 text-sm text-slate-800 dark:text-slate-100">
      <div className="flex flex-wrap items-center gap-2">
        {options.map(id => (
          <button key={id} type="button" onClick={() => navigate(id)} aria-pressed={view === id}
            className={control + " aria-pressed:border-amber-500 aria-pressed:text-amber-700 dark:aria-pressed:text-amber-300"}>
            {views[id].title}
          </button>
        ))}
        <button type="button" onClick={() => navigate("orders")}
          className="ml-auto inline-flex items-center gap-2 rounded-xl bg-[#F5C451] px-4 py-2.5 text-xs font-bold text-slate-950">
          <Plus className="size-4" />New {asn ? "ASN" : "invoice"}
        </button>
      </div>
      {notice && <p role="status" className="rounded-xl bg-amber-100/60 p-3 text-xs dark:bg-amber-500/10">{notice}</p>}
      {po ? (
        <VendorDocumentForm scope={scope} po={po} back={() => setPo("")} done={status => {
          navigate("history");
          setNotice(status === "PROCESSING" ? "Sent to Amazon. Check processing status below."
            : "Outcome unknown. Verify in Vendor Central before resubmitting.");
        }} />
      ) : (
        <Activity key={JSON.stringify([view, range, paymentId])} scope={scope} view={view} paymentId={paymentId}
          range={range} apply={setRange} selectPo={setPo} payments={() => navigate("payments")}
          openPayment={id => { setPaymentId(id); navigate("lines"); }} />
      )}
    </section>
  );
}

function Activity({ scope, view, paymentId, range, apply, selectPo, openPayment, payments }: {
  scope: VendorScope; view: View; paymentId: string;
  range: { from: string; to: string }; apply: (range: { from: string; to: string }) => void;
  selectPo: (po: string) => void; openPayment: (id: string) => void; payments: () => void;
}) {
  const [page, setPage] = useState<Page>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const [search, setSearch] = useState("");
  const [request, setRequest] = useState<{ nextToken?: string }>({});
  const { accountId, kind } = scope;
  const { from, to } = range;
  const current = views[view];

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    api.post<Page>(endpoint, {
      accountId, kind, view, paymentId, from, to, action: view === "history" || view === "orders" ? view : "list",
      nextToken: request.nextToken,
    }, { signal }).then(({ data }) => {
      if (!signal.aborted) setPage(prev => request.nextToken && prev
        ? { ...data, rows: [...prev.rows, ...data.rows] } : data);
    }).catch(err => { if (!signal.aborted) setError(message(err)); })
      .finally(() => { if (!signal.aborted) setBusy(false); });
    return () => controller.abort();
  }, [accountId, kind, view, paymentId, from, to, request]);

  function refresh(nextToken?: string) {
    setBusy(true);
    setError("");
    if (!nextToken) setPage(undefined);
    setRequest({ nextToken });
  }

  async function check(id: Row[string]) {
    setBusy(true);
    setError("");
    try {
      const { data } = await api.post<{ status: string }>(endpoint, { ...scope, id, action: "status" });
      setPage(prev => prev && ({ ...prev, rows: prev.rows.map(r => r.id === id ? { ...r, status: data.status } : r) }));
    } catch (err) { setError(message(err)); }
    finally { setBusy(false); }
  }

  const columns: VendorColumn<Row>[] = Object.entries(current.columns).map(([field, label]) => ({
    field, label, text: true,
    render: row => {
      const value = row[field];
      if (field === "number" && view === "orders") return <button className={link} onClick={() => selectPo(String(value))}>{value}</button>;
      if (field === "number" && view === "payments") return <button className={link} onClick={() => openPayment(String(row.paymentId))}>{value}</button>;
      if (field === "status") return (
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold dark:bg-white/10">{value || "Unavailable"}</span>
          {view === "history" && value === "PROCESSING" && <button className={link} disabled={busy} onClick={() => check(row.id)}>Check status</button>}
        </div>
      );
      if (typeof value === "string" && /^\d{4}-\d\d-\d\dT/.test(value) && Number.isFinite(Date.parse(value)))
        return new Date(value).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });
      return <div className="min-w-20 max-w-56 [overflow-wrap:anywhere]">{value ?? "—"}</div>;
    },
  }));
  const rows = (page?.rows ?? []).filter(row => columns.some(c =>
    String(row[c.field] ?? "").toLowerCase().includes(search.trim().toLowerCase())));
  return (
    <div className="overflow-hidden rounded-2xl border border-[#E7E0D2] bg-white dark:border-white/10 dark:bg-[#0F1626]">
      <div className="space-y-3 p-4">
        <h2 className="text-lg font-bold">{current.title}</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {view === "history" ? "Latest 100 OrderOS submissions. Success confirms processing only. Check Amazon status separately."
            : view === "orders" ? "Select a PO to load its accepted items. Search by PO number below for older orders."
            : view === "payments" ? "Select a payment to see invoice amounts and deductions."
            : view === "lines" ? "Invoice lines reported by Amazon for this payment."
            : view === "shipments" ? "Shipment creation dates in IST. Tracking and delivery dates appear when Amazon provides them."
            : "Invoice issue dates in IST. Amazon reports invoice status and settlement separately from processing."}
        </p>
        <form className="flex flex-wrap items-end gap-2" onSubmit={e => {
          e.preventDefault();
          const fields = new FormData(e.currentTarget);
          const next = { from: String(fields.get("from")), to: String(fields.get("to")) };
          if (fields.has("from") && (next.from !== from || next.to !== to)) apply(next);
          else refresh();
        }}>
          {view === "lines" && <button type="button" className={control} onClick={payments}><ArrowLeft className="size-4" />Payments</button>}
          {view !== "history" && view !== "lines" && (["from", "to"] as const).map(field => (
            <label key={field} className="grid gap-1 text-xs capitalize">{field}
              <input type="date" className={control} required name={field} defaultValue={range[field]} max={day()} />
            </label>
          ))}
          <button disabled={busy} className={control}><RefreshCw className={busy ? "size-4 animate-spin" : "size-4"} />Refresh</button>
          <input className={control + " ml-auto max-w-full"} type="search" aria-label="Search loaded rows" placeholder="Search loaded rows" value={search} onChange={e => setSearch(e.target.value)} />
        </form>
        {view === "orders" && <form className="flex flex-wrap gap-2" onSubmit={e => {
          e.preventDefault();
          selectPo(String(new FormData(e.currentTarget).get("po")).trim());
        }}>
          <input className={control} name="po" placeholder="Exact PO number" aria-label="Exact PO number" required />
          <button className={control}>Load PO</button>
        </form>}
        {error && <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">{error}</p>}
      </div>
      {busy && !page && <p className="p-5 text-center text-sm" role="status">Loading {current.title.toLowerCase()}…</p>}
      {page && <VendorReportTable key={search} title={current.title} columns={columns} rows={rows}
        empty={!page.rows.length ? page.nextToken ? "Load the next page to continue." : "No records found." : undefined} />}
      {page?.nextToken && <button className={control + " m-4"} disabled={busy} onClick={() => refresh(page.nextToken)}>Load more from Amazon</button>}
    </div>
  );
}
