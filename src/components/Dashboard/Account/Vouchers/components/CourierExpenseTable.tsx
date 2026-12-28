"use client";

import React, { useState, useRef, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import {
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  MoreVertical,
  Pin,
  PinOff,
  EyeOff,
  Edit3,
  Trash2,
  Loader2,
  X,
} from "lucide-react";
import Pagination from "@/components/ui/Pagination";
import type { CourierExpenseRecord } from "../services/courierExpense.service";

export type CourierPinnedSide = "left" | "right";

interface CourierExpenseTableProps {
  records: CourierExpenseRecord[];
  loading: boolean;
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  totalWeight: number;
  totalAmount: number;
  visibleColumns: Record<string, boolean>;
  pinnedColumns: Record<string, CourierPinnedSide>;
  showAggregations: boolean;
  sortField: string;
  sortAsc: boolean;
  onSortChange: (field: string, asc?: boolean) => void;
  onClearSort: () => void;
  onPinColumn: (colKey: string, side: CourierPinnedSide | null) => void;
  onHideColumn: (colKey: string) => void;
  onPageChange: (page: number) => void;
  onLimitChange: (limit: number) => void;
  onEdit: (record: CourierExpenseRecord) => void;
  onDelete: (record: CourierExpenseRecord) => void;
}

interface ColumnDef {
  key: string;
  label: string;
  sortKey?: string;
  align?: "left" | "center" | "right";
  widthClass?: string;
  defaultWidth: number;
}

const COLUMNS: ColumnDef[] = [
  { key: "no", label: "No.", align: "center", widthClass: "w-14", defaultWidth: 56 },
  { key: "date", label: "Date", sortKey: "date", align: "left", defaultWidth: 120 },
  { key: "courierPartner", label: "Courier Partner", sortKey: "courierPartner", align: "left", defaultWidth: 165 },
  { key: "orderNo", label: "Order No", sortKey: "orderNo", align: "left", defaultWidth: 150 },
  { key: "invoiceNo", label: "Invoice No", sortKey: "invoiceNo", align: "left", defaultWidth: 140 },
  { key: "trackingNo", label: "Tracking No", sortKey: "trackingNo", align: "left", defaultWidth: 150 },
  { key: "weight", label: "Weight", sortKey: "weight", align: "right", defaultWidth: 110 },
  { key: "amount", label: "Amount", sortKey: "amount", align: "right", defaultWidth: 130 },
  { key: "mode", label: "Mode", sortKey: "mode", align: "center", defaultWidth: 105 },
  { key: "preparedBy", label: "Prepared By", sortKey: "preparedBy", align: "left", defaultWidth: 140 },
  { key: "edit", label: "Edit", align: "center", widthClass: "w-24", defaultWidth: 96 },
];

function formatDateDdMmYyyy(val?: string | null): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "-";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`;
}

const fmtCurrency = (n: number) =>
  `₹ ${Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export default function CourierExpenseTable({
  records,
  loading,
  page,
  limit,
  total,
  totalPages,
  totalWeight,
  totalAmount,
  visibleColumns,
  pinnedColumns,
  showAggregations,
  sortField,
  sortAsc,
  onSortChange,
  onClearSort,
  onPinColumn,
  onHideColumn,
  onPageChange,
  onLimitChange,
  onEdit,
  onDelete,
}: CourierExpenseTableProps) {
  const [openMenuCol, setOpenMenuCol] = useState<string | null>(null);
  const [menuPosition, setMenuPosition] = useState<{ top: number; left: number }>({
    top: 0,
    left: 0,
  });
  const [colWidths, setColWidths] = useState<Record<string, number>>({});
  const menuContainerRef = useRef<HTMLDivElement>(null);
  const portalMenuRef = useRef<HTMLDivElement>(null);
  const thRefs = useRef<Record<string, HTMLTableCellElement | null>>({});

  const orderedColumns = useMemo(() => {
    const visible = COLUMNS.filter((c) => visibleColumns[c.key] !== false);
    const left = visible.filter((c) => pinnedColumns[c.key] === "left");
    const middle = visible.filter((c) => !pinnedColumns[c.key]);
    const right = visible.filter((c) => pinnedColumns[c.key] === "right");
    return [...left, ...middle, ...right];
  }, [visibleColumns, pinnedColumns]);

  const sortedRecords = useMemo(() => {
    if (!sortField) return records;
    const list = [...records];
    list.sort((a, b) => {
      let va: string | number = "";
      let vb: string | number = "";
      if (sortField === "date") {
        va = new Date(a.date || a.createdAt || 0).getTime();
        vb = new Date(b.date || b.createdAt || 0).getTime();
      } else if (sortField === "weight" || sortField === "amount") {
        va = Number(a[sortField] || 0);
        vb = Number(b[sortField] || 0);
      } else {
        va = String((a as unknown as Record<string, unknown>)[sortField] || "").toLowerCase();
        vb = String((b as unknown as Record<string, unknown>)[sortField] || "").toLowerCase();
      }
      if (va < vb) return sortAsc ? -1 : 1;
      if (va > vb) return sortAsc ? 1 : -1;
      return 0;
    });
    return list;
  }, [records, sortField, sortAsc]);

  useEffect(() => {
    const measured: Record<string, number> = {};
    for (const col of orderedColumns) {
      const el = thRefs.current[col.key];
      if (el) measured[col.key] = el.offsetWidth;
    }
    setColWidths(measured);
  }, [orderedColumns, records.length]);

  const stickyOffsets = useMemo(() => {
    const leftOffsets: Record<string, number> = {};
    let accLeft = 0;
    for (const col of orderedColumns) {
      if (pinnedColumns[col.key] === "left") {
        leftOffsets[col.key] = accLeft;
        accLeft += colWidths[col.key] || col.defaultWidth;
      }
    }

    const rightOffsets: Record<string, number> = {};
    let accRight = 0;
    for (let i = orderedColumns.length - 1; i >= 0; i--) {
      const col = orderedColumns[i];
      if (pinnedColumns[col.key] === "right") {
        rightOffsets[col.key] = accRight;
        accRight += colWidths[col.key] || col.defaultWidth;
      }
    }

    return { leftOffsets, rightOffsets };
  }, [orderedColumns, pinnedColumns, colWidths]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      const inTrigger = menuContainerRef.current?.contains(target);
      const inPortal = portalMenuRef.current?.contains(target);
      if (!inTrigger && !inPortal) {
        setOpenMenuCol(null);
      }
    };
    const handleScrollOrResize = () => setOpenMenuCol(null);

    if (openMenuCol) {
      document.addEventListener("mousedown", handleOutside);
      window.addEventListener("resize", handleScrollOrResize);
    }
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("resize", handleScrollOrResize);
    };
  }, [openMenuCol]);

  const handleOpenColMenu = (e: React.MouseEvent<HTMLButtonElement>, colKey: string) => {
    e.stopPropagation();
    if (openMenuCol === colKey) {
      setOpenMenuCol(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const menuWidth = 192;
    const left = Math.min(
      Math.max(8, rect.right - menuWidth),
      window.innerWidth - menuWidth - 8
    );
    const top = Math.min(rect.bottom + 6, window.innerHeight - 260);
    setMenuPosition({ top, left });
    setOpenMenuCol(colKey);
  };

  const getPinStyleAndClass = (key: string, surface: "head" | "body" | "foot") => {
    const side = pinnedColumns[key];
    if (!side) return { className: "", style: undefined as React.CSSProperties | undefined };

    const bg =
      surface === "head" || surface === "foot"
        ? "bg-[#FEFAEE] dark:bg-[#080B11] z-20"
        : "bg-white dark:bg-[#0F1626] z-10";

    if (side === "left") {
      return {
        className: `sticky ${bg} shadow-[2px_0_6px_-2px_rgba(0,0,0,0.08)]`,
        style: { left: `${stickyOffsets.leftOffsets[key] ?? 0}px` },
      };
    }

    return {
      className: `sticky ${bg} shadow-[-2px_0_6px_-2px_rgba(0,0,0,0.08)]`,
      style: { right: `${stickyOffsets.rightOffsets[key] ?? 0}px` },
    };
  };

  const startIndex = (page - 1) * limit;

  const renderBodyCell = (col: ColumnDef, rec: CourierExpenseRecord, rowIdx: number) => {
    const pin = getPinStyleAndClass(col.key, "body");
    switch (col.key) {
      case "no":
        return (
          <td
            key={col.key}
            style={pin.style}
            className={`py-3.5 px-4 text-center font-bold text-slate-500 dark:text-slate-400 ${pin.className}`}
          >
            {startIndex + rowIdx + 1}
          </td>
        );
      case "date":
        return (
          <td
            key={col.key}
            style={pin.style}
            className={`py-3.5 px-4 text-left font-mono whitespace-nowrap ${pin.className}`}
          >
            {formatDateDdMmYyyy(rec.date || rec.createdAt)}
          </td>
        );
      case "courierPartner":
        return (
          <td
            key={col.key}
            style={pin.style}
            className={`py-3.5 px-4 text-left font-semibold text-[#0A0E1A] dark:text-white whitespace-nowrap ${pin.className}`}
          >
            {rec.courierPartner}
          </td>
        );
      case "orderNo":
        return (
          <td
            key={col.key}
            style={pin.style}
            className={`py-3.5 px-4 text-left font-mono text-slate-800 dark:text-slate-200 whitespace-nowrap ${pin.className}`}
          >
            {rec.orderNo}
          </td>
        );
      case "invoiceNo":
        return (
          <td
            key={col.key}
            style={pin.style}
            className={`py-3.5 px-4 text-left font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap ${pin.className}`}
          >
            {rec.invoiceNo || "-"}
          </td>
        );
      case "trackingNo":
        return (
          <td
            key={col.key}
            style={pin.style}
            className={`py-3.5 px-4 text-left font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap ${pin.className}`}
          >
            {rec.trackingNo || "-"}
          </td>
        );
      case "weight":
        return (
          <td
            key={col.key}
            style={pin.style}
            className={`py-3.5 px-4 text-right font-mono whitespace-nowrap ${pin.className}`}
          >
            {Number(rec.weight || 0).toFixed(2)}
          </td>
        );
      case "amount":
        return (
          <td
            key={col.key}
            style={pin.style}
            className={`py-3.5 px-4 text-right font-mono font-semibold text-[#0A0E1A] dark:text-white whitespace-nowrap ${pin.className}`}
          >
            {fmtCurrency(rec.amount)}
          </td>
        );
      case "mode":
        return (
          <td key={col.key} style={pin.style} className={`py-3.5 px-4 text-center ${pin.className}`}>
            <span
              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                rec.mode === "Sheet"
                  ? "border-blue-200 dark:border-blue-900/40 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300"
                  : "border-[#E8C16D]/30 bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D]"
              }`}
            >
              {rec.mode || "Manual"}
            </span>
          </td>
        );
      case "preparedBy":
        return (
          <td
            key={col.key}
            style={pin.style}
            className={`py-3.5 px-4 text-left text-slate-600 dark:text-slate-300 whitespace-nowrap ${pin.className}`}
          >
            {rec.preparedBy || "-"}
          </td>
        );
      case "edit":
        return (
          <td key={col.key} style={pin.style} className={`py-3.5 px-4 text-center ${pin.className}`}>
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onEdit(rec)}
                title="Edit Expense"
                className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-[#E8C16D] hover:bg-[#d8b05c] text-[#0A0E1A] cursor-pointer transition"
              >
                <Edit3 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onDelete(rec)}
                title="Delete Expense"
                className="inline-flex items-center justify-center w-8 h-8 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </td>
        );
      default:
        return null;
    }
  };

  return (
    <section
      ref={menuContainerRef}
      className="flex min-h-0 flex-1 flex-col rounded-2xl sm:rounded-3xl bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.08] shadow-sm overflow-hidden"
    >
      <div
        className="w-full min-h-0 flex-1 overflow-x-auto overflow-y-auto custom-scrollbar overscroll-contain"
        style={{ WebkitOverflowScrolling: "touch" }}
      >
        <table
          className={`w-full min-w-[1050px] text-left border-collapse font-sans ${
            showAggregations && !loading && sortedRecords.length > 0 ? "h-full" : ""
          }`}
        >
          <thead className="sticky top-0 z-20 bg-[#FEFAEE] dark:bg-[#080B11] text-xs sm:text-sm font-bold tracking-wider text-[#6A4D1D] dark:text-[#E8C16D] border-b border-[#F5E6BE] dark:border-white/[0.08] select-none">
            <tr className="divide-x divide-[#F0EAE0] dark:divide-white/[0.06] whitespace-nowrap">
              {orderedColumns.map((col) => {
                const isSorted = col.sortKey && sortField === col.sortKey;
                const isPinned = pinnedColumns[col.key];
                const isMenuOpen = openMenuCol === col.key;
                const pin = getPinStyleAndClass(col.key, "head");

                return (
                  <th
                    key={col.key}
                    ref={(el) => {
                      thRefs.current[col.key] = el;
                    }}
                    style={pin.style}
                    className={`group relative whitespace-nowrap px-3 sm:px-4 py-2.5 sm:py-3 ${col.widthClass || ""} ${pin.className}`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      {col.sortKey ? (
                        <button
                          type="button"
                          onClick={() => onSortChange(col.sortKey!)}
                          className="inline-flex items-center gap-1 cursor-pointer hover:opacity-80"
                        >
                          <span>{col.label}</span>
                          <span
                            className={`transition-opacity duration-150 ${
                              isSorted ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                            }`}
                          >
                            {isSorted ? (
                              sortAsc ? (
                                <ArrowUp className="h-3 w-3" />
                              ) : (
                                <ArrowDown className="h-3 w-3" />
                              )
                            ) : (
                              <ArrowUpDown className="h-3 w-3 opacity-60" />
                            )}
                          </span>
                        </button>
                      ) : (
                        <span>{col.label}</span>
                      )}

                      <button
                        type="button"
                        onClick={(e) => handleOpenColMenu(e, col.key)}
                        title="Column options"
                        className={`p-1 rounded-md hover:bg-[#F5E6BE]/60 dark:hover:bg-white/[0.1] transition-opacity duration-150 cursor-pointer ${
                          isMenuOpen || isPinned
                            ? "opacity-100"
                            : "opacity-0 group-hover:opacity-100"
                        }`}
                      >
                        <MoreVertical className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody className="divide-y divide-[#F0EAE0] dark:divide-white/[0.06] text-xs sm:text-[13px] bg-white dark:bg-[#0F1626]">
            {loading ? (
              <tr>
                <td colSpan={orderedColumns.length || 1} className="py-16 text-center text-[#8B7D65] dark:text-slate-400">
                  <div className="inline-flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Loading courier expenses...</span>
                  </div>
                </td>
              </tr>
            ) : sortedRecords.length === 0 ? (
              <tr>
                <td colSpan={orderedColumns.length || 1} className="py-16 text-center text-[#8B7D65] dark:text-slate-400">
                  No record found
                </td>
              </tr>
            ) : (
              sortedRecords.map((rec, idx) => (
                <tr
                  key={rec.id}
                  className="hover:bg-[#FEFAEE]/60 dark:hover:bg-white/[0.03] transition-colors divide-x divide-[#F0EAE0] dark:divide-white/[0.06]"
                >
                  {orderedColumns.map((col) => renderBodyCell(col, rec, idx))}
                </tr>
              ))
            )}
            {showAggregations && !loading && sortedRecords.length > 0 && (
              <tr aria-hidden="true" className="h-full">
                <td colSpan={orderedColumns.length || 1} className="p-0 border-0" />
              </tr>
            )}
          </tbody>

          {showAggregations && !loading && sortedRecords.length > 0 && (
            <tfoot className="sticky bottom-0 z-20 bg-[#FEFAEE]/95 dark:bg-[#080B11] border-t border-[#E7E0D2] dark:border-white/[0.08] text-xs sm:text-sm font-semibold text-[#0A0E1A] dark:text-slate-100">
              <tr className="divide-x divide-[#F0EAE0] dark:divide-white/[0.06]">
                {orderedColumns.map((col, idx) => {
                  const pin = getPinStyleAndClass(col.key, "foot");
                  if (idx === 0) {
                    return (
                      <td
                        key={col.key}
                        style={pin.style}
                        className={`py-3 px-4 font-bold text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap ${pin.className}`}
                      >
                        Total. {total}
                      </td>
                    );
                  }
                  if (col.key === "weight") {
                    return (
                      <td
                        key={col.key}
                        style={pin.style}
                        className={`py-3 px-4 text-right font-mono font-bold whitespace-nowrap ${pin.className}`}
                      >
                        Sum. {totalWeight.toFixed(2)}
                      </td>
                    );
                  }
                  if (col.key === "amount") {
                    return (
                      <td
                        key={col.key}
                        style={pin.style}
                        className={`py-3 px-4 text-right font-mono font-bold whitespace-nowrap ${pin.className}`}
                      >
                        Sum. {fmtCurrency(totalAmount)}
                      </td>
                    );
                  }
                  return <td key={col.key} style={pin.style} className={`py-3 px-4 ${pin.className}`} />;
                })}
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {/* Column Options Portal Menu */}
      {openMenuCol &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={portalMenuRef}
            style={{ top: `${menuPosition.top}px`, left: `${menuPosition.left}px` }}
            className="fixed z-[9999] w-48 rounded-2xl bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.08] shadow-xl dark:shadow-black/60 p-1.5 text-xs font-semibold text-[#0A0E1A] dark:text-slate-200"
          >
            {(() => {
              const col = orderedColumns.find((c) => c.key === openMenuCol);
              if (!col) return null;
              const isPinned = pinnedColumns[col.key];
              return (
                <>
                  {col.sortKey && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          onSortChange(col.sortKey!, true);
                          setOpenMenuCol(null);
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-[#FFF9EC] dark:hover:bg-[#131B2E] cursor-pointer"
                      >
                        <ArrowUp className="h-3.5 w-3.5 text-[#B88728] dark:text-[#F5C451]" />
                        Sort Ascending
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onSortChange(col.sortKey!, false);
                          setOpenMenuCol(null);
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-[#FFF9EC] dark:hover:bg-[#131B2E] cursor-pointer"
                      >
                        <ArrowDown className="h-3.5 w-3.5 text-[#B88728] dark:text-[#F5C451]" />
                        Sort Descending
                      </button>
                      {sortField === col.sortKey && (
                        <button
                          type="button"
                          onClick={() => {
                            onClearSort();
                            setOpenMenuCol(null);
                          }}
                          className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-[#FFF9EC] dark:hover:bg-[#131B2E] cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5 text-slate-400" />
                          Clear Sort
                        </button>
                      )}
                      <div className="my-1 border-t border-[#F0EAE0] dark:border-white/[0.08]" />
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      onPinColumn(col.key, "left");
                      setOpenMenuCol(null);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-[#FFF9EC] dark:hover:bg-[#131B2E] cursor-pointer"
                  >
                    <Pin className="h-3.5 w-3.5 text-[#B88728] dark:text-[#F5C451]" />
                    Pin Left
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onPinColumn(col.key, "right");
                      setOpenMenuCol(null);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-[#FFF9EC] dark:hover:bg-[#131B2E] cursor-pointer"
                  >
                    <Pin className="h-3.5 w-3.5 text-[#B88728] dark:text-[#F5C451]" />
                    Pin Right
                  </button>
                  {isPinned && (
                    <button
                      type="button"
                      onClick={() => {
                        onPinColumn(col.key, null);
                        setOpenMenuCol(null);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-[#FFF9EC] dark:hover:bg-[#131B2E] cursor-pointer"
                    >
                      <PinOff className="h-3.5 w-3.5 text-slate-400" />
                      Unpin
                    </button>
                  )}
                  <div className="my-1 border-t border-[#F0EAE0] dark:border-white/[0.08]" />
                  <button
                    type="button"
                    onClick={() => {
                      onHideColumn(col.key);
                      setOpenMenuCol(null);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-[#FFF9EC] dark:hover:bg-[#131B2E] cursor-pointer"
                  >
                    <EyeOff className="h-3.5 w-3.5 text-slate-400" />
                    Hide Column
                  </button>
                </>
              );
            })()}
          </div>,
          document.body
        )}

      <Pagination
        page={page}
        totalPages={totalPages}
        totalRecords={total}
        pageSize={limit}
        itemName="entries"
        variant="theme"
        options={[10, 20, 50, 100]}
        className="shrink-0 border-t border-[#F1E8D0] bg-[#FEFAEE] px-4 py-3 dark:border-white/[0.08] dark:bg-[#080B11] sm:px-6 sm:py-3.5"
        onPageChange={onPageChange}
        onLimitChange={onLimitChange}
      />
    </section>
  );
}
