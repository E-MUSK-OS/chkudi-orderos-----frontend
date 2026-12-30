"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  BadgePercent,
  Calculator,
  Check,
  Columns3,
  Eye,
  FileText,
  Filter,
  MoreHorizontal,
  Pencil,
  Plus,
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
  PreFinishingDiscountDebitNoteRecord,
  preFinishingDiscountDebitNoteService,
} from "./services/preFinishingDiscountDebitNote.service";

function fmtDate(val?: string | null): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val).slice(0, 10);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

function fmtMoney(n: number | string | undefined): string {
  return `₹ ${Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

const COLS_LIST = [
  "DdnNo",
  "Date",
  "Party",
  "PartyBillNo",
  "InvoiceType",
  "Qty",
  "NetAmount",
] as const;

type ColKey = (typeof COLS_LIST)[number];

const COL_LABELS: Record<ColKey, string> = {
  DdnNo: "DDN No.",
  Date: "Date.",
  Party: "Party.",
  PartyBillNo: "Party Bill No.",
  InvoiceType: "Invoice Type.",
  Qty: "Qty.",
  NetAmount: "Net Amount.",
};

export default function PreFinishingDiscountDebitNoteView() {
  const router = useRouter();
  const [records, setRecords] = useState<PreFinishingDiscountDebitNoteRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] =
    useState<PreFinishingDiscountDebitNoteRecord | null>(null);

  // Filters
  const [partyBillFilter, setPartyBillFilter] = useState("");
  const [partyFilter, setPartyFilter] = useState("");
  const [invoiceTypeFilter, setInvoiceTypeFilter] = useState("");
  const [dateRange, setDateRange] = useState<{ start: Date | null; end: Date | null }>({
    start: null,
    end: null,
  });
  const [globalSearch, setGlobalSearch] = useState("");

  // Columns
  const [visibleCols, setVisibleCols] = useState<Record<ColKey, boolean>>({
    DdnNo: true,
    Date: true,
    Party: true,
    PartyBillNo: true,
    InvoiceType: true,
    Qty: true,
    NetAmount: true,
  });
  const [colsOpen, setColsOpen] = useState(false);
  const colsRef = useRef<HTMLDivElement | null>(null);

  // Row Actions Menu
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number }>({
    top: 0,
    left: 0,
  });

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(20);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await preFinishingDiscountDebitNoteService.getAll();
      setRecords(Array.isArray(data.debitNotes) ? data.debitNotes : []);
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Failed to load discount debit notes"
      );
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
      const target = e.target as HTMLElement | null;
      if (!target?.closest("[data-pfddn-menu]") && !target?.closest("[data-pfddn-portal]")) {
        setOpenMenuId(null);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const filtered = useMemo(() => {
    const pb = partyBillFilter.trim().toLowerCase();
    const pr = partyFilter.trim().toLowerCase();
    const gs = globalSearch.trim().toLowerCase();

    return records.filter((r) => {
      if (pb && !String(r.partyBillNo || "").toLowerCase().includes(pb)) return false;
      if (pr && !String(r.partyName || "").toLowerCase().includes(pr)) return false;
      if (invoiceTypeFilter && r.invoiceType !== invoiceTypeFilter) return false;
      if (dateRange.start || dateRange.end) {
        const d = new Date(r.ddnDate);
        if (!Number.isNaN(d.getTime())) {
          if (dateRange.start) {
            const s = new Date(dateRange.start);
            s.setHours(0, 0, 0, 0);
            if (d < s) return false;
          }
          if (dateRange.end) {
            const en = new Date(dateRange.end);
            en.setHours(23, 59, 59, 999);
            if (d > en) return false;
          }
        }
      }
      if (gs) {
        const blob = `${r.ddnNo} ${r.partyName} ${r.partyBillNo} ${r.invoiceNo} ${r.invoiceType}`.toLowerCase();
        if (!blob.includes(gs)) return false;
      }
      return true;
    });
  }, [records, partyBillFilter, partyFilter, invoiceTypeFilter, dateRange, globalSearch]);

  const paginated = useMemo(() => {
    const start = (currentPage - 1) * rowsPerPage;
    return filtered.slice(start, start + rowsPerPage);
  }, [filtered, currentPage, rowsPerPage]);

  const totalQty = useMemo(
    () => filtered.reduce((acc, r) => acc + (Number(r.totalQty) || 0), 0),
    [filtered]
  );

  const totalNetAmount = useMemo(
    () => filtered.reduce((acc, r) => acc + (Number(r.netAmount) || 0), 0),
    [filtered]
  );

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setDeletingId(deleteTarget.id);
      await preFinishingDiscountDebitNoteService.remove(deleteTarget.id);
      toast.success(`Discount Debit Note ${deleteTarget.ddnNo} deleted.`);
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete");
    } finally {
      setDeletingId(null);
    }
  };

  const activeMenuRow = useMemo(
    () => records.find((r) => r.id === openMenuId) || null,
    [records, openMenuId]
  );

  return (
    <DashboardLayout fitViewport title="Discount Debit Note [ Pre Finishing ]">
      <div className="h-full min-h-0 flex flex-col gap-3 overflow-hidden font-sans min-w-0 w-full">
        {/* Header Card */}
        <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
              <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/40 shrink-0">
                <BadgePercent className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
              </div>
              <div className="space-y-1 min-w-0">
                <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black text-[#0A0E1A] dark:text-white tracking-tight truncate">
                  Discount Debit Note [ Pre Finishing ]
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 truncate">
                  Manage Pre Finishing discount debit notes
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                router.push(
                  "/dashboard/production/in-house/pre-finishing/discount-debit-note/create"
                )
              }
              className="inline-flex w-full md:w-auto min-h-[40px] min-[425px]:h-11 items-center justify-center gap-1.5 rounded-2xl border border-transparent bg-[#E8C16D] dark:bg-[#F5C451] px-4 sm:px-5 text-xs min-[425px]:text-sm font-bold text-[#0A0E1A] dark:text-[#080B11] transition-all shadow-xs hover:bg-[#d4af5a] dark:hover:bg-[#e0b040] active:scale-[0.98] cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4 stroke-[2.75]" />
              <span>Create</span>
            </button>
          </div>
        </section>

        {/* Filter Bar */}
        <section className="relative shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3 sm:p-3.5 shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-10 h-10 rounded-full border border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] flex items-center justify-center text-[#B88728] dark:text-[#E8C16D] shrink-0">
              <Filter className="w-4 h-4" />
            </div>

            <div className="relative flex-1 min-w-[140px] xl:flex-none xl:w-44">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={partyBillFilter}
                onChange={(e) => {
                  setPartyBillFilter(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Party Bill No"
                className="h-10 w-full pl-8 pr-3 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
              />
            </div>

            <div className="relative flex-1 min-w-[140px] xl:flex-none xl:w-44">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={partyFilter}
                onChange={(e) => {
                  setPartyFilter(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Party"
                className="h-10 w-full pl-8 pr-3 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
              />
            </div>

            <div className="w-40 shrink-0">
              <ThemeSelectDropdown
                value={invoiceTypeFilter}
                onChange={(v) => {
                  setInvoiceTypeFilter(v);
                  setCurrentPage(1);
                }}
                options={[
                  { value: "", label: "All Invoice Type" },
                  { value: "Tax Invoice", label: "Tax Invoice" },
                  { value: "Retail Invoice", label: "Retail Invoice" },
                  { value: "URD Tax Invoice", label: "URD Tax Invoice" },
                ]}
                placeholder="Invoice Type"
                usePortal
                className="w-full"
                buttonClassName="w-full justify-between !h-10 !min-h-0 !py-0 px-3 text-xs rounded-full border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11]"
              />
            </div>

            <div className="w-48 shrink-0">
              <DateRangePicker
                from={dateRange.start ?? undefined}
                to={dateRange.end ?? undefined}
                onChange={({ from, to }) => {
                  setDateRange({ start: from ?? null, end: to ?? null });
                  setCurrentPage(1);
                }}
                onClear={() => {
                  setDateRange({ start: null, end: null });
                  setCurrentPage(1);
                }}
                placeholder="Select Date"
                className="w-full"
              />
            </div>

            <div className="flex items-center gap-2 ml-auto">
              <div className="relative w-44">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={globalSearch}
                  onChange={(e) => {
                    setGlobalSearch(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Global search..."
                  className="h-10 w-full pl-8 pr-3 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                />
              </div>

              <div className="relative shrink-0" ref={colsRef}>
                <button
                  type="button"
                  onClick={() => setColsOpen((o) => !o)}
                  className="inline-flex items-center gap-1.5 h-10 px-3 rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-xs font-semibold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer whitespace-nowrap"
                >
                  <Columns3 className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                  <span>Columns</span>
                </button>
                {colsOpen && (
                  <div className="absolute right-0 mt-1.5 w-48 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] shadow-xl p-1.5 z-30">
                    {COLS_LIST.map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() =>
                          setVisibleCols((p) => ({ ...p, [k]: !p[k] }))
                        }
                        className="w-full flex items-center justify-between px-3 py-1.5 rounded-xl text-xs font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
                      >
                        <span>{COL_LABELS[k]}</span>
                        {visibleCols[k] && (
                          <Check className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Table Card */}
        <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden flex min-h-0 flex-1 flex-col">
          <div className="overflow-auto flex-1 min-h-0 custom-scrollbar">
            <table className="w-full text-left border-collapse min-w-[820px]">
              <thead className="sticky top-0 z-10">
                <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-xs lg:text-sm font-bold uppercase tracking-wider text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap">
                  <th className="py-3 px-3.5 w-12">No.</th>
                  {visibleCols.DdnNo && <th className="py-3 px-3.5">DDN No.</th>}
                  {visibleCols.Date && <th className="py-3 px-3.5">Date.</th>}
                  {visibleCols.Party && <th className="py-3 px-3.5">Party.</th>}
                  {visibleCols.PartyBillNo && (
                    <th className="py-3 px-3.5">Party Bill No.</th>
                  )}
                  {visibleCols.InvoiceType && (
                    <th className="py-3 px-3.5">Invoice Type.</th>
                  )}
                  {visibleCols.Qty && (
                    <th className="py-3 px-3.5 text-right">
                      <span className="inline-flex items-center justify-end gap-1">
                        <Calculator className="w-3 h-3" />
                        <span>Qty.</span>
                      </span>
                    </th>
                  )}
                  {visibleCols.NetAmount && (
                    <th className="py-3 px-3.5 text-right">
                      <span className="inline-flex items-center justify-end gap-1">
                        <Calculator className="w-3 h-3" />
                        <span>Net Amount.</span>
                      </span>
                    </th>
                  )}
                  <th className="py-3 px-3.5 text-center w-14">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05] text-xs">
                {loading ? (
                  <tr>
                    <td colSpan={9} className="py-16 text-center text-slate-400">
                      Loading Discount Debit Notes...
                    </td>
                  </tr>
                ) : paginated.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-16 text-center">
                      <div className="flex flex-col items-center justify-center gap-2 text-slate-400">
                        <div className="grid h-11 w-11 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/30">
                          <FileText className="w-5 h-5" />
                        </div>
                        <p className="text-xs font-semibold">No data available</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  paginated.map((row, idx) => {
                    const rowNo = (currentPage - 1) * rowsPerPage + idx + 1;
                    return (
                      <tr
                        key={row.id}
                        className="hover:bg-[#FFF9EC]/45 dark:hover:bg-white/[0.02] transition-colors"
                      >
                        <td className="py-3 px-3.5 text-slate-500 dark:text-slate-400 font-medium">
                          {rowNo}
                        </td>
                        {visibleCols.DdnNo && (
                          <td className="py-3 px-3.5">
                            <button
                              type="button"
                              onClick={() =>
                                router.push(
                                  `/dashboard/production/in-house/pre-finishing/discount-debit-note/view/${row.id}`
                                )
                              }
                              className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/40 hover:underline cursor-pointer"
                            >
                              {row.ddnNo}
                            </button>
                          </td>
                        )}
                        {visibleCols.Date && (
                          <td className="py-3 px-3.5 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {fmtDate(row.ddnDate)}
                          </td>
                        )}
                        {visibleCols.Party && (
                          <td className="py-3 px-3.5 font-medium text-[#0A0E1A] dark:text-slate-200">
                            {row.partyName || "-"}
                          </td>
                        )}
                        {visibleCols.PartyBillNo && (
                          <td className="py-3 px-3.5 font-mono text-slate-700 dark:text-slate-300">
                            {row.partyBillNo || "-"}
                          </td>
                        )}
                        {visibleCols.InvoiceType && (
                          <td className="py-3 px-3.5 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {row.invoiceType || "-"}
                          </td>
                        )}
                        {visibleCols.Qty && (
                          <td className="py-3 px-3.5 text-right font-semibold text-[#0A0E1A] dark:text-white tabular-nums">
                            {Number(row.totalQty || 0).toFixed(2)}
                          </td>
                        )}
                        {visibleCols.NetAmount && (
                          <td className="py-3 px-3.5 text-right font-semibold text-[#0A0E1A] dark:text-white tabular-nums whitespace-nowrap">
                            {fmtMoney(row.netAmount)}
                          </td>
                        )}
                        <td className="py-3 px-3.5 text-center">
                          <button
                            type="button"
                            data-pfddn-menu
                            disabled={deletingId === row.id}
                            onClick={(e) => {
                              if (openMenuId === row.id) {
                                setOpenMenuId(null);
                                return;
                              }
                              const rect = e.currentTarget.getBoundingClientRect();
                              setMenuPos({
                                top: rect.bottom + 6,
                                left: Math.min(
                                  window.innerWidth - 176,
                                  Math.max(12, rect.right - 160)
                                ),
                              });
                              setOpenMenuId(row.id);
                            }}
                            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/[0.06] text-slate-500 dark:text-slate-400 cursor-pointer"
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>

              <tfoot>
                <tr className="bg-[#FEFAEE]/70 dark:bg-[#080B11] border-t border-[#E7E0D2] dark:border-white/[0.08] text-xs font-bold text-[#0A0E1A] dark:text-white">
                  <td
                    colSpan={
                      1 +
                      (visibleCols.DdnNo ? 1 : 0) +
                      (visibleCols.Date ? 1 : 0) +
                      (visibleCols.Party ? 1 : 0) +
                      (visibleCols.PartyBillNo ? 1 : 0) +
                      (visibleCols.InvoiceType ? 1 : 0)
                    }
                    className="py-2.5 px-4"
                  >
                    Total. {filtered.length}
                  </td>
                  {visibleCols.Qty && (
                    <td className="py-2.5 px-3 text-right font-mono">
                      <span className="text-slate-400 mr-1.5 font-sans font-semibold">
                        Sum.
                      </span>
                      {totalQty.toFixed(2)}
                    </td>
                  )}
                  {visibleCols.NetAmount && (
                    <td className="py-2.5 px-3 text-right font-mono text-[#B88728] dark:text-[#E8C16D] whitespace-nowrap">
                      <span className="text-slate-400 mr-1.5 font-sans font-semibold">
                        Sum.
                      </span>
                      {totalNetAmount.toLocaleString("en-IN", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </td>
                  )}
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>

          <Pagination
            page={currentPage}
            totalPages={Math.max(1, Math.ceil(filtered.length / rowsPerPage))}
            totalRecords={filtered.length}
            pageSize={rowsPerPage}
            itemName="entries"
            variant="theme"
            onPageChange={setCurrentPage}
            onPageSizeChange={(n: number) => {
              setRowsPerPage(n);
              setCurrentPage(1);
            }}
            className="shrink-0 px-3 sm:px-6 py-3 border-t border-[#E7E0D2]/70 dark:border-white/[0.08] bg-[#FEFAEE]/40 dark:bg-[#080B11]/40"
          />
        </section>
      </div>

      {openMenuId &&
        activeMenuRow &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            data-pfddn-portal
            style={{ top: menuPos.top, left: menuPos.left }}
            className="fixed z-50 w-40 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] shadow-2xl p-1.5 space-y-0.5"
          >
            <button
              type="button"
              onClick={() => {
                const id = activeMenuRow.id;
                setOpenMenuId(null);
                router.push(
                  `/dashboard/production/in-house/pre-finishing/discount-debit-note/view/${id}`
                );
              }}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
              <span>View</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const id = activeMenuRow.id;
                setOpenMenuId(null);
                router.push(
                  `/dashboard/production/in-house/pre-finishing/discount-debit-note/create?edit=${id}`
                );
              }}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const target = activeMenuRow;
                setOpenMenuId(null);
                setDeleteTarget(target);
              }}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          </div>,
          document.body
        )}

      <DeleteConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Discount Debit Note"
        itemLabel={deleteTarget?.ddnNo}
        loading={Boolean(deleteTarget && deletingId === deleteTarget.id)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </DashboardLayout>
  );
}
