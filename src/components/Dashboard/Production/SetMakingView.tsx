"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import type { MouseEvent as ReactMouseEvent } from "react";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import {
  Check,
  Columns3,
  Ellipsis,
  FileText,
  Filter,
  PackageCheck,
  Plus,
  RotateCcw,
  Search,
  ShoppingBag,
  Truck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import Pagination from "@/components/ui/Pagination";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import { setMakingService, type SetMakingRecord } from "./services/setMaking.service";

const panel =
  "rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm";

const ALL_COLUMNS = [
  "batchId",
  "date",
  "childProducts",
  "size",
  "setQty",
  "stockInQty",
] as const;
type ColumnKey = (typeof ALL_COLUMNS)[number];

const COLUMN_LABELS: Record<ColumnKey, string> = {
  batchId: "Batch ID.",
  date: "Date.",
  childProducts: "Child Products.",
  size: "Size.",
  setQty: "Set Qty.",
  stockInQty: "Stock in Qty.",
};

function fmtDate(val?: string | null): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "-";
  return `${String(d.getDate()).padStart(2, "0")}-${String(d.getMonth() + 1).padStart(
    2,
    "0"
  )}-${d.getFullYear()}`;
}

function fmtQty(n: number | undefined | null): string {
  const num = Number(n || 0);
  return Number.isInteger(num) ? num.toLocaleString("en-IN") : num.toLocaleString("en-IN", { maximumFractionDigits: 2 });
}

