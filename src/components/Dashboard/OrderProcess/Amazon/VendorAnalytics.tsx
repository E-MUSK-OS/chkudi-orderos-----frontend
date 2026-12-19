"use client";

import { useEffect, useState } from "react";
import * as XLSX from "xlsx";
import { AlertCircle, Boxes, ChartSpline, Clock, Download, Eye, MousePointerClick, Percent, RefreshCw, Search, ShoppingCart } from "lucide-react";
import VendorReportTable, { type VendorColumn } from "./VendorReportTable";
import api from "@/services/axios";

const hour = { startTime: "Hour start (UTC)", endTime: "Hour end (UTC)" };
const reports = {
  forecast: {
    title: "Demand forecast",
    note: "Weekly demand in units for production and stock planning. P80 means an 80% chance that demand stays at or below that quantity.",
    columns: { startDate: "Week start", endDate: "Week end", mean: "Mean", p70: "P70", p80: "P80", p90: "P90", generated: "Generated" },
  },
  traffic: {
    title: "Traffic & conversion",
    note: "Conversion uses retail ordered units divided by glance views for the same ASIN and day. Missing sales or zero views leave conversion blank.",
    columns: { glanceViews: "Glance views", orderedUnits: "Ordered units", conversion: "Conversion (%)" },
  },
  ppm: {
    title: "Net PPM",
    note: "Amazon's net pure product margin on each ASIN.",
    columns: { ppm: "Amazon Net PPM (%)" },
  },
  hourlySales: {
    title: "Hourly sales",
    note: "Orders and cancellations. Net units can be negative.",
    columns: { ...hour, orderedUnits: "Ordered units", revenue: "Ordered revenue", currency: "Currency" },
  },
  hourlyInventory: {
    title: "Hourly inventory",
    note: "Only ASINs with availability changes appear. Missing hours do not mean zero stock.",
    columns: { ...hour, available: "Available units" },
  },
  hourlyTraffic: {
    title: "Hourly traffic",
    note: "Glance views can take up to about two hours to appear and may differ from daily totals.",
    columns: { ...hour, glanceViews: "Glance views" },
  },
};

type Kind = keyof typeof reports;
type Row = { asin: string } & Record<string, number | string | null>;
type Result = {
  min: string;
  max: string;
  day: string;
  syncedAt?: string;
  pending: boolean;
  message?: string;
  rows: Row[];
};
const control = "inline-flex h-10 min-w-0 items-center justify-center gap-2 rounded-xl border border-[#E7E0D2] bg-white px-3 text-xs font-semibold shadow-xs transition hover:border-amber-400 focus-visible:outline-amber-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/15 dark:bg-[#131622]";
const icons = { forecast: ChartSpline, traffic: MousePointerClick, ppm: Percent, hourlySales: ShoppingCart, hourlyInventory: Boxes, hourlyTraffic: Eye };

