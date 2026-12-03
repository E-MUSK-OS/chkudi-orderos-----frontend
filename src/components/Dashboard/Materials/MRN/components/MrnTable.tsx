"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ChevronsUpDown,
  ClipboardList,
  Edit2,
  Eye,
  EyeOff,
  MoreHorizontal,
  Pin,
  PinOff,
  Trash2,
} from "lucide-react";
import Pagination from "@/components/ui/Pagination";
import { MaterialReturnNote } from "../types/mrn.types";
import { MrnColumnOption } from "./MrnFilters";

export type MrnSortConfig = {
  key: string | null;
  direction: "asc" | "desc" | null;
};

interface ColumnMeta {
  id: string;
  label: string;
  align: "left" | "center" | "right";
  sortable: boolean;
  widthPx: number;
  minWidthClass: string;
}

const COLUMN_META: ColumnMeta[] = [
  { id: "no", label: "No.", align: "center", sortable: false, widthPx: 46, minWidthClass: "w-11" },
  { id: "mrnNo", label: "MRN No.", align: "left", sortable: true, widthPx: 135, minWidthClass: "" },
  { id: "date", label: "Date.", align: "left", sortable: true, widthPx: 105, minWidthClass: "" },
  { id: "partyName", label: "Party Name.", align: "left", sortable: true, widthPx: 165, minWidthClass: "" },
  { id: "department", label: "Department.", align: "left", sortable: true, widthPx: 130, minWidthClass: "" },
  { id: "returnQty", label: "Return Qty.", align: "right", sortable: true, widthPx: 105, minWidthClass: "" },
  { id: "totalAmount", label: "Total Amount.", align: "right", sortable: true, widthPx: 120, minWidthClass: "" },
  { id: "preparedBy", label: "Prepared By.", align: "left", sortable: true, widthPx: 125, minWidthClass: "" },
];

interface MrnTableProps {
  notes: MaterialReturnNote[];
  loading: boolean;
  columns: MrnColumnOption[];
  showSumRow: boolean;
  sortConfig: MrnSortConfig;
  onSortChange: (key: string, direction: "asc" | "desc" | null) => void;
  onToggleSort: (key: string) => void;
  pinnedCols: Record<string, "left" | "right" | null>;
  onPinColumn: (key: string, side: "left" | "right" | null) => void;
  onHideColumn: (key: string) => void;
  page: number;
  limit: number;
  total: number;
  onPageChange: (p: number) => void;
  onLimitChange: (l: number) => void;
  onView: (note: MaterialReturnNote) => void;
  onEdit: (note: MaterialReturnNote) => void;
  onPrintPdf: (note: MaterialReturnNote) => void;
  onDelete: (note: MaterialReturnNote) => void;
}

function formatDate(dateStr?: string) {
  if (!dateStr) return "-";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return "-";
  return `${String(d.getDate()).padStart(2, "0")}-${String(d.getMonth() + 1).padStart(
    2,
    "0"
  )}-${d.getFullYear()}`;
}

