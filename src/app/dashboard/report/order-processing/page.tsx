"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { ChevronDown, Download, PackageCheck, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import DateRangePicker from "@/components/ui/DateRangePicker";
import Pagination from "@/components/ui/Pagination";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import { api } from "@/services/api";
import { showDeleteConfirmation } from "@/utils/deleteConfirmation";
import { measure, scanGap, type Run } from "./timing";

type Row = ReturnType<typeof measure>;
const stamp = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: true,
});
const time = (value?: string | null) => (value ? stamp.format(new Date(value)) : "—");
function duration(ms: number | null) {
  if (ms == null) return "—";
  const s = Math.floor(ms / 1000);
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}
const panel =
  "rounded-2xl border border-[#E7E0D2] bg-white shadow-sm dark:border-white/10 dark:bg-[#0F1626]";
const control =
  "rounded-xl border border-[#E7E0D2] px-3 py-2 text-sm dark:border-white/15 bg-white dark:bg-[#0F1626]";
const button =
  control +
  " inline-flex items-center justify-center gap-2 font-semibold cursor-pointer hover:border-amber-400 disabled:opacity-50";
const header = "bg-[#FEFAEE] text-[#6A4D1D] dark:bg-[#1A160E] dark:text-[#E8C16D] text-xs";

function Details({ row }: { row: Row }) {
  const milestones = [
    ["First file", time(row.startedAt)],
    ["Batch processed", time(row.processedAt)],
    ["1st print (Packing start)", time(row.firstPrintedAt)],
    ["Packing confirmed", time(row.packedAt)],
    ["Confirmed by", row.packer || "—"],
    ["First scan", time(row.first)],
    ["Latest scan", time(row.last)],
    ["Other time", duration(row.other)],
    ["Overlap", duration(row.overlap)],
    [
      "Avg / scan interval",
      duration(
        row.count > 1 && row.first && row.last
          ? (Date.parse(row.last) - Date.parse(row.first)) / (row.count - 1)
          : null,
      ),
    ],
  ];
  return (
    <div className="space-y-3 p-4 bg-slate-50 dark:bg-black/20 text-xs whitespace-normal">
      <dl className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        {milestones.map(([label, value]) => (
          <div key={label}>
            <dt className="text-slate-500 dark:text-slate-400">{label}</dt>
            <dd className="mt-1 font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      {row.status === "Completed" && !row.packedAt && (
        <p>Packing was not confirmed. Its duration is unknown.</p>
      )}
      {row.late && (
        <p>Packing was confirmed after the last scan. The packing timer is capped at the last scan.</p>
      )}
      <div className={panel + " max-h-80 overflow-auto"}>
        <table className="w-full text-left whitespace-nowrap">
          <thead className={header + " sticky top-0"}>
            <tr>
              {["Order ID", "AWB", "Scanned by", "Scan time (IST)", "Since previous scan"].map((h) => (
                <th key={h} className="p-3">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-white/10">
            {row.parcels.map((p, i) => (
              <tr key={p.awb}>
                <td className="p-3">{p.orderId}</td>
                <td className="p-3 font-semibold">{p.awb}</td>
                <td className="p-3">{p.scanner || "—"}</td>
                <td className="p-3">{p.scannedAt ? time(p.scannedAt) : "Pending"}</td>
                <td className="p-3">{duration(scanGap(row.parcels, i))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

async function download(rows: Row[]) {
  const x = await import("xlsx");
  const book = x.utils.book_new();
  const batches = rows.map((r) => ({
    Batch: r.batchNumber,
    Operator: r.operator,
    Status: r.status,
    "First file (IST)": time(r.startedAt),
    "Processed (IST)": time(r.processedAt),
    "1st print (IST)": time(r.firstPrintedAt),
    "Packing confirmed (IST)": time(r.packedAt),
    "Confirmed by": r.packer || "",
    "First scan (IST)": time(r.first),
    "Latest scan (IST)": time(r.last),
    AWBs: r.parcels.length,
    Scanned: r.count,
    Pending: r.pending,
    "Packing time": duration(r.packing),
    "Scan time": duration(r.scanning),
    "Other time": duration(r.other),
    Overlap: duration(r.overlap),
    "Total time": duration(r.total),
    "Late packing confirmation": r.late ? "Yes" : "No",
  }));
  const scans = rows.flatMap((r) =>
    r.parcels.map((p, i) => ({
      Batch: r.batchNumber,
      "Order ID": p.orderId,
      AWB: p.awb,
      "Scanned by": p.scanner || "",
      "Scan time (IST)": p.scannedAt ? time(p.scannedAt) : "Pending",
      "Since previous scan": duration(scanGap(r.parcels, i)),
    })),
  );
  x.utils.book_append_sheet(book, x.utils.json_to_sheet(batches), "Amazon batches");
  x.utils.book_append_sheet(book, x.utils.json_to_sheet(scans), "AWB scans");
  x.writeFile(book, "Amazon-order-processing.xlsx");
}

export default function OrderProcessingReport() {
  const [fromDate, setFromDate] = useState<Date | undefined>(() => new Date(Date.now() - 6 * 86400000));
  const [toDate, setToDate] = useState<Date | undefined>(() => new Date());
  const from = fromDate ? format(fromDate, "yyyy-MM-dd") : "";
  const to = toDate ? format(toDate, "yyyy-MM-dd") : "";
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [staff, setStaff] = useState("");
  const [open, setOpen] = useState("");
  const [deletingId, setDeletingId] = useState("");
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(10);
  const [clock, setClock] = useState(Date.now);
  const valid = Boolean(from && to && from <= to && Date.parse(to) - Date.parse(from) < 93 * 86400000);
  const query = useQuery({
    queryKey: ["amazon-processing-report", from, to],
    enabled: valid,
    queryFn: () =>
      api.get<{ data: Run[]; serverTime: string }>(
        "/amazon-orders/processing-report?from=" + from + "&to=" + to,
        localStorage.getItem("accessToken") || "",
      ),
    refetchInterval: 30000,
  });
  useEffect(() => {
    const timer = setInterval(() => setClock(Date.now()), 1000);
    const handleDelete = async (row: Row) => {
    const confirm = await showDeleteConfirmation({
      title: "Delete Report?",
      text: `Are you sure you want to delete the processing report for ${row.batchNumber}?`,
    });
    if (!confirm.isConfirmed) return;
    try {
      setDeletingId(row.batchId);
      await api.delete(
        "/amazon-orders/processing-report/" + encodeURIComponent(row.batchId),
        localStorage.getItem("accessToken") || "",
      );
      if (open === row.batchId) setOpen("");
      toast.success("Processing report deleted.");
      await query.refetch();
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete processing report.");
    } finally {
      setDeletingId("");
    }
  };

  return () => clearInterval(timer);
  }, []);
  const batches = useMemo(
    () =>
      (query.data?.data || []).map((run) => ({
        run,
        people: new Set(
          [run.operator, run.packer, ...run.parcels.map((p) => p.scanner)].filter(Boolean),
        ),
        text: [
          run.batchNumber,
          run.operator,
          run.packer,
          ...run.parcels.map((p) => [p.orderId, p.awb, p.scanner].join(" ")),
        ]
          .join(" ")
          .toLowerCase(),
      })),
    [query.data],
  );
  const names = useMemo(() => [...new Set(batches.flatMap((b) => [...b.people]))].sort(), [batches]);
  const now = query.data
    ? Date.parse(query.data.serverTime) + Math.max(0, clock - query.dataUpdatedAt)
    : clock;
  const matching = useMemo(
    () =>
      batches.filter(
        (b) => (!staff || b.people.has(staff)) && b.text.includes(search.trim().toLowerCase()),
      ),
    [batches, staff, search],
  );
  const rows = matching.map((b) => measure(b.run, now)).filter((r) => !status || r.status === status);
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const current = Math.min(page, pages);
  const visible = rows.slice((current - 1) * size, current * size);
  const sum = (fn: (r: Row) => number) => rows.reduce((n, r) => n + fn(r), 0);
  const sumTime = (field: "total" | "packing" | "scanning" | "other") => {
    const measured = rows.filter((r) => r[field] != null);
    return measured.length ? duration(measured.reduce((n, r) => n + (r[field] ?? 0), 0)) : "—";
  };
  const cards = [
    ["Batches", rows.length],
    ["Matched AWBs", sum((r) => r.parcels.length)],
    ["Scanned", sum((r) => r.count)],
    ["Pending", sum((r) => r.pending)],
    ["Completed", sum((r) => Number(r.status === "Completed"))],
    ["Packing time", sumTime("packing")],
    ["Scan time", sumTime("scanning")],
    ["Other time", sumTime("other")],
    ["Total time", sumTime("total")],
  ];
  const columns = [
    "Batch / operator",
    "AWBs",
    "Scanned",
    "Pending",
    "Packing",
    "AWB scan",
    "Other time",
    "Total time",
    "Status",
    "Actions",
  ];

  const handleDelete = async (row: Row) => {
    const confirm = await showDeleteConfirmation({
      title: "Delete Report?",
      text: `Are you sure you want to delete the processing report for ${row.batchNumber}?`,
    });
    if (!confirm.isConfirmed) return;
    try {
      setDeletingId(row.batchId);
      await api.delete(
        "/amazon-orders/processing-report/" + encodeURIComponent(row.batchId),
        localStorage.getItem("accessToken") || "",
      );
      if (open === row.batchId) setOpen("");
      toast.success("Processing report deleted.");
      await query.refetch();
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete processing report.");
    } finally {
      setDeletingId("");
    }
  };

  return (
    <DashboardLayout title="Order Processing Report">
      <div className="space-y-4 pb-8 text-slate-900 dark:text-slate-100 tabular-nums">
        <section className={panel + " p-4 sm:p-6 space-y-4"}>
          <div className="flex flex-wrap items-center gap-3">
            <PackageCheck className="text-[#B88728]" size={28} />
            <div className="flex-1 min-w-48">
              <h1 className="text-xl font-bold">Amazon Order Processing</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                First file to final AWB scan · IST · Updates every 30 seconds
              </p>
            </div>
            <button
              className={button}
              disabled={!valid || query.isFetching}
              onClick={() => query.refetch()}
            >
              <RefreshCw size={15} />
              Refresh
            </button>
            <button className={button} disabled={!rows.length} onClick={() => download(rows)}>
              <Download size={15} />
              Export Excel
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1fr_240px_180px_180px] gap-2.5 items-center">
            <input
              className={control + " w-full h-10"}
              aria-label="Search batches"
              placeholder="Batch, staff, order ID or AWB"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
            <DateRangePicker
              from={fromDate}
              to={toDate}
              onChange={({ from: nextFrom, to: nextTo }) => {
                setFromDate(nextFrom);
                setToDate(nextTo);
                setStaff("");
                setPage(1);
              }}
              onClear={() => {
                setFromDate(new Date(Date.now() - 6 * 86400000));
                setToDate(new Date());
                setStaff("");
                setPage(1);
              }}
              placeholder="Select Date Range"
              className="w-full"
              triggerClassName="w-full h-10 px-3 text-xs rounded-xl border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626]"
            />
            <ThemeSelectDropdown
              value={staff}
              onChange={(val) => {
                setStaff(val);
                setPage(1);
              }}
              options={[
                { label: "All staff", value: "" },
                ...names
                  .filter((n): n is string => Boolean(n))
                  .map((n) => ({ label: n, value: n })),
              ]}
              placeholder="All staff"
              className="w-full"
              buttonClassName="w-full justify-between h-10 px-3 text-xs rounded-xl border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626]"
            />
            <ThemeSelectDropdown
              value={status}
              onChange={(val) => {
                setStatus(val);
                setPage(1);
              }}
              options={[
                { label: "All statuses", value: "" },
                ...[
                  "Awaiting 1st print",
                  "Packing",
                  "Packing + scanning",
                  "Awaiting scan",
                  "Scanning",
                  "Completed",
                  "No matched AWBs",
                ].map((n) => ({ label: n, value: n })),
              ]}
              placeholder="All statuses"
              className="w-full"
              buttonClassName="w-full justify-between h-10 px-3 text-xs rounded-xl border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626]"
            />
          </div>
        </section>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 2xl:grid-cols-9">
          {cards.map(([label, value]) => (
            <div key={label} className={panel + " p-4"}>
              <dt className="text-xs text-slate-500 dark:text-slate-400">{label}</dt>
              <dd className="text-xl font-bold">{value}</dd>
            </div>
          ))}
        </dl>
        <section className={panel + " overflow-hidden"}>
          <p className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
            Total time counts overlap once per batch. Times are summed across batches (HH:MM:SS). Missing
            times are excluded.
          </p>
          {!valid || query.isError || query.isLoading || !rows.length ? (
            <div role="status" className="p-8 text-center text-sm">
              {!valid
                ? "Select a range of 1 to 93 days."
                : query.isError
                  ? query.error.message
                  : query.isLoading
                    ? "Loading batches…"
                    : "No matching batches. Timing starts with new Amazon uploads."}
            </div>
          ) : (
            <>
              <div className="divide-y divide-slate-100 dark:divide-white/10 lg:hidden">
                {visible.map((r) => (
                  <article key={r.batchId}>
                    <div className="p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <strong>{r.batchNumber}</strong>
                        <div className="flex items-center gap-2">
                          <button
                            className={button}
                            aria-expanded={open === r.batchId}
                            onClick={() => setOpen(open === r.batchId ? "" : r.batchId)}
                          >
                            Details
                            <ChevronDown size={14} className={open === r.batchId ? "rotate-180" : ""} />
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === r.batchId}
                            onClick={() => void handleDelete(r)}
                            title="Delete report"
                            aria-label={`Delete ${r.batchNumber}`}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer disabled:opacity-50 transition"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {r.operator} · {time(r.startedAt)}
                      </p>
                      <p className="text-xs font-semibold">
                        {r.status} · {r.count} / {r.parcels.length} scanned · {r.pending} pending
                      </p>
                      <dl className="grid grid-cols-4 gap-1 text-xs">
                        {[
                          ["Packing", duration(r.packing)],
                          ["AWB scan", duration(r.scanning)],
                          ["Other", duration(r.other)],
                          ["Total", duration(r.total)],
                        ].map(([title, value]) => (
                          <div key={title}>
                            <dt className="text-slate-500 dark:text-slate-400">{title}</dt>
                            <dd className="font-semibold">{value}</dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                    {open === r.batchId && <Details row={r} />}
                  </article>
                ))}
              </div>
              <div className="hidden lg:block overflow-x-auto">
                <table className="w-full whitespace-nowrap text-left text-sm">
                  <thead className={header}>
                    <tr>
                      {columns.map((h) => (
                        <th key={h} className="p-3">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/10">
                    {visible.map((r) => (
                      <Fragment key={r.batchId}>
                        <tr className="hover:bg-amber-50/40 dark:hover:bg-white/5">
                          <td className="p-3">
                            <strong>{r.batchNumber}</strong>
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                              {r.operator} · {time(r.startedAt)}
                            </div>
                          </td>
                          <td className="p-3">{r.parcels.length}</td>
                          <td className="p-3 text-emerald-600">{r.count}</td>
                          <td className="p-3">{r.pending}</td>
                          <td className="p-3">{duration(r.packing)}</td>
                          <td className="p-3">{duration(r.scanning)}</td>
                          <td className="p-3">{duration(r.other)}</td>
                          <td className="p-3 font-bold">{duration(r.total)}</td>
                          <td className="p-3">
                            <span
                              className={
                                r.status === "Completed"
                                  ? "inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                                  : "inline-flex items-center rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
                              }
                            >
                              {r.status}
                            </span>
                          </td>
                          <td className="p-3">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                className={button}
                                aria-expanded={open === r.batchId}
                                onClick={() => setOpen(open === r.batchId ? "" : r.batchId)}
                              >
                                Details
                                <ChevronDown
                                  size={14}
                                  className={open === r.batchId ? "rotate-180" : ""}
                                />
                              </button>
                              <button
                                type="button"
                                disabled={deletingId === r.batchId}
                                onClick={() => void handleDelete(r)}
                                title="Delete report"
                                aria-label={`Delete ${r.batchNumber}`}
                                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-rose-200 bg-rose-50/70 text-rose-600 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-400 dark:hover:bg-rose-500/20 cursor-pointer disabled:opacity-50 transition"
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </td>
                        </tr>
                        {open === r.batchId && (
                          <tr>
                            <td colSpan={columns.length}>
                              <Details row={r} />
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
          <Pagination
            variant="theme"
            page={current}
            totalPages={pages}
            totalRecords={rows.length}
            pageSize={size}
            onPageChange={setPage}
            onPageSizeChange={(n) => {
              setSize(n);
              setPage(1);
            }}
          />
        </section>
      </div>
    </DashboardLayout>
  );
}