export default function VendorAnalytics({ accountId }: { accountId: string }) {
  const [kind, setKind] = useState<Kind>("forecast");
  const [day, setDay] = useState("");
  return (
    <section aria-label="Brand Analytics" className="min-w-0 space-y-4 text-sm text-slate-800 dark:text-slate-100">
      <div className="grid grid-cols-2 gap-2 @lg:grid-cols-3 @5xl:grid-cols-6">
        {(Object.keys(reports) as Kind[]).map(id => {
          const Icon = icons[id];
          return (
            <button key={id} type="button" aria-pressed={kind === id} onClick={() => setKind(id)}
              className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-3 text-left text-xs font-semibold transition @5xl:flex-col @5xl:items-start ${kind === id
                ? "border-[#E8B340] bg-[#FFF7DF] text-[#674507] ring-1 ring-[#E8B340] dark:bg-amber-400/10 dark:text-amber-200"
                : "border-[#E7E0D2] bg-white text-slate-600 hover:border-[#E8B340] dark:border-white/10 dark:bg-[#0F1626] dark:text-slate-300"}`}>
              <Icon className={`size-[18px] shrink-0 ${kind === id ? "text-amber-600 dark:text-amber-300" : "text-slate-400"}`} />
              {reports[id].title}
            </button>
          );
        })}
      </div>
      <Report key={kind + day} accountId={accountId} kind={kind} day={day} setDay={setDay} />
    </section>
  );
}

function Report({ accountId, kind, day, setDay }: {
  accountId: string; kind: Kind; day: string; setDay: (day: string) => void;
}) {
  const [data, setData] = useState<Result>();
  const [error, setError] = useState("");
  const [request, setRequest] = useState({ action: "read", busy: true, date: day });
  const [query, setQuery] = useState("");
  const daily = kind === "traffic" || kind === "ppm";
  const report = reports[kind];
  const columns = Object.entries({ sku: "SKU", asin: "ASIN", ...report.columns });
  const search = query.trim().toLowerCase();
  const rows = (data?.rows ?? []).filter(row =>
    row.asin.toLowerCase().includes(search) || String(row.sku ?? "").toLowerCase().includes(search)
  );
  const displayColumns: VendorColumn<Row>[] = columns
    .filter(([field]) => field !== "endDate" && field !== "endTime")
    .map(([field, name]) => ({
      field,
      label: field === "startDate" ? "Forecast week" : field === "startTime" ? "Hour (UTC)" : name.replace(" (%)", ""),
      text: ["sku", "asin", "startDate", "startTime", "generated", "currency"].includes(field),
      render: row => formatCell(field, row),
    }));


  useEffect(() => {
    if (!request.busy) return;
    const controller = new AbortController();
    let timer: number;
    async function load(action: string, date?: string) {
      try {
        const response = await api.post<Result>("/amazon/connect/vendor-analytics",
          { accountId, kind, day: date, action }, { signal: controller.signal });
        if (controller.signal.aborted) return;
        const result = response.data;
        setData(result);
        if (result.pending) {
          timer = window.setTimeout(() => load("poll", result.day), 11000);
          return;
        }
      } catch {
        if (controller.signal.aborted) return;
        setError("Could not load analytics. Check your Vendor connection and retry.");
      }
      setRequest({ action: "read", busy: false, date: day });
    }
    void load(request.action, daily ? request.date || undefined : undefined);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [accountId, daily, day, kind, request]);

  function download() {
    const book = XLSX.utils.book_new();
    const sheet = XLSX.utils.aoa_to_sheet([
      columns.map(([, name]) => name),
      ...rows.map(row => columns.map(([field]) => row[field])),
    ]);
    XLSX.utils.book_append_sheet(book, sheet, report.title);
    XLSX.writeFile(book, kind + "-" + accountId + (daily ? "-" + data?.day : "") + ".xlsx");
  }

  const Icon = icons[kind];
  const hourly = kind.startsWith("hourly");
  const synced = data?.syncedAt;
  const message = error || data?.message;
  const hasData = Boolean(data?.rows.length);
  const busy = request.busy;
  const sync = () => {
    setError("");
    setRequest({ action: data ? "sync" : "read", busy: true, date: data?.day ?? day });
  };

  return (
    <div className="min-w-0 overflow-hidden rounded-2xl border border-[#E7E0D2] bg-white shadow-xs dark:border-white/10 dark:bg-[#0F1626]">
      <div className="flex flex-col gap-4 p-4 @3xl:flex-row @3xl:items-start @3xl:justify-between sm:p-5">
        <div className="max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-bold tracking-tight sm:text-lg">{report.title}</h2>
            <span className="rounded-md bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-600 dark:bg-white/10 dark:text-slate-300">
              {daily ? "Daily · PST" : hourly ? "24 hours · UTC" : "Weekly · Units"}
            </span>
          </div>
          <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">
            {report.note} {hourly && "Requires real-time access."}
          </p>
          {synced && <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <Clock className="size-3.5" /> Last synced {new Date(synced).toLocaleString("en-IN")}
          </p>}
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          {daily && data && <input aria-label="Report date (PST)" type="date" className={control + " flex-1 dark:[color-scheme:dark]"}
            min={data.min} max={data.max} value={data.day}
            onChange={e => { if (e.target.value && e.target.validity.valid) setDay(e.target.value); }} />}
          <button type="button" disabled={busy} onClick={sync}
            className="inline-flex h-10 flex-auto cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#F5C451] px-4 text-xs font-bold whitespace-nowrap text-slate-950 transition hover:bg-[#edb538] disabled:cursor-wait disabled:opacity-70">
            <RefreshCw className={`size-4 ${busy ? "animate-spin" : ""}`} />
            {busy ? data ? "Syncing…" : "Loading…" : data ? "Sync report" : "Retry"}
          </button>
        </div>
      </div>
      {message && <p role="alert" className="mx-4 mb-4 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
        <AlertCircle className="mt-0.5 size-4 shrink-0" />{message}
      </p>}
      {hasData && (
        <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 px-4 py-3 sm:px-5 dark:border-white/10">
          <label className="relative w-full @lg:w-60">
            <Search className="absolute top-3 left-3 size-4 text-slate-400" />
            <input className={control + " w-full pl-9 font-normal"} type="search" aria-label="Search SKU or ASIN" placeholder="Search SKU or ASIN"
              value={query} onChange={e => setQuery(e.target.value)} />
          </label>
          <span className="text-xs text-slate-500 dark:text-slate-400">{rows.length.toLocaleString("en-IN")} rows</span>
          <button type="button" className={control + " ml-auto cursor-pointer"} disabled={!rows.length} onClick={download}>
            <Download className="size-4" />Export Excel
          </button>
        </div>
      )}
      {rows.length ? (
        <VendorReportTable key={query} title={report.title} columns={displayColumns} rows={rows} initialSize={25} />
      ) : !message && (
        <div role="status" className="flex flex-col items-center gap-2 border-t border-slate-100 px-5 py-12 text-center dark:border-white/10">
          <div className="mb-1 grid size-12 place-items-center rounded-2xl bg-[#FFF6DE] text-amber-700 dark:bg-amber-400/10 dark:text-amber-300">
            <Icon className="size-6" />
          </div>
          <h3 className="font-semibold">{busy ? data ? "Syncing with Amazon…" : "Loading report…" : query ? "No matching products" : synced ? "No activity for this period" : "No report synced yet"}</h3>
          <p className="max-w-sm text-xs leading-5 text-slate-500 dark:text-slate-400">
            {busy ? "You can switch reports while Amazon processes your request." : query ? "Try another SKU or ASIN, or clear the search." : synced ? "Amazon returned no rows for this report." : "Use Sync report to load data for the selected Vendor account."}
          </p>
        </div>
      )}
    </div>
  );
}

const quantity = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 4 });
const dayFormat = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
const hourFormat = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });

function formatCell(field: string, row: Row) {
  const value = row[field];
  if (field === "sku") return value
    ? <div className="max-w-48 font-mono [overflow-wrap:anywhere]">{value}</div>
    : <span className="text-xs font-normal text-slate-500 dark:text-slate-400">Unmapped</span>;
  if (value == null) return "—";
  if (field === "asin") return <span className="font-mono tracking-wide">{value}</span>;
  if (typeof value === "number") {
    const formatted = quantity.format(value);
    if (field === "ppm" || field === "conversion") {
      return <span className={`inline-block rounded-md px-2 py-1 font-semibold ${value < 0
        ? "bg-rose-50 text-rose-700 dark:bg-rose-400/10 dark:text-rose-300"
        : "bg-teal-50 text-teal-800 dark:bg-teal-400/10 dark:text-teal-300"}`}>{formatted}%</span>;
    }
    if (field === "p80") return <span className="rounded-md bg-amber-100/70 px-2 py-1 font-bold text-amber-900 dark:bg-amber-400/15 dark:text-amber-200">{formatted}</span>;
    return value < 0 ? <span className="text-rose-600 dark:text-rose-300">{formatted}</span> : formatted;
  }
  if (field === "startDate" && row.endDate) {
    return <span className="inline-block whitespace-nowrap">{dayFormat.formatRange(new Date(value), new Date(row.endDate))}</span>;
  }
  if (field === "startTime" && row.endTime) {
    const start = new Date(value), end = new Date(row.endTime);
    return <div className="whitespace-nowrap">{dayFormat.format(start)}
      <div className="text-xs text-slate-500 dark:text-slate-400">{hourFormat.format(start)} – {hourFormat.format(end)} UTC</div>
    </div>;
  }
  if (field === "generated") return <span className="whitespace-nowrap text-slate-500 dark:text-slate-400">{dayFormat.format(new Date(value))}</span>;
  return value;
}
