"use client";

import React, { useEffect, useMemo, useState } from "react";
import type { MouseEvent as ReactMouseEvent } from "react";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import {
  Check,
  Columns3,
  Ellipsis,
  Eye,
  FileMinus,
  Filter,
  FilterX,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import DateRangePicker from "@/components/ui/DateRangePicker";
import DeleteConfirmModal from "@/components/ui/DeleteConfirmModal";
import Pagination from "@/components/ui/Pagination";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import {
  preJobWorkDebitNoteService,
  type PreJobWorkDebitNoteRecord,
} from "./services/preJobWorkDebitNote.service";

const panel =
  "rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm";

const ALL_COLUMNS = [
  "dnNo",
  "date",
  "party",
  "partyBillNo",
  "invoiceType",
  "qty",
  "netAmount",
] as const;
type ColumnKey = (typeof ALL_COLUMNS)[number];

const COLUMN_LABELS: Record<ColumnKey, string> = {
  dnNo: "DN No.",
  date: "Date.",
  party: "Party.",
  partyBillNo: "Party Bill No.",
  invoiceType: "Invoice Type.",
  qty: "Qty.",
  netAmount: "Net Amount.",
};

function fmtDate(val?: string | null): string {
  if (!val) return "-";
  const trimmed = String(val).trim();
  if (/^\d{2}-\d{2}-\d{4}$/.test(trimmed)) return trimmed;
  const ymd = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (ymd) return `${ymd[3]}-${ymd[2]}-${ymd[1]}`;
  const d = new Date(trimmed);
  if (Number.isNaN(d.getTime())) return trimmed;
  return `${String(d.getDate()).padStart(2, "0")}-${String(
    d.getMonth() + 1
  ).padStart(2, "0")}-${d.getFullYear()}`;
}

function parseDateMs(val?: string | null): number | null {
  if (!val) return null;
  const s = String(val).trim();
  const dmy = s.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (dmy) {
    return new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1])).getTime();
  }
  const ymd = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (ymd) {
    return new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3])).getTime();
  }
  const t = new Date(s).getTime();
  return Number.isNaN(t) ? null : t;
}

