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
    <div className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3 sm:p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-2.5 sm:gap-3">
      {/* Row 1 (Mobile) / Left (Tablet+): Global Searchbar */}
      <div className="relative w-full md:flex-1 md:max-w-md min-w-0">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#B88728] dark:text-[#E8C16D] pointer-events-none" />
        <input aria-label="Global search MIN No, Material SKU, Party, Ref No"
          type="text"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Global search MIN No, Material SKU, Party, Ref No..."
          className="w-full h-10 pl-10 pr-8 text-xs font-medium rounded-xl sm:rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#E8C16D]/30 focus:border-[#E8C16D] transition-all shadow-2xs"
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

      {/* Row 2 (Mobile) / Right (Tablet+): Date + Columns + Table Settings in one row */}
      <div className="flex items-center gap-2 w-full md:w-auto shrink-0">
        <div className="flex-1 md:flex-none min-w-0">
          <MinDateRangePicker
            startDate={startDate}
            endDate={endDate}
            onChange={onDateRangeChange}
          />
        </div>

        {/* Columns Toggle */}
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

        {/* Table Settings & Column Pinning */}
        <div className="relative shrink-0" ref={settingsRef}>
          <button
            type="button"
            onClick={() => {
              setSettingsOpen((o) => !o);
              setColumnsOpen(false);
            }}
            title="Table Settings"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl sm:rounded-2xl border border-[#E7E0D2] bg-white text-slate-600 hover:border-[#E8C16D] hover:bg-[#FFF9EC] hover:text-[#B88728] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-slate-300 dark:hover:border-[#F5C451]/50 dark:hover:text-[#F5C451] transition-all cursor-pointer shadow-2xs"
          >
            <SlidersHorizontal className="h-4 w-4" />
          </button>

          {settingsOpen && (
            <div className="absolute right-0 mt-1.5 w-56 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#131926] p-2.5 shadow-xl z-40 space-y-2.5">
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
  );
}
