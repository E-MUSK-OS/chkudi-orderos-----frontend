"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  Filter,
  Search,
  Columns3,
  RotateCcw,
  Check,
} from "lucide-react";
import ThemeSelectDropdown, { ThemeSelectOption } from "@/components/ui/ThemeSelectDropdown";
import DateRangePicker from "@/components/ui/DateRangePicker";
import SearchBar from "@/components/ui/SearchBar";
import { format } from "date-fns";

export interface ColumnOption {
  id: string;
  label: string;
  visible: boolean;
}

interface PurchaseOrderFiltersProps {
  sku: string;
  onSkuChange: (val: string) => void;
  lotNo: string;
  onLotNoChange: (val: string) => void;
  party: string;
  onPartyChange: (val: string) => void;
  status: string;
  onStatusChange: (val: string) => void;
  startDate: string;
  onStartDateChange: (val: string) => void;
  endDate: string;
  onEndDateChange: (val: string) => void;
  onDateRangeChange?: (startDate: string, endDate: string) => void;
  search: string;
  onSearchChange: (val: string) => void;
  onClearFilters: () => void;
  onRefresh: () => void;
  columns: ColumnOption[];
  onToggleColumn: (id: string) => void;
}

const parseFilterDate = (str?: string): Date | undefined => {
  if (!str || !str.trim()) return undefined;
  const trimmed = str.trim();
  const dmyMatch = trimmed.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmyMatch) {
    const day = parseInt(dmyMatch[1], 10);
    const month = parseInt(dmyMatch[2], 10) - 1;
    const year = parseInt(dmyMatch[3], 10);
    return new Date(year, month, day);
  }
  const ymdMatch = trimmed.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (ymdMatch) {
    const year = parseInt(ymdMatch[1], 10);
    const month = parseInt(ymdMatch[2], 10) - 1;
    const day = parseInt(ymdMatch[3], 10);
    return new Date(year, month, day);
  }
  const d = new Date(trimmed);
  return isNaN(d.getTime()) ? undefined : d;
};

const statusOptions: ThemeSelectOption[] = [
  { value: "All", label: "Status (All)" },
  { value: "Pending", label: "Pending" },
  { value: "Partial", label: "Partial" },
  { value: "Received", label: "Received" },
  { value: "Cancelled", label: "Cancelled" },
];

