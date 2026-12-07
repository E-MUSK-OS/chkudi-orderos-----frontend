"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  ChevronsUpDown,
  Copy,
  EyeOff,
  FileSpreadsheet,
  ListChecks,
  MoreHorizontal,
  Package,
  Pin,
  PinOff,
  Trash2,
} from "lucide-react";
import Pagination from "@/components/ui/Pagination";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { OpeningStockColumnOption } from "./OpeningStockFilters";
import { ProductOpeningStockItem } from "../types/productOpeningStock.types";

export interface ProductOpeningStockSortConfig {
  key: string | null;
  direction: "asc" | "desc" | null;
}

interface ProductOpeningStockTableProps {
  mode: "pending" | "completed";
  items: ProductOpeningStockItem[];
  loading: boolean;
  columns: OpeningStockColumnOption[];
  showSumRow: boolean;
  sortConfig: ProductOpeningStockSortConfig;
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
  onOpenDetail: (row: ProductOpeningStockItem) => void;
  onDeleteRow: (row: ProductOpeningStockItem) => void;
}

const COL_WIDTHS: Record<string, number> = {
  no: 64,
  sku: 260,
  masterSkuName: 240,
  categorySize: 230,
  openingStock: 140,
  openingRate: 140,
  detail: 100,
};

