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
import { MaterialIssueNote } from "../types/min.types";
import { MinColumnOption } from "./MinFilters";

export type MinSortConfig = {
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
  { id: "minNo", label: "MIN No.", align: "left", sortable: true, widthPx: 125, minWidthClass: "" },
  { id: "lotProduct", label: "Lot No. & Product SKU.", align: "left", sortable: false, widthPx: 155, minWidthClass: "" },
  { id: "date", label: "Date.", align: "left", sortable: true, widthPx: 95, minWidthClass: "" },
  { id: "materialSku", label: "Material SKU.", align: "left", sortable: false, widthPx: 165, minWidthClass: "" },
  { id: "issueQty", label: "Issue Qty.", align: "right", sortable: true, widthPx: 95, minWidthClass: "" },
  { id: "partyName", label: "Party Name.", align: "left", sortable: true, widthPx: 125, minWidthClass: "" },
  { id: "refNo", label: "Ref.No.", align: "left", sortable: true, widthPx: 120, minWidthClass: "" },
  { id: "department", label: "Department.", align: "left", sortable: true, widthPx: 100, minWidthClass: "" },
  { id: "preparedBy", label: "Prepared By.", align: "left", sortable: true, widthPx: 110, minWidthClass: "" },
];

interface MinTableProps {
  notes: MaterialIssueNote[];
  loading: boolean;
  columns: MinColumnOption[];
  showSumRow: boolean;
  sortConfig: MinSortConfig;
  onSortChange: (key: string, direction: "asc" | "desc" | null) => void;
  onToggleSort: (key: string) => void;
  pinnedCols: Record<string, "left" | "right" | null>;
  onPinColumn: (key: string, side: "left" | "right" | null) => void;
  onHideColumn: (key: string) => void;
  page: number;
  limit: number;
  total: number;
  sumIssueQty: number;
  onPageChange: (p: number) => void;
  onLimitChange: (l: number) => void;
  onView: (note: MaterialIssueNote) => void;
  onEdit: (note: MaterialIssueNote) => void;
  onDelete: (note: MaterialIssueNote) => void;
}

function formatDate(dateStr?: string | null) {
  if (!dateStr) return "-";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return "-";
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  return `${day}-${month}-${year}`;
}

