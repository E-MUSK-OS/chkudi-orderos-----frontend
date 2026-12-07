"use client";

import React, { useMemo } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronsUpDown,
  EyeOff,
  FileSpreadsheet,
  MoreHorizontal,
  Pencil,
  Pin,
  PinOff,
  RefreshCw,
  Trash2,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import Pagination from "@/components/ui/Pagination";
import { OpeningStockColumnOption } from "./OpeningStockFilters";
import { StockAssessmentRecord } from "../types/stockAssessment.types";

export interface StockAssessmentSortConfig {
  key: string | null;
  direction: "asc" | "desc" | null;
}

interface StockAssessmentTableProps {
  items: StockAssessmentRecord[];
  loading: boolean;
  columns: OpeningStockColumnOption[];
  showSumRow: boolean;
  sortConfig: StockAssessmentSortConfig;
  onSortChange: (key: string | null, direction: "asc" | "desc" | null) => void;
  onToggleSort: (key: string) => void;
  pinnedCols: Record<string, "left" | "right" | undefined>;
  onPinColumn: (key: string, side: "left" | "right" | undefined) => void;
  onHideColumn: (key: string) => void;
  page: number;
  limit: number;
  total: number;
  onPageChange: (p: number) => void;
  onLimitChange: (l: number) => void;
  onEditRow: (row: StockAssessmentRecord) => void;
  onOpenStatusModal: (row: StockAssessmentRecord) => void;
  onRequestDelete: (row: StockAssessmentRecord) => void;
}

const COL_WIDTHS: Record<string, number> = {
  no: 64,
  assessmentDate: 115,
  partyName: 170,
  sku: 210,
  department: 130,
  refNo: 120,
  availableStock: 140,
  realStock: 130,
  status: 120,
  actions: 72,
};