export default function SetMakingView() {
  const router = useRouter();
  const [records, setRecords] = useState<SetMakingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [dispatchingId, setDispatchingId] = useState<string | null>(null);
  const [skuFilter, setSkuFilter] = useState("");
  const [stockInFilter, setStockInFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [visible, setVisible] = useState<Record<ColumnKey, boolean>>({
    batchId: true,
    date: true,
    childProducts: true,
    size: true,
    setQty: true,
    stockInQty: true,
  });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [openActionId, setOpenActionId] = useState<string | null>(null);
  const [actionMenuPos, setActionMenuPos] = useState({ top: 0, left: 0 });
  const [viewRecord, setViewRecord] = useState<SetMakingRecord | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await setMakingService.getAll();
      setRecords(Array.isArray(data.records) ? data.records : []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load Set Making records.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Load set making records on mount.
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (!openActionId) return;
    const onOutside = (event: MouseEvent) => {
      if (!(event.target instanceof Element) || !event.target.closest("[data-set-making-actions]")) {
        setOpenActionId(null);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, [openActionId]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const s = skuFilter.trim().toLowerCase();
    return records.filter((row) => {
      if (s && !row.productSku.toLowerCase().includes(s) && !(row.childProducts || []).some((c) => c.toLowerCase().includes(s))) {
        return false;
      }
      if (stockInFilter === "pending" && Number(row.stockInQty) >= Number(row.setQty)) return false;
      if (stockInFilter === "completed" && Number(row.stockInQty) < Number(row.setQty)) return false;
      if (q) {
        const hay = [
          row.batchId,
          row.productSku,
          row.brand,
          row.marketplace,
          row.companyName,
          ...(row.childProducts || []),
          ...(row.sizes || []).map((z) => z.size),
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [records, skuFilter, stockInFilter, search]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Reset pagination when filters change.
    setPage(1);
  }, [skuFilter, stockInFilter, search]);

  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);
  const activeActionRow = useMemo(
    () => records.find((r) => r.id === openActionId) || null,
    [records, openActionId]
  );

  const toggleActionMenu = (event: ReactMouseEvent<HTMLButtonElement>, id: string) => {
    event.stopPropagation();
    if (openActionId === id) {
      setOpenActionId(null);
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const menuHeight = 82;
    const top =
      rect.bottom + menuHeight + 6 <= window.innerHeight - 8
        ? rect.bottom + 6
        : Math.max(8, rect.top - menuHeight - 6);
    setActionMenuPos({
      top,
      left: Math.min(window.innerWidth - 176, Math.max(12, rect.right - 160)),
    });
    setOpenActionId(id);
  };

  const handleMarkDispatched = async (row: SetMakingRecord) => {
    if (row.status === "Dispatched") {
      toast.info(`Batch ${row.batchId} is already marked as Dispatched.`);
      return;
    }
    setDispatchingId(row.id);
    try {
      const updated = await setMakingService.update(row.id, { status: "Dispatched" });
      setRecords((cur) => cur.map((r) => (r.id === row.id ? updated : r)));
      toast.success(`Batch ${row.batchId} marked as Dispatched.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to mark batch as Dispatched.");
    } finally {
      setDispatchingId(null);
    }
  };

  const reset = () => {
    setSkuFilter("");
    setStockInFilter("all");
    setSearch("");
    void loadData();
  };

  return (
    <DashboardLayout title="Set Making" fitViewport>
      <div className="h-full min-h-0 w-full min-w-0 flex flex-col gap-3 overflow-hidden font-sans">
        {/* Header */}
        <section className={`${panel} shrink-0 p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7`}>
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]">
                <PackageCheck className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-lg font-black tracking-tight text-[#0A0E1A] dark:text-white min-[425px]:text-xl">
                  Set Making
                </h1>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
                  Set pairs of products
                </p>
              </div>
            </div>
            <div className="grid w-full shrink-0 grid-cols-2 gap-2 md:flex md:w-auto">
              <button
                type="button"
                onClick={() => router.push("/dashboard/production/in-house/finishing/set-making/stock-in")}
                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-[#E8C16D] bg-[#FFF9EC] px-4 text-xs font-bold text-[#0A0E1A] hover:bg-[#FFF3D6] dark:border-[#E8C16D]/40 dark:bg-[#1A160E] dark:text-[#E8C16D] dark:hover:bg-[#262014] cursor-pointer"
              >
                <ShoppingBag className="h-4 w-4" />
                <span>Stock In</span>
              </button>
              <button
                type="button"
                onClick={() => router.push("/dashboard/production/in-house/finishing/set-making/create")}
                className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-[#E8C16D] dark:bg-[#F5C451] px-4 text-xs font-bold text-[#0A0E1A] dark:text-[#080B11] shadow-sm hover:bg-[#d4af5a] dark:hover:bg-[#e0b040] min-[425px]:text-sm cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Create</span>
              </button>
            </div>
          </div>
        </section>

        {/* Filter Bar */}
        <section className={`${panel} min-w-0 shrink-0 p-3 sm:p-3.5`}>
          <div className="flex flex-wrap items-center gap-2">
            <div className="hidden h-10 w-10 shrink-0 place-items-center rounded-full border border-[#E7E0D2] bg-[#FFF9EC] text-[#B88728] dark:border-white/[0.08] dark:bg-[#1A160E] dark:text-[#E8C16D] xl:grid">
              <Filter className="h-4 w-4" />
            </div>
            <label className="relative min-w-[140px] flex-1 sm:flex-none sm:w-44">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                value={skuFilter}
                onChange={(e) => setSkuFilter(e.target.value)}
                placeholder="Product SKU."
                className="h-10 w-full rounded-full border border-[#E7E0D2] bg-white pl-8 pr-3 text-xs text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white"
              />
            </label>
            <ThemeSelectDropdown
              value={stockInFilter}
              onChange={setStockInFilter}
              options={[
                { value: "all", label: "Stock In: All" },
                { value: "pending", label: "Pending" },
                { value: "completed", label: "Completed" },
              ]}
              usePortal
              className="w-36 shrink-0"
              buttonClassName="h-10 sm:h-10 w-full justify-between rounded-full border-[#E7E0D2] bg-white px-3 text-xs font-semibold text-[#0A0E1A] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white"
            />
            <div className="flex w-full items-center gap-2 xl:ml-auto xl:w-auto">
              <label className="relative min-w-[140px] flex-1 xl:flex-none">
                <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Global search.."
                  className="h-10 w-full rounded-full border border-[#E7E0D2] bg-white pl-8 pr-3 text-xs text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white xl:w-44"
                />
              </label>
              <div className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setColumnsOpen((o) => !o)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#E7E0D2] bg-white px-3 text-xs font-semibold text-[#0A0E1A] hover:border-[#E8C16D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white cursor-pointer"
                >
                  <Columns3 className="h-3.5 w-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                  <span className="hidden min-[420px]:inline">Columns</span>
                </button>
                {columnsOpen && (
                  <div className="absolute right-0 z-40 mt-1.5 w-48 rounded-2xl border border-[#E7E0D2] bg-white p-1.5 shadow-2xl dark:border-white/[0.1] dark:bg-[#121620]">
                    {ALL_COLUMNS.map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setVisible((prev) => ({ ...prev, [key]: !prev[key] }))}
                        className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-[#0A0E1A] hover:bg-[#FFF9EC] dark:text-white dark:hover:bg-white/[0.06] cursor-pointer"
                      >
                        <span>{COLUMN_LABELS[key]}</span>
                        {visible[key] && (
                          <Check className="h-3.5 w-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={reset}
                title="Reset & Refresh"
                className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-rose-200 bg-rose-50 text-rose-500 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:hover:bg-rose-500/20 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>
          </div>
        </section>

        {/* Table + Attached Pagination */}
        <section className={`${panel} flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden`}>
          <div className="custom-scrollbar min-h-0 flex-1 overflow-auto">
            <table className="w-full min-w-[960px] border-collapse text-left">
              <thead>
                <tr className="whitespace-nowrap border-b border-[#F5E6BE] bg-[#FEFAEE] text-sm font-bold uppercase tracking-wider text-[#6A4D1D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-[#E8C16D]">
                  <th className="w-14 px-3.5 py-3 text-center">No.</th>
                  {visible.batchId && <th className="px-3.5 py-3">Batch ID.</th>}
                  {visible.date && <th className="px-3.5 py-3">Date.</th>}
                  {visible.childProducts && <th className="px-3.5 py-3">Child Products.</th>}
                  {visible.size && <th className="px-3.5 py-3">Size.</th>}
                  {visible.setQty && <th className="px-3.5 py-3 text-right">Set Qty.</th>}
                  {visible.stockInQty && <th className="px-3.5 py-3 text-right">Stock in Qty.</th>}
                  <th className="w-20 px-3 py-3 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs dark:divide-white/[0.05]">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="py-16 text-center text-slate-400">
                      Loading set making batches…
                    </td>
                  </tr>
                ) : pageRows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-16 text-center">
                      <div className="flex flex-col items-center justify-center gap-2 text-slate-400">
                        <div className="grid h-11 w-11 place-items-center rounded-2xl border border-[#E8C16D]/30 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]">
                          <PackageCheck className="h-5 w-5" />
                        </div>
                        <p className="text-xs font-semibold">No Set Making batches found</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  pageRows.map((row, idx) => (
                    <tr
                      key={row.id}
                      className="transition-colors hover:bg-[#FFF9EC]/45 dark:hover:bg-white/[0.02]"
                    >
                      <td className="px-3.5 py-3 text-center font-medium text-slate-500">
                        {(page - 1) * pageSize + idx + 1}
                      </td>
                      {visible.batchId && (
                        <td className="px-3.5 py-3 font-mono font-semibold text-[#0A0E1A] dark:text-white">
                          {row.batchId}
                        </td>
                      )}
                      {visible.date && (
                        <td className="whitespace-nowrap px-3.5 py-3 text-slate-700 dark:text-slate-300">
                          {fmtDate(row.setDate)}
                        </td>
                      )}
                      {visible.childProducts && (
                        <td className="px-3.5 py-3">
                          <div className="font-bold text-[#0A0E1A] dark:text-white">
                            {row.productSku}
                          </div>
                          {(row.childProducts || []).length > 0 && (
                            <ul className="mt-1 space-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                              {row.childProducts.map((child, ci) => (
                                <li key={`${child}-${ci}`}>• {child}</li>
                              ))}
                            </ul>
                          )}
                        </td>
                      )}
                      {visible.size && (
                        <td className="px-3.5 py-3 font-semibold text-[#0A0E1A] dark:text-slate-200">
                          {(row.sizes || []).map((s) => s.size).join(" , ") || "-"}
                        </td>
                      )}
                      {visible.setQty && (
                        <td className="px-3.5 py-3 text-right font-mono font-bold text-[#0A0E1A] dark:text-white">
                          {fmtQty(row.setQty)}
                        </td>
                      )}
                      {visible.stockInQty && (
                        <td className="px-3.5 py-3 text-right font-mono font-bold text-emerald-700 dark:text-emerald-300">
                          {fmtQty(row.stockInQty)}
                        </td>
                      )}
                      <td className="px-3 py-2 text-center">
                        <button
                          type="button"
                          data-set-making-actions
                          onClick={(e) => toggleActionMenu(e, row.id)}
                          aria-label={`Actions for ${row.batchId}`}
                          className="inline-grid h-8 w-8 place-items-center rounded-lg text-slate-500 hover:bg-[#FFF9EC] hover:text-[#B88728] dark:text-slate-400 dark:hover:bg-white/[0.06] cursor-pointer"
                        >
                          <Ellipsis className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <Pagination
            page={page}
            totalPages={Math.max(1, Math.ceil(filtered.length / pageSize))}
            totalRecords={filtered.length}
            pageSize={pageSize}
            itemName="entries"
            variant="theme"
            onPageChange={setPage}
            onPageSizeChange={(size: number) => {
              setPageSize(size);
              setPage(1);
            }}
            className="shrink-0 border-t border-[#E7E0D2]/70 bg-[#FEFAEE]/40 px-3 py-3 dark:border-white/[0.08] dark:bg-[#080B11]/40 sm:px-6"
          />
        </section>
      </div>

      {/* Portal Action Menu */}
      {openActionId &&
        activeActionRow &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            data-set-making-actions
            style={{ top: actionMenuPos.top, left: actionMenuPos.left }}
            className="fixed z-50 w-44 rounded-2xl border border-[#E7E0D2] bg-white p-1.5 shadow-2xl dark:border-white/[0.1] dark:bg-[#121620]"
          >
            <button
              type="button"
              onClick={() => {
                const id = activeActionRow.id;
                setOpenActionId(null);
                router.push(`/dashboard/production/in-house/finishing/set-making/view/${encodeURIComponent(id)}`);
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-[#0A0E1A] hover:bg-[#FFF9EC] dark:text-white dark:hover:bg-white/[0.06] cursor-pointer"
            >
              <FileText className="h-3.5 w-3.5 text-slate-400" />
              <span>View</span>
            </button>
            <button
              type="button"
              disabled={dispatchingId === activeActionRow.id || activeActionRow.status === "Dispatched"}
              onClick={() => {
                setOpenActionId(null);
                void handleMarkDispatched(activeActionRow);
              }}
              className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors disabled:cursor-not-allowed ${
                activeActionRow.status === "Dispatched"
                  ? "text-emerald-600 dark:text-emerald-400 opacity-80"
                  : "text-[#0A0E1A] hover:bg-[#FFF9EC] dark:text-white dark:hover:bg-white/[0.06] cursor-pointer"
              }`}
            >
              <Truck className="h-3.5 w-3.5 text-slate-400" />
              <span>
                {activeActionRow.status === "Dispatched" ? "Dispatched" : "Mark Dispatched"}
              </span>
            </button>
          </div>,
          document.body
        )}

      {/* Quick View Modal */}
      {viewRecord && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
          onMouseDown={() => setViewRecord(null)}
        >
          <section
            className="w-full max-w-2xl rounded-2xl border border-[#E7E0D2] bg-white shadow-2xl dark:border-white/[0.1] dark:bg-[#0F1626] overflow-hidden"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <header className="flex items-center justify-between border-b border-[#E7E0D2] px-5 py-4 dark:border-white/[0.08]">
              <div>
                <h2 className="text-sm font-black text-[#0A0E1A] dark:text-white">
                  Set Making Batch · {viewRecord.batchId}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {viewRecord.productSku} · {fmtDate(viewRecord.setDate)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewRecord(null)}
                className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </header>
            <div className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  ["Marketplace", viewRecord.marketplace],
                  ["Company", viewRecord.companyName],
                  ["Brand", viewRecord.brand || "-"],
                  ["Prepared By", viewRecord.preparedBy || "-"],
                ].map(([label, val]) => (
                  <div
                    key={label}
                    className="rounded-xl border border-[#E7E0D2] bg-[#FAF8F4] p-2.5 dark:border-white/[0.08] dark:bg-[#080B11]"
                  >
                    <div className="text-[10px] text-slate-500">{label}</div>
                    <div className="mt-0.5 font-bold text-[#0A0E1A] dark:text-white">{val}</div>
                  </div>
                ))}
              </div>
              {(viewRecord.childProducts || []).length > 0 && (
                <div>
                  <div className="mb-1.5 font-bold text-[#0A0E1A] dark:text-white">
                    Child Products
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {viewRecord.childProducts.map((c, idx) => (
                      <span
                        key={`${c}-${idx}`}
                        className="rounded-full border border-[#E8C16D]/40 bg-[#FFF9EC] px-2.5 py-1 text-[11px] font-semibold text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]"
                      >
                        {c}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              <div className="overflow-hidden rounded-xl border border-[#E7E0D2] dark:border-white/[0.08]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FEFAEE] text-[#6A4D1D] dark:bg-[#080B11] dark:text-[#E8C16D]">
                    <tr>
                      <th className="px-3 py-2">Size</th>
                      <th className="px-3 py-2 text-right">Set Qty</th>
                      <th className="px-3 py-2 text-right">Stock In Qty</th>
                      <th className="px-3 py-2 text-right">Pending Qty</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                    {(viewRecord.sizes || []).map((s, idx) => (
                      <tr key={`${s.size}-${idx}`}>
                        <td className="px-3 py-2 font-bold">{s.size}</td>
                        <td className="px-3 py-2 text-right font-mono">{fmtQty(s.setQty)}</td>
                        <td className="px-3 py-2 text-right font-mono text-emerald-600 dark:text-emerald-300">
                          {fmtQty(s.stockInQty)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-amber-600 dark:text-amber-300">
                          {fmtQty(Math.max(0, Number(s.setQty) - Number(s.stockInQty)))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {viewRecord.remarks && (
                <p className="text-slate-600 dark:text-slate-300">
                  <span className="font-bold">Remarks:</span> {viewRecord.remarks}
                </p>
              )}
            </div>
          </section>
        </div>
      )}
    </DashboardLayout>
  );
}
