"use client";

import { useMemo, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Inbox } from "lucide-react";
import Pagination from "@/components/ui/Pagination";

export type VendorColumn<T> = {
  field: keyof T & string;
  label: string;
  text?: boolean;
  render?: (row: T) => ReactNode;
};

const collator = new Intl.Collator("en-IN", { numeric: true, sensitivity: "base" });

export default function VendorReportTable<T>({
  title, rows, columns, empty, initialSize = 20,
}: {
  title: string;
  rows: T[];
  columns: VendorColumn<T>[];
  empty?: string;
  initialSize?: number;
}) {
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(initialSize);
  const [order, setOrder] = useState<{ field: keyof T & string; desc: boolean }>();
  const sorted = useMemo(() => {
    if (!order) return rows;
    const { field, desc } = order;
    return [...rows].sort((a, b) => {
      const x = a[field], y = b[field];
      if (x == null || y == null) return Number(x == null) - Number(y == null);
      const diff = typeof x === "number" && typeof y === "number" ? x - y : collator.compare(String(x), String(y));
      return desc ? -diff : diff;
    });
  }, [order, rows]);

  function sort(field: keyof T & string) {
    setPage(1);
    setOrder({ field, desc: order?.field === field && !order.desc });
  }

  if (empty || !rows.length) return (
    <div role="status" className="grid justify-items-center gap-3 px-5 py-14 text-center text-sm text-slate-500 dark:text-slate-400">
      <Inbox className="size-7 text-amber-600 dark:text-amber-300" />
      {empty || "No matching records."}
    </div>
  );

  const total = Math.ceil(rows.length / size);
  const current = Math.min(page, total);
  const start = (current - 1) * size;
  return (
    <div className="text-slate-800 dark:text-slate-100">
      <div className="flex items-center justify-between gap-2 border-t border-slate-100 px-4 py-2 text-xs @2xl:hidden dark:border-white/10">
        <label className="flex min-w-0 items-center gap-2 whitespace-nowrap">
          Sort by
          <select className="min-w-0 rounded-lg border border-slate-200 bg-transparent p-2 dark:border-white/15 dark:bg-slate-900"
            value={order?.field ?? ""} onChange={e => {
              const col = columns.find(c => c.field === e.target.value);
              setOrder(col && { field: col.field, desc: false });
              setPage(1);
            }}>
            <option value="">Default</option>
            {columns.map(c => <option key={c.field} value={c.field}>{c.label}</option>)}
          </select>
        </label>
        <button type="button" disabled={!order} aria-label={order?.desc ? "Sort ascending" : "Sort descending"}
          className="rounded-lg border border-slate-200 p-2 disabled:opacity-40 dark:border-white/15"
          onClick={() => order && sort(order.field)}>
          {order?.desc ? <ArrowDown className="size-4" /> : <ArrowUp className="size-4" />}
        </button>
      </div>
      <div key={current + ":" + size + ":" + order?.field + ":" + order?.desc}
        className="border-y border-slate-200 bg-slate-50 p-3 @2xl:max-h-[60vh] @2xl:overflow-auto @2xl:p-0 dark:border-white/10 dark:bg-[#090e19]">
        <table aria-label={title} className="block w-full border-separate border-spacing-0 text-left text-[13px] tabular-nums @2xl:table">
          <thead className="hidden @2xl:table-header-group">
            <tr>
              {columns.map(({ field, label, text }, i) => {
                const active = field === order?.field;
                const Icon = active ? order.desc ? ArrowDown : ArrowUp : ArrowUpDown;
                return (
                  <th key={field} scope="col" aria-sort={active ? order.desc ? "descending" : "ascending" : "none"}
                    className="sticky top-0 z-10 border-b border-slate-200 bg-[#F5F6F9] first:left-0 first:z-20 first:border-r dark:border-white/10 dark:bg-[#192234]">
                    <button type="button" onClick={() => sort(field)}
                      className={`flex w-full cursor-pointer items-center gap-1.5 px-4 py-3.5 text-xs font-semibold whitespace-nowrap hover:bg-slate-200/50 dark:hover:bg-white/5 ${i && !text ? "justify-end" : ""} ${active ? "text-amber-800 dark:text-amber-300" : "text-slate-600 dark:text-slate-300"}`}>
                      {label}<Icon className={`size-3.5 ${active ? "" : "opacity-50"}`} />
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="grid gap-3 @2xl:table-row-group">
            {sorted.slice(start, start + size).map((row, index) => (
              <tr key={index} className="group grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-white p-3 @2xl:table-row @2xl:even:bg-[#FAFBFD] @2xl:hover:bg-[#FFF8E8] dark:border-white/10 dark:bg-[#0F1626] dark:@2xl:even:bg-[#121C2D] dark:@2xl:hover:bg-[#242536]">
                {columns.map(({ field, label, render, text }, i) => (
                  <td key={field} className={`min-w-0 border-slate-100 bg-inherit break-words @2xl:px-4 @2xl:py-3 @2xl:group-not-last:border-b dark:border-white/[0.07] ${i === 0
                    ? "col-span-full border-b pb-2 font-semibold @2xl:sticky @2xl:left-0 @2xl:z-[1] @2xl:border-r"
                    : text ? "" : "font-medium @2xl:text-right @2xl:whitespace-nowrap"}`}>
                    <span className="mb-1 block text-[11px] font-medium text-slate-500 @2xl:hidden dark:text-slate-400">{label}</span>
                    {render ? render(row) : String(row[field] ?? "—")}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination variant="theme" className="flex-wrap px-4 py-3" page={current} totalPages={total}
        totalRecords={rows.length} pageSize={size} options={[10, 20, 25, 50, 100]} onPageChange={setPage}
        onPageSizeChange={value => { setSize(value); setPage(1); }} />
    </div>
  );
}
