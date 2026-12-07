"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Calculator,
  Check,
  ChevronDown,
  Columns3,
  Eye,
  PinOff,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";

export interface OpeningStockColumnOption {
  id: string;
  label: string;
  visible: boolean;
}

interface OpeningStockFiltersProps {
  search: string;
  onSearchChange: (v: string) => void;
  group: string;
  onGroupChange: (v: string) => void;
  groups: string[];
  groupAllLabel?: string;
  groupPlaceholder?: string;
  columns: OpeningStockColumnOption[];
  onToggleColumn: (colId: string) => void;
  onShowAllColumns: () => void;
  hasActiveSorting: boolean;
  onClearAllSorting: () => void;
  hasActivePinning: boolean;
  onResetAllPinning: () => void;
  showSumRow: boolean;
  onToggleSumRow: () => void;
  onClearAllFilters: () => void;
}

export default function OpeningStockFilters({
  search,
  onSearchChange,
  group,
  onGroupChange,
  groups,
  groupAllLabel = "All Groups",
  groupPlaceholder = "Select Group",
  columns,
  onToggleColumn,
  onShowAllColumns,
  hasActiveSorting,
  onClearAllSorting,
  hasActivePinning,
  onResetAllPinning,
  showSumRow,
  onToggleSumRow,
  onClearAllFilters,
}: OpeningStockFiltersProps) {
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const columnsRef = useRef<HTMLDivElement>(null);
  const settingsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (columnsRef.current && !columnsRef.current.contains(e.target as Node)) {
        setColumnsOpen(false);
      }
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const hasActiveFilters = Boolean(search.trim() || (group && group !== "All"));
  const hasHiddenColumns = columns.some((c) => !c.visible);

  return (
    <div className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3 sm:p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
      {/* Left: Global search + Select Group */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto flex-1 min-w-0">
        <div className="relative w-full sm:w-48 md:w-64 lg:w-72 min-w-0">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#B88728] dark:text-[#E8C16D] pointer-events-none" />
          <input aria-label="Global search"
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Global search..."
            className="w-full h-10 pl-10 pr-8 text-xs font-medium rounded-xl sm:rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#E8C16D]/30 focus:border-[#E8C16D]"
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              title="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="w-full sm:w-36 md:w-44 shrink-0">
          <ThemeSelectDropdown
            value={group}
            onChange={onGroupChange}
            options={[
              { value: "All", label: groupAllLabel },
              ...groups.map((g) => ({ value: g, label: g })),
            ]}
            placeholder={groupPlaceholder}
            className="w-full"
            buttonClassName="w-full h-10 px-3 text-xs rounded-xl sm:rounded-2xl border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11]"
            usePortal
          />
        </div>
      </div>

      {/* Right: Columns + Table Settings */}
      <div className="flex items-center justify-end gap-2 w-full sm:w-auto shrink-0">
        <div className="relative shrink-0" ref={columnsRef}>
          <button
            type="button"
            onClick={() => {
              setColumnsOpen((o) => !o);
              setSettingsOpen(false);
            }}
            className="inline-flex h-10 items-center gap-1.5 px-3 rounded-xl sm:rounded-2xl border border-[#E7E0D2] bg-white text-xs font-bold text-[#0A0E1A] hover:border-[#E8C16D] hover:bg-[#FFF9EC]/50 dark:border-white/[0.08] dark:bg-[#080B11] dark:text-slate-200 dark:hover:border-[#F5C451]/50 dark:hover:bg-white/[0.04] transition-all cursor-pointer shadow-2xs"
          >
            <Columns3 className="h-3.5 w-3.5 text-[#B88728] dark:text-[#F5C451]" />
            <span>Columns</span>
            <ChevronDown className="h-3.5 w-3.5 opacity-70" />
          </button>

          {columnsOpen && (
            <div className="absolute right-0 mt-1.5 w-52 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#131926] p-2 shadow-xl z-40 space-y-1">
              {columns.map((col) => (
                <label
                  key={col.id}
                  className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={col.visible}
                    onChange={() => onToggleColumn(col.id)}
                    className="accent-[#B88728] dark:accent-[#F5C451]"
                  />
                  <span>{col.label}</span>
                </label>
              ))}
            </div>
          )}
        </div>

        <div className="relative shrink-0" ref={settingsRef}>
          <button
            type="button"
            onClick={() => {
              setSettingsOpen((o) => !o);
              setColumnsOpen(false);
            }}
            title="Table Settings"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl sm:rounded-2xl border border-[#E7E0D2] bg-white text-[#0A0E1A] hover:border-[#E8C16D] hover:bg-[#FFF9EC]/50 dark:border-white/[0.08] dark:bg-[#080B11] dark:text-slate-200 dark:hover:border-[#F5C451]/50 dark:hover:bg-white/[0.04] transition-all cursor-pointer shadow-2xs relative"
          >
            <SlidersHorizontal className="h-4 w-4" />
            {(hasActiveSorting ||
              hasActiveFilters ||
              hasHiddenColumns ||
              hasActivePinning ||
              showSumRow) && (
              <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-[#B88728] dark:bg-[#E8C16D]" />
            )}
          </button>

          {settingsOpen && (
            <div className="absolute right-0 mt-1.5 w-60 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#131926] p-1.5 shadow-xl z-40">
              <div className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 border-b border-[#F0EAE0] dark:border-white/[0.06] mb-1">
                Table Settings
              </div>

              <button
                type="button"
                onClick={() => {
                  onShowAllColumns();
                  setSettingsOpen(false);
                }}
                disabled={!hasHiddenColumns}
                className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition-colors"
              >
                <span className="flex items-center gap-2">
                  <Eye className="h-3.5 w-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                  Show all columns
                </span>
                {!hasHiddenColumns && <Check className="h-3.5 w-3.5 text-emerald-500" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  onClearAllSorting();
                  setSettingsOpen(false);
                }}
                disabled={!hasActiveSorting}
                className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition-colors"
              >
                <span className="flex items-center gap-2">
                  <RotateCcw className="h-3.5 w-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                  Reset sorting
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onResetAllPinning();
                  setSettingsOpen(false);
                }}
                disabled={!hasActivePinning}
                className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition-colors"
              >
                <span className="flex items-center gap-2">
                  <PinOff className="h-3.5 w-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                  Unpin all columns
                </span>
              </button>

              <div className="my-1 border-t border-[#F0EAE0] dark:border-white/[0.06]" />

              <button
                type="button"
                onClick={() => {
                  onClearAllFilters();
                  setSettingsOpen(false);
                }}
                disabled={!hasActiveFilters}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition-colors"
              >
                <X className="h-3.5 w-3.5" />
                Reset all filters
              </button>

              <button
                type="button"
                onClick={() => {
                  onToggleSumRow();
                  setSettingsOpen(false);
                }}
                className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] cursor-pointer transition-colors"
              >
                <span className="flex items-center gap-2">
                  <Calculator className="h-3.5 w-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                  {showSumRow ? "Hide Sum Row" : "Show Sum Row"}
                </span>
                {showSumRow && <Check className="h-3.5 w-3.5 text-emerald-500" />}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
