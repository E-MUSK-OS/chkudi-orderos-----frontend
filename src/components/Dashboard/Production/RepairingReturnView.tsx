"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import type { MouseEvent as ReactMouseEvent } from "react";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import {
  Check,
  Columns3,
  Copy,
  Ellipsis,
  Eye,
  Filter,
  Pencil,
  Plus,
  RotateCcw,
  ScanBarcode,
  Search,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import DateRangePicker from "@/components/ui/DateRangePicker";
import DeleteConfirmModal from "@/components/ui/DeleteConfirmModal";
import Pagination from "@/components/ui/Pagination";
import {
  repairingReturnService,
  type RepairingReturnRecord,
} from "./services/repairingReturn.service";

const panel =
  "rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm";

const ALL_COLUMNS = [
  "returnNo",
  "lotSku",
  "date",
  "party",
  "returnQty",
  "shortQty",
] as const;
type ColumnKey = (typeof ALL_COLUMNS)[number];

const COLUMN_LABELS: Record<ColumnKey, string> = {
  returnNo: "RPR No.",
  lotSku: "Lot No. & Product SKU.",
  date: "Date.",
  party: "Party.",
  returnQty: "Return Qty.",
  shortQty: "Short Qty.",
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

export default function RepairingReturnView() {
  const router = useRouter();
  const [records, setRecords] = useState<RepairingReturnRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [partyFilter, setPartyFilter] = useState("");
  const [lotFilter, setLotFilter] = useState("");
  const [dateRange, setDateRange] = useState<{ start: Date | null; end: Date | null }>({
    start: null,
    end: null,
  });
  const [search, setSearch] = useState("");
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [visible, setVisible] = useState<Record<ColumnKey, boolean>>({
    returnNo: true,
    lotSku: true,
    date: true,
    party: true,
    returnQty: true,
    shortQty: true,
  });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [openActionId, setOpenActionId] = useState<string | null>(null);
  const [actionMenuPos, setActionMenuPos] = useState({ top: 0, left: 0 });
  const [viewRecord, setViewRecord] = useState<RepairingReturnRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<RepairingReturnRecord | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await repairingReturnService.getAll();
      setRecords(Array.isArray(data.records) ? data.records : []);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to load Repairing Returns."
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
        !event.target.closest("[data-rpr-actions]")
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
    const lf = lotFilter.trim().toLowerCase();
    const startMs = dateRange.start
      ? new Date(dateRange.start).setHours(0, 0, 0, 0)
      : null;
    const endMs = dateRange.end
      ? new Date(dateRange.end).setHours(23, 59, 59, 999)
      : null;

    return records.filter((r) => {
      if (pf && !String(r.partyName || "").toLowerCase().includes(pf)) return false;
      if (lf && !String(r.lotNo || "").toLowerCase().includes(lf)) return false;
      if (startMs !== null || endMs !== null) {
        const ms = new Date(r.returnDate).getTime();
        if (Number.isNaN(ms)) return false;
        if (startMs !== null && ms < startMs) return false;
        if (endMs !== null && ms > endMs) return false;
      }
      if (q) {
        const hay = [
          r.returnNo,
          r.issueNo,
          r.lotNo,
          r.productSku,
          r.partyName,
          r.remark,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [records, partyFilter, lotFilter, dateRange, search]);

  const totals = useMemo(
    () =>
      filtered.reduce(
        (acc, r) => ({
          returnQty: acc.returnQty + Number(r.totalReturnQty || 0),
          shortQty: acc.shortQty + Number(r.totalShortQty || 0),
        }),
        { returnQty: 0, shortQty: 0 }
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
    setLotFilter("");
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
      await repairingReturnService.remove(deleteTarget.id);
      toast.success("Repairing Return deleted.");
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
    <DashboardLayout title="Return [ Repairing ]" fitViewport>
      <div className="h-full min-h-0 flex flex-col gap-3 overflow-hidden">
        {/* Header */}
        <div
          className={`${panel} shrink-0 px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3`}
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center shrink-0">
              <Undo2 className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-tight">
                Return [ Repairing ]
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Manage Repairing Return
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                router.push("/dashboard/production/repairing/return/scan")
              }
              className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F3] dark:bg-white/[0.05] text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-[#FFF3D6] dark:hover:bg-[#262014] transition cursor-pointer"
            >
              Create By
              <ScanBarcode className="w-4 h-4 text-[#E8C16D]" />
            </button>
            <button
              type="button"
              onClick={() =>
                router.push("/dashboard/production/repairing/return/create")
              }
              className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-xl bg-[#F4D37C] dark:bg-[#F5C451] hover:bg-[#e9c461] dark:hover:bg-[#e0b040] text-[#111827] dark:text-[#080B11] text-xs font-semibold shadow-sm transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Create
            </button>
          </div>
        </div>

        {/* Main Panel */}
        <div className="flex flex-1 min-h-0 min-w-0 flex-col gap-3">
          {/* Filter Bar */}
          <div className={`${panel} relative shrink-0 px-3 sm:px-4 py-3 flex flex-col gap-2.5 xl:flex-row xl:items-center xl:justify-between xl:gap-2`}>
            <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:flex-1 lg:min-w-0">
              <div className="relative w-full lg:w-44 lg:shrink-0 xl:order-2 xl:ml-auto xl:w-44 2xl:w-52">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Global search.."
                  className="h-10 pl-8 pr-3 w-full rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F4D37C]/40"
                />
              </div>

              <div
                className={`${
                  filtersOpen ? "flex flex-col" : "hidden"
                } gap-2 sm:grid sm:grid-cols-2 lg:flex lg:flex-row lg:flex-1 lg:min-w-0 lg:items-center lg:gap-2 xl:order-1`}
              >
                <span className="hidden xl:flex shrink-0 w-10 h-10 rounded-full border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] items-center justify-center">
                  <Filter className="w-4 h-4" />
                </span>

                <div className="relative w-full lg:flex-1 lg:min-w-0 xl:flex-none xl:w-36">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={partyFilter}
                    onChange={(e) => {
                      setPartyFilter(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Party."
                    className="h-10 pl-8 pr-3 w-full rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F4D37C]/40"
                  />
                </div>

                <div className="relative w-full lg:flex-1 lg:min-w-0 xl:flex-none xl:w-32">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={lotFilter}
                    onChange={(e) => {
                      setLotFilter(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Lot No"
                    className="h-10 pl-8 pr-3 w-full rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F4D37C]/40"
                  />
                </div>

                <div className="w-full sm:col-span-2 lg:col-span-1 lg:flex-[1.2] lg:min-w-0 xl:flex-none xl:w-48">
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
                    triggerClassName="h-10 sm:h-10 w-full sm:w-full sm:min-w-0 rounded-full px-3.5 py-0 text-sm border-[#E7E0D2] bg-[#FAF8F3] dark:border-white/[0.1] dark:bg-[#0B0F1A]"
                  />
                </div>
              </div>
            </div>

            <div className="flex w-full items-center justify-end gap-2 xl:w-auto xl:shrink-0">
              <button
                type="button"
                onClick={() => setFiltersOpen((o) => !o)}
                className={`inline-flex xl:hidden flex-1 sm:flex-none items-center justify-center gap-1.5 h-10 px-4 rounded-full border text-sm font-medium transition cursor-pointer ${
                  filtersOpen
                    ? "border-[#E8C16D]/60 bg-[#FFF3D6] text-[#B88728] dark:bg-[#262014] dark:text-[#F4D37C]"
                    : "border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] hover:bg-[#FFF3D6] dark:hover:bg-[#262014]"
                }`}
              >
                <Filter className="w-3.5 h-3.5" />
                <span>Filters</span>
              </button>

              <div className="relative shrink-0">
                <button
                  type="button"
                  aria-label="Columns"
                  onClick={() => setColumnsOpen((o) => !o)}
                  className="h-10 px-3 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-sm font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 hover:bg-[#FFF3D6] dark:hover:bg-[#262014] transition cursor-pointer"
                >
                  <Columns3 className="w-3.5 h-3.5 text-[#E8C16D]" />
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
                        className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
                      >
                        <span>{COLUMN_LABELS[col]}</span>
                        {visible[col] && (
                          <Check className="w-3.5 h-3.5 text-[#E8C16D]" />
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
                className="shrink-0 w-10 h-10 rounded-full border border-rose-500/40 bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 flex items-center justify-center transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Table */}
          <section className={`${panel} flex flex-1 min-h-0 min-w-0 flex-col overflow-hidden`}>
          <div className="flex-1 min-h-0 min-w-0 overflow-auto custom-scrollbar">
            <table className="w-full min-w-[920px] text-sm border-collapse">
              <thead>
                <tr className="bg-[#FAF7F0] dark:bg-[#080B11] border-b border-[#E7E0D2] dark:border-white/[0.08] text-sm font-bold uppercase tracking-wider text-[#B88728] dark:text-[#E8C16D] whitespace-nowrap">
                  <th className="py-3 px-3 text-left w-12">No.</th>
                  {visible.returnNo && <th className="py-3 px-3 text-left">RPR No.</th>}
                  {visible.lotSku && (
                    <th className="py-3 px-3 text-left">Lot No. &amp; Product SKU.</th>
                  )}
                  {visible.date && <th className="py-3 px-3 text-left">Date.</th>}
                  {visible.party && <th className="py-3 px-3 text-left">Party.</th>}
                  {visible.returnQty && (
                    <th className="py-3 px-3 text-right">Return Qty.</th>
                  )}
                  {visible.shortQty && (
                    <th className="py-3 px-3 text-right">Short Qty.</th>
                  )}
                  <th className="py-3 px-3 text-center w-20">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEAE0] dark:divide-white/[0.05]">
                {loading ? (
                  <tr>
                    <td colSpan={visibleCount} className="py-16 text-center text-slate-500">
                      Loading records...
                    </td>
                  </tr>
                ) : paginated.length === 0 ? (
                  <tr>
                    <td colSpan={visibleCount} className="py-16 text-center">
                      <div className="flex flex-col items-center gap-2 text-slate-500 dark:text-slate-400">
                        <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center">
                          <Undo2 className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-medium">
                          No Repairing Return records found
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
                      <td className="py-3 px-3 text-slate-500">
                        {(safePage - 1) * pageSize + idx + 1}
                      </td>
                      {visible.returnNo && (
                        <td className="py-3 px-3 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                          {row.returnNo}
                        </td>
                      )}
                      {visible.lotSku && (
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#E8C16D]" />
                            <span>{row.lotNo || "-"}</span>
                            {row.lotNo && (
                              <button
                                type="button"
                                onClick={() => {
                                  void navigator.clipboard.writeText(row.lotNo);
                                  toast.success(`Copied ${row.lotNo}`);
                                }}
                                className="text-emerald-500 hover:text-emerald-400 cursor-pointer"
                              >
                                <Copy className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 pl-3">
                            {row.productSku || "-"}
                          </div>
                        </td>
                      )}
                      {visible.date && (
                        <td className="py-3 px-3 whitespace-nowrap">
                          {fmtDate(row.returnDate)}
                        </td>
                      )}
                      {visible.party && (
                        <td className="py-3 px-3 font-medium whitespace-nowrap">
                          {row.partyName || "-"}
                        </td>
                      )}
                      {visible.returnQty && (
                        <td className="py-3 px-3 text-right tabular-nums">
                          <div className="font-bold text-slate-900 dark:text-[#F4D37C]">
                            {row.totalReturnQty}
                          </div>
                          <div className="text-[10px] text-slate-500">PCS</div>
                        </td>
                      )}
                      {visible.shortQty && (
                        <td className="py-3 px-3 text-right tabular-nums">
                          <div className="font-semibold text-rose-500">
                            {row.totalShortQty}
                          </div>
                          <div className="text-[10px] text-slate-500">PCS</div>
                        </td>
                      )}
                      <td className="py-3 px-3 text-center">
                        <button
                          type="button"
                          data-rpr-actions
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
                  <td
                    colSpan={
                      1 +
                      (visible.returnNo ? 1 : 0) +
                      (visible.lotSku ? 1 : 0) +
                      (visible.date ? 1 : 0) +
                      (visible.party ? 1 : 0)
                    }
                    className="py-2.5 px-3"
                  >
                    Total. {filtered.length}
                  </td>
                  {visible.returnQty && (
                    <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                      <span className="text-[10px] font-semibold text-slate-500 mr-1">
                        Sum.
                      </span>
                      {fmtQty(totals.returnQty)}
                    </td>
                  )}
                  {visible.shortQty && (
                    <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                      <span className="text-[10px] font-semibold text-slate-500 mr-1">
                        Sum.
                      </span>
                      {fmtQty(totals.shortQty)}
                    </td>
                  )}
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>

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
      </div>

      {/* Portal Action Menu */}
      {openActionId &&
        activeMenuRecord &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            data-rpr-actions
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
                  `/dashboard/production/repairing/return/create?edit=${encodeURIComponent(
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
          <div className="w-full max-w-2xl rounded-3xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] shadow-2xl p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {viewRecord.returnNo}
                </h2>
                <p className="text-slate-500">
                  Issue: {viewRecord.issueNo || "-"} • {viewRecord.lotNo || "-"} •{" "}
                  {fmtDate(viewRecord.returnDate)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewRecord(null)}
                className="w-8 h-8 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-x-auto rounded-xl border border-[#E7E0D2] dark:border-white/[0.08]">
              <table className="w-full text-xs">
                <thead className="bg-[#FAF8F3] dark:bg-[#0B0F1A] text-[10px] uppercase text-[#8C6D1F] dark:text-[#F4D37C]">
                  <tr>
                    <th className="py-2 px-3 text-left">Bundle No.</th>
                    <th className="py-2 px-3 text-right">Issue Qty</th>
                    <th className="py-2 px-3 text-right">Received Qty</th>
                    <th className="py-2 px-3 text-right">Short Qty</th>
                    <th className="py-2 px-3 text-right">Penalty</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEAE0] dark:divide-white/[0.05]">
                  {(viewRecord.items || []).map((it) => (
                    <tr key={it.id}>
                      <td className="py-2 px-3 font-medium">{it.bundleNo || "-"}</td>
                      <td className="py-2 px-3 text-right">{it.issueQty}</td>
                      <td className="py-2 px-3 text-right font-bold">{it.receivedQty}</td>
                      <td className="py-2 px-3 text-right text-rose-500">{it.shortQty}</td>
                      <td className="py-2 px-3 text-right">₹ {fmtQty(it.penaltyAmount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
      <DeleteConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Repairing Return"
        itemLabel={deleteTarget?.returnNo}
        loading={Boolean(deleteTarget && deletingId === deleteTarget.id)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </DashboardLayout>
  );
}