export default function ProductOpeningStockTable({
  mode,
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
  onOpenDetail,
  onDeleteRow,
}: ProductOpeningStockTableProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const visibleColumns = useMemo(() => {
    const active = columns.filter((c) => {
      if (!c.visible) return false;
      if (mode === "pending" && (c.id === "openingStock" || c.id === "openingRate")) {
        return false;
      }
      return true;
    });
    const leftPinned = active.filter((c) => pinnedCols[c.id] === "left");
    const unpinned = active.filter((c) => !pinnedCols[c.id]);
    const rightPinned = active.filter((c) => pinnedCols[c.id] === "right");
    return [...leftPinned, ...unpinned, ...rightPinned];
  }, [columns, pinnedCols, mode]);

  const stickyOffsets = useMemo(() => {
    const offsets: Record<string, { left?: number; right?: number }> = {};
    let leftCursor = 0;
    for (const col of visibleColumns) {
      if (pinnedCols[col.id] === "left") {
        offsets[col.id] = { left: leftCursor };
        leftCursor += COL_WIDTHS[col.id] || 140;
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

  const handleCopy = (id: string, text: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(text);
    }
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
  };

  const totalPages = Math.max(1, Math.ceil(total / Math.max(1, limit)));

  const pageTotals = useMemo(
    () =>
      items.reduce(
        (acc, r) => {
          acc.openingStock += Number(r.openingStock) || 0;
          acc.openingRate += Number(r.openingRate) || 0;
          return acc;
        },
        { openingStock: 0, openingRate: 0 }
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
    const isSortable = col.id !== "no" && col.id !== "detail";

    if (col.id === "no") {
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
          col.id === "detail"
            ? "text-center"
            : col.id === "openingStock" || col.id === "openingRate"
              ? "text-right"
              : "text-left"
        }`}
      >
        <div
          className={`flex items-center gap-2 ${
            col.id === "detail"
              ? "justify-center"
              : col.id === "openingStock" || col.id === "openingRate"
                ? "justify-end"
                : "justify-between"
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
              {col.id !== "no" && col.id !== "detail" && (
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

  const renderCell = (
    col: OpeningStockColumnOption,
    row: ProductOpeningStockItem,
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

      case "sku":
        return (
          <td key={col.id} style={style} className={`${tdBase} ${stickyBg}`}>
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-9 w-9 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FEFAEE] dark:bg-[#080B11] overflow-hidden flex items-center justify-center shrink-0">
                {row.imageUrl && !failedImages[row.id] ? (
                  <img
                    src={row.imageUrl}
                    alt={row.sku}
                    onError={() =>
                      setFailedImages((prev) => ({ ...prev, [row.id]: true }))
                    }
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Package className="h-4 w-4 text-[#B88728] dark:text-[#E8C16D]" />
                )}
              </div>
              <div className="min-w-0 flex items-center gap-1.5">
                <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">
                  SKU.
                </span>
                {row.variantId || row.productId ? (
                  <Link
                    href={
                      row.variantId
                        ? `/dashboard/settings/manage-product/product-profile/edit-product-varient/${encodeURIComponent(
                            row.variantId
                          )}`
                        : `/dashboard/settings/manage-product/product-profile/edit-product-profile/${encodeURIComponent(
                            row.productId
                          )}`
                    }
                    title="Edit variant"
                    className="text-xs font-bold text-[#0A0E1A] dark:text-white hover:text-[#B88728] dark:hover:text-[#E8C16D] hover:underline underline-offset-2 truncate transition-colors cursor-pointer"
                  >
                    {row.sku}
                  </Link>
                ) : (
                  <span className="text-xs font-bold text-[#0A0E1A] dark:text-white truncate">
                    {row.sku}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => handleCopy(row.id, row.sku)}
                  title="Copy SKU"
                  className="inline-flex items-center justify-center h-6 w-6 rounded-lg text-slate-400 hover:text-[#B88728] dark:hover:text-[#E8C16D] hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] shrink-0 cursor-pointer"
                >
                  {copiedId === row.id ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>
          </td>
        );

      case "masterSkuName":
        return (
          <td key={col.id} style={style} className={`${tdBase} ${stickyBg}`}>
            <div className="space-y-0.5 min-w-0">
              <div className="text-xs text-[#0A0E1A] dark:text-white truncate">
                <span className="text-slate-500 dark:text-slate-400 mr-1">
                  Master SKU.
                </span>
                <span className="font-bold">{row.masterSku || "—"}</span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                <span className="mr-1">Name.</span>
                <span className="text-[#0A0E1A] dark:text-slate-200 font-medium">
                  {row.productName || row.sku}
                </span>
              </div>
            </div>
          </td>
        );

      case "categorySize":
        return (
          <td key={col.id} style={style} className={`${tdBase} ${stickyBg}`}>
            <div className="space-y-1 min-w-0">
              <div className="text-xs text-[#0A0E1A] dark:text-white truncate">
                <span className="text-slate-500 dark:text-slate-400 mr-1">
                  Category.
                </span>
                <span className="font-bold">{row.category || "General"}</span>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Size List.
                </span>
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/30">
                  {row.sizeList || "Free Size"}
                </span>
              </div>
            </div>
          </td>
        );

      case "openingStock":
        return (
          <td
            key={col.id}
            style={style}
            className={`${tdBase} ${stickyBg} text-right font-mono text-xs font-bold text-[#0A0E1A] dark:text-white`}
          >
            {Number(row.openingStock) || 0}
          </td>
        );

      case "openingRate":
        return (
          <td
            key={col.id}
            style={style}
            className={`${tdBase} ${stickyBg} text-right font-mono text-xs font-bold text-[#0A0E1A] dark:text-white`}
          >
            ₹ {(Number(row.openingRate) || 0).toFixed(2)}
          </td>
        );

      case "detail":
        return (
          <td
            key={col.id}
            style={style}
            className={`${tdBase} ${stickyBg} text-center`}
          >
            <div className="inline-flex items-center justify-center gap-1.5">
              <button
                type="button"
                onClick={() => onOpenDetail(row)}
                title="Set Stock Details"
                className="inline-flex items-center justify-center h-8 w-8 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] hover:bg-[#F5E6BE] dark:hover:bg-white/[0.08] cursor-pointer"
              >
                <ListChecks className="h-4 w-4" />
              </button>
              {mode === "completed" && (
                <button
                  type="button"
                  onClick={() => onDeleteRow(row)}
                  title="Remove from completed"
                  className="inline-flex items-center justify-center h-8 w-8 rounded-xl border border-rose-200 dark:border-rose-500/20 bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-500/20 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </td>
        );

      default:
        return (
          <td key={col.id} style={style} className={`${tdBase} ${stickyBg}`}>
            —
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
                  Loading product opening stock...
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
                  if (col.id === "openingStock") {
                    return (
                      <td
                        key={col.id}
                        className={`${tdBase} text-right font-mono text-[#0A0E1A] dark:text-white`}
                      >
                        {pageTotals.openingStock}
                      </td>
                    );
                  }
                  if (col.id === "openingRate") {
                    return (
                      <td
                        key={col.id}
                        className={`${tdBase} text-right font-mono text-[#0A0E1A] dark:text-white`}
                      >
                        ₹ {pageTotals.openingRate.toFixed(2)}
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

      {/* Pagination Footer */}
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
