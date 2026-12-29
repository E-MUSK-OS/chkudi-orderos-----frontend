"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  Calculator,
  Check,
  Columns3,
  Eye,
  FileText,
  Filter,
  MoreHorizontal,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import DateRangePicker from "@/components/ui/DateRangePicker";
import Pagination from "@/components/ui/Pagination";
import DeleteConfirmModal from "@/components/ui/DeleteConfirmModal";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import {
  PurchaseIndraftRecord,
  purchaseIndraftService,
} from "./services/purchaseIndraft.service";

const BASE_PATH = "/dashboard/purchase/finish-goods/indraft";

function fmtDate(val?: string | null): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val).slice(0, 10);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${dd}-${mm}-${d.getFullYear()}`;
}

const COLS_LIST = [
  "IndraftNo",
  "Date",
  "Party",
  "PartyChallanNo",
  "SalesQty",
  "ReceivedQty",
] as const;

type ColKey = (typeof COLS_LIST)[number];

const COL_LABELS: Record<ColKey, string> = {
  IndraftNo: "InDraft No.",
  Date: "Date.",
  Party: "Party.",
  PartyChallanNo: "Party Challan No.",
  SalesQty: "Sales Qty.",
  ReceivedQty: "Recived Qty.",
};

export default function PurchaseIndraftView() {
  const router = useRouter();
  const [records, setRecords] = useState<PurchaseIndraftRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] =
    useState<PurchaseIndraftRecord | null>(null);

  const [partyFilter, setPartyFilter] = useState("");
  const [partyChallanFilter, setPartyChallanFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [dateRange, setDateRange] = useState<{ start: Date | null; end: Date | null }>({
    start: null,
    end: null,
  });
  const [globalSearch, setGlobalSearch] = useState("");

  const [visibleCols, setVisibleCols] = useState<Record<ColKey, boolean>>({
    IndraftNo: true,
    Date: true,
    Party: true,
    PartyChallanNo: true,
    SalesQty: true,
    ReceivedQty: true,
  });
  const [colsOpen, setColsOpen] = useState(false);
  const colsRef = useRef<HTMLDivElement | null>(null);

  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number } | null>(null);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const data = await purchaseIndraftService.getAll();
      setRecords(Array.isArray(data.indrafts) ? data.indrafts : []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load indrafts");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (colsRef.current && !colsRef.current.contains(e.target as Node)) {
        setColsOpen(false);
      }
      setOpenMenuId(null);
      setMenuPos(null);
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const filtered = useMemo(() => {
    const pQ = partyFilter.trim().toLowerCase();
    const pcQ = partyChallanFilter.trim().toLowerCase();
    const gQ = globalSearch.trim().toLowerCase();

    return records.filter((r) => {
      if (pQ && !r.partyName.toLowerCase().includes(pQ)) return false;
      if (pcQ && !r.partyChallanNo.toLowerCase().includes(pcQ)) return false;
      if (statusFilter && r.status !== statusFilter) return false;
      if (dateRange.start || dateRange.end) {
        const d = new Date(r.indraftDate);
        if (Number.isNaN(d.getTime())) return false;
        if (dateRange.start) {
          const s = new Date(dateRange.start);
          s.setHours(0, 0, 0, 0);
          if (d < s) return false;
        }
        if (dateRange.end) {
          const e = new Date(dateRange.end);
          e.setHours(23, 59, 59, 999);
          if (d > e) return false;
        }
      }
      if (gQ) {
        const hay = `${r.indraftNo} ${r.partyName} ${r.partyChallanNo} ${r.status}`.toLowerCase();
        if (!hay.includes(gQ)) return false;
      }
      return true;
    });
  }, [records, partyFilter, partyChallanFilter, statusFilter, dateRange, globalSearch]);

  useEffect(() => {
    setPage(1);
  }, [partyFilter, partyChallanFilter, statusFilter, dateRange, globalSearch]);

  const totalReceivedSum = useMemo(
    () => filtered.reduce((s, r) => s + Number(r.receivedQty || 0), 0),
    [filtered]
  );

  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setDeletingId(deleteTarget.id);
      await purchaseIndraftService.remove(deleteTarget.id);
      toast.success(`Indraft ${deleteTarget.indraftNo} deleted.`);
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete");
    } finally {
      setDeletingId(null);
    }
  };

  const resetFilters = () => {
    setPartyFilter("");
    setPartyChallanFilter("");
    setStatusFilter("");
    setDateRange({ start: null, end: null });
    setGlobalSearch("");
    void loadData();
  };

  const activeMenuRecord = useMemo(
    () => records.find((r) => r.id === openMenuId) || null,
    [records, openMenuId]
  );

  return (
    <DashboardLayout fitViewport title="Indraft [ Purchase Product ]">
      <div className="h-full min-h-0 flex flex-col gap-3 overflow-hidden font-sans min-w-0 w-full">
        {/* Header Card */}
        <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="grid h-11 w-11 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/40 shrink-0">
                <FileText className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h1 className="text-base sm:text-xl font-black text-[#0A0E1A] dark:text-white tracking-tight truncate">
                  Indraft [ Purchase Product ]
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Manage purchase finishgood indraft
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => router.push(`${BASE_PATH}/create`)}
              className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-[#E8C16D] hover:bg-[#d4af5a] dark:bg-[#F5C451] dark:hover:bg-[#e5b33d] text-[#0A0E1A] text-xs sm:text-sm font-bold shadow-sm transition cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Create</span>
            </button>
          </div>
        </section>

        {/* Filter Bar */}
        <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3 sm:p-3.5 shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
            <div className="hidden xl:grid h-10 w-10 shrink-0 place-items-center rounded-full border border-[#E8C16D]/60 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]">
              <Filter className="h-4 w-4" />
            </div>

            <label className="relative w-full sm:w-44">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                value={partyFilter}
                onChange={(e) => setPartyFilter(e.target.value)}
                placeholder="Party"
                className="h-10 w-full pl-8 pr-3 rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-xs text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
              />
            </label>

            <label className="relative w-full sm:w-44">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                value={partyChallanFilter}
                onChange={(e) => setPartyChallanFilter(e.target.value)}
                placeholder="Party Challan No"
                className="h-10 w-full pl-8 pr-3 rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-xs text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
              />
            </label>

            <div className="w-full sm:w-44">
              <ThemeSelectDropdown
                value={statusFilter}
                onChange={setStatusFilter}
                options={[
                  { value: "", label: "InDraft Status" },
                  { value: "Pending", label: "Pending" },
                  { value: "Partial", label: "Partial" },
                  { value: "Completed", label: "Completed" },
                ]}
                usePortal
                className="w-full"
                buttonClassName="h-10 w-full justify-between rounded-full border-[#E7E0D2] bg-white px-3 text-xs font-semibold text-[#0A0E1A] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white"
              />
            </div>

            <div className="w-full sm:w-48">
              <DateRangePicker
                from={dateRange.start ?? undefined}
                to={dateRange.end ?? undefined}
                onChange={({ from, to }) =>
                  setDateRange({ start: from ?? null, end: to ?? null })
                }
                onClear={() => setDateRange({ start: null, end: null })}
                placeholder="Select Date"
                triggerClassName="h-10 w-full sm:w-full min-w-0 sm:min-w-0 rounded-full px-3.5 py-0 text-xs border-[#E7E0D2] bg-white dark:border-white/[0.08] dark:bg-[#080B11]"
              />
            </div>

            <div className="flex items-center gap-2 ml-auto w-full sm:w-auto justify-end">
              <label className="relative flex-1 sm:w-44">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  placeholder="Global search..."
                  className="h-10 w-full pl-8 pr-3 rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-xs text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                />
              </label>

              <div ref={colsRef} className="relative">
                <button
                  type="button"
                  onClick={() => setColsOpen((o) => !o)}
                  className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-xs font-semibold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer"
                >
                  <Columns3 className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                  <span>Columns</span>
                </button>
                {colsOpen && (
                  <div className="absolute right-0 mt-1.5 w-48 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] p-1.5 shadow-2xl z-40">
                    {COLS_LIST.map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() =>
                          setVisibleCols((prev) => ({ ...prev, [key]: !prev[key] }))
                        }
                        className="flex w-full items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] cursor-pointer"
                      >
                        <span>{COL_LABELS[key]}</span>
                        {visibleCols[key] && (
                          <Check className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={resetFilters}
                title="Reset & Refresh"
                className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-rose-200 bg-rose-50 text-rose-500 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:hover:bg-rose-500/20 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>
          </div>
        </section>

        {/* Table + Footer + Pagination */}
        <section className="flex-1 min-h-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden flex flex-col">
          <div className="flex-1 min-h-0 overflow-auto custom-scrollbar">
            <table className="w-full text-left border-collapse min-w-[920px] text-xs sm:text-sm">
              <thead>
                <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-[11px] sm:text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap">
                  <th className="py-3 px-3 w-12 text-center">No.</th>
                  {visibleCols.IndraftNo && <th className="py-3 px-3">InDraft No.</th>}
                  {visibleCols.Date && <th className="py-3 px-3">Date.</th>}
                  {visibleCols.Party && <th className="py-3 px-3">Party.</th>}
                  {visibleCols.PartyChallanNo && (
                    <th className="py-3 px-3">Party Challan No.</th>
                  )}
                  {visibleCols.SalesQty && (
                    <th className="py-3 px-3 text-right">Sales Qty.</th>
                  )}
                  {visibleCols.ReceivedQty && (
                    <th className="py-3 px-3 text-right">
                      <span className="inline-flex items-center gap-1">
                        <Calculator className="w-3.5 h-3.5" />
                        <span>Recived Qty.</span>
                      </span>
                    </th>
                  )}
                  <th className="py-3 px-3 w-14 text-center">Action</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="py-16 text-center text-slate-400">
                      Loading...
                    </td>
                  </tr>
                ) : pageRows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-16 text-center">
                      <div className="flex flex-col items-center justify-center gap-2 text-slate-400">
                        <div className="grid h-11 w-11 place-items-center rounded-2xl border border-[#E8C16D]/30 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]">
                          <FileText className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-semibold">No data available</span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  pageRows.map((row, idx) => (
                    <tr
                      key={row.id}
                      className="hover:bg-[#FFF9EC]/40 dark:hover:bg-white/[0.02]"
                    >
                      <td className="py-3 px-3 text-center text-slate-500">
                        {(page - 1) * pageSize + idx + 1}
                      </td>
                      {visibleCols.IndraftNo && (
                        <td className="py-3 px-3 font-mono font-bold text-[#0A0E1A] dark:text-white">
                          <div>{row.indraftNo}</div>
                          <span
                            className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              row.status === "Completed"
                                ? "bg-emerald-500/15 text-emerald-500"
                                : row.status === "Partial"
                                ? "bg-amber-500/15 text-amber-500"
                                : "bg-slate-500/15 text-slate-400"
                            }`}
                          >
                            {row.status}
                          </span>
                        </td>
                      )}
                      {visibleCols.Date && (
                        <td className="py-3 px-3 whitespace-nowrap">
                          {fmtDate(row.indraftDate)}
                        </td>
                      )}
                      {visibleCols.Party && (
                        <td className="py-3 px-3 font-semibold uppercase">
                          {row.partyName || "-"}
                        </td>
                      )}
                      {visibleCols.PartyChallanNo && (
                        <td className="py-3 px-3 font-mono">
                          {row.partyChallanNo || "-"}
                        </td>
                      )}
                      {visibleCols.SalesQty && (
                        <td className="py-3 px-3 text-right font-mono tabular-nums">
                          {Number(row.salesQty || 0).toFixed(2)}
                        </td>
                      )}
                      {visibleCols.ReceivedQty && (
                        <td className="py-3 px-3 text-right font-mono font-bold tabular-nums">
                          {Number(row.receivedQty || 0).toFixed(2)}
                        </td>
                      )}
                      <td className="py-3 px-3 text-center">
                        <button
                          type="button"
                          onMouseDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            const rect = e.currentTarget.getBoundingClientRect();
                            setMenuPos({
                              top: rect.bottom + 4,
                              left: Math.max(8, rect.right - 140),
                            });
                            setOpenMenuId(openMenuId === row.id ? null : row.id);
                          }}
                          className="inline-grid h-8 w-8 place-items-center rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] hover:border-[#E8C16D] cursor-pointer"
                        >
                          <MoreHorizontal className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>

              <tfoot className="sticky bottom-0 bg-[#FAF7F0] dark:bg-[#080B11] border-t border-[#E7E0D2] dark:border-white/[0.08] font-bold">
                <tr>
                  <td className="py-2.5 px-3" />
                  {visibleCols.IndraftNo && <td className="py-2.5 px-3" />}
                  {visibleCols.Date && <td className="py-2.5 px-3" />}
                  {visibleCols.Party && <td className="py-2.5 px-3" />}
                  {visibleCols.PartyChallanNo && <td className="py-2.5 px-3" />}
                  {visibleCols.SalesQty && <td className="py-2.5 px-3" />}
                  {visibleCols.ReceivedQty && (
                    <td className="py-2.5 px-3 text-right">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-400">Sum.</span>
                        <span className="font-mono tabular-nums">
                          {totalReceivedSum.toFixed(2)}
                        </span>
                      </div>
                    </td>
                  )}
                  <td className="py-2.5 px-3" />
                </tr>
              </tfoot>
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

      {openMenuId &&
        menuPos &&
        activeMenuRecord &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            onMouseDown={(e) => e.stopPropagation()}
            style={{ top: menuPos.top, left: menuPos.left }}
            className="fixed z-50 w-36 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] p-1 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => {
                setOpenMenuId(null);
                router.push(`${BASE_PATH}/view/${activeMenuRecord.id}`);
              }}
              className="flex w-full items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
              <span>View</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setOpenMenuId(null);
                router.push(`${BASE_PATH}/create?edit=${activeMenuRecord.id}`);
              }}
              className="flex w-full items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setOpenMenuId(null);
                setDeleteTarget(activeMenuRecord);
              }}
              className="flex w-full items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-semibold text-rose-500 hover:bg-rose-500/10 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          </div>,
          document.body
        )}

      <DeleteConfirmModal
        open={Boolean(deleteTarget)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
        loading={Boolean(deletingId)}
        title="Delete Indraft"
        description={`Are you sure you want to delete ${deleteTarget?.indraftNo || "this indraft"}?`}
      />
    </DashboardLayout>
  );
}
