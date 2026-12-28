"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeftRight,
  Check,
  Columns3,
  ExternalLink,
  Filter,
  Plus,
  RotateCcw,
  Search,
  Undo2,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import DateRangePicker from "@/components/ui/DateRangePicker";
import Pagination from "@/components/ui/Pagination";
import {
  quickTransferService,
  type QuickTransferRecord,
} from "./services/quickTransfer.service";

const panel =
  "rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm";

const ALL_COLUMNS = [
  "lotNo",
  "mode",
  "pieces",
  "stage",
  "processName",
  "partyName",
  "transferDate",
] as const;
type ColumnKey = (typeof ALL_COLUMNS)[number];

const COLUMN_LABELS: Record<ColumnKey, string> = {
  lotNo: "Lot No.",
  mode: "Mode",
  pieces: "Pieces",
  stage: "Stage",
  processName: "Process",
  partyName: "Party",
  transferDate: "Date",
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

export default function QuickTransferView() {
  const router = useRouter();
  const [records, setRecords] = useState<QuickTransferRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [lotFilter, setLotFilter] = useState("");
  const [partyFilter, setPartyFilter] = useState("");
  const [processFilter, setProcessFilter] = useState("");
  const [dateRange, setDateRange] = useState<{ start: Date | null; end: Date | null }>({
    start: null,
    end: null,
  });
  const [search, setSearch] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [visible, setVisible] = useState<Record<ColumnKey, boolean>>({
    lotNo: true,
    mode: true,
    pieces: true,
    stage: true,
    processName: true,
    partyName: true,
    transferDate: true,
  });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await quickTransferService.getAll();
      setRecords(Array.isArray(data.records) ? data.records : []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load Quick Transfer records.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Load quick transfer records on mount.
    void loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    const lotQ = lotFilter.trim().toLowerCase();
    const partyQ = partyFilter.trim().toLowerCase();
    const procQ = processFilter.trim().toLowerCase();
    const globalQ = search.trim().toLowerCase();

    return records.filter((r) => {
      if (lotQ && !r.lotNo.toLowerCase().includes(lotQ)) return false;
      if (partyQ && !r.partyName.toLowerCase().includes(partyQ)) return false;
      if (procQ && !r.processName.toLowerCase().includes(procQ)) return false;
      if (dateRange.start || dateRange.end) {
        const d = r.transferDate ? new Date(r.transferDate) : null;
        if (!d || Number.isNaN(d.getTime())) return false;
        if (dateRange.start && d < new Date(new Date(dateRange.start).setHours(0, 0, 0, 0))) return false;
        if (dateRange.end && d > new Date(new Date(dateRange.end).setHours(23, 59, 59, 999))) return false;
      }
      if (globalQ) {
        const hay = [r.lotNo, r.mode, r.stage, r.processName, r.partyName, r.productSku, r.transferNo]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(globalQ)) return false;
      }
      return true;
    });
  }, [records, lotFilter, partyFilter, processFilter, dateRange, search]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Reset pagination when filters change.
    setPage(1);
  }, [lotFilter, partyFilter, processFilter, dateRange, search]);

  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  const reset = () => {
    setLotFilter("");
    setPartyFilter("");
    setProcessFilter("");
    setDateRange({ start: null, end: null });
    setSearch("");
    void loadData();
  };

  return (
    <DashboardLayout title="Quick Transfer" fitViewport>
      <div className="h-full min-h-0 w-full min-w-0 flex flex-col gap-3 overflow-hidden font-sans">
        {/* Header Card */}
        <section className={`${panel} shrink-0 p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7`}>
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]">
                <ArrowLeftRight className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-lg font-black tracking-tight text-[#0A0E1A] dark:text-white min-[425px]:text-xl">
                  Quick Transfer
                </h1>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
                  Quick Transfer
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => router.push("/dashboard/production/in-house/quick-transfer/create")}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#E8C16D] dark:bg-[#F5C451] px-4 text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-[#080B11] shadow-sm hover:bg-[#d4af5a] dark:hover:bg-[#e0b040] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Create</span>
            </button>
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
                    value={lotFilter}
                    onChange={(e) => setLotFilter(e.target.value)}
                    placeholder="Lot No."
                    className="h-9 sm:h-10 w-full rounded-full border border-[#E7E0D2] bg-white pl-8 pr-3 text-xs text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white"
                  />
                </label>

                <label className="relative min-w-0 w-full lg:flex-1 xl:flex-none xl:w-36 2xl:w-40">
                  <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 pointer-events-none" />
                  <input
                    value={partyFilter}
                    onChange={(e) => setPartyFilter(e.target.value)}
                    placeholder="Party"
                    className="h-9 sm:h-10 w-full rounded-full border border-[#E7E0D2] bg-white pl-8 pr-3 text-xs text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white"
                  />
                </label>

                <label className="relative min-w-0 w-full lg:flex-1 xl:flex-none xl:w-36 2xl:w-40">
                  <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 pointer-events-none" />
                  <input
                    value={processFilter}
                    onChange={(e) => setProcessFilter(e.target.value)}
                    placeholder="Process"
                    className="h-9 sm:h-10 w-full rounded-full border border-[#E7E0D2] bg-white pl-8 pr-3 text-xs text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white"
                  />
                </label>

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
            <table className="w-full min-w-[920px] border-collapse text-left">
              <thead>
                <tr className="whitespace-nowrap border-b border-[#F5E6BE] bg-[#FEFAEE] text-sm font-bold uppercase tracking-wider text-[#6A4D1D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-[#E8C16D]">
                  <th className="w-12 px-3 py-3 text-center">No.</th>
                  {visible.lotNo && <th className="px-3.5 py-3">Lot No.</th>}
                  {visible.mode && <th className="px-3.5 py-3">Mode</th>}
                  {visible.pieces && <th className="px-3.5 py-3 text-right">Pieces</th>}
                  {visible.stage && <th className="px-3.5 py-3">Stage</th>}
                  {visible.processName && <th className="px-3.5 py-3">Process</th>}
                  {visible.partyName && <th className="px-3.5 py-3">Party</th>}
                  {visible.transferDate && <th className="px-3.5 py-3 text-right">Date</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs dark:divide-white/[0.05]">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="py-16 text-center text-slate-400">
                      Loading quick transfers…
                    </td>
                  </tr>
                ) : pageRows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-16 text-center">
                      <div className="flex flex-col items-center justify-center gap-2 text-slate-400">
                        <div className="grid h-11 w-11 place-items-center rounded-2xl border border-[#E8C16D]/30 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]">
                          <ArrowLeftRight className="h-5 w-5" />
                        </div>
                        <p className="text-xs font-semibold">No Quick Transfer records found</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  pageRows.map((row, idx) => (
                    <tr
                      key={row.id}
                      className="transition-colors hover:bg-[#FFF9EC]/45 dark:hover:bg-white/[0.02]"
                    >
                      <td className="px-3 py-3 text-center font-medium text-slate-500">
                        {(page - 1) * pageSize + idx + 1}
                      </td>
                      {visible.lotNo && (
                        <td className="px-3.5 py-3 font-bold text-[#0A0E1A] dark:text-white">
                          <span className="inline-flex items-center gap-1.5">
                            <span>{row.lotNo}</span>
                            <ExternalLink className="h-3 w-3 text-slate-400" />
                          </span>
                        </td>
                      )}
                      {visible.mode && (
                        <td className="px-3.5 py-3">
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E7E0D2] bg-[#FAF8F4] px-2.5 py-0.5 text-[10px] font-bold text-[#0A0E1A] dark:border-white/[0.12] dark:bg-white/[0.06] dark:text-slate-200 whitespace-nowrap">
                            {row.mode === "Return Only" ? (
                              <Undo2 className="h-3 w-3 text-amber-500" />
                            ) : (
                              <ArrowLeftRight className="h-3 w-3 text-[#B88728] dark:text-[#E8C16D]" />
                            )}
                            <span>{row.mode}</span>
                          </span>
                        </td>
                      )}
                      {visible.pieces && (
                        <td className="px-3.5 py-3 text-right font-mono font-bold text-[#0A0E1A] dark:text-white">
                          {Number(row.pieces || 0).toLocaleString("en-IN")}
                        </td>
                      )}
                      {visible.stage && (
                        <td className="px-3.5 py-3 font-medium text-slate-700 dark:text-slate-300">
                          {row.stage}
                        </td>
                      )}
                      {visible.processName && (
                        <td className="px-3.5 py-3 font-medium text-slate-700 dark:text-slate-300">
                          {row.processName}
                        </td>
                      )}
                      {visible.partyName && (
                        <td className="px-3.5 py-3 font-semibold uppercase text-[#0A0E1A] dark:text-slate-200">
                          {row.partyName || "—"}
                        </td>
                      )}
                      {visible.transferDate && (
                        <td className="whitespace-nowrap px-3.5 py-3 text-right font-medium text-slate-700 dark:text-slate-300">
                          {fmtDate(row.transferDate)}
                        </td>
                      )}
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
    </DashboardLayout>
  );
}
