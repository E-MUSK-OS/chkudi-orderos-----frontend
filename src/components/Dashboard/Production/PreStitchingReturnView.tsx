"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  Calculator,
  Check,
  CheckSquare,
  Columns3,
  Eye,
  FileText,
  Filter,
  MoreHorizontal,
  Pencil,
  Plus,
  QrCode,
  RotateCcw,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import DateRangePicker from "@/components/ui/DateRangePicker";
import Pagination from "@/components/ui/Pagination";
import {
  PreStitchingReturnRecord,
  preStitchingReturnService,
} from "./services/preStitchingReturn.service";

function fmtDate(val?: string | null): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "-";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`;
}

const COLS_LIST = [
  "PsrNo",
  "LotProduct",
  "Date",
  "Party",
  "WorksiteType",
  "ProcessName",
  "ReturnQty",
  "ShortQty",
  "PreparedBy",
  "Status",
] as const;

type ColKey = (typeof COLS_LIST)[number];

const COL_LABELS: Record<ColKey, string> = {
  PsrNo: "PSR No.",
  LotProduct: "Lot No. & Product SKU.",
  Date: "Date.",
  Party: "Party.",
  WorksiteType: "Worksite Type.",
  ProcessName: "Process Name.",
  ReturnQty: "Return Qty.",
  ShortQty: "Short Qty.",
  PreparedBy: "Prepared By.",
  Status: "Status.",
};

export default function PreStitchingReturnView() {
  const router = useRouter();
  const [returns, setReturns] = useState<PreStitchingReturnRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Filters
  const [productSkuFilter, setProductSkuFilter] = useState("");
  const [lotNoFilter, setLotNoFilter] = useState("");
  const [partyFilter, setPartyFilter] = useState("");
  const [processFilter, setProcessFilter] = useState("");
  const [dateRange, setDateRange] = useState<{ start: Date | null; end: Date | null }>({
    start: null,
    end: null,
  });
  const [globalSearch, setGlobalSearch] = useState("");

  // Columns visibility
  const [visibleCols, setVisibleCols] = useState<Record<ColKey, boolean>>({
    PsrNo: true,
    LotProduct: true,
    Date: true,
    Party: true,
    WorksiteType: true,
    ProcessName: true,
    ReturnQty: true,
    ShortQty: true,
    PreparedBy: true,
    Status: true,
  });
  const [colsOpen, setColsOpen] = useState(false);
  const colsBtnRef = useRef<HTMLButtonElement | null>(null);
  const colsMenuRef = useRef<HTMLDivElement | null>(null);

  // Row Actions menu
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
      const data = await preStitchingReturnService.getAll();
      setReturns(Array.isArray(data.returns) ? data.returns : []);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to load pre stitching returns"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (
        colsOpen &&
        colsBtnRef.current &&
        !colsBtnRef.current.contains(target) &&
        colsMenuRef.current &&
        !colsMenuRef.current.contains(target)
      ) {
        setColsOpen(false);
      }
      if (openMenuId && !target.closest("[data-psr-action-menu]")) {
        setOpenMenuId(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [colsOpen, openMenuId]);

  const filteredReturns = useMemo(() => {
    return returns.filter((row) => {
      const lotsArr = Array.isArray(row.lots) ? row.lots : [];
      const lotText = [row.lotNo, ...lotsArr.map((l) => l.lotNo || "")]
        .join(" ")
        .toLowerCase();
      const skuText = [row.productSku, ...lotsArr.map((l) => l.productSku || "")]
        .join(" ")
        .toLowerCase();
      const partyText = String(row.partyName || "").toLowerCase();
      const processText = String(row.processName || "").toLowerCase();

      if (
        productSkuFilter.trim() &&
        !skuText.includes(productSkuFilter.trim().toLowerCase())
      ) {
        return false;
      }
      if (lotNoFilter.trim() && !lotText.includes(lotNoFilter.trim().toLowerCase())) {
        return false;
      }
      if (partyFilter.trim() && !partyText.includes(partyFilter.trim().toLowerCase())) {
        return false;
      }
      if (
        processFilter.trim() &&
        !processText.includes(processFilter.trim().toLowerCase())
      ) {
        return false;
      }

      if (dateRange.start || dateRange.end) {
        const d = row.returnDate ? new Date(row.returnDate) : null;
        if (!d || Number.isNaN(d.getTime())) return false;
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

      if (globalSearch.trim()) {
        const q = globalSearch.trim().toLowerCase();
        const hay = [
          row.psrNo,
          lotText,
          skuText,
          partyText,
          row.worksiteType,
          processText,
          row.preparedBy,
          row.remarks,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [
    returns,
    productSkuFilter,
    lotNoFilter,
    partyFilter,
    processFilter,
    dateRange,
    globalSearch,
  ]);

  useEffect(() => {
    setCurrentPage(1);
  }, [
    productSkuFilter,
    lotNoFilter,
    partyFilter,
    processFilter,
    dateRange,
    globalSearch,
  ]);

  const paginatedReturns = useMemo(() => {
    const start = (currentPage - 1) * rowsPerPage;
    return filteredReturns.slice(start, start + rowsPerPage);
  }, [filteredReturns, currentPage, rowsPerPage]);

  const totalReturnQty = useMemo(
    () => filteredReturns.reduce((acc, r) => acc + (Number(r.returnQty) || 0), 0),
    [filteredReturns]
  );

  const totalShortQty = useMemo(
    () => filteredReturns.reduce((acc, r) => acc + (Number(r.shortQty) || 0), 0),
    [filteredReturns]
  );

  const allVisibleSelected =
    paginatedReturns.length > 0 &&
    paginatedReturns.every((r) => selectedIds.includes(r.id));

  const handleResetFilters = () => {
    setProductSkuFilter("");
    setLotNoFilter("");
    setPartyFilter("");
    setProcessFilter("");
    setDateRange({ start: null, end: null });
    setGlobalSearch("");
  };

  const handleDelete = async (row: PreStitchingReturnRecord) => {
    setOpenMenuId(null);
    if (!window.confirm(`Delete Pre Stitching Return ${row.psrNo}?`)) return;
    setDeletingId(row.id);
    try {
      await preStitchingReturnService.remove(row.id);
      toast.success(`Deleted ${row.psrNo}`);
      setReturns((prev) => prev.filter((item) => item.id !== row.id));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete return");
    } finally {
      setDeletingId(null);
    }
  };

  const toggleMenu = (e: React.MouseEvent<HTMLButtonElement>, id: string) => {
    e.stopPropagation();
    if (openMenuId === id) {
      setOpenMenuId(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    setMenuPos({
      top: rect.bottom + 6,
      left: Math.min(window.innerWidth - 176, Math.max(12, rect.right - 160)),
    });
    setOpenMenuId(id);
  };

  const activeMenuRow = useMemo(
    () => returns.find((r) => r.id === openMenuId) || null,
    [returns, openMenuId]
  );

  return (
    <DashboardLayout title="Return [ Pre Stitching ]">
      <div className="space-y-4 font-sans min-w-0 w-full">
        {/* Header Card */}
        <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="grid h-10 w-10 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/40 shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-black text-[#0A0E1A] dark:text-white tracking-tight truncate">
                Return [ Pre Stitching ]
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Manage Pre Stitching Return.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:justify-end">
            <button
              type="button"
              onClick={() =>
                router.push(
                  "/dashboard/production/in-house/pre-stitching/return/create?mode=scan"
                )
              }
              className="inline-flex items-center justify-center gap-2 rounded-xl sm:rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] hover:border-[#E8C16D] px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#0A0E1A] dark:text-white transition-colors cursor-pointer"
            >
              <span>Create By</span>
              <QrCode className="w-4 h-4 text-[#B88728] dark:text-[#E8C16D]" />
            </button>

            <button
              type="button"
              onClick={() =>
                router.push(
                  "/dashboard/production/in-house/pre-stitching/return/create?mode=manual"
                )
              }
              className="inline-flex items-center justify-center gap-2 rounded-xl sm:rounded-2xl bg-[#E8C16D] hover:bg-[#d4af5a] px-4 sm:px-5 py-2.5 text-xs sm:text-sm font-bold text-[#0A0E1A] shadow-sm transition-all active:scale-95 cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[2.75]" />
              <span>Create By Manual</span>
            </button>
          </div>
        </section>

        {/* Filter Card (Single Row on xl+) */}
        <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3 sm:p-3.5 shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
            <div className="grid h-9 w-9 place-items-center rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] shrink-0">
              <Filter className="w-4 h-4" />
            </div>

            <div className="relative flex-1 min-w-[115px] xl:flex-none">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={productSkuFilter}
                onChange={(e) => setProductSkuFilter(e.target.value)}
                placeholder="Product SKU"
                className="h-9 w-full xl:w-28 2xl:w-36 pl-8 pr-3 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 outline-none focus:border-[#E8C16D]"
              />
            </div>

            <div className="relative flex-1 min-w-[100px] xl:flex-none">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={lotNoFilter}
                onChange={(e) => setLotNoFilter(e.target.value)}
                placeholder="Lot No"
                className="h-9 w-full xl:w-24 2xl:w-32 pl-8 pr-3 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 outline-none focus:border-[#E8C16D]"
              />
            </div>

            <div className="relative flex-1 min-w-[110px] xl:flex-none">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={partyFilter}
                onChange={(e) => setPartyFilter(e.target.value)}
                placeholder="Party"
                className="h-9 w-full xl:w-24 2xl:w-32 pl-8 pr-3 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 outline-none focus:border-[#E8C16D]"
              />
            </div>

            <div className="relative flex-1 min-w-[110px] xl:flex-none">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={processFilter}
                onChange={(e) => setProcessFilter(e.target.value)}
                placeholder="Process"
                className="h-9 w-full xl:w-24 2xl:w-32 pl-8 pr-3 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 outline-none focus:border-[#E8C16D]"
              />
            </div>

            <div className="flex-1 min-w-[140px] xl:flex-none">
              <DateRangePicker
                from={dateRange.start ?? undefined}
                to={dateRange.end ?? undefined}
                onChange={({ from, to }) =>
                  setDateRange({ start: from ?? null, end: to ?? null })
                }
                onClear={() => setDateRange({ start: null, end: null })}
                placeholder="Select Date"
                triggerClassName="h-9 sm:h-9 py-0 w-full xl:w-auto sm:min-w-0 xl:min-w-[130px] 2xl:min-w-[180px] px-3.5 rounded-full text-xs border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
              />
            </div>

            <div className="flex items-center gap-2 w-full xl:w-auto xl:ml-auto flex-wrap md:flex-nowrap">
              <div className="relative flex-1 min-w-[140px] xl:flex-none">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  placeholder="Global search.."
                  className="h-9 w-full xl:w-32 2xl:w-44 pl-8 pr-3 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 outline-none focus:border-[#E8C16D]"
                />
              </div>

              <div className="relative">
                <button
                  ref={colsBtnRef}
                  type="button"
                  onClick={() => setColsOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-xs font-semibold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer"
                >
                  <Columns3 className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                  <span>Columns</span>
                </button>

                {colsOpen && (
                  <div
                    ref={colsMenuRef}
                    className="absolute right-0 mt-1.5 w-56 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] shadow-2xl z-40 p-1.5 space-y-0.5"
                  >
                    {COLS_LIST.map((colKey) => (
                      <button
                        key={colKey}
                        type="button"
                        onClick={() =>
                          setVisibleCols((prev) => ({
                            ...prev,
                            [colKey]: !prev[colKey],
                          }))
                        }
                        className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] cursor-pointer"
                      >
                        <span>{COL_LABELS[colKey]}</span>
                        {visibleCols[colKey] && (
                          <Check className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  handleResetFilters();
                  loadData();
                }}
                title="Reset & Refresh"
                className="w-9 h-9 rounded-full border border-rose-200 dark:border-rose-500/30 bg-rose-50/70 dark:bg-rose-500/10 hover:bg-rose-100 dark:hover:bg-rose-500/20 flex items-center justify-center text-rose-500 transition-colors cursor-pointer shrink-0"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>

        {/* Table Card */}
        <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden">
          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full text-left border-collapse min-w-[1080px]">
              <thead>
                <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D] uppercase tracking-wider whitespace-nowrap">
                  <th className="py-3 px-3.5 w-12">No.</th>
                  <th className="py-3 px-2 w-10 text-center">
                    <input
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedIds(paginatedReturns.map((r) => r.id));
                        } else {
                          setSelectedIds([]);
                        }
                      }}
                      className="rounded border-slate-300 accent-[#E8C16D] cursor-pointer"
                    />
                  </th>
                  {visibleCols.PsrNo && <th className="py-3 px-3.5">PSR No.</th>}
                  {visibleCols.LotProduct && (
                    <th className="py-3 px-3.5">Lot No. &amp; Product SKU.</th>
                  )}
                  {visibleCols.Date && <th className="py-3 px-3.5">Date.</th>}
                  {visibleCols.Party && <th className="py-3 px-3.5">Party.</th>}
                  {visibleCols.WorksiteType && (
                    <th className="py-3 px-3.5">Worksite Type.</th>
                  )}
                  {visibleCols.ProcessName && (
                    <th className="py-3 px-3.5">Process Name.</th>
                  )}
                  {visibleCols.ReturnQty && (
                    <th className="py-3 px-3.5 text-right">
                      <span className="inline-flex items-center justify-end gap-1">
                        <Calculator className="w-3 h-3" />
                        <span>Return Qty.</span>
                      </span>
                    </th>
                  )}
                  {visibleCols.ShortQty && (
                    <th className="py-3 px-3.5 text-right">
                      <span className="inline-flex items-center justify-end gap-1">
                        <Calculator className="w-3 h-3" />
                        <span>Short Qty.</span>
                      </span>
                    </th>
                  )}
                  {visibleCols.PreparedBy && (
                    <th className="py-3 px-3.5">Prepared By.</th>
                  )}
                  {visibleCols.Status && (
                    <th className="py-3 px-3.5 text-center">Status.</th>
                  )}
                  <th className="py-3 px-3.5 text-center w-14">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05] text-xs">
                {loading ? (
                  <tr>
                    <td
                      colSpan={13}
                      className="py-16 text-center text-xs text-slate-400"
                    >
                      Loading Pre Stitching Returns...
                    </td>
                  </tr>
                ) : paginatedReturns.length === 0 ? (
                  <tr>
                    <td colSpan={13} className="py-16 text-center">
                      <div className="flex flex-col items-center justify-center gap-2 text-slate-400">
                        <div className="grid h-11 w-11 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/30">
                          <FileText className="w-5 h-5" />
                        </div>
                        <p className="text-xs font-semibold">
                          No Pre Stitching Return records found
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  paginatedReturns.map((row, idx) => {
                    const rowNo = (currentPage - 1) * rowsPerPage + idx + 1;
                    const lotsArr =
                      Array.isArray(row.lots) && row.lots.length > 0
                        ? row.lots
                        : [
                            {
                              lotNo: row.lotNo,
                              productSku: row.productSku,
                            },
                          ];
                    const isChecked = selectedIds.includes(row.id);

                    return (
                      <tr
                        key={row.id}
                        className="hover:bg-[#FFF9EC]/45 dark:hover:bg-white/[0.02] transition-colors"
                      >
                        <td className="py-3 px-3.5 text-slate-500 dark:text-slate-400 font-medium">
                          {rowNo}
                        </td>

                        <td className="py-3 px-2 text-center">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedIds((prev) => [...prev, row.id]);
                              } else {
                                setSelectedIds((prev) =>
                                  prev.filter((id) => id !== row.id)
                                );
                              }
                            }}
                            className="rounded border-slate-300 accent-[#E8C16D] cursor-pointer"
                          />
                        </td>

                        {visibleCols.PsrNo && (
                          <td className="py-3 px-3.5">
                            <button
                              type="button"
                              onClick={() =>
                                router.push(
                                  `/dashboard/production/in-house/pre-stitching/return/view/${row.id}`
                                )
                              }
                              className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/40 hover:underline cursor-pointer"
                            >
                              {row.psrNo}
                            </button>
                          </td>
                        )}

                        {visibleCols.LotProduct && (
                          <td className="py-3 px-3.5">
                            <div className="space-y-1">
                              {lotsArr.map((l, lIdx) => (
                                <div key={`${row.id}-lot-${lIdx}`}>
                                  <div className="flex items-center gap-1.5 font-semibold text-[#0A0E1A] dark:text-white text-xs">
                                    <span
                                      className={`w-1.5 h-1.5 rounded-full ${
                                        row.status === "Closed"
                                          ? "bg-emerald-500"
                                          : "bg-rose-500"
                                      }`}
                                    />
                                    <span>{l.lotNo || "-"}</span>
                                  </div>
                                  <div className="text-[11px] text-slate-500 dark:text-slate-400 uppercase pl-3">
                                    {l.productSku || "-"}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </td>
                        )}

                        {visibleCols.Date && (
                          <td className="py-3 px-3.5 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {fmtDate(row.returnDate)}
                          </td>
                        )}

                        {visibleCols.Party && (
                          <td className="py-3 px-3.5 font-medium text-[#0A0E1A] dark:text-slate-200">
                            {row.partyName || "-"}
                          </td>
                        )}

                        {visibleCols.WorksiteType && (
                          <td className="py-3 px-3.5">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-slate-300">
                              {row.worksiteType || "Out Side"}
                            </span>
                          </td>
                        )}

                        {visibleCols.ProcessName && (
                          <td className="py-3 px-3.5 text-slate-700 dark:text-slate-300">
                            {row.processName || "-"}
                          </td>
                        )}

                        {visibleCols.ReturnQty && (
                          <td className="py-3 px-3.5 text-right tabular-nums">
                            <div className="font-bold text-[#0A0E1A] dark:text-white">
                              {Number(row.returnQty || 0)}
                            </div>
                            <div className="text-[9px] text-slate-400 font-semibold">
                              PCS
                            </div>
                          </td>
                        )}

                        {visibleCols.ShortQty && (
                          <td className="py-3 px-3.5 text-right tabular-nums">
                            <div className="font-bold text-[#0A0E1A] dark:text-white">
                              {Number(row.shortQty || 0)}
                            </div>
                            <div className="text-[9px] text-slate-400 font-semibold">
                              PCS
                            </div>
                          </td>
                        )}

                        {visibleCols.PreparedBy && (
                          <td className="py-3 px-3.5 text-slate-700 dark:text-slate-300">
                            {row.preparedBy || "-"}
                          </td>
                        )}

                        {visibleCols.Status && (
                          <td className="py-3 px-3.5 text-center">
                            <span
                              title={row.status || "Open"}
                              className="inline-flex items-center justify-center text-[#B88728] dark:text-[#E8C16D]"
                            >
                              <CheckSquare className="w-4 h-4" />
                            </span>
                          </td>
                        )}

                        <td className="py-3 px-3.5 text-center">
                          <button
                            type="button"
                            data-psr-action-menu
                            disabled={deletingId === row.id}
                            onClick={(e) => toggleMenu(e, row.id)}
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
                      2 +
                      (visibleCols.PsrNo ? 1 : 0) +
                      (visibleCols.LotProduct ? 1 : 0)
                    }
                    className="py-2.5 px-4"
                  >
                    Total. {filteredReturns.length}
                  </td>
                  {visibleCols.Date && <td />}
                  {visibleCols.Party && <td />}
                  {visibleCols.WorksiteType && <td />}
                  {visibleCols.ProcessName && <td />}
                  {visibleCols.ReturnQty && (
                    <td className="py-2.5 px-3 text-right font-mono">
                      <span className="text-slate-400 mr-1.5 font-sans font-semibold">
                        Sum.
                      </span>
                      {totalReturnQty.toFixed(2)}
                    </td>
                  )}
                  {visibleCols.ShortQty && (
                    <td className="py-2.5 px-3 text-right font-mono text-[#B88728] dark:text-[#E8C16D]">
                      <span className="text-slate-400 mr-1.5 font-sans font-semibold">
                        Sum.
                      </span>
                      {totalShortQty.toFixed(2)}
                    </td>
                  )}
                  {visibleCols.PreparedBy && <td />}
                  {visibleCols.Status && <td />}
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>

          <Pagination
            page={currentPage}
            totalPages={Math.max(1, Math.ceil(filteredReturns.length / rowsPerPage))}
            totalRecords={filteredReturns.length}
            pageSize={rowsPerPage}
            itemName="entries"
            variant="theme"
            onPageChange={setCurrentPage}
            onPageSizeChange={(n: number) => {
              setRowsPerPage(n);
              setCurrentPage(1);
            }}
            className="px-3 sm:px-6 py-3 border-t border-[#E7E0D2]/70 dark:border-white/[0.08] bg-[#FEFAEE]/40 dark:bg-[#080B11]/40"
          />
        </section>
      </div>

      {/* Portal Action Menu */}
      {openMenuId &&
        activeMenuRow &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            data-psr-action-menu
            style={{ top: menuPos.top, left: menuPos.left }}
            className="fixed z-50 w-40 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] shadow-2xl p-1.5"
          >
            <button
              type="button"
              onClick={() => {
                const id = activeMenuRow.id;
                setOpenMenuId(null);
                router.push(
                  `/dashboard/production/in-house/pre-stitching/return/view/${id}`
                );
              }}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>View</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const id = activeMenuRow.id;
                setOpenMenuId(null);
                router.push(
                  `/dashboard/production/in-house/pre-stitching/return/create?id=${id}`
                );
              }}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={() => handleDelete(activeMenuRow)}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          </div>,
          document.body
        )}
    </DashboardLayout>
  );
}