export default function MrnTable({
  notes,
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
  onView,
  onEdit,
  onDelete,
}: MrnTableProps) {
  const [openHeaderMenu, setOpenHeaderMenu] = useState<string | null>(null);
  const tableRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (tableRef.current && !tableRef.current.contains(e.target as Node)) {
        setOpenHeaderMenu(null);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const visibleMeta = useMemo(() => {
    return COLUMN_META.filter(
      (meta) => columns.find((c) => c.id === meta.id)?.visible !== false
    );
  }, [columns]);

  const orderedColumns = useMemo(() => {
    const left = visibleMeta.filter((c) => pinnedCols[c.id] === "left");
    const center = visibleMeta.filter((c) => !pinnedCols[c.id]);
    const right = visibleMeta.filter((c) => pinnedCols[c.id] === "right");
    return [...left, ...center, ...right];
  }, [visibleMeta, pinnedCols]);

  const stickyOffsets = useMemo(() => {
    const offsets: Record<string, React.CSSProperties> = {};
    let leftAcc = 0;
    for (const col of orderedColumns) {
      if (pinnedCols[col.id] === "left") {
        offsets[col.id] = { position: "sticky", left: leftAcc };
        leftAcc += col.widthPx;
      }
    }
    let rightAcc = 0;
    for (let i = orderedColumns.length - 1; i >= 0; i--) {
      const col = orderedColumns[i];
      if (pinnedCols[col.id] === "right") {
        offsets[col.id] = { position: "sticky", right: rightAcc };
        rightAcc += col.widthPx;
      }
    }
    return offsets;
  }, [orderedColumns, pinnedCols]);

  const pageReturnQtySum = useMemo(
    () => notes.reduce((s, r) => s + (Number(r.totalReturnQty) || 0), 0),
    [notes]
  );

  const pageTotalAmountSum = useMemo(
    () => notes.reduce((s, r) => s + (Number(r.totalAmount) || 0), 0),
    [notes]
  );

  const totalPages = Math.max(1, Math.ceil(total / limit));
  const visibleColCount = orderedColumns.length + 1;

  const thClass =
    "py-2.5 px-2.5 border-r border-[#F5E6BE] dark:border-white/[0.08] last:border-r-0 select-none";
  const tdClass =
    "py-2 px-2.5 border-r border-[#F0EAE0] dark:border-white/[0.06] last:border-r-0 align-middle";

  const getPinHeaderClass = (id: string) => {
    const side = pinnedCols[id];
    if (side === "left") {
      return "z-30 bg-[#FEFAEE] dark:bg-[#080B11] shadow-[2px_0_6px_-2px_rgba(0,0,0,0.08)] dark:shadow-[2px_0_8px_-2px_rgba(0,0,0,0.45)]";
    }
    if (side === "right") {
      return "z-30 bg-[#FEFAEE] dark:bg-[#080B11] shadow-[-2px_0_6px_-2px_rgba(0,0,0,0.08)] dark:shadow-[-2px_0_8px_-2px_rgba(0,0,0,0.45)]";
    }
    return "";
  };

  const getPinCellClass = (id: string) => {
    const side = pinnedCols[id];
    if (side === "left") {
      return "z-10 bg-white dark:bg-[#0F1626] shadow-[2px_0_6px_-2px_rgba(0,0,0,0.06)] dark:shadow-[2px_0_8px_-2px_rgba(0,0,0,0.35)]";
    }
    if (side === "right") {
      return "z-10 bg-white dark:bg-[#0F1626] shadow-[-2px_0_6px_-2px_rgba(0,0,0,0.06)] dark:shadow-[-2px_0_8px_-2px_rgba(0,0,0,0.35)]";
    }
    return "";
  };

  const getPinFootClass = (id: string) => {
    const side = pinnedCols[id];
    if (side === "left") {
      return "z-30 bg-[#FEFAEE] dark:bg-[#080B11] shadow-[2px_0_6px_-2px_rgba(0,0,0,0.08)]";
    }
    if (side === "right") {
      return "z-30 bg-[#FEFAEE] dark:bg-[#080B11] shadow-[-2px_0_6px_-2px_rgba(0,0,0,0.08)]";
    }
    return "";
  };

  const renderCellContent = (col: ColumnMeta, row: MaterialReturnNote, idx: number) => {
    const pinStyle = stickyOffsets[col.id];
    const pinCls = getPinCellClass(col.id);

    switch (col.id) {
      case "no":
        return (
          <td
            key={col.id}
            style={pinStyle}
            className={`${tdClass} ${pinCls} text-center font-mono text-slate-500 dark:text-slate-400`}
          >
            {(page - 1) * limit + idx + 1}
          </td>
        );
      case "mrnNo":
        return (
          <td
            key={col.id}
            style={pinStyle}
            className={`${tdClass} ${pinCls} whitespace-nowrap`}
          >
            <button
              type="button"
              onClick={() => onView(row)}
              className="font-mono font-bold text-[#B88728] dark:text-[#E8C16D] hover:underline cursor-pointer"
            >
              {row.mrnNo}
            </button>
          </td>
        );
      case "date":
        return (
          <td
            key={col.id}
            style={pinStyle}
            className={`${tdClass} ${pinCls} font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap`}
          >
            {formatDate(row.returnDate)}
          </td>
        );
      case "partyName":
        return (
          <td
            key={col.id}
            style={pinStyle}
            className={`${tdClass} ${pinCls} font-semibold text-[#0A0E1A] dark:text-slate-100 whitespace-nowrap`}
          >
            {row.party?.partyName || row.partyName || "-"}
          </td>
        );
      case "department":
        return (
          <td
            key={col.id}
            style={pinStyle}
            className={`${tdClass} ${pinCls} text-slate-600 dark:text-slate-300 whitespace-nowrap`}
          >
            {row.department || "-"}
          </td>
        );
      case "returnQty":
        return (
          <td
            key={col.id}
            style={pinStyle}
            className={`${tdClass} ${pinCls} text-right font-mono font-bold text-[#0A0E1A] dark:text-white whitespace-nowrap`}
          >
            {(Number(row.totalReturnQty) || 0).toFixed(2)}
          </td>
        );
      case "totalAmount":
        return (
          <td
            key={col.id}
            style={pinStyle}
            className={`${tdClass} ${pinCls} text-right font-mono font-bold text-[#B88728] dark:text-[#E8C16D] whitespace-nowrap`}
          >
            ₹{" "}
            {(Number(row.totalAmount) || 0).toLocaleString("en-IN", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </td>
        );
      case "preparedBy":
        return (
          <td
            key={col.id}
            style={pinStyle}
            className={`${tdClass} ${pinCls} text-slate-600 dark:text-slate-300 whitespace-nowrap`}
          >
            {row.preparedBy || "-"}
          </td>
        );
      default:
        return <td key={col.id} className={tdClass} />;
    }
  };

  return (
    <div
      ref={tableRef}
      className="flex-1 min-h-0 flex flex-col rounded-2xl sm:rounded-3xl bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.08] shadow-sm overflow-hidden"
    >
      <div className="w-full flex-1 min-h-0 overflow-y-auto overflow-x-auto xl:overflow-x-hidden custom-scrollbar">
        <table className="w-full min-h-full text-left border-collapse">
          <thead>
            <tr className="sticky top-0 z-20 bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-xs font-bold tracking-wider text-[#6A4D1D] dark:text-[#E8C16D]">
              {orderedColumns.map((col) => {
                if (col.id === "no") {
                  return (
                    <th
                      key={col.id}
                      style={stickyOffsets[col.id]}
                      className={`${thClass} ${col.minWidthClass} ${getPinHeaderClass(col.id)} text-center`}
                    >
                      No.
                    </th>
                  );
                }

                const active = sortConfig.key === col.id && Boolean(sortConfig.direction);
                const pinSide = pinnedCols[col.id] || null;
                const isMenuOpen = openHeaderMenu === col.id;

                return (
                  <th
                    key={col.id}
                    style={stickyOffsets[col.id]}
                    className={`group relative ${thClass} ${col.minWidthClass} ${getPinHeaderClass(col.id)}`}
                  >
                    <div
                      className={`flex items-center gap-2 ${
                        col.align === "right"
                          ? "justify-end"
                          : col.align === "center"
                            ? "justify-center"
                            : "justify-between"
                      }`}
                    >
                      {col.sortable ? (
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
                          active || isMenuOpen || pinSide
                            ? "opacity-100"
                            : "opacity-0 group-hover:opacity-100"
                        }`}
                      >
                        {col.sortable && (
                          <button
                            type="button"
                            onClick={() => onToggleSort(col.id)}
                            title="Sort column"
                            className={`p-1 rounded-md transition-colors cursor-pointer ${
                              active
                                ? "text-[#B88728] dark:text-[#F5C451] bg-[#FFF9EC] dark:bg-white/[0.08]"
                                : "text-slate-400 hover:text-[#6A4D1D] dark:hover:text-[#E8C16D] hover:bg-black/5 dark:hover:bg-white/[0.06]"
                            }`}
                          >
                            {active && sortConfig.direction === "asc" ? (
                              <ArrowUp className="h-3.5 w-3.5" />
                            ) : active && sortConfig.direction === "desc" ? (
                              <ArrowDown className="h-3.5 w-3.5" />
                            ) : (
                              <ChevronsUpDown className="h-3.5 w-3.5" />
                            )}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => setOpenHeaderMenu(isMenuOpen ? null : col.id)}
                          title="Column options"
                          className="p-1 rounded-md text-slate-400 hover:text-[#6A4D1D] dark:hover:text-[#E8C16D] hover:bg-black/5 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                        >
                          <MoreHorizontal className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {isMenuOpen && (
                      <div className="absolute right-2 top-full mt-1 w-44 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#131926] p-1.5 shadow-xl z-50 space-y-0.5 text-xs font-semibold normal-case tracking-normal text-slate-700 dark:text-slate-200">
                        {col.sortable && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                onSortChange(col.id, "asc");
                                setOpenHeaderMenu(null);
                              }}
                              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] cursor-pointer text-left"
                            >
                              <ArrowUp className="h-3.5 w-3.5 text-[#B88728] dark:text-[#F5C451]" />
                              <span>Sort Ascending</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onSortChange(col.id, "desc");
                                setOpenHeaderMenu(null);
                              }}
                              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] cursor-pointer text-left"
                            >
                              <ArrowDown className="h-3.5 w-3.5 text-[#B88728] dark:text-[#F5C451]" />
                              <span>Sort Descending</span>
                            </button>
                            {active && (
                              <button
                                type="button"
                                onClick={() => {
                                  onSortChange(col.id, null);
                                  setOpenHeaderMenu(null);
                                }}
                                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] cursor-pointer text-left text-slate-500"
                              >
                                <ChevronsUpDown className="h-3.5 w-3.5" />
                                <span>Clear Sort</span>
                              </button>
                            )}
                            <div className="my-1 border-t border-[#F0EAE0] dark:border-white/[0.06]" />
                          </>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            onPinColumn(col.id, pinSide === "left" ? null : "left");
                            setOpenHeaderMenu(null);
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] cursor-pointer text-left"
                        >
                          {pinSide === "left" ? (
                            <PinOff className="h-3.5 w-3.5 text-amber-600" />
                          ) : (
                            <Pin className="h-3.5 w-3.5 text-[#B88728] dark:text-[#F5C451]" />
                          )}
                          <span>{pinSide === "left" ? "Unpin" : "Pin to Left"}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            onPinColumn(col.id, pinSide === "right" ? null : "right");
                            setOpenHeaderMenu(null);
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] cursor-pointer text-left"
                        >
                          {pinSide === "right" ? (
                            <PinOff className="h-3.5 w-3.5 text-amber-600" />
                          ) : (
                            <Pin className="h-3.5 w-3.5 text-[#B88728] dark:text-[#F5C451]" />
                          )}
                          <span>{pinSide === "right" ? "Unpin" : "Pin to Right"}</span>
                        </button>

                        <div className="my-1 border-t border-[#F0EAE0] dark:border-white/[0.06]" />

                        <button
                          type="button"
                          onClick={() => {
                            onHideColumn(col.id);
                            setOpenHeaderMenu(null);
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] cursor-pointer text-left text-rose-600 dark:text-rose-400"
                        >
                          <EyeOff className="h-3.5 w-3.5" />
                          <span>Hide Column</span>
                        </button>
                      </div>
                    )}
                  </th>
                );
              })}

              <th className={`${thClass} w-28 text-center`}>Actions</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-[#F0EAE0] dark:divide-white/[0.06] text-xs sm:text-[13px]">
            {loading ? (
              <tr>
                <td colSpan={visibleColCount} className="py-16 text-center text-slate-400">
                  <div className="inline-flex items-center gap-2">
                    <div className="w-5 h-5 border-2 border-[#E8C16D] border-t-transparent rounded-full animate-spin" />
                    Loading Material Return Notes...
                  </div>
                </td>
              </tr>
            ) : notes.length === 0 ? (
              <tr>
                <td colSpan={visibleColCount} className="py-14 text-center">
                  <div className="flex flex-col items-center justify-center gap-2 text-slate-400 dark:text-slate-500">
                    <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/30">
                      <ClipboardList className="h-6 w-6" />
                    </div>
                    <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                      No data available
                    </p>
                    <p className="text-xs text-slate-400">
                      Click &ldquo;+ Create&rdquo; to create a Material Return Note.
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              notes.map((row, idx) => (
                <tr
                  key={row.id}
                  className="hover:bg-[#FEFAEE]/60 dark:hover:bg-white/[0.03] transition-colors"
                >
                  {orderedColumns.map((col) => renderCellContent(col, row, idx))}
                  <td className={`${tdClass} text-center whitespace-nowrap`}>
                    <div className="inline-flex items-center justify-center gap-1">
                      <button
                        type="button"
                        onClick={() => onView(row)}
                        title="View"
                        className="p-1.5 rounded-lg text-slate-500 hover:text-[#B88728] hover:bg-[#FFF9EC] dark:text-slate-400 dark:hover:text-[#E8C16D] dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onEdit(row)}
                        title="Edit"
                        className="p-1.5 rounded-lg text-slate-500 hover:text-sky-600 hover:bg-sky-50 dark:text-slate-400 dark:hover:text-sky-400 dark:hover:bg-sky-500/10 transition-colors cursor-pointer"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(row)}
                        title="Delete"
                        className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:text-slate-400 dark:hover:text-rose-400 dark:hover:bg-rose-500/10 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
            {!loading && notes.length > 0 && (
              <tr aria-hidden="true" className="h-full">
                <td colSpan={visibleColCount} />
              </tr>
            )}
          </tbody>

          {showSumRow && (
            <tfoot className="sticky bottom-0 z-20 bg-[#FEFAEE] dark:bg-[#080B11] border-t border-[#E7E0D2] dark:border-white/[0.08] shadow-[0_-1px_0_0_#E7E0D2] dark:shadow-[0_-1px_0_0_rgba(255,255,255,0.08)] text-xs font-bold text-[#0A0E1A] dark:text-white">
              <tr>
                {orderedColumns.map((col, idx) => {
                  const pinStyle = stickyOffsets[col.id];
                  const pinFoot = getPinFootClass(col.id);
                  if (idx === 0) {
                    return (
                      <td
                        key={col.id}
                        style={pinStyle}
                        className={`${tdClass} ${pinFoot} text-[#6A4D1D] dark:text-[#E8C16D]`}
                      >
                        Total. {total}
                      </td>
                    );
                  }
                  if (col.id === "returnQty") {
                    return (
                      <td
                        key={col.id}
                        style={pinStyle}
                        className={`${tdClass} ${pinFoot} text-right font-mono text-[#0A0E1A] dark:text-white whitespace-nowrap`}
                      >
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 mr-2">
                          Sum.
                        </span>
                        {pageReturnQtySum.toFixed(2)}
                      </td>
                    );
                  }
                  if (col.id === "totalAmount") {
                    return (
                      <td
                        key={col.id}
                        style={pinStyle}
                        className={`${tdClass} ${pinFoot} text-right font-mono text-[#B88728] dark:text-[#E8C16D] whitespace-nowrap`}
                      >
                        ₹{" "}
                        {pageTotalAmountSum.toLocaleString("en-IN", {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </td>
                    );
                  }
                  return (
                    <td
                      key={col.id}
                      style={pinStyle}
                      className={`${tdClass} ${pinFoot}`}
                    />
                  );
                })}
                <td className={tdClass} />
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
    </div>
  );
}