function formatDateDMY(iso?: string) {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

export default function StockAssessmentTable({
  items,
  loading,
  columns,
  showSumRow,
  sortConfig,
  onSortChange,
  onToggleSort,
  pinnedCols,
  onPinColumn,
  onHideColumn,
  page,
  limit,
  total,
  onPageChange,
  onLimitChange,
  onEditRow,
  onOpenStatusModal,
  onRequestDelete,
}: StockAssessmentTableProps) {
  const visibleColumns = useMemo(() => {
    const active = columns.filter((c) => c.visible);
    const leftPinned = active.filter((c) => pinnedCols[c.id] === "left");
    const unpinned = active.filter((c) => !pinnedCols[c.id]);
    const rightPinned = active.filter((c) => pinnedCols[c.id] === "right");
    return [...leftPinned, ...unpinned, ...rightPinned];
  }, [columns, pinnedCols]);

  const stickyOffsets = useMemo(() => {
    const offsets: Record<string, { left?: number; right?: number }> = {};
    let leftCursor = 0;
    for (const col of visibleColumns) {
      if (pinnedCols[col.id] === "left") {
        offsets[col.id] = { left: leftCursor };
        leftCursor += COL_WIDTHS[col.id] || 130;
      }
    }
    let rightCursor = 0;
    for (let i = visibleColumns.length - 1; i >= 0; i--) {
      const col = visibleColumns[i];
      if (pinnedCols[col.id] === "right") {
        offsets[col.id] = { right: rightCursor };
        rightCursor += COL_WIDTHS[col.id] || 110;
      }
    }
    return offsets;
  }, [visibleColumns, pinnedCols]);

  const getPinStyle = (
    colId: string,
    isHeader: boolean
  ): React.CSSProperties => {
    const side = pinnedCols[colId];
    if (!side) return { minWidth: COL_WIDTHS[colId] };
    const off = stickyOffsets[colId] || {};
    return {
      position: "sticky",
      left: side === "left" ? off.left : undefined,
      right: side === "right" ? off.right : undefined,
      zIndex: isHeader ? 20 : 10,
      minWidth: COL_WIDTHS[colId],
    };
  };

  const getStickyBg = (colId: string, isHeader: boolean) => {
    if (!pinnedCols[colId]) return "";
    return isHeader
      ? "bg-[#FEFAEE] dark:bg-[#080B11] shadow-[1px_0_0_0_rgba(231,224,210,0.8)] dark:shadow-[1px_0_0_0_rgba(255,255,255,0.08)]"
      : "bg-white dark:bg-[#0F1626] shadow-[1px_0_0_0_rgba(231,224,210,0.6)] dark:shadow-[1px_0_0_0_rgba(255,255,255,0.06)]";
  };

  const totalPages = Math.max(1, Math.ceil(total / Math.max(1, limit)));

  const pageTotals = useMemo(
    () =>
      items.reduce(
        (acc, r) => {
          acc.availableStock += Number(r.availableStock) || 0;
          acc.realStock += Number(r.realStock) || 0;
          return acc;
        },
        { availableStock: 0, realStock: 0 }
      ),
    [items]
  );

  const thBase =
    "py-3 px-3 text-xs font-bold text-[#6A4D1D] dark:text-[#E8C16D] border-r border-[#F5E6BE] dark:border-white/[0.08] last:border-r-0 select-none whitespace-nowrap";
  const tdBase =
    "py-2.5 px-3 border-r border-[#F0EAE0] dark:border-white/[0.06] last:border-r-0 align-middle";

  const renderHeader = (col: OpeningStockColumnOption) => {
    const isSorted = sortConfig.key === col.id && sortConfig.direction !== null;
    const isPinned = Boolean(pinnedCols[col.id]);
    const isSortable = col.id !== "no" && col.id !== "actions";
    const isRight = col.id === "availableStock" || col.id === "realStock";
    const isCenter = col.id === "no" || col.id === "status" || col.id === "actions";

    if (col.id === "no" || col.id === "actions") {
      return (
        <th
          key={col.id}
          style={getPinStyle(col.id, true)}
          className={`${thBase} ${getStickyBg(col.id, true)} text-center`}
        >
          {col.label}
        </th>
      );
    }

    return (
      <th
        key={col.id}
        style={getPinStyle(col.id, true)}
        className={`group relative ${thBase} ${getStickyBg(col.id, true)} ${
          isCenter ? "text-center" : isRight ? "text-right" : "text-left"
        }`}
      >
        <div
          className={`flex items-center gap-2 ${
            isCenter ? "justify-center" : isRight ? "justify-end" : "justify-between"
          }`}
        >
          {isSortable ? (
            <button
              type="button"
              onClick={() => onToggleSort(col.id)}
              title={`Sort by ${col.label}`}
              className="truncate text-left hover:text-[#B88728] dark:hover:text-[#F5C451] transition-colors cursor-pointer"
            >
              {col.label}
            </button>
          ) : (
            <span className="truncate">{col.label}</span>
          )}

          <div
            className={`flex items-center gap-0.5 shrink-0 transition-opacity ${
              isSorted || isPinned
                ? "opacity-100"
                : "opacity-0 group-hover:opacity-100"
            }`}
          >
            {isSortable && (
              <button
                type="button"
                onClick={() => onToggleSort(col.id)}
                title="Sort column"
                className={`p-1 rounded-md transition-colors cursor-pointer ${
                  isSorted
                    ? "text-[#B88728] dark:text-[#F5C451] bg-[#FFF9EC] dark:bg-white/[0.08]"
                    : "text-slate-400 hover:text-[#6A4D1D] dark:hover:text-[#E8C16D] hover:bg-black/5 dark:hover:bg-white/[0.06]"
                }`}
              >
                {isSorted ? (
                  sortConfig.direction === "asc" ? (
                    <ArrowUp className="h-3.5 w-3.5" />
                  ) : (
                    <ArrowDown className="h-3.5 w-3.5" />
                  )
                ) : (
                  <ChevronsUpDown className="h-3.5 w-3.5" />
                )}
              </button>
            )}

            <DropdownMenu>
              <DropdownMenuTrigger
                title="Column options"
                className="p-1 rounded-md text-slate-400 hover:text-[#6A4D1D] dark:hover:text-[#E8C16D] hover:bg-black/5 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
              >
                <MoreHorizontal className="h-3.5 w-3.5" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                {isSortable && (
                  <>
                    <DropdownMenuItem
                      onClick={() => onSortChange(col.id, "asc")}
                      className="gap-2 text-xs cursor-pointer"
                    >
                      <ArrowUp className="h-3.5 w-3.5" /> Sort Ascending
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => onSortChange(col.id, "desc")}
                      className="gap-2 text-xs cursor-pointer"
                    >
                      <ArrowDown className="h-3.5 w-3.5" /> Sort Descending
                    </DropdownMenuItem>
                    {isSorted && (
                      <DropdownMenuItem
                        onClick={() => onSortChange(null, null)}
                        className="gap-2 text-xs cursor-pointer"
                      >
                        <ArrowUpDown className="h-3.5 w-3.5" /> Clear Sort
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuSeparator />
                  </>
                )}
                <DropdownMenuItem
                  onClick={() => onPinColumn(col.id, "left")}
                  className="gap-2 text-xs cursor-pointer"
                >
                  <Pin className="h-3.5 w-3.5" /> Pin to Left
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => onPinColumn(col.id, "right")}
                  className="gap-2 text-xs cursor-pointer"
                >
                  <Pin className="h-3.5 w-3.5" /> Pin to Right
                </DropdownMenuItem>
                {isPinned && (
                  <DropdownMenuItem
                    onClick={() => onPinColumn(col.id, undefined)}
                    className="gap-2 text-xs cursor-pointer"
                  >
                    <PinOff className="h-3.5 w-3.5" /> Unpin
                  </DropdownMenuItem>
                )}
                {col.id !== "no" && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={() => onHideColumn(col.id)}
                      className="gap-2 text-xs text-rose-600 dark:text-rose-400 cursor-pointer"
                    >
                      <EyeOff className="h-3.5 w-3.5" /> Hide Column
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </th>
    );
  };

  const renderStatusBadge = (status: string) => {
    const s = String(status || "Pending");
    if (s === "Accepted") {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">
          Accepted
        </span>
      );
    }
    if (s === "Rejected") {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30">
          Rejected
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30">
        Pending
      </span>
    );
  };

  const renderCell = (
    col: OpeningStockColumnOption,
    row: StockAssessmentRecord,
    idx: number
  ) => {
    const style = getPinStyle(col.id, false);
    const stickyBg = getStickyBg(col.id, false);
    const serial = (page - 1) * limit + idx + 1;

    switch (col.id) {
      case "no":
        return (
          <td
            key={col.id}
            style={style}
            className={`${tdBase} ${stickyBg} text-center font-mono text-xs text-slate-500`}
          >
            {serial}
          </td>
        );

      case "assessmentDate":
        return (
          <td
            key={col.id}
            style={style}
            className={`${tdBase} ${stickyBg} text-xs font-semibold text-[#0A0E1A] dark:text-white whitespace-nowrap`}
          >
            {formatDateDMY(row.assessmentDate)}
          </td>
        );

      case "partyName":
        return (
          <td
            key={col.id}
            style={style}
            className={`${tdBase} ${stickyBg} text-xs font-bold text-[#0A0E1A] dark:text-white`}
          >
            {row.partyName || "-"}
          </td>
        );

      case "sku":
        return (
          <td
            key={col.id}
            style={style}
            className={`${tdBase} ${stickyBg} text-xs font-bold text-[#0A0E1A] dark:text-white`}
          >
            {row.sku}
          </td>
        );

      case "department":
        return (
          <td
            key={col.id}
            style={style}
            className={`${tdBase} ${stickyBg} text-xs text-slate-600 dark:text-slate-300`}
          >
            {row.department || "-"}
          </td>
        );

      case "refNo":
        return (
          <td
            key={col.id}
            style={style}
            className={`${tdBase} ${stickyBg} text-xs text-slate-600 dark:text-slate-300`}
          >
            {row.refNo || "-"}
          </td>
        );

      case "availableStock":
        return (
          <td
            key={col.id}
            style={style}
            className={`${tdBase} ${stickyBg} text-right`}
          >
            <div className="font-mono text-xs font-bold text-[#0A0E1A] dark:text-white">
              {Number(row.availableStock) || 0}
            </div>
            <div className="text-[10px] font-semibold uppercase text-slate-400">
              {row.unit || "MTR"}
            </div>
          </td>
        );

      case "realStock":
        return (
          <td
            key={col.id}
            style={style}
            className={`${tdBase} ${stickyBg} text-right`}
          >
            <div className="font-mono text-xs font-bold text-[#0A0E1A] dark:text-white">
              {Number(row.realStock) || 0}
            </div>
            <div className="text-[10px] font-semibold uppercase text-slate-400">
              {row.unit || "MTR"}
            </div>
          </td>
        );

      case "status":
        return (
          <td
            key={col.id}
            style={style}
            className={`${tdBase} ${stickyBg} text-center`}
          >
            {renderStatusBadge(row.status)}
          </td>
        );

      case "actions":
        return (
          <td
            key={col.id}
            style={style}
            className={`${tdBase} ${stickyBg} text-center`}
          >
            <DropdownMenu>
              <DropdownMenuTrigger className="inline-flex items-center justify-center h-8 w-8 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-slate-600 dark:text-slate-300 hover:bg-[#FEFAEE] dark:hover:bg-white/[0.06] cursor-pointer">
                <MoreHorizontal className="h-4 w-4" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                <DropdownMenuItem
                  onClick={() => onEditRow(row)}
                  className="gap-2 text-xs cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5 text-[#B88728] dark:text-[#E8C16D]" /> Edit
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => onOpenStatusModal(row)}
                  className="gap-2 text-xs cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" /> Update Status
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => onRequestDelete(row)}
                  className="gap-2 text-xs text-rose-600 dark:text-rose-400 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </td>
        );

      default:
        return (
          <td key={col.id} style={style} className={`${tdBase} ${stickyBg}`}>
            -
          </td>
        );
    }
  };

  return (
    <section className="flex-1 min-h-[320px] xl:min-h-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden flex flex-col">
      <div className="flex-1 min-h-0 overflow-auto custom-scrollbar">
        <table className="w-full text-left border-collapse">
          <thead className="sticky top-0 z-10">
            <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08]">
              {visibleColumns.map((col) => renderHeader(col))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0EAE0] dark:divide-white/[0.06]">
            {loading ? (
              <tr>
                <td
                  colSpan={visibleColumns.length}
                  className="py-12 text-center text-xs font-medium text-slate-500 dark:text-slate-400"
                >
                  Loading stock assessments...
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={visibleColumns.length} className="py-14 text-center">
                  <div className="flex flex-col items-center gap-2 text-slate-400">
                    <FileSpreadsheet className="h-8 w-8 opacity-50" />
                    <span className="text-xs font-medium">No data available</span>
                  </div>
                </td>
              </tr>
            ) : (
              items.map((row, idx) => (
                <tr
                  key={row.id}
                  className="hover:bg-[#FEFAEE]/50 dark:hover:bg-white/[0.02] transition-colors"
                >
                  {visibleColumns.map((col) => renderCell(col, row, idx))}
                </tr>
              ))
            )}
          </tbody>
          {showSumRow && items.length > 0 && (
            <tfoot>
              <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-t border-[#E7E0D2] dark:border-white/[0.08] font-bold text-xs">
                {visibleColumns.map((col) => {
                  if (col.id === "no") {
                    return (
                      <td
                        key={col.id}
                        className={`${tdBase} text-center text-[#0A0E1A] dark:text-white`}
                      >
                        Total. {items.length}
                      </td>
                    );
                  }
                  if (col.id === "availableStock") {
                    return (
                      <td
                        key={col.id}
                        className={`${tdBase} text-right font-mono text-[#0A0E1A] dark:text-white`}
                      >
                        {pageTotals.availableStock}
                      </td>
                    );
                  }
                  if (col.id === "realStock") {
                    return (
                      <td
                        key={col.id}
                        className={`${tdBase} text-right font-mono text-[#0A0E1A] dark:text-white`}
                      >
                        {pageTotals.realStock}
                      </td>
                    );
                  }
                  return <td key={col.id} className={tdBase} />;
                })}
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {!loading && (
        <Pagination
          page={page}
          totalPages={totalPages}
          total={total}
          limit={limit}
          options={[10, 20, 50, 100]}
          itemName="entries"
          variant="dark"
          className="shrink-0 border-t border-[#F1E8D0] bg-[#FEFAEE] dark:bg-none dark:bg-[#080B11] px-4 sm:px-6 py-3 sm:py-3.5 dark:border-white/[0.08]"
          onPageChange={onPageChange}
          onLimitChange={onLimitChange}
        />
      )}
    </section>
  );
}