function fmtMoney(n: number | undefined | null): string {
  return `₹ ${Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function fmtQty(n: number | undefined | null): string {
  return Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function PreJobWorkDebitNoteView() {
  const router = useRouter();
  const [records, setRecords] = useState<PreJobWorkDebitNoteRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [billFilter, setBillFilter] = useState("");
  const [partyFilter, setPartyFilter] = useState("");
  const [invoiceTypeFilter, setInvoiceTypeFilter] = useState("All");
  const [dateFrom, setDateFrom] = useState<Date | undefined>(undefined);
  const [dateTo, setDateTo] = useState<Date | undefined>(undefined);

  const [visibleCols, setVisibleCols] = useState<Record<ColumnKey, boolean>>({
    dnNo: true,
    date: true,
    party: true,
    partyBillNo: true,
    invoiceType: true,
    qty: true,
    netAmount: true,
  });
  const [columnsOpen, setColumnsOpen] = useState(false);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const [menuState, setMenuState] = useState<{
    id: string;
    top: number;
    left: number;
  } | null>(null);

  const [deleteTarget, setDeleteTarget] =
    useState<PreJobWorkDebitNoteRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await preJobWorkDebitNoteService.getAll();
        if (active) {
          setRecords(Array.isArray(data.debitNotes) ? data.debitNotes : []);
        }
      } catch (err) {
        if (active) {
          toast.error(
            err instanceof Error
              ? err.message
              : "Failed to load Pre Job Work Debit Notes"
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!menuState) return;
    const close = () => setMenuState(null);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    window.addEventListener("click", close);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
      window.removeEventListener("click", close);
    };
  }, [menuState]);

  const filtered = useMemo(() => {
    const billQ = billFilter.trim().toLowerCase();
    const partyQ = partyFilter.trim().toLowerCase();
    const dFrom = dateFrom
      ? new Date(
          dateFrom.getFullYear(),
          dateFrom.getMonth(),
          dateFrom.getDate()
        ).getTime()
      : null;
    const dTo = dateTo
      ? new Date(
          dateTo.getFullYear(),
          dateTo.getMonth(),
          dateTo.getDate(),
          23,
          59,
          59,
          999
        ).getTime()
      : null;

    return records.filter((rec) => {
      if (billQ && !(rec.partyBillNo || "").toLowerCase().includes(billQ)) {
        return false;
      }
      if (partyQ && !(rec.partyName || "").toLowerCase().includes(partyQ)) {
        return false;
      }
      if (
        invoiceTypeFilter !== "All" &&
        (rec.invoiceType || "").toLowerCase() !==
          invoiceTypeFilter.toLowerCase()
      ) {
        return false;
      }
      if (dFrom !== null || dTo !== null) {
        const ms = parseDateMs(rec.dnDate);
        if (ms === null) return false;
        if (dFrom !== null && ms < dFrom) return false;
        if (dTo !== null && ms > dTo) return false;
      }
      return true;
    });
  }, [records, billFilter, partyFilter, invoiceTypeFilter, dateFrom, dateTo]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, safePage, pageSize]);

  const totalQtySum = useMemo(
    () => filtered.reduce((s, r) => s + Number(r.totalQty || 0), 0),
    [filtered]
  );

  const hasActiveFilters = Boolean(
    billFilter.trim() ||
      partyFilter.trim() ||
      invoiceTypeFilter !== "All" ||
      dateFrom ||
      dateTo
  );

  const handleReset = () => {
    setBillFilter("");
    setPartyFilter("");
    setInvoiceTypeFilter("All");
    setDateFrom(undefined);
    setDateTo(undefined);
    setPage(1);
  };

  const handleOpenMenu = (
    e: ReactMouseEvent<HTMLButtonElement>,
    id: string
  ) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    setMenuState((prev) =>
      prev?.id === id
        ? null
        : {
            id,
            top: rect.bottom + 6,
            left: Math.min(
              window.innerWidth - 170,
              Math.max(12, rect.right - 150)
            ),
          }
    );
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await preJobWorkDebitNoteService.remove(deleteTarget.id);
      setRecords((prev) => prev.filter((r) => r.id !== deleteTarget.id));
      toast.success(`Deleted ${deleteTarget.dnNo}`);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Failed to delete Pre Job Work Debit Note"
      );
    } finally {
      setDeleting(false);
    }
  };

  const activeMenuRecord = menuState
    ? records.find((r) => r.id === menuState.id) || null
    : null;

  return (
    <DashboardLayout title="Debit Note [ Pre Job Work ]">
      <div className="flex h-[calc(100dvh-140px)] min-h-0 flex-col gap-3 overflow-hidden">
        {/* Header */}
        <div
          className={`${panel} shrink-0 px-5 py-4 flex flex-wrap items-center justify-between gap-3`}
        >
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center shrink-0">
              <FileMinus className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-[#111827] dark:text-white">
                Debit Note [ Pre Job Work ]
              </h1>
              <p className="text-xs sm:text-sm text-[#6B7280] dark:text-[#9CA3AF]">
                Manage Pre Job Work Debit Note.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              router.push(
                "/dashboard/production/out-side/pre-job-work/debit-note/create"
              )
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#F4D37C] hover:bg-[#e9c461] text-[#111827] px-4 py-2 text-xs sm:text-sm font-semibold shadow-sm transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create</span>
          </button>
        </div>

        {/* Filter Bar */}
        <div
          className={`${panel} shrink-0 px-4 py-3 flex flex-wrap items-center justify-between gap-2.5`}
        >
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[260px]">
            <span className="inline-flex items-center justify-center w-10 h-10 rounded-full border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]">
              <Filter className="w-4 h-4" />
            </span>

            <div className="relative w-40">
              <Search className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={billFilter}
                onChange={(e) => {
                  setBillFilter(e.target.value);
                  setPage(1);
                }}
                placeholder="Party Bill No"
                className="w-full h-10 pl-8 pr-3 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-[#111827] dark:text-white placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#E8C16D]"
              />
            </div>

            <div className="relative w-40">
              <Search className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={partyFilter}
                onChange={(e) => {
                  setPartyFilter(e.target.value);
                  setPage(1);
                }}
                placeholder="Party"
                className="w-full h-10 pl-8 pr-3 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs text-[#111827] dark:text-white placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#E8C16D]"
              />
            </div>

            <div className="w-40">
              <ThemeSelectDropdown
                value={invoiceTypeFilter}
                onChange={(v) => {
                  setInvoiceTypeFilter(v);
                  setPage(1);
                }}
                options={[
                  { value: "All", label: "Invoice Type" },
                  { value: "Tax Invoice", label: "Tax Invoice" },
                  { value: "Retail Invoice", label: "Retail Invoice" },
                  { value: "URD Tax Invoice", label: "URD Tax Invoice" },
                ]}
                usePortal
                className="w-full"
                buttonClassName="h-10 sm:h-10 w-full justify-between rounded-full border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs px-3.5"
              />
            </div>

            <div className="w-44">
              <DateRangePicker
                from={dateFrom}
                to={dateTo}
                placeholder="Select Date"
                onChange={({ from, to }) => {
                  setDateFrom(from);
                  setDateTo(to);
                  setPage(1);
                }}
                onClear={() => {
                  setDateFrom(undefined);
                  setDateTo(undefined);
                  setPage(1);
                }}
                triggerClassName="h-10 sm:h-10 w-full sm:w-full min-w-0 sm:min-w-0 rounded-full border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs"
              />
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 h-10 px-3 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#111827] dark:hover:text-white hover:border-[#E8C16D] cursor-pointer"
              >
                <FilterX className="w-3.5 h-3.5" />
                <span>Clear Filters</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <button
                type="button"
                onClick={() => setColumnsOpen((o) => !o)}
                className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#0B0F1A] text-xs font-medium text-[#111827] dark:text-white hover:border-[#E8C16D] cursor-pointer"
              >
                <Columns3 className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                <span>Columns</span>
              </button>
              {columnsOpen && (
                <div className="absolute right-0 mt-1.5 w-48 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#131B2E] shadow-xl p-2 z-50 space-y-1">
                  {ALL_COLUMNS.map((col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() =>
                        setVisibleCols((prev) => ({
                          ...prev,
                          [col]: !prev[col],
                        }))
                      }
                      className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-[#111827] dark:text-white hover:bg-[#FAF7F0] dark:hover:bg-white/[0.06] cursor-pointer"
                    >
                      <span>{COLUMN_LABELS[col]}</span>
                      {visibleCols[col] && (
                        <Check className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleReset}
              title="Reset filters"
              className="inline-flex items-center justify-center w-10 h-10 rounded-full border border-rose-500/35 bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Table Card */}
        <div className={`${panel} flex min-h-0 flex-1 flex-col overflow-hidden`}>
          <div className="min-h-0 flex-1 overflow-auto rounded-t-2xl sm:rounded-t-3xl">
            <table className="w-full min-w-[980px] text-sm border-collapse">
              <thead className="sticky top-0 z-10">
                <tr className="bg-[#FAF7F0] dark:bg-[#080B11] text-xs font-bold uppercase tracking-wider text-[#B88728] dark:text-[#E8C16D] border-b border-[#E7E0D2] dark:border-white/[0.08]">
                  <th className="px-3 py-3 text-center font-bold w-12">
                    No.
                  </th>
                  {visibleCols.dnNo && (
                    <th className="px-3 py-3 text-left font-bold">DN No.</th>
                  )}
                  {visibleCols.date && (
                    <th className="px-3 py-3 text-left font-bold">Date.</th>
                  )}
                  {visibleCols.party && (
                    <th className="px-3 py-3 text-left font-bold">Party.</th>
                  )}
                  {visibleCols.partyBillNo && (
                    <th className="px-3 py-3 text-left font-bold">
                      Party Bill No.
                    </th>
                  )}
                  {visibleCols.invoiceType && (
                    <th className="px-3 py-3 text-left font-bold">
                      Invoice Type.
                    </th>
                  )}
                  {visibleCols.qty && (
                    <th className="px-3 py-3 text-right font-bold">Qty.</th>
                  )}
                  {visibleCols.netAmount && (
                    <th className="px-3 py-3 text-right font-bold">
                      Net Amount.
                    </th>
                  )}
                  <th className="px-3 py-3 text-center font-bold w-16">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06]">
                {loading ? (
                  <tr>
                    <td
                      colSpan={9}
                      className="px-4 py-16 text-center text-[#6B7280] dark:text-[#9CA3AF]"
                    >
                      Loading Pre Job Work Debit Notes...
                    </td>
                  </tr>
                ) : paged.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-16 text-center">
                      <div className="flex flex-col items-center justify-center gap-2.5">
                        <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/35 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] flex items-center justify-center">
                          <FileMinus className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF]">
                          No data available
                        </span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  paged.map((rec, idx) => {
                    const rowNo = (safePage - 1) * pageSize + idx + 1;
                    return (
                      <tr
                        key={rec.id}
                        className="hover:bg-[#FAF7F0]/60 dark:hover:bg-white/[0.02] transition-colors"
                      >
                        <td className="px-3 py-2.5 text-center text-[#6B7280] dark:text-[#9CA3AF] font-medium">
                          {rowNo}
                        </td>
                        {visibleCols.dnNo && (
                          <td className="px-3 py-2.5 font-semibold text-[#111827] dark:text-white whitespace-nowrap">
                            {rec.dnNo}
                          </td>
                        )}
                        {visibleCols.date && (
                          <td className="px-3 py-2.5 text-[#374151] dark:text-[#D1D5DB] whitespace-nowrap">
                            {fmtDate(rec.dnDate)}
                          </td>
                        )}
                        {visibleCols.party && (
                          <td className="px-3 py-2.5 font-medium text-[#111827] dark:text-white">
                            {rec.partyName || "-"}
                          </td>
                        )}
                        {visibleCols.partyBillNo && (
                          <td className="px-3 py-2.5 text-[#374151] dark:text-[#D1D5DB] whitespace-nowrap">
                            {rec.partyBillNo || "-"}
                          </td>
                        )}
                        {visibleCols.invoiceType && (
                          <td className="px-3 py-2.5 text-[#374151] dark:text-[#D1D5DB] whitespace-nowrap">
                            {rec.invoiceType || "Tax Invoice"}
                          </td>
                        )}
                        {visibleCols.qty && (
                          <td className="px-3 py-2.5 text-right font-semibold text-[#111827] dark:text-white whitespace-nowrap">
                            {fmtQty(rec.totalQty)}
                          </td>
                        )}
                        {visibleCols.netAmount && (
                          <td className="px-3 py-2.5 text-right font-semibold text-[#111827] dark:text-white whitespace-nowrap">
                            {fmtMoney(rec.netAmount)}
                          </td>
                        )}
                        <td className="px-3 py-2.5 text-center">
                          <button
                            type="button"
                            onClick={(e) => handleOpenMenu(e, rec.id)}
                            className="inline-flex items-center justify-center w-7 h-7 rounded-lg text-[#6B7280] dark:text-[#9CA3AF] hover:bg-[#FAF7F0] dark:hover:bg-white/[0.08] hover:text-[#111827] dark:hover:text-white cursor-pointer"
                          >
                            <Ellipsis className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              <tfoot className="sticky bottom-0 z-10">
                <tr className="bg-[#FAF7F0] dark:bg-[#080B11] border-t border-[#E7E0D2] dark:border-white/[0.08] font-bold text-[#111827] dark:text-white">
                  <td className="px-3 py-2.5 text-left" colSpan={2}>
                    Total. {filtered.length}
                  </td>
                  {visibleCols.date && <td />}
                  {visibleCols.party && <td />}
                  {visibleCols.partyBillNo && <td />}
                  {visibleCols.invoiceType && <td />}
                  {visibleCols.qty && (
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      <span className="text-[10px] text-[#6B7280] dark:text-[#9CA3AF] font-semibold mr-1">
                        Sum.
                      </span>
                      {fmtQty(totalQtySum)}
                    </td>
                  )}
                  {visibleCols.netAmount && <td />}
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
            onPageChange={(p) => setPage(p)}
            onPageSizeChange={(n: number) => {
              setPageSize(n);
              setPage(1);
            }}
            variant="theme"
            className="shrink-0 border-t border-[#E7E0D2] dark:border-white/[0.08] px-4 py-3"
          />
        </div>
      </div>

      {menuState &&
        activeMenuRecord &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            style={{ top: menuState.top, left: menuState.left }}
            onClick={(e) => e.stopPropagation()}
            className="fixed z-[9999] w-[152px] rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#111827] shadow-2xl p-1.5"
          >
            <button
              type="button"
              onClick={() => {
                setMenuState(null);
                router.push(
                  `/dashboard/production/out-side/pre-job-work/debit-note/view/${activeMenuRecord.id}`
                );
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-slate-400" />
              <span>View</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuState(null);
                router.push(
                  `/dashboard/production/out-side/pre-job-work/debit-note/create?id=${activeMenuRecord.id}`
                );
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5 text-slate-400" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuState(null);
                setDeleteTarget(activeMenuRecord);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          </div>,
          document.body
        )}

      <DeleteConfirmModal
        open={Boolean(deleteTarget)}
        onCancel={() => !deleting && setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title="Delete Pre Job Work Debit Note"
        itemLabel={deleteTarget?.dnNo}
        loading={deleting}
      />
    </DashboardLayout>
  );
}
