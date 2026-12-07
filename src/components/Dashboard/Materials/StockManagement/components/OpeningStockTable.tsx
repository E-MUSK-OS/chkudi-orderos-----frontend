"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ChevronsUpDown,
  ClipboardList,
  EyeOff,
  List,
  MoreHorizontal,
  Pin,
  PinOff,
  Printer,
  Trash2,
} from "lucide-react";
import Pagination from "@/components/ui/Pagination";
import ActionMenu from "@/components/ui/ActionMenu";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import { MaterialOpeningStockItem } from "../types/openingStock.types";
import { OpeningStockColumnOption } from "./OpeningStockFilters";

export type OpeningStockSortConfig = {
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
  { id: "sku", label: "Material SKU.", align: "left", sortable: true, widthPx: 230, minWidthClass: "" },
  { id: "manufacturingGroup", label: "Manufacturing Group.", align: "left", sortable: true, widthPx: 155, minWidthClass: "" },
  { id: "openingStock", label: "Opening Stock.", align: "right", sortable: true, widthPx: 120, minWidthClass: "" },
  { id: "unit", label: "Unit.", align: "left", sortable: true, widthPx: 105, minWidthClass: "" },
  { id: "rate", label: "Rate.", align: "right", sortable: true, widthPx: 105, minWidthClass: "" },
  { id: "amount", label: "Amount.", align: "right", sortable: true, widthPx: 120, minWidthClass: "" },
  { id: "detail", label: "Detail.", align: "center", sortable: false, widthPx: 75, minWidthClass: "" },
];

interface OpeningStockTableProps {
  mode: "pending" | "completed";
  items: MaterialOpeningStockItem[];
  loading: boolean;
  units: string[];
  columns: OpeningStockColumnOption[];
  showSumRow: boolean;
  sortConfig: OpeningStockSortConfig;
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
  onChangeRow: (id: string, patch: Partial<MaterialOpeningStockItem>) => void;
  onOpenDetail: (row: MaterialOpeningStockItem) => void;
  onSaveRow: (row: MaterialOpeningStockItem) => void;
  onDeleteRow: (row: MaterialOpeningStockItem) => void;
  onPrintRow: (row: MaterialOpeningStockItem) => void;
  savingId: string | null;
  dirtyIds?: Record<string, boolean>;
}