export default function MinTable({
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
  sumIssueQty,
  onPageChange,
  onLimitChange,
  onView,
  onEdit,
  onDelete,
}: MinTableProps) {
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

  // Compute sticky left/right offsets so multiple pinned columns never overlap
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

  const totalPages = Math.max(1, Math.ceil(total / limit));
  const visibleColCount = orderedColumns.length + 1;

  const thClass =
    "py-2.5 px-2.5 border-r border-[#F5E6BE] dark:border-white/[0.08] last:border-r-0 select-none";
  const tdClass =
    "py-2 px-2.5 border-r border-[#F0EAE0] dark:border-white/[0.06] last:border-r-0 align-top";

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
      return "z-20 bg-[#FEFAEE] dark:bg-[#080B11] shadow-[2px_0_6px_-2px_rgba(0,0,0,0.06)]";
    }
    if (side === "right") {
      return "z-20 bg-[#FEFAEE] dark:bg-[#080B11] shadow-[-2px_0_6px_-2px_rgba(0,0,0,0.06)]";
    }
    return "";
  };

  const renderCellContent = (col: ColumnMeta, note: MaterialIssueNote, idx: number) => {
    const lots = Array.isArray(note.lotDetails) ? note.lotDetails : [];
    const items = Array.isArray(note.items) ? note.items : [];
    const pinStyle = stickyOffsets[col.id];
    const pinClass = getPinCellClass(col.id);

    switch (col.id) {
      case "no":
        return (
          <td
            key={col.id}
            style={pinStyle}
            className={`${tdClass} ${col.minWidthClass} ${pinClass} text-center font-mono text-slate-500 dark:text-slate-400`}
          >
            {(page - 1) * limit + idx + 1}
          </td>
        );
      case "minNo":
        return (
          <td
            key={col.id}
            style={pinStyle}
            className={`${tdClass} ${col.minWidthClass} ${pinClass} whitespace-nowrap font-mono font-bold text-[#0A0E1A] dark:text-white`}
          >
            {note.minNo}
          </td>
        );
      case "lotProduct":
        return (
          <td key={col.id} style={pinStyle} className={`${tdClass} ${col.minWidthClass} ${pinClass}`}>
            {lots.length === 0 ? (
              <span className="text-slate-400">-</span>
            ) : (
              <ul className="space-y-1">
                {lots.map((l, i) => (
                  <li key={`${l.lotNo}-${i}`} className="flex flex-col">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#0A0E1A] dark:text-slate-100">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#B88728] dark:bg-[#F5C451]" />
                      {l.lotNo}
                    </span>
                    {(l.productSku || l.masterSku) && (
                      <span className="pl-3 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        {l.productSku || l.masterSku}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </td>
        );
      case "date":
        return (
          <td
            key={col.id}
            style={pinStyle}
            className={`${tdClass} ${col.minWidthClass} ${pinClass} whitespace-nowrap text-slate-700 dark:text-slate-200`}
          >
            {formatDate(note.issueDate)}
          </td>
        );
      case "materialSku":
        return (
          <td key={col.id} style={pinStyle} className={`${tdClass} ${col.minWidthClass} ${pinClass}`}>
            {items.length === 0 ? (
              <span className="text-slate-400">-</span>
            ) : (
              <ul className="space-y-0.5">
                {items.map((it, i) => (
                  <li
                    key={it.id || `${it.sku}-${i}`}
                    className="flex items-center gap-1.5 font-medium text-[#0A0E1A] dark:text-slate-100"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-slate-400 dark:bg-slate-500 shrink-0" />
                    <span>{it.materialName || it.sku}</span>
                  </li>
                ))}
              </ul>
            )}
          </td>
        );
      case "issueQty":
        return (
          <td
            key={col.id}
            style={pinStyle}
            className={`${tdClass} ${col.minWidthClass} ${pinClass} text-right font-mono font-bold text-[#0A0E1A] dark:text-white whitespace-nowrap`}
          >
            {Number(note.totalIssueQty || 0).toFixed(2)}
          </td>
        );
      case "partyName":
        return (
          <td
            key={col.id}
            style={pinStyle}
            className={`${tdClass} ${col.minWidthClass} ${pinClass} font-semibold text-[#0A0E1A] dark:text-slate-100 break-words`}
          >
            {note.party?.partyName || note.partyName || "-"}
          </td>
        );
      case "refNo":
        return (
          <td
            key={col.id}
            style={pinStyle}
            className={`${tdClass} ${col.minWidthClass} ${pinClass} font-mono text-slate-700 dark:text-slate-300 break-words`}
          >
            {note.refNo || "-"}
          </td>
        );
      case "department":
        return (
          <td
            key={col.id}
            style={pinStyle}
            className={`${tdClass} ${col.minWidthClass} ${pinClass} text-slate-700 dark:text-slate-200 break-words`}
          >
            {note.department || "-"}
          </td>
        );
      case "preparedBy":
        return (
          <td
            key={col.id}
            style={pinStyle}
            className={`${tdClass} ${col.minWidthClass} ${pinClass} text-slate-700 dark:text-slate-200 break-words`}
          >
            {note.preparedBy || "-"}
          </td>
        );
      default:
        return null;
    }
  };

  return (
    <div
      ref={tableRef}
      className="flex-1 min-h-0 flex flex-col rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden"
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
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            onPinColumn(col.id, "left");
                            setOpenHeaderMenu(null);
                          }}
                          className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] cursor-pointer text-left ${
                            pinSide === "left" ? "text-[#B88728] dark:text-[#F5C451]" : ""
                          }`}
                        >
                          <Pin className="h-3.5 w-3.5 text-[#B88728] dark:text-[#F5C451]" />
                          <span>Pin to Left</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onPinColumn(col.id, "right");
                            setOpenHeaderMenu(null);
                          }}
                          className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] cursor-pointer text-left ${
                            pinSide === "right" ? "text-[#B88728] dark:text-[#F5C451]" : ""
                          }`}
                        >
                          <Pin className="h-3.5 w-3.5 text-[#B88728] dark:text-[#F5C451] rotate-90" />
                          <span>Pin to Right</span>
                        </button>
                        {pinSide && (
                          <button
                            type="button"
                            onClick={() => {
                              onPinColumn(col.id, null);
                              setOpenHeaderMenu(null);
                            }}
                            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] cursor-pointer text-left"
                          >
                            <PinOff className="h-3.5 w-3.5 text-[#B88728] dark:text-[#F5C451]" />
                            <span>Unpin</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            onHideColumn(col.id);
                            setOpenHeaderMenu(null);
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] cursor-pointer text-left"
                        >
                          <EyeOff className="h-3.5 w-3.5 text-slate-400" />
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
                <td colSpan={visibleColCount} className="py-12 text-center text-slate-400">
                  Loading Material Issue Notes...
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
                      Click &ldquo;+ Create&rdquo; to create a Material Issue Note.
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              notes.map((note, idx) => (
                <tr
                  key={note.id}
                  className="hover:bg-[#FEFAEE]/60 dark:hover:bg-white/[0.03] transition-colors"
                >
                  {orderedColumns.map((col) => renderCellContent(col, note, idx))}
                  <td className={`${tdClass} text-center whitespace-nowrap`}>
                    <div className="inline-flex items-center justify-center gap-1">
                      <button
                        type="button"
                        onClick={() => onView(note)}
                        title="View"
                        className="p-1.5 rounded-lg text-slate-500 hover:text-[#B88728] hover:bg-[#FFF9EC] dark:text-slate-400 dark:hover:text-[#E8C16D] dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onEdit(note)}
                        title="Edit"
                        className="p-1.5 rounded-lg text-slate-500 hover:text-sky-600 hover:bg-sky-50 dark:text-slate-400 dark:hover:text-sky-400 dark:hover:bg-sky-500/10 transition-colors cursor-pointer"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(note)}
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
                  if (col.id === "issueQty") {
                    return (
                      <td
                        key={col.id}
                        style={pinStyle}
                        className={`${tdClass} ${pinFoot} text-right font-mono text-[#B88728] dark:text-[#E8C16D] whitespace-nowrap`}
                      >
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 mr-2">
                          Sum.
                        </span>
                        {Number(sumIssueQty || 0).toLocaleString("en-IN", {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </td>
                    );
                  }
                  return <td key={col.id} style={pinStyle} className={`${tdClass} ${pinFoot}`} />;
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
          totalRecords={total}
          total={total}
          pageSize={limit}
          limit={limit}
          options={[10, 20, 50, 100]}
          itemName="entries"
          variant="dark"
          className="shrink-0 border-t border-[#F1E8D0] bg-[#FEFAEE] dark:bg-none px-4 sm:px-6 py-3 sm:py-3.5 dark:border-white/[0.08] dark:bg-[#080B11]"
          onPageChange={onPageChange}
          onLimitChange={onLimitChange}
          onPageSizeChange={onLimitChange}
        />
      )}
    </div>
  );
}
