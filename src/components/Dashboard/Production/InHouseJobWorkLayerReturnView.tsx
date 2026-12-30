"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import type { MouseEvent as ReactMouseEvent } from "react";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import {
  Check,
  Columns3,
  Ellipsis,
  Eye,
  Filter,
  Layers,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import DateRangePicker from "@/components/ui/DateRangePicker";
import DeleteConfirmModal from "@/components/ui/DeleteConfirmModal";
import Pagination from "@/components/ui/Pagination";
import {
  inHouseJobWorkLayerReturnService,
  type InHouseJobWorkLayerReturnRecord,
} from "./services/inHouseJobWorkLayerReturn.service";

const panel =
  "rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm";

const ALL_COLUMNS = [
  "returnNo",
  "orderNo",
  "designSku",
  "date",
  "party",
  "preparedBy",
  "batches",
  "layers",
  "pcs",
] as const;
type ColumnKey = (typeof ALL_COLUMNS)[number];

const COLUMN_LABELS: Record<ColumnKey, string> = {
  returnNo: "IHJWLR No.",
  orderNo: "Order No.",
  designSku: "Design SKU.",
  date: "Date.",
  party: "Party.",
  preparedBy: "PreparedBy.",
  batches: "No. of Batch.",
  layers: "No. of Layers.",
  pcs: "No. of Pcs.",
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
  return Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function InHouseJobWorkLayerReturnView() {
  const router = useRouter();
  const [records, setRecords] = useState<InHouseJobWorkLayerReturnRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [partyFilter, setPartyFilter] = useState("");
  const [dateRange, setDateRange] = useState<{ start: Date | null; end: Date | null }>({
    start: null,
    end: null,
  });
  const [search, setSearch] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [visible, setVisible] = useState<Record<ColumnKey, boolean>>({
    returnNo: true,
    orderNo: true,
    designSku: true,
    date: true,
    party: true,
    preparedBy: true,
    batches: true,
    layers: true,
    pcs: true,
  });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [openActionId, setOpenActionId] = useState<string | null>(null);
  const [actionMenuPos, setActionMenuPos] = useState({ top: 0, left: 0 });
  const [viewRecord, setViewRecord] = useState<InHouseJobWorkLayerReturnRecord | null>(
    null
  );
  const [deleteTarget, setDeleteTarget] = useState<InHouseJobWorkLayerReturnRecord | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await inHouseJobWorkLayerReturnService.getAll();
      setRecords(Array.isArray(data.records) ? data.records : []);
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Failed to load Layer & Material Return records."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Load records on mount.
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (!openActionId) return;
    const onOutside = (event: MouseEvent) => {
      if (
        !(event.target instanceof Element) ||
        !event.target.closest("[data-ihjwlr-actions]")
      ) {
        setOpenActionId(null);
      }
    };
    const onClose = () => setOpenActionId(null);
    document.addEventListener("mousedown", onOutside);
    window.addEventListener("scroll", onClose, true);
    window.addEventListener("resize", onClose);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      window.removeEventListener("scroll", onClose, true);
      window.removeEventListener("resize", onClose);
    };
  }, [openActionId]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const pf = partyFilter.trim().toLowerCase();
    const startMs = dateRange.start
      ? new Date(dateRange.start).setHours(0, 0, 0, 0)
      : null;
    const endMs = dateRange.end
      ? new Date(dateRange.end).setHours(23, 59, 59, 999)
      : null;

    return records.filter((r) => {
      if (pf && !String(r.partyName || "").toLowerCase().includes(pf)) return false;
      if (startMs !== null || endMs !== null) {
        const ms = new Date(r.returnDate).getTime();
        if (Number.isNaN(ms)) return false;
        if (startMs !== null && ms < startMs) return false;
        if (endMs !== null && ms > endMs) return false;
      }
      if (q) {
        const hay = [
          r.returnNo,
          r.orderNo,
          r.designSku,
          r.partyName,
          r.preparedBy,
          r.checkedBy,
          r.remarks,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [records, partyFilter, dateRange, search]);

  const totals = useMemo(
    () =>
      filtered.reduce(
        (acc, r) => ({
          batches: acc.batches + Number(r.totalBatches || 0),
          layers: acc.layers + Number(r.totalLayers || 0),
          pcs: acc.pcs + Number(r.totalPcs || 0),
        }),
        { batches: 0, layers: 0, pcs: 0 }
      ),
    [filtered]
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = useMemo(
    () => filtered.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filtered, safePage, pageSize]
  );

  const handleReset = () => {
    setPartyFilter("");
    setDateRange({ start: null, end: null });
    setSearch("");
    setPage(1);
    void loadData();
  };

  const openMenu = (e: ReactMouseEvent<HTMLButtonElement>, id: string) => {
    e.stopPropagation();
    if (openActionId === id) {
      setOpenActionId(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const menuWidth = 152;
    const menuHeight = 132;
    const left = Math.max(12, Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 12));
    const top =
      rect.bottom + menuHeight > window.innerHeight - 12
        ? Math.max(12, rect.top - menuHeight - 6)
        : rect.bottom + 6;
    setActionMenuPos({ top, left });
    setOpenActionId(id);
  };

  const handleDelete = (id: string) => {
    setOpenActionId(null);
    const target = records.find((r) => r.id === id) || null;
    setDeleteTarget(target);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeletingId(deleteTarget.id);
    try {
      await inHouseJobWorkLayerReturnService.remove(deleteTarget.id);
      toast.success("Layer & Material Return deleted.");
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete record.");
    } finally {
      setDeletingId(null);
    }
  };

  const activeMenuRecord = useMemo(
    () => records.find((r) => r.id === openActionId) || null,
    [records, openActionId]
  );

  const visibleCount = useMemo(
    () => ALL_COLUMNS.filter((c) => visible[c]).length + 2,
    [visible]
  );

  return (
    <DashboardLayout title="Layer & Material Return [ Job Work - In House ]" fitViewport>
      <div className="h-full min-h-0 flex flex-col gap-3 overflow-hidden">
        {/* Header */}
        <div className={`${panel} shrink-0 px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3`}>
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center shrink-0">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-tight">
                Layer &amp; Material Return [ Job Work - In House ]
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Manage in house job work layer.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              router.push("/dashboard/production/in-house/job-work/layer-return/create")
            }
            className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-xl bg-[#F4D37C] dark:bg-[#F5C451] hover:bg-[#e9c461] dark:hover:bg-[#e0b040] text-[#111827] dark:text-[#080B11] text-xs font-semibold shadow-sm transition cursor-pointer self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            Create
          </button>
        </div>

        {/* Filter Bar */}
        <section className={`${panel} min-w-0 shrink-0 p-3 sm:p-3.5`}>
          <div className="flex flex-col gap-2 xl:flex-row xl:items-center xl:gap-2">
            <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:gap-2 xl:flex-1 xl:min-w-0">
              <label className="relative w-full lg:flex-1 xl:flex-none xl:order-2 xl:ml-auto xl:w-44">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Global search.."
                  className="h-9 sm:h-10 pl-8 pr-3 w-full rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F4D37C]/40"
                />
              </label>

              <div
                className={`${
                  filtersOpen ? "grid" : "hidden"
                } grid-cols-1 gap-2 sm:grid sm:grid-cols-2 lg:contents xl:flex xl:flex-1 xl:min-w-0 xl:items-center xl:gap-2 xl:order-1`}
              >
                <span className="hidden w-9 h-9 shrink-0 rounded-full border border-[#E8C16D]/60 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] xl:flex items-center justify-center">
                  <Filter className="w-4 h-4" />
                </span>

                <label className="relative min-w-0 w-full lg:flex-1 xl:flex-none xl:w-[320px] 2xl:w-[400px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={partyFilter}
                    onChange={(e) => {
                      setPartyFilter(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Party"
                    className="h-9 sm:h-10 w-full pl-8 pr-3 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F4D37C]/40"
                  />
                </label>

                <div className="min-w-0 w-full lg:flex-1 xl:flex-none xl:w-[320px] 2xl:w-[400px]">
                  <DateRangePicker
                    from={dateRange.start ?? undefined}
                    to={dateRange.end ?? undefined}
                    onChange={({ from, to }) => {
                      setDateRange({ start: from ?? null, end: to ?? null });
                      setPage(1);
                    }}
                    onClear={() => {
                      setDateRange({ start: null, end: null });
                      setPage(1);
                    }}
                    placeholder="Select Date"
                    triggerClassName="h-9 sm:h-10 w-full sm:w-full min-w-0 sm:min-w-0 rounded-full px-3.5 py-0 text-xs border-[#E7E0D2] bg-[#FAF8F3] dark:border-white/[0.1] dark:bg-[#0B0F1A]"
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
                <Filter className="w-3.5 h-3.5" />
                <span>Filters</span>
              </button>

              <div className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setColumnsOpen((o) => !o)}
                  className="h-9 px-3 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 hover:bg-[#FFF3D6] dark:hover:bg-[#262014] transition cursor-pointer"
                >
                  <Columns3 className="w-3.5 h-3.5 text-[#B8860B] dark:text-[#F4D37C]" />
                  <span className="hidden sm:inline">Columns</span>
                </button>
                {columnsOpen && (
                  <div className="absolute right-0 mt-2 w-48 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#111827] shadow-xl p-2 z-30">
                    {ALL_COLUMNS.map((col) => (
                      <button
                        key={col}
                        type="button"
                        onClick={() =>
                          setVisible((prev) => ({ ...prev, [col]: !prev[col] }))
                        }
                        className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
                      >
                        <span>{COLUMN_LABELS[col]}</span>
                        {visible[col] && (
                          <Check className="w-3.5 h-3.5 text-[#B8860B] dark:text-[#F4D37C]" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleReset}
                title="Reset filters & refresh"
                className="w-9 h-9 shrink-0 rounded-full border border-rose-500/40 bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 flex items-center justify-center transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </section>

        {/* Table + Pagination */}
        <section className={`${panel} min-h-0 min-w-0 flex flex-1 flex-col overflow-hidden`}>
          {/* Table */}
          <div className="min-h-0 flex-1 overflow-auto">
            <table className="w-full min-w-[980px] text-xs border-collapse">
              <thead>
                <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-sm font-bold uppercase tracking-wider text-[#6A4D1D] dark:text-[#E8C16D]">
                  <th className="py-3 px-3 text-left w-12">No.</th>
                  {visible.returnNo && <th className="py-3 px-3 text-left">IHJWLR No.</th>}
                  {visible.orderNo && <th className="py-3 px-3 text-left">Order No.</th>}
                  {visible.designSku && <th className="py-3 px-3 text-left">Design SKU.</th>}
                  {visible.date && <th className="py-3 px-3 text-left">Date.</th>}
                  {visible.party && <th className="py-3 px-3 text-left">Party.</th>}
                  {visible.preparedBy && (
                    <th className="py-3 px-3 text-left">PreparedBy.</th>
                  )}
                  {visible.batches && (
                    <th className="py-3 px-3 text-right">No. of Batch.</th>
                  )}
                  {visible.layers && (
                    <th className="py-3 px-3 text-right">No. of Layers.</th>
                  )}
                  {visible.pcs && <th className="py-3 px-3 text-right">No. of Pcs.</th>}
                  <th className="py-3 px-3 text-center w-20">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEAE0] dark:divide-white/[0.05]">
                {loading ? (
                  <tr>
                    <td
                      colSpan={visibleCount}
                      className="py-16 text-center text-slate-500 dark:text-slate-400"
                    >
                      Loading records...
                    </td>
                  </tr>
                ) : paginated.length === 0 ? (
                  <tr>
                    <td colSpan={visibleCount} className="py-16 text-center">
                      <div className="flex flex-col items-center gap-2 text-slate-500 dark:text-slate-400">
                        <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center">
                          <Layers className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-medium">
                          No Layer &amp; Material Return records found
                        </span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  paginated.map((row, idx) => (
                    <tr
                      key={row.id}
                      className="hover:bg-[#FAF8F3]/70 dark:hover:bg-white/[0.03] transition"
                    >
                      <td className="py-3 px-3 text-slate-500 dark:text-slate-400">
                        {(safePage - 1) * pageSize + idx + 1}
                      </td>
                      {visible.returnNo && (
                        <td className="py-3 px-3 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                          {row.returnNo}
                        </td>
                      )}
                      {visible.orderNo && (
                        <td className="py-3 px-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {row.orderNo || "-"}
                        </td>
                      )}
                      {visible.designSku && (
                        <td className="py-3 px-3 text-slate-700 dark:text-slate-300">
                          {row.designSku ? (
                            <div className="flex flex-col gap-0.5">
                              {row.designSku
                                .split(",")
                                .map((s) => s.trim())
                                .filter(Boolean)
                                .map((sku) => (
                                  <span key={sku} className="inline-flex items-center gap-1.5">
                                    <span className="w-1.5 h-1.5 rounded-full bg-[#F4D37C]" />
                                    {sku}
                                  </span>
                                ))}
                            </div>
                          ) : (
                            "-"
                          )}
                        </td>
                      )}
                      {visible.date && (
                        <td className="py-3 px-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {fmtDate(row.returnDate)}
                        </td>
                      )}
                      {visible.party && (
                        <td className="py-3 px-3 font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                          {row.partyName || "-"}
                        </td>
                      )}
                      {visible.preparedBy && (
                        <td className="py-3 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {row.preparedBy || "-"}
                        </td>
                      )}
                      {visible.batches && (
                        <td className="py-3 px-3 text-right font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                          {Number(row.totalBatches || 0)}
                        </td>
                      )}
                      {visible.layers && (
                        <td className="py-3 px-3 text-right font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                          {Number(row.totalLayers || 0)}
                        </td>
                      )}
                      {visible.pcs && (
                        <td className="py-3 px-3 text-right font-bold text-slate-900 dark:text-[#F4D37C] tabular-nums">
                          {Number(row.totalPcs || 0)}
                        </td>
                      )}
                      <td className="py-3 px-3 text-center">
                        <button
                          type="button"
                          data-ihjwlr-actions
                          disabled={deletingId === row.id}
                          onClick={(e) => openMenu(e, row.id)}
                          className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200 dark:hover:bg-white/[0.12] inline-flex items-center justify-center text-slate-600 dark:text-slate-300 transition cursor-pointer disabled:opacity-50"
                        >
                          <Ellipsis className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot>
                <tr className="bg-[#FAF8F3] dark:bg-[#0B0F1A] border-t border-[#E7E0D2] dark:border-white/[0.08] font-bold text-slate-900 dark:text-white">
                  <td colSpan={1 + (visible.returnNo ? 1 : 0) + (visible.orderNo ? 1 : 0) + (visible.designSku ? 1 : 0) + (visible.date ? 1 : 0) + (visible.party ? 1 : 0) + (visible.preparedBy ? 1 : 0)} className="py-2.5 px-3">
                    Total. {filtered.length}
                  </td>
                  {visible.batches && (
                    <td className="py-2.5 px-3 text-right tabular-nums">
                      <span className="text-[10px] font-semibold text-slate-500 mr-1.5">
                        Sum.
                      </span>
                      {fmtQty(totals.batches)}
                    </td>
                  )}
                  {visible.layers && (
                    <td className="py-2.5 px-3 text-right tabular-nums">
                      <span className="text-[10px] font-semibold text-slate-500 mr-1.5">
                        Sum.
                      </span>
                      {fmtQty(totals.layers)}
                    </td>
                  )}
                  {visible.pcs && (
                    <td className="py-2.5 px-3 text-right tabular-nums">
                      <span className="text-[10px] font-semibold text-slate-500 mr-1.5">
                        Sum.
                      </span>
                      {fmtQty(totals.pcs)}
                    </td>
                  )}
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Attached Pagination */}
          <Pagination
            page={safePage}
            totalPages={totalPages}
            totalRecords={filtered.length}
            pageSize={pageSize}
            itemName="entries"
            variant="theme"
            onPageChange={setPage}
            onPageSizeChange={(n: number) => {
              setPageSize(n);
              setPage(1);
            }}
            className="shrink-0 border-t border-[#E7E0D2] dark:border-white/[0.08] px-4 py-3"
          />
        </section>
      </div>

      {/* Portal Action Menu */}
      {openActionId &&
        activeMenuRecord &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            data-ihjwlr-actions
            style={{ top: actionMenuPos.top, left: actionMenuPos.left }}
            className="fixed z-[9999] w-[152px] rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#111827] shadow-2xl p-1.5"
          >
            <button
              type="button"
              onClick={() => {
                setViewRecord(activeMenuRecord);
                setOpenActionId(null);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-slate-400" />
              View
            </button>
            <button
              type="button"
              onClick={() => {
                const id = activeMenuRecord.id;
                setOpenActionId(null);
                router.push(
                  `/dashboard/production/in-house/job-work/layer-return/create?edit=${encodeURIComponent(
                    id
                  )}`
                );
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5 text-slate-400" />
              Edit
            </button>
            <button
              type="button"
              onClick={() => void handleDelete(activeMenuRecord.id)}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete
            </button>
          </div>,
          document.body
        )}

      {/* View Modal */}
      {viewRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-4xl max-h-[88vh] overflow-y-auto rounded-3xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] shadow-2xl">
            <div className="sticky top-0 flex items-center justify-between px-5 py-4 border-b border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626]">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {viewRecord.returnNo}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Order: {viewRecord.orderNo || "-"} • Date:{" "}
                  {fmtDate(viewRecord.returnDate)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewRecord(null)}
                className="w-8 h-8 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] p-3">
                  <div className="text-[10px] uppercase text-slate-500 font-semibold">
                    Party
                  </div>
                  <div className="font-bold text-slate-900 dark:text-white mt-0.5">
                    {viewRecord.partyName || "-"}
                  </div>
                  <div className="text-slate-500 mt-0.5">
                    {viewRecord.partyMobile || "-"}
                  </div>
                </div>
                <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] p-3">
                  <div className="text-[10px] uppercase text-slate-500 font-semibold">
                    Design SKU
                  </div>
                  <div className="font-bold text-slate-900 dark:text-white mt-0.5">
                    {viewRecord.designSku || "-"}
                  </div>
                </div>
                <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] p-3">
                  <div className="text-[10px] uppercase text-slate-500 font-semibold">
                    Prepared / Checked By
                  </div>
                  <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                    {viewRecord.preparedBy || "-"} / {viewRecord.checkedBy || "-"}
                  </div>
                </div>
              </div>

              <div>
                <h3 className="font-bold text-slate-900 dark:text-white mb-2">
                  Layer Details ({viewRecord.layers?.length || 0})
                </h3>
                <div className="overflow-x-auto rounded-xl border border-[#E7E0D2] dark:border-white/[0.08]">
                  <table className="w-full min-w-[680px] text-xs">
                    <thead className="bg-[#FEFAEE] dark:bg-[#080B11] text-[10px] uppercase text-[#6A4D1D] dark:text-[#E8C16D]">
                      <tr>
                        <th className="py-2 px-3 text-left">Material</th>
                        <th className="py-2 px-3 text-left">Taka / Tukda</th>
                        <th className="py-2 px-3 text-right">Length</th>
                        <th className="py-2 px-3 text-right">Pcs/Layer</th>
                        <th className="py-2 px-3 text-right">Layers</th>
                        <th className="py-2 px-3 text-right">Total PCS</th>
                        <th className="py-2 px-3 text-right">Used</th>
                        <th className="py-2 px-3 text-right">Short</th>
                        <th className="py-2 px-3 text-right">Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFEAE0] dark:divide-white/[0.05]">
                      {(viewRecord.layers || []).length === 0 ? (
                        <tr>
                          <td colSpan={9} className="py-6 text-center text-slate-500">
                            No layer rows
                          </td>
                        </tr>
                      ) : (
                        viewRecord.layers.map((l) => (
                          <tr key={l.id}>
                            <td className="py-2 px-3 font-medium">{l.materialName}</td>
                            <td className="py-2 px-3">{l.takaNo || "-"}</td>
                            <td className="py-2 px-3 text-right">{l.lengthMtr}</td>
                            <td className="py-2 px-3 text-right">{l.pcsPerLayer}</td>
                            <td className="py-2 px-3 text-right">{l.layerCount}</td>
                            <td className="py-2 px-3 text-right font-bold">{l.totalPcs}</td>
                            <td className="py-2 px-3 text-right">{l.usedQty}</td>
                            <td className="py-2 px-3 text-right text-rose-500">
                              {l.shortQty}
                            </td>
                            <td className="py-2 px-3 text-right">{l.balanceQty}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div>
                <h3 className="font-bold text-slate-900 dark:text-white mb-2">
                  Material Used &amp; Return Detail ({viewRecord.materials?.length || 0})
                </h3>
                <div className="overflow-x-auto rounded-xl border border-[#E7E0D2] dark:border-white/[0.08]">
                  <table className="w-full min-w-[600px] text-xs">
                    <thead className="bg-[#FEFAEE] dark:bg-[#080B11] text-[10px] uppercase text-[#6A4D1D] dark:text-[#E8C16D]">
                      <tr>
                        <th className="py-2 px-3 text-left">Material</th>
                        <th className="py-2 px-3 text-right">Issued</th>
                        <th className="py-2 px-3 text-right">Used</th>
                        <th className="py-2 px-3 text-right">Short</th>
                        <th className="py-2 px-3 text-right">Return</th>
                        <th className="py-2 px-3 text-right">Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFEAE0] dark:divide-white/[0.05]">
                      {(viewRecord.materials || []).length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-6 text-center text-slate-500">
                            No material rows
                          </td>
                        </tr>
                      ) : (
                        viewRecord.materials.map((m) => (
                          <tr key={m.id}>
                            <td className="py-2 px-3 font-medium">{m.materialName}</td>
                            <td className="py-2 px-3 text-right">
                              {m.issuedQty} {m.unit}
                            </td>
                            <td className="py-2 px-3 text-right">
                              {m.usedQty} {m.unit}
                            </td>
                            <td className="py-2 px-3 text-right text-rose-500">
                              {m.shortQty} {m.unit}
                            </td>
                            <td className="py-2 px-3 text-right text-emerald-500">
                              {m.returnQty} {m.unit}
                            </td>
                            <td className="py-2 px-3 text-right font-semibold">
                              {m.balanceQty} {m.unit}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {viewRecord.remarks && (
                <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] p-3">
                  <div className="text-[10px] uppercase text-slate-500 font-semibold">
                    Remarks
                  </div>
                  <div className="text-slate-700 dark:text-slate-200 mt-0.5">
                    {viewRecord.remarks}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      <DeleteConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Layer & Material Return"
        itemLabel={deleteTarget?.returnNo}
        loading={Boolean(deleteTarget && deletingId === deleteTarget.id)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </DashboardLayout>
  );
}