export default function OpeningStockTable({
  mode,
  items,
  loading,
  units,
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
  onChangeRow,
  onOpenDetail,
  onSaveRow,
  onDeleteRow,
  onPrintRow,
  savingId,
  dirtyIds,
}: OpeningStockTableProps) {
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

  const unitOptions = useMemo(
    () => units.map((u) => ({ value: u, label: u })),
    [units]
  );

  const visibleMeta = useMemo(
    () =>
      COLUMN_META.filter(
        (meta) => columns.find((c) => c.id === meta.id)?.visible !== false
      ),
    [columns]
  );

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

  const stockSum = useMemo(
    () => items.reduce((s, r) => s + (Number(r.openingStock) || 0), 0),
    [items]
  );
  const amountSum = useMemo(
    () => items.reduce((s, r) => s + (Number(r.amount) || 0), 0),
    [items]
  );

  const totalPages = Math.max(1, Math.ceil(total / limit));
  const visibleColCount = orderedColumns.length + (mode === "completed" ? 2 : 1);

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

  const renderCellContent = (
    col: ColumnMeta,
    row: MaterialOpeningStockItem,
    idx: number
  ) => {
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
      case "sku": {
        const uLower = String(row.unit || "").trim().toLowerCase();
        const badgeLabel = uLower === "pc" || uLower === "pcs" ? "Pcs" : "Taka";
        return (
          <td
            key={col.id}
            style={pinStyle}
            className={`${tdClass} ${pinCls} whitespace-nowrap`}
          >
            <div className="flex items-center gap-2">
              <span className="font-bold text-[#0A0E1A] dark:text-white">
                {row.sku}
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FFF9EC] dark:bg-[#1A160E] border border-[#E8C16D]/50 text-[#B88728] dark:text-[#E8C16D]">
                ({badgeLabel})
              </span>
            </div>
          </td>
        );
      }
      case "manufacturingGroup":
        return (
          <td
            key={col.id}
            style={pinStyle}
            className={`${tdClass} ${pinCls} font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap`}
          >
            {row.manufacturingGroup || "General"}
          </td>
        );
      case "openingStock":
        return (
          <td key={col.id} style={pinStyle} className={`${tdClass} ${pinCls}`}>
            <input aria-label="Enter number"
              type="number"
              min={0}
              step="any"
              value={row.openingStock || 0}
              onChange={(e) => {
                const val = parseFloat(e.target.value) || 0;
                onChangeRow(row.id, {
                  openingStock: val,
                  amount: Math.round(val * (Number(row.rate) || 0) * 100) / 100,
                });
              }}
              className="w-28 h-8 px-2.5 text-right font-mono font-bold rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white focus:outline-none focus:border-[#E8C16D]"
            />
          </td>
        );
      case "unit":
        return (
          <td
            key={col.id}
            style={pinStyle}
            className={`${tdClass} ${pinCls} whitespace-nowrap`}
          >
            {mode === "pending" ? (
              <div className="w-24">
                <ThemeSelectDropdown
                  value={row.unit}
                  onChange={(v) => {
                    const uLower = String(v || "").trim().toLowerCase();
                    onChangeRow(row.id, {
                      unit: v,
                      detailType:
                        uLower === "pc" || uLower === "pcs" ? "Pcs" : "Taka",
                    });
                  }}
                  options={unitOptions}
                  placeholder="Unit"
                  className="w-full"
                  buttonClassName="w-full h-8 px-2.5 text-xs rounded-xl"
                  usePortal
                />
              </div>
            ) : (
              <span className="font-bold text-slate-700 dark:text-slate-200">
                {(row.unit || "PCS").toUpperCase()}
              </span>
            )}
          </td>
        );
      case "rate":
        return (
          <td key={col.id} style={pinStyle} className={`${tdClass} ${pinCls}`}>
            <input aria-label="Enter number"
              type="number"
              min={0}
              step="any"
              value={row.rate || 0}
              onChange={(e) => {
                const val = parseFloat(e.target.value) || 0;
                onChangeRow(row.id, {
                  rate: val,
                  amount:
                    Math.round((Number(row.openingStock) || 0) * val * 100) /
                    100,
                });
              }}
              className="w-24 h-8 px-2.5 text-right font-mono font-bold rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white focus:outline-none focus:border-[#E8C16D]"
            />
          </td>
        );
      case "amount":
        return (
          <td
            key={col.id}
            style={pinStyle}
            className={`${tdClass} ${pinCls} text-right font-mono font-bold text-[#B88728] dark:text-[#E8C16D] whitespace-nowrap`}
          >
            ₹{" "}
            {(Number(row.amount) || 0).toLocaleString("en-IN", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </td>
        );
      case "detail":
        return (
          <td
            key={col.id}
            style={pinStyle}
            className={`${tdClass} ${pinCls} text-center`}
          >
            <button
              type="button"
              onClick={() => onOpenDetail(row)}
              title="Opening Stock Details"
              className={`inline-flex h-8 w-8 items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                Array.isArray(row.details) && row.details.length > 0
                  ? "border-emerald-400/60 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                  : "border-rose-300/60 dark:border-rose-500/30 bg-rose-50/50 dark:bg-rose-500/10 text-rose-500"
              }`}
            >
              <List className="w-4 h-4" />
            </button>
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
      <div className="w-full flex-1 min-h-0 overflow-y-auto overflow-x-auto custom-scrollbar">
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

              <th className={`${thClass} w-24 text-center`}>
                {mode === "pending" ? "Save" : "Update"}
              </th>
              {mode === "completed" && (
                <th className={`${thClass} w-14 text-center`} />
              )}
            </tr>
          </thead>

          <tbody className="divide-y divide-[#F0EAE0] dark:divide-white/[0.06] text-xs sm:text-[13px]">
            {loading ? (
              <tr>
                <td colSpan={visibleColCount} className="py-16 text-center text-slate-400">
                  <div className="inline-flex items-center gap-2">
                    <div className="w-5 h-5 border-2 border-[#E8C16D] border-t-transparent rounded-full animate-spin" />
                    Loading opening stock...
                  </div>
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={visibleColCount} className="py-14 text-center">
                  <div className="flex flex-col items-center justify-center gap-2 text-slate-400 dark:text-slate-500">
                    <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/30">
                      <ClipboardList className="h-6 w-6" />
                    </div>
                    <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                      No data available
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              items.map((row, idx) => (
                <tr
                  key={row.id}
                  className="hover:bg-[#FEFAEE]/60 dark:hover:bg-white/[0.03] transition-colors"
                >
                  {orderedColumns.map((col) => renderCellContent(col, row, idx))}
                  <td className={`${tdClass} text-center whitespace-nowrap`}>
                    {(() => {
                      const isDirty = Boolean(dirtyIds?.[row.id]);
                      const isSaving = savingId === row.id;
                      return (
                        <button
                          type="button"
                          disabled={isSaving || !isDirty}
                          onClick={() => onSaveRow(row)}
                          className="h-8 px-4 rounded-xl bg-[#E8C16D] hover:bg-[#d8b05c] active:scale-[0.98] text-xs font-bold text-[#0A0E1A] shadow-2xs cursor-pointer transition-opacity disabled:opacity-45 disabled:hover:bg-[#E8C16D] disabled:active:scale-100 disabled:cursor-not-allowed"
                        >
                          {isSaving
                            ? "..."
                            : mode === "pending"
                              ? "Save"
                              : "Update"}
                        </button>
                      );
                    })()}
                  </td>
                  {mode === "completed" && (
                    <td className={`${tdClass} text-center`}>
                      <ActionMenu
                        items={[
                          {
                            label: "Delete",
                            icon: Trash2,
                            onClick: () => onDeleteRow(row),
                            variant: "danger",
                          },
                          {
                            label: "Print",
                            icon: Printer,
                            onClick: () => onPrintRow(row),
                          },
                        ]}
                      />
                    </td>
                  )}
                </tr>
              ))
            )}
            {!loading && items.length > 0 && (
              <tr aria-hidden="true" className="h-full">
                <td colSpan={visibleColCount} />
              </tr>
            )}
          </tbody>

          {showSumRow && (
            <tfoot className="sticky bottom-0 z-20 bg-[#FEFAEE] dark:bg-[#080B11] border-t border-[#E7E0D2] dark:border-white/[0.08] text-xs font-bold text-[#0A0E1A] dark:text-white">
              <tr>
                {orderedColumns.map((col, idx) => {
                  const pinStyle = stickyOffsets[col.id];
                  const pinFoot = getPinFootClass(col.id);
                  if (idx === 0) {
                    return (
                      <td
                        key={col.id}
                        style={pinStyle}
                        className={`${tdClass} ${pinFoot} text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap`}
                      >
                        Total. {total}
                      </td>
                    );
                  }
                  if (col.id === "openingStock") {
                    return (
                      <td
                        key={col.id}
                        style={pinStyle}
                        className={`${tdClass} ${pinFoot} text-right font-mono whitespace-nowrap`}
                      >
                        {stockSum.toFixed(2)}
                      </td>
                    );
                  }
                  if (col.id === "amount") {
                    return (
                      <td
                        key={col.id}
                        style={pinStyle}
                        className={`${tdClass} ${pinFoot} text-right font-mono text-[#B88728] dark:text-[#E8C16D] whitespace-nowrap`}
                      >
                        ₹{" "}
                        {amountSum.toLocaleString("en-IN", {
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
                {mode === "completed" && <td className={tdClass} />}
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