export default function PurchaseOrderFilters({
  sku,
  onSkuChange,
  lotNo,
  onLotNoChange,
  party,
  onPartyChange,
  status,
  onStatusChange,
  startDate,
  onStartDateChange,
  endDate,
  onEndDateChange,
  onDateRangeChange,
  search,
  onSearchChange,
  onClearFilters,
  onRefresh,
  columns,
  onToggleColumn,
}: PurchaseOrderFiltersProps) {
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const columnsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (
        !target.closest("[data-po-cols]") &&
        (!columnsRef.current || !columnsRef.current.contains(target))
      ) {
        setColumnsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Close dropdown on outside click

  const handleDateRange = (range: { from?: Date; to?: Date }) => {
    const startStr = range.from ? format(range.from, "yyyy-MM-dd") : "";
    const endStr = range.to ? format(range.to, "yyyy-MM-dd") : "";
    if (onDateRangeChange) {
      onDateRangeChange(startStr, endStr);
    } else {
      onStartDateChange(startStr);
      onEndDateChange(endStr);
    }
  };

  return (
    <div className="relative bg-white dark:bg-[#0F1626] rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] p-3.5 sm:p-4 shadow-xs text-xs">
      {/* Mobile, Tablet & Laptop (< 1280px) */}
      <div className="xl:hidden space-y-2.5">
        <div className="relative flex flex-wrap items-center gap-2">
          {/* Global Search */}
          <div className="order-1 w-full min-[375px]:flex-1 min-[375px]:w-auto min-w-0 md:order-2">
            <SearchBar
              value={search}
              onChange={onSearchChange}
              placeholder="Global search.."
              ariaLabel="Global search.."
              className="w-full min-w-0"
            />
          </div>

          {/* Filters Toggle */}
          <button
            type="button"
            onClick={() => setFiltersOpen((o) => !o)}
            aria-expanded={filtersOpen}
            title="Filters"
            className={`order-2 flex-1 min-[375px]:flex-none min-[375px]:w-10 min-[425px]:order-3 md:order-1 md:w-11 inline-flex h-10 sm:h-11 items-center justify-center gap-1.5 px-3 min-[375px]:px-0 rounded-2xl border text-xs font-bold transition-all cursor-pointer shrink-0 ${
              filtersOpen ||
              Boolean(
                sku ||
                  lotNo ||
                  party ||
                  (status && status !== "All") ||
                  startDate ||
                  endDate
              )
                ? "border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D]"
                : "border-[#E7E0D2] dark:border-white/[0.08] bg-[#FFF9EC]/60 dark:bg-[#1A160E]/60 text-[#B88728] dark:text-[#E8C16D]"
            }`}
          >
            <Filter className="w-4 h-4 shrink-0" />
            <span className="inline min-[375px]:hidden">Filters</span>
          </button>

          {/* Columns + Reset */}
          <div className="order-3 shrink-0 min-[375px]:w-full min-[425px]:order-2 min-[425px]:w-auto md:order-3 flex items-center gap-2">
            <div data-po-cols className="static sm:relative flex-1 min-[425px]:flex-none">
              <button
                type="button"
                onClick={() => setColumnsOpen((prev) => !prev)}
                className="w-full min-[425px]:w-auto inline-flex items-center justify-center gap-1.5 h-10 sm:h-11 px-2.5 min-[375px]:px-3.5 min-[425px]:px-3 md:px-3.5 rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-slate-700 dark:text-slate-200 font-bold hover:border-[#E8C16D] transition-colors cursor-pointer text-xs sm:text-sm"
              >
                <Columns3 className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D] shrink-0" />
                <span className="hidden min-[375px]:inline">Columns</span>
              </button>

              {columnsOpen && (
                <div className="absolute left-0 right-0 top-full sm:left-auto sm:right-0 sm:top-auto mt-1.5 w-auto sm:w-48 rounded-xl bg-white dark:bg-[#141A29] border border-slate-200 dark:border-white/[0.08] shadow-lg p-2 z-50 space-y-1">
                  <p className="text-[10px] uppercase font-bold text-slate-400 px-2 py-1">
                    Toggle Columns
                  </p>
                  {columns.map((col) => (
                    <button
                      key={col.id}
                      type="button"
                      onClick={() => onToggleColumn(col.id)}
                      className="flex items-center justify-between w-full px-2 py-1.5 rounded-lg text-xs text-left hover:bg-slate-100 dark:hover:bg-white/[0.04] transition-colors"
                    >
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {col.label}
                      </span>
                      {col.visible && <Check className="w-3.5 h-3.5 text-[#E8C16D]" />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onClearFilters}
              title="Reset All Filters"
              className="w-10 h-10 sm:w-11 sm:h-11 shrink-0 rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] flex items-center justify-center text-slate-600 dark:text-slate-300 hover:border-[#E8C16D] hover:text-[#E8C16D] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {filtersOpen && (
          <div className="pt-2.5 border-t border-[#E7E0D2]/60 dark:border-white/[0.06] grid grid-cols-2 md:grid-cols-3 gap-2">
            {/* Product SKU */}
            <div className="relative min-w-0">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 pointer-events-none" />
              <input
                aria-label="Product SKU"
                type="text"
                value={sku}
                onChange={(e) => onSkuChange(e.target.value)}
                placeholder="Product SKU"
                className="h-10 sm:h-11 w-full min-w-0 pl-10 pr-3 rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:font-normal placeholder:text-slate-400 outline-none focus:border-[#E8C16D] text-xs sm:text-sm font-mono font-semibold shadow-2xs"
              />
            </div>

            {/* Lot No */}
            <div className="relative min-w-0">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 pointer-events-none" />
              <input
                aria-label="Lot No"
                type="text"
                value={lotNo}
                onChange={(e) => onLotNoChange(e.target.value)}
                placeholder="Lot No"
                className="h-10 sm:h-11 w-full min-w-0 pl-10 pr-3 rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:font-normal placeholder:text-slate-400 outline-none focus:border-[#E8C16D] text-xs sm:text-sm font-mono font-semibold shadow-2xs"
              />
            </div>

            {/* Party */}
            <div className="relative min-w-0">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 pointer-events-none" />
              <input
                aria-label="Party"
                type="text"
                value={party}
                onChange={(e) => onPartyChange(e.target.value)}
                placeholder="Party"
                className="h-10 sm:h-11 w-full min-w-0 pl-10 pr-3 rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:font-normal placeholder:text-slate-400 outline-none focus:border-[#E8C16D] text-xs sm:text-sm font-semibold shadow-2xs"
              />
            </div>

            {/* Status */}
            <div className="min-w-0">
              <ThemeSelectDropdown
                value={status || "All"}
                onChange={onStatusChange}
                options={statusOptions}
                className="w-full"
                buttonClassName="w-full h-10 sm:h-11 px-3.5 rounded-2xl border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white text-xs sm:text-sm font-semibold shadow-2xs"
              />
            </div>

            {/* Date */}
            <div className="col-span-2 md:col-span-2 min-w-0">
              <DateRangePicker
                from={parseFilterDate(startDate)}
                to={parseFilterDate(endDate)}
                align="end"
                onChange={handleDateRange}
                onClear={() => handleDateRange({ from: undefined, to: undefined })}
                placeholder="Select Date"
                className="w-full sm:w-full min-w-0 sm:min-w-0"
                triggerClassName="w-full sm:w-full min-w-0 sm:min-w-0 h-10 sm:h-11 rounded-2xl px-3.5 py-0 text-xs sm:text-sm border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] shadow-2xs"
              />
            </div>
          </div>
        )}
      </div>

      {/* Desktop (>= 1280px) */}
      <div className="hidden xl:flex flex-col 2xl:flex-row 2xl:items-center 2xl:justify-between gap-2.5">
        {/* Left Filter Inputs Row */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 2xl:flex-1 min-w-0">
          {/* 1. Funnel Icon + Product SKU Search */}
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-slate-100 dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.08] flex items-center justify-center text-slate-500 shrink-0">
              <Filter className="w-3.5 h-3.5" />
            </div>

            <div className="relative flex-1 min-w-0">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input aria-label="Product SKU"
                type="text"
                value={sku}
                onChange={(e) => onSkuChange(e.target.value)}
                placeholder="Product SKU"
                className="h-10 sm:h-11 w-full min-w-0 pl-8 pr-2.5 rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 outline-none focus:border-[#E8C16D] text-xs sm:text-sm font-mono"
              />
            </div>
          </div>

          {/* 2. Lot No Search */}
          <div className="relative min-w-0">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input aria-label="Lot No"
              type="text"
              value={lotNo}
              onChange={(e) => onLotNoChange(e.target.value)}
              placeholder="Lot No"
              className="h-10 sm:h-11 w-full min-w-0 pl-8 pr-2.5 rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 outline-none focus:border-[#E8C16D] text-xs sm:text-sm font-mono"
            />
          </div>

          {/* 3. Party Search */}
          <div className="relative min-w-0">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input aria-label="Party"
              type="text"
              value={party}
              onChange={(e) => onPartyChange(e.target.value)}
              placeholder="Party"
              className="h-10 sm:h-11 w-full min-w-0 pl-8 pr-2.5 rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 outline-none focus:border-[#E8C16D] text-xs sm:text-sm"
            />
          </div>

          {/* 4. Status Dropdown */}
          <div className="min-w-0">
            <ThemeSelectDropdown
              value={status || "All"}
              onChange={onStatusChange}
              options={statusOptions}
              className="w-full"
              buttonClassName="w-full h-10 sm:h-11 px-3 rounded-2xl border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white text-xs sm:text-sm font-semibold"
            />
          </div>

          {/* 5. Date Range Picker matching Purchase Challan */}
          <div className="col-span-2 lg:col-span-1 min-w-0">
            <DateRangePicker
              from={parseFilterDate(startDate)}
              to={parseFilterDate(endDate)}
              onChange={handleDateRange}
              onClear={() => handleDateRange({ from: undefined, to: undefined })}
              placeholder="Select Date"
              className="w-full"
              triggerClassName="w-full sm:w-full min-w-0 sm:min-w-0 h-10 sm:h-11 rounded-2xl px-3 py-0 text-xs sm:text-sm"
            />
          </div>
        </div>

        {/* Right Actions: Global Search, Columns dropdown, Refresh button */}
        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 w-full 2xl:w-auto 2xl:shrink-0 2xl:flex-nowrap">
          {/* Global search */}
          <SearchBar
            value={search}
            onChange={onSearchChange}
            placeholder="Global search..."
            ariaLabel="Global search"
            className="w-full sm:flex-1 2xl:flex-none 2xl:w-48"
          />

          <div className="flex items-center justify-end gap-2 w-full sm:w-auto shrink-0">

          {/* Columns Visibility Dropdown */}
          <div className="static sm:relative" ref={columnsRef}>
            <button
              type="button"
              onClick={() => setColumnsOpen((prev) => !prev)}
              className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-3.5 rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-slate-700 dark:text-slate-200 font-bold hover:border-[#E8C16D] transition-colors cursor-pointer text-xs sm:text-sm"
            >
              <Columns3 className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
              <span>Columns</span>
            </button>

            {columnsOpen && (
              <div className="absolute left-3 right-3 top-full sm:left-auto sm:right-0 sm:top-auto mt-1.5 w-auto sm:w-48 rounded-xl bg-white dark:bg-[#141A29] border border-slate-200 dark:border-white/[0.08] shadow-lg p-2 z-50 space-y-1">
                <p className="text-[10px] uppercase font-bold text-slate-400 px-2 py-1">
                  Toggle Columns
                </p>
                {columns.map((col) => (
                  <button
                    key={col.id}
                    type="button"
                    onClick={() => onToggleColumn(col.id)}
                    className="flex items-center justify-between w-full px-2 py-1.5 rounded-lg text-xs text-left hover:bg-slate-100 dark:hover:bg-white/[0.04] transition-colors"
                  >
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {col.label}
                    </span>
                    {col.visible && (
                      <Check className="w-3.5 h-3.5 text-[#E8C16D]" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Reset All Filters Button */}
          <button
            type="button"
            onClick={onClearFilters}
            title="Reset All Filters"
            className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] flex items-center justify-center text-slate-600 dark:text-slate-300 hover:border-[#E8C16D] hover:text-[#E8C16D] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          </div>
        </div>
      </div>
    </div>
  );
}
