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
import SearchBar from "@/components/ui/SearchBar";
import FilterDropdown from "@/components/ui/FilterDropdown";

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
    <div className="relative rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3 sm:p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-2.5 sm:gap-3">
      {/* Row 1 (Mobile) / Left (Tablet+): Global search */}
      <SearchBar
        value={search}
        onChange={onSearchChange}
        placeholder="Global search..."
        ariaLabel="Global search"
        className="w-full md:w-52 lg:w-72 min-w-0 flex-initial"
      />

      {/* Row 2 (Mobile): All Groups + Columns & Settings; Tablet+: All Groups left + Columns & Settings right */}
      <div className="flex flex-col min-[375px]:flex-row min-[375px]:items-center gap-2 w-full md:flex-1 min-w-0">
        <FilterDropdown
          className="w-full min-[375px]:flex-1 md:flex-none md:w-40 lg:w-44 min-w-0"
          value={group}
          onChange={onGroupChange}
          options={[
            { value: "All", label: groupAllLabel },
            ...groups.map((g) => ({ value: g, label: g })),
          ]}
          placeholder={groupPlaceholder}
          fontSize={13}
          paddingHorizontal={12}
        />

        {/* Right: Columns + Table Settings */}
        <div className="grid grid-cols-2 min-[375px]:flex items-center gap-2 shrink-0 md:ml-auto">
          <div className="static sm:relative w-full min-[375px]:w-auto shrink-0" ref={columnsRef}>
            <button
              type="button"
              onClick={() => {
                setColumnsOpen((o) => !o);
                setSettingsOpen(false);
              }}
              title="Columns"
              className="w-full min-[375px]:w-10 min-[425px]:w-auto inline-flex h-10 sm:h-11 items-center justify-center gap-1.5 px-3 min-[375px]:px-0 min-[425px]:px-3 rounded-2xl border border-[#E7E0D2] bg-white text-xs font-bold text-[#0A0E1A] hover:border-[#E8C16D] hover:bg-[#FFF9EC]/50 dark:border-white/[0.08] dark:bg-[#080B11] dark:text-slate-200 dark:hover:border-[#F5C451]/50 dark:hover:bg-white/[0.04] transition-all cursor-pointer shadow-2xs"
            >
              <Columns3 className="h-4 w-4 min-[425px]:h-3.5 min-[425px]:w-3.5 text-[#B88728] dark:text-[#F5C451] shrink-0" />
              <span className="inline min-[375px]:hidden min-[425px]:inline">Columns</span>
              <ChevronDown className="hidden min-[425px]:block h-3.5 w-3.5 opacity-70" />
            </button>

          {columnsOpen && (
            <div className="absolute left-3 right-3 top-full sm:left-auto sm:right-0 sm:top-auto mt-1.5 w-auto sm:w-52 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#131926] p-2 shadow-xl z-40 space-y-1">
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

        <div className="static sm:relative w-full min-[375px]:w-auto shrink-0" ref={settingsRef}>
          <button
            type="button"
            onClick={() => {
              setSettingsOpen((o) => !o);
              setColumnsOpen(false);
            }}
            title="Table Settings"
            className="w-full min-[375px]:w-10 sm:min-[375px]:w-11 inline-flex h-10 sm:h-11 items-center justify-center gap-1.5 px-3 min-[375px]:px-0 rounded-2xl border border-[#E7E0D2] bg-white text-xs font-bold text-[#0A0E1A] hover:border-[#E8C16D] hover:bg-[#FFF9EC]/50 dark:border-white/[0.08] dark:bg-[#080B11] dark:text-slate-200 dark:hover:border-[#F5C451]/50 dark:hover:bg-white/[0.04] transition-all cursor-pointer shadow-2xs relative"
          >
            <SlidersHorizontal className="h-4 w-4 text-[#B88728] dark:text-[#F5C451] shrink-0" />
            <span className="inline min-[375px]:hidden">Filters</span>
            {(hasActiveSorting ||
              hasActiveFilters ||
              hasHiddenColumns ||
              hasActivePinning ||
              showSumRow) && (
              <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-[#B88728] dark:bg-[#E8C16D]" />
            )}
          </button>

          {settingsOpen && (
            <div className="absolute left-3 right-3 top-full sm:left-auto sm:right-0 sm:top-auto mt-1.5 w-auto sm:w-60 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#131926] p-1.5 shadow-xl z-40">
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
    </div>
  );
}
