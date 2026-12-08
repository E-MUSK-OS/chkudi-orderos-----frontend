"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Calculator,
  Check,
  ChevronDown,
  Columns3,
  Eye,
  Filter,
  PinOff,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";

import SearchBar from "@/components/ui/SearchBar";
import MinDateRangePicker from "./MinDateRangePicker";

export interface MinColumnOption {
  id: string;
  label: string;
  visible: boolean;
}

interface MinFiltersProps {
  search: string;
  onSearchChange: (v: string) => void;
  startDate: string;
  endDate: string;
  onDateRangeChange: (start: string, end: string) => void;
  columns: MinColumnOption[];
  onToggleColumn: (colId: string) => void;
  onShowAllColumns: () => void;
  hasActiveSorting: boolean;
  onClearAllSorting: () => void;
  onClearAllFilters: () => void;
  hasActivePinning: boolean;
  onResetAllPinning: () => void;
  showSumRow: boolean;
  onToggleSumRow: () => void;
}

export default function MinFilters({
  search,
  onSearchChange,
  startDate,
  endDate,
  onDateRangeChange,
  columns,
  onToggleColumn,
  onShowAllColumns,
  hasActiveSorting,
  onClearAllSorting,
  onClearAllFilters,
  hasActivePinning,
  onResetAllPinning,
  showSumRow,
  onToggleSumRow,
}: MinFiltersProps) {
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

  const hasActiveFilters = Boolean(search.trim() || startDate || endDate);
  const hasHiddenColumns = columns.some((c) => !c.visible);

  return (
    <div className="relative rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3 sm:p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-2.5 sm:gap-3">
      {/* Row 1 (Mobile) / Left (Tablet+): Global Searchbar */}
      <SearchBar
        value={search}
        onChange={onSearchChange}
        placeholder="Global search MIN No, Material SKU, Party, Ref No..."
        ariaLabel="Global search MIN No, Material SKU, Party, Ref No"
        className="w-full md:flex-1 lg:flex-none lg:w-80 xl:w-96 min-w-0"
      />

      {/* Row 2 (Mobile) / Right (Tablet) / Date next to Search + Actions right (Laptop+) */}
      <div className="flex flex-col min-[375px]:flex-row min-[375px]:items-center gap-2 w-full md:w-auto lg:flex-1 min-w-0">
        <div className="w-full min-[375px]:max-md:flex-1 md:w-auto min-w-0">
          <MinDateRangePicker
            startDate={startDate}
            endDate={endDate}
            onChange={onDateRangeChange}
          />
        </div>

        <div className="grid grid-cols-2 min-[375px]:flex items-center gap-2 shrink-0 lg:ml-auto">
        {/* Columns Toggle */}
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

        {/* Table Settings & Column Pinning */}
        <div className="static sm:relative w-full min-[375px]:w-auto shrink-0" ref={settingsRef}>
          <button
            type="button"
            onClick={() => {
              setSettingsOpen((o) => !o);
              setColumnsOpen(false);
            }}
            title="Table Settings"
            className="w-full min-[375px]:w-10 sm:min-[375px]:w-11 inline-flex h-10 sm:h-11 items-center justify-center gap-1.5 px-3 min-[375px]:px-0 rounded-2xl border border-[#E7E0D2] bg-white text-xs font-bold text-slate-600 hover:border-[#E8C16D] hover:bg-[#FFF9EC] hover:text-[#B88728] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-slate-300 dark:hover:border-[#F5C451]/50 dark:hover:text-[#F5C451] transition-all cursor-pointer shadow-2xs"
          >
            <SlidersHorizontal className="h-4 w-4 text-[#B88728] dark:text-[#F5C451] shrink-0" />
            <span className="inline min-[375px]:hidden">Filters</span>
          </button>

          {settingsOpen && (
            <div className="absolute left-3 right-3 top-full sm:left-auto sm:right-0 sm:top-auto mt-1.5 w-auto sm:w-56 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#131926] p-2.5 shadow-xl z-40 space-y-2.5">
              {/* Table Settings */}
              <div className="space-y-1">
                <p className="px-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  Table Settings
                </p>
                <button
                  type="button"
                  disabled={!hasActiveSorting}
                  onClick={() => {
                    onClearAllSorting();
                    setSettingsOpen(false);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer text-left disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                >
                  <RotateCcw className="h-3.5 w-3.5 text-[#B88728] dark:text-[#F5C451]" />
                  <span>Clear All Sorting</span>
                </button>
                <button
                  type="button"
                  disabled={!hasActiveFilters}
                  onClick={() => {
                    onClearAllFilters();
                    setSettingsOpen(false);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer text-left disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                >
                  <Filter className="h-3.5 w-3.5 text-[#B88728] dark:text-[#F5C451]" />
                  <span>Clear All Filter</span>
                </button>
                <button
                  type="button"
                  disabled={!hasHiddenColumns}
                  onClick={() => {
                    onShowAllColumns();
                    setSettingsOpen(false);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer text-left disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                >
                  <Eye className="h-3.5 w-3.5 text-[#B88728] dark:text-[#F5C451]" />
                  <span>Show All Columns</span>
                </button>
              </div>

              <div className="border-t border-[#EAE4D8] dark:border-white/[0.08]" />

              {/* Column Pinning */}
              <div className="space-y-1">
                <p className="px-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  Column Pinning
                </p>
                <button
                  type="button"
                  disabled={!hasActivePinning}
                  onClick={() => {
                    onResetAllPinning();
                    setSettingsOpen(false);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer text-left disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                >
                  <PinOff className="h-3.5 w-3.5 text-[#B88728] dark:text-[#F5C451]" />
                  <span>Reset All Pinning</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onToggleSumRow();
                    setSettingsOpen(false);
                  }}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer text-left"
                >
                  <span className="inline-flex items-center gap-2">
                    <Calculator className="h-3.5 w-3.5 text-[#B88728] dark:text-[#F5C451]" />
                    <span>Show Sum Row</span>
                  </span>
                  {showSumRow && (
                    <Check className="h-3.5 w-3.5 text-[#B88728] dark:text-[#F5C451]" />
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
        </div>
      </div>
    </div>
  );
}
