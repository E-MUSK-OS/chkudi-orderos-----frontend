"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  Columns3,
  Filter,
  RotateCcw,
  Search,
  Truck,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import DateRangePicker from "@/components/ui/DateRangePicker";
import Pagination from "@/components/ui/Pagination";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import {
  readyToDispatchService,
  type ReadyToDispatchRecord,
} from "./services/readyToDispatch.service";

const panel =
  "rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm";

const ALL_COLUMNS = [
  "srNo",
  "date",
  "productSku",
  "stockQty",
  "party",
  "refSource",
] as const;
type ColumnKey = (typeof ALL_COLUMNS)[number];

const COLUMN_LABELS: Record<ColumnKey, string> = {
  srNo: "Sr/Id No.",
  date: "Date.",
  productSku: "Product SKU.",
  stockQty: "Stock Qty.",
  party: "Party.",
  refSource: "Ref Source.",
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
  return Number.isInteger(num)
    ? num.toLocaleString("en-IN")
    : num.toLocaleString("en-IN", { maximumFractionDigits: 2 });
}

export default function ReadyToDispatchView() {
  const [records, setRecords] = useState<ReadyToDispatchRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [dispatchingIds, setDispatchingIds] = useState<Record<string, boolean>>({});
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});

  const [skuFilter, setSkuFilter] = useState("");
  const [partyFilter, setPartyFilter] = useState("");
  const [refSourceFilter, setRefSourceFilter] = useState("");
  const [dateRange, setDateRange] = useState<{ start: Date | null; end: Date | null }>({
    start: null,
    end: null,
  });
  const [search, setSearch] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [visible, setVisible] = useState<Record<ColumnKey, boolean>>({
    srNo: true,
    date: true,
    productSku: true,
    stockQty: true,
    party: true,
    refSource: true,
  });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await readyToDispatchService.getAll();
      setRecords(Array.isArray(data.records) ? data.records : []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load Ready to Dispatch.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Sync and load ready-to-dispatch records on mount.
    void loadData();
  }, [loadData]);

  const refSourceOptions = useMemo(
    () => [
      { value: "", label: "Ref Source" },
      { value: "Sales", label: "Sales" },
      { value: "Set Making", label: "Set Making" },
    ],
    []
  );

  const filtered = useMemo(() => {
    const skuQ = skuFilter.trim().toLowerCase();
    const partyQ = partyFilter.trim().toLowerCase();
    const globalQ = search.trim().toLowerCase();

    return records.filter((r) => {
      if (skuQ && !r.productSku.toLowerCase().includes(skuQ)) return false;
      if (partyQ && !r.partyName.toLowerCase().includes(partyQ) && !r.refParty.toLowerCase().includes(partyQ)) return false;
      if (refSourceFilter && r.refSource !== refSourceFilter) return false;
      if (dateRange.start || dateRange.end) {
        const d = r.refDate ? new Date(r.refDate) : null;
        if (!d || Number.isNaN(d.getTime())) return false;
        if (dateRange.start && d < new Date(new Date(dateRange.start).setHours(0, 0, 0, 0))) return false;
        if (dateRange.end && d > new Date(new Date(dateRange.end).setHours(23, 59, 59, 999))) return false;
      }
      if (globalQ) {
        const hay = [r.srNo, r.productSku, r.refParty, r.partyName, r.refSource, r.status]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(globalQ)) return false;
      }
      return true;
    });
  }, [records, skuFilter, partyFilter, refSourceFilter, dateRange, search]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Reset pagination when filters change.
    setPage(1);
  }, [skuFilter, partyFilter, refSourceFilter, dateRange, search]);

  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  const selectedList = useMemo(
    () => Object.keys(selectedIds).filter((id) => selectedIds[id]),
    [selectedIds]
  );

  const allPageSelected =
    pageRows.length > 0 && pageRows.every((row) => Boolean(selectedIds[row.id]));

  const toggleAllOnPage = () => {
    const nextVal = !allPageSelected;
    setSelectedIds((prev) => {
      const next = { ...prev };
      for (const row of pageRows) next[row.id] = nextVal;
      return next;
    });
  };

  const handleDispatch = async (ids: string[], action: "dispatch" | "revert" = "dispatch") => {
    if (!ids.length) return;
    setDispatchingIds((prev) => {
      const next = { ...prev };
      for (const id of ids) next[id] = true;
      return next;
    });
    try {
      const data = await readyToDispatchService.dispatch(ids, action);
      setRecords(Array.isArray(data.records) ? data.records : []);
      setSelectedIds((prev) => {
        const next = { ...prev };
        for (const id of ids) delete next[id];
        return next;
      });
      toast.success(
        action === "dispatch"
          ? `Dispatched ${ids.length} item${ids.length === 1 ? "" : "s"}.`
          : "Reverted to Ready status."
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update dispatch status.");
    } finally {
      setDispatchingIds((prev) => {
        const next = { ...prev };
        for (const id of ids) delete next[id];
        return next;
      });
    }
  };

  const reset = () => {
    setSkuFilter("");
    setPartyFilter("");
    setRefSourceFilter("");
    setDateRange({ start: null, end: null });
    setSearch("");
    setSelectedIds({});
    void loadData();
  };

  return (
    <DashboardLayout title="Ready to Dispatch" fitViewport>
      <div className="h-full min-h-0 w-full min-w-0 flex flex-col gap-3 overflow-hidden font-sans">
        {/* Header Card */}
        <section className={`${panel} shrink-0 p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7`}>
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]">
                <Truck className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-lg font-black tracking-tight text-[#0A0E1A] dark:text-white min-[425px]:text-xl">
                  Ready to Dispatch
                </h1>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
                  Ready to Dispatch
                </p>
              </div>
            </div>

            {selectedList.length > 0 && (
              <button
                type="button"
                onClick={() => void handleDispatch(selectedList, "dispatch")}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#E8C16D] px-4 text-xs sm:text-sm font-bold text-[#0A0E1A] shadow-sm hover:bg-[#d4af5a] cursor-pointer"
              >
                <Truck className="h-4 w-4" />
                <span>Dispatch Selected ({selectedList.length})</span>
              </button>
            )}
          </div>
        </section>

        {/* Filter Bar */}
        <section className={`${panel} min-w-0 shrink-0 p-3 sm:p-3.5`}>
          <div className="flex flex-col gap-2 xl:flex-row xl:items-center xl:gap-2">
            <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:gap-2 xl:flex-1 xl:min-w-0">
              <label className="relative w-full lg:w-36 lg:shrink-0 xl:order-2 xl:ml-auto xl:w-44">
                <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Global search.."
                  className="h-9 sm:h-10 w-full rounded-full border border-[#E7E0D2] bg-white pl-8 pr-3 text-xs text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white"
                />
              </label>

              <div
                className={`${
                  filtersOpen ? "grid" : "hidden"
                } grid-cols-1 gap-2 sm:grid sm:grid-cols-2 lg:flex lg:flex-1 lg:min-w-0 lg:items-center lg:gap-2 xl:order-1`}
              >
                <div className="hidden h-9 w-9 shrink-0 place-items-center rounded-full border border-[#E8C16D]/60 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] xl:grid">
                  <Filter className="h-4 w-4" />
                </div>

                <label className="relative min-w-0 w-full lg:flex-1 xl:flex-none xl:w-36 2xl:w-40">
                  <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 pointer-events-none" />
                  <input
                    value={skuFilter}
                    onChange={(e) => setSkuFilter(e.target.value)}
                    placeholder="Product SKU"
                    className="h-9 sm:h-10 w-full rounded-full border border-[#E7E0D2] bg-white pl-8 pr-3 text-xs text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white"
                  />
                </label>

                <label className="relative min-w-0 w-full lg:flex-1 xl:flex-none xl:w-32 2xl:w-36">
                  <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 pointer-events-none" />
                  <input
                    value={partyFilter}
                    onChange={(e) => setPartyFilter(e.target.value)}
                    placeholder="Party"
                    className="h-9 sm:h-10 w-full rounded-full border border-[#E7E0D2] bg-white pl-8 pr-3 text-xs text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white"
                  />
                </label>

                <div className="min-w-0 w-full lg:flex-1 xl:flex-none xl:w-36">
                  <ThemeSelectDropdown
                    value={refSourceFilter}
                    onChange={setRefSourceFilter}
                    options={refSourceOptions}
                    usePortal
                    searchable
                    searchPlaceholder="Search select..."
                    className="w-full"
                    buttonClassName="h-9 sm:h-10 w-full justify-between rounded-full border-[#E7E0D2] bg-white px-3 text-xs font-semibold text-[#0A0E1A] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white"
                  />
                </div>

                <div className="min-w-0 w-full lg:flex-1 xl:flex-none xl:w-44 2xl:w-48">
                  <DateRangePicker
                    from={dateRange.start ?? undefined}
                    to={dateRange.end ?? undefined}
                    onChange={({ from, to }) =>
                      setDateRange({ start: from ?? null, end: to ?? null })
                    }
                    onClear={() => setDateRange({ start: null, end: null })}
                    placeholder="Date"
                    triggerClassName="h-9 sm:h-10 w-full sm:w-full min-w-0 sm:min-w-0 rounded-full px-3.5 py-0 text-xs border-[#E7E0D2] bg-white dark:border-white/[0.08] dark:bg-[#080B11]"
                  />
                </div>
              </div>
            </div>

            <div className="flex w-full items-center justify-end gap-2 xl:w-auto xl:shrink-0">
              <button
                type="button"
                onClick={() => setFiltersOpen((o) => !o)}
                title="Filters"
                className="inline-flex xl:hidden h-9 flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-full border border-[#E8C16D] bg-[#E8C16D] px-4 text-xs font-bold text-[#0A0E1A] shadow-sm transition hover:bg-[#d4af5a] sm:border-[#E8C16D]/60 sm:bg-[#FFF9EC] sm:text-[#B88728] sm:dark:bg-[#1A160E] sm:dark:text-[#E8C16D] cursor-pointer"
              >
                <Filter className="h-3.5 w-3.5" />
                <span>Filters</span>
              </button>

              <div className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setColumnsOpen((o) => !o)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#E7E0D2] bg-white px-3 text-xs font-semibold text-[#0A0E1A] hover:border-[#E8C16D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white cursor-pointer"
                >
                  <Columns3 className="h-3.5 w-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                  <span className="hidden sm:inline">Columns</span>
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
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-rose-200 bg-rose-50 text-rose-500 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:hover:bg-rose-500/20 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>
          </div>
        </section>

        {/* Table + Attached Pagination */}
        <section className={`${panel} flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden`}>
          <div className="custom-scrollbar min-h-0 flex-1 overflow-auto">
            <table className="w-full min-w-[980px] border-collapse text-left">
              <thead>
                <tr className="whitespace-nowrap border-b border-[#F5E6BE] bg-[#FEFAEE] text-sm font-bold uppercase tracking-wider text-[#6A4D1D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-[#E8C16D]">
                  <th className="w-12 px-3 py-3 text-center">No.</th>
                  <th className="w-10 px-2 py-3 text-center">
                    <input
                      type="checkbox"
                      checked={allPageSelected}
                      onChange={toggleAllOnPage}
                      aria-label="Select all rows"
                      className="h-3.5 w-3.5 accent-[#E8C16D] cursor-pointer"
                    />
                  </th>
                  {visible.srNo && <th className="px-3.5 py-3">Sr/Id No.</th>}
                  {visible.date && <th className="px-3.5 py-3">Date.</th>}
                  {visible.productSku && <th className="px-3.5 py-3">Product SKU.</th>}
                  {visible.stockQty && <th className="px-3.5 py-3 text-right">Stock Qty.</th>}
                  {visible.party && <th className="px-3.5 py-3">Party.</th>}
                  {visible.refSource && <th className="px-3.5 py-3 text-center">Ref Source.</th>}
                  <th className="w-24 px-3 py-3 text-center">Dispatch</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs dark:divide-white/[0.05]">
                {loading ? (
                  <tr>
                    <td colSpan={9} className="py-16 text-center text-slate-400">
                      Loading ready to dispatch items…
                    </td>
                  </tr>
                ) : pageRows.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-16 text-center">
                      <div className="flex flex-col items-center justify-center gap-2 text-slate-400">
                        <div className="grid h-11 w-11 place-items-center rounded-2xl border border-[#E8C16D]/30 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]">
                          <Truck className="h-5 w-5" />
                        </div>
                        <p className="text-xs font-semibold">No items ready to dispatch</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  pageRows.map((row, idx) => {
                    const isDispatched = row.status === "Dispatched";
                    const busy = Boolean(dispatchingIds[row.id]);
                    return (
                      <tr
                        key={row.id}
                        className="transition-colors hover:bg-[#FFF9EC]/45 dark:hover:bg-white/[0.02]"
                      >
                        <td className="px-3 py-3 text-center font-medium text-slate-500">
                          {(page - 1) * pageSize + idx + 1}
                        </td>
                        <td className="px-2 py-3 text-center">
                          <input
                            type="checkbox"
                            checked={Boolean(selectedIds[row.id])}
                            onChange={(e) =>
                              setSelectedIds((prev) => ({
                                ...prev,
                                [row.id]: e.target.checked,
                              }))
                            }
                            aria-label={`Select ${row.srNo}`}
                            className="h-3.5 w-3.5 accent-[#E8C16D] cursor-pointer"
                          />
                        </td>
                        {visible.srNo && (
                          <td className="px-3.5 py-3 font-mono font-semibold text-[#0A0E1A] dark:text-white">
                            {row.srNo}
                          </td>
                        )}
                        {visible.date && (
                          <td className="whitespace-nowrap px-3.5 py-3 font-medium text-slate-700 dark:text-slate-300">
                            {fmtDate(row.refDate)}
                          </td>
                        )}
                        {visible.productSku && (
                          <td className="px-3.5 py-3">
                            <div className="font-bold text-[#0A0E1A] dark:text-white">
                              {row.productSku}
                            </div>
                            {row.refParty && (
                              <div className="text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                                {row.refParty}
                              </div>
                            )}
                          </td>
                        )}
                        {visible.stockQty && (
                          <td className="px-3.5 py-3 text-right">
                            <div className="font-mono font-bold text-[#0A0E1A] dark:text-white">
                              {fmtQty(row.stockQty)}
                            </div>
                            <div className="text-[9px] font-bold text-slate-400">PCS</div>
                          </td>
                        )}
                        {visible.party && (
                          <td className="px-3.5 py-3 font-semibold uppercase text-[#0A0E1A] dark:text-slate-200">
                            {row.partyName}
                          </td>
                        )}
                        {visible.refSource && (
                          <td className="px-3.5 py-3 text-center">
                            <span
                              className={`inline-flex items-center justify-center rounded-full border px-3 py-0.5 text-[11px] font-bold ${
                                row.refSource === "Sales"
                                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                                  : "border-[#E8C16D]/50 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]"
                              }`}
                            >
                              {row.refSource}
                            </span>
                          </td>
                        )}
                        <td className="px-3 py-2 text-center">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void handleDispatch([row.id], isDispatched ? "revert" : "dispatch")
                            }
                            title={isDispatched ? "Dispatched (click to revert)" : "Mark Dispatched"}
                            className={`inline-grid h-8 w-8 place-items-center rounded-lg border transition-colors disabled:opacity-50 cursor-pointer ${
                              isDispatched
                                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                : "border-[#E7E0D2] bg-white text-slate-600 hover:border-[#E8C16D] hover:text-[#B88728] dark:border-white/[0.12] dark:bg-[#080B11] dark:text-slate-300 dark:hover:text-[#E8C16D]"
                            }`}
                          >
                            <Truck className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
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
    </DashboardLayout>
  );
}
