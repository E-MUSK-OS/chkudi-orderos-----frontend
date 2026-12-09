"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  Search,
  Filter,
  Columns3,
  Check,
  SlidersHorizontal,
  ArrowUpDown,
  Calculator,
  RotateCw,
  PinOff,
} from "lucide-react";
import { format } from "date-fns";
import SearchBar from "@/components/ui/SearchBar";
import FilterDropdown from "@/components/ui/FilterDropdown";
import { type ThemeSelectOption } from "@/components/ui/ThemeSelectDropdown";
import DateRangePicker from "@/components/ui/DateRangePicker";
import type { BankVoucherFilterState } from "../types/bankVoucher.types";

export const bankVoucherColumns = [
  { key: "no", label: "No." },
  { key: "voucherNo", label: "Voucher No." },
  { key: "date", label: "Date." },
  { key: "entryType", label: "Entry Type." },
  { key: "bankBookName", label: "Bank Book." },
  { key: "partyName", label: "Party." },
  { key: "chequeDetails", label: "Cheque Details" },
  { key: "payment", label: "Payment" },
  { key: "receipt", label: "Receipt" },
  { key: "actions", label: "Actions" },
];

const entryTypeOptions: ThemeSelectOption[] = [
  { value: "Payment", label: "Payment" },
  { value: "Advanced Payment", label: "Advanced Payment" },
  { value: "Receipt", label: "Receipt" },
  { value: "Advance Receipt", label: "Advance Receipt" },
];

interface BankVoucherFiltersProps {
  filters: BankVoucherFilterState;
  onChange: (field: keyof BankVoucherFilterState, value: string) => void;
  onDateRangeChange: (startDate: string, endDate: string) => void;
  onReset: () => void;
  visibleColumns: Record<string, boolean>;
  onToggleColumn: (key: string) => void;
  onClearSorting: () => void;
  onResetPinning: () => void;
  onToggleAggregations: () => void;
  showAggregations: boolean;
}

const parseFilterDate = (str?: string): Date | undefined => {
  if (!str || !str.trim()) return undefined;
  const d = new Date(str);
  return Number.isNaN(d.getTime()) ? undefined : d;
};

export default function BankVoucherFilters({
  filters,
  onChange,
  onDateRangeChange,
  onReset,
  visibleColumns,
  onToggleColumn,
  onClearSorting,
  onResetPinning,
  onToggleAggregations,
  showAggregations,
}: BankVoucherFiltersProps) {
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const columnsRef = useRef<HTMLDivElement>(null);
  const settingsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (
        !target.closest("[data-bv-cols]") &&
        (!columnsRef.current || !columnsRef.current.contains(target))
      ) {
        setColumnsOpen(false);
      }
      if (
        !target.closest("[data-bv-settings]") &&
        (!settingsRef.current || !settingsRef.current.contains(target))
      ) {
        setSettingsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const hasEntryType = Boolean(filters.entryType && filters.entryType !== "All");

  return (
    <div className="relative rounded-2xl sm:rounded-3xl bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.08] p-3 sm:p-4 shadow-sm">
      {/* Mobile, Tablet & Laptop (< 1280px) */}
      <div className="xl:hidden space-y-2.5">
        <div className="relative flex flex-wrap items-center gap-2">
          {/* Global Search */}
          <div className="order-1 w-full min-[375px]:flex-1 min-[375px]:w-auto min-w-0 md:order-2">
            <SearchBar
              value={filters.search}
              onChange={(val) => onChange("search", val)}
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
              filtersOpen || hasEntryType || Boolean(filters.startDate || filters.endDate)
                ? "border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D]"
                : "border-[#E7E0D2] dark:border-white/[0.08] bg-[#FFF9EC]/60 dark:bg-[#1A160E]/60 text-[#B88728] dark:text-[#E8C16D]"
            }`}
          >
            <Filter className="w-4 h-4 shrink-0" />
            <span className="inline min-[375px]:hidden">Filters</span>
          </button>

          {/* Columns + Settings + Reset */}
          <div className="order-3 shrink-0 min-[375px]:w-full min-[425px]:order-2 min-[425px]:w-auto md:order-3 flex items-center gap-2">
            <div data-bv-cols className="static sm:relative flex-1 min-[425px]:flex-none">
              <button
                type="button"
                onClick={() => {
                  setColumnsOpen((o) => !o);
                  setSettingsOpen(false);
                }}
                className="w-full min-[425px]:w-auto inline-flex items-center justify-center gap-1.5 h-10 sm:h-11 px-2.5 min-[375px]:px-3.5 min-[425px]:px-3 md:px-3.5 text-xs font-semibold rounded-2xl bg-white dark:bg-[#131622] border border-[#E7E0D2] dark:border-white/[0.08] text-[#0A0E1A] dark:text-slate-200 hover:border-[#E8C16D] hover:bg-[#FFF9EC] dark:hover:bg-white/[0.04] transition-colors shadow-xs cursor-pointer"
              >
                <Columns3 className="h-3.5 w-3.5 text-[#6A4D1D] dark:text-[#E8C16D] shrink-0" />
                <span className="hidden min-[375px]:inline">Columns</span>
              </button>

              {columnsOpen && (
                <div className="absolute left-0 right-0 top-full sm:left-auto sm:right-0 sm:top-auto mt-1.5 w-auto sm:w-52 rounded-2xl bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.08] shadow-xl dark:shadow-black/50 p-1.5 z-50">
                  <div className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#B88728] dark:text-[#E8C16D]">
                    Visible Columns
                  </div>
                  {bankVoucherColumns.map((col) => {
                    const checked = visibleColumns[col.key] !== false;
                    return (
                      <button
                        key={col.key}
                        type="button"
                        onClick={() => onToggleColumn(col.key)}
                        className="w-full flex items-center justify-between px-3 py-2 text-xs font-semibold rounded-xl text-[#0A0E1A] dark:text-slate-200 hover:bg-[#FFF9EC] dark:hover:bg-[#131B2E] transition-colors cursor-pointer"
                      >
                        <span>{col.label}</span>
                        {checked && <Check className="h-3.5 w-3.5 text-[#B88728] dark:text-[#F5C451]" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div data-bv-settings className="static sm:relative shrink-0">
              <button
                type="button"
                onClick={() => {
                  setSettingsOpen((o) => !o);
                  setColumnsOpen(false);
                }}
                className="inline-flex items-center justify-center h-10 w-10 sm:h-11 sm:w-11 rounded-2xl bg-white dark:bg-[#131622] border border-[#E7E0D2] dark:border-white/[0.08] text-[#B88728] dark:text-[#F5C451] hover:border-[#E8C16D] hover:bg-[#FFF9EC] dark:hover:bg-white/[0.04] transition-colors shadow-xs cursor-pointer"
                title="Table Options"
              >
                <SlidersHorizontal className="h-4 w-4" />
              </button>

              {settingsOpen && (
                <div className="absolute left-0 right-0 top-full sm:left-auto sm:right-0 sm:top-auto mt-1.5 w-auto sm:w-48 rounded-2xl bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.08] shadow-xl dark:shadow-black/50 p-1.5 z-50">
                  <button
                    type="button"
                    onClick={() => {
                      onClearSorting();
                      setSettingsOpen(false);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-xl text-[#0A0E1A] dark:text-slate-200 hover:bg-[#FFF9EC] dark:hover:bg-[#131B2E]"
                  >
                    <ArrowUpDown className="h-3.5 w-3.5 text-[#B88728] dark:text-[#F5C451]" />
                    Clear Sorting
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onResetPinning();
                      setSettingsOpen(false);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-xl text-[#0A0E1A] dark:text-slate-200 hover:bg-[#FFF9EC] dark:hover:bg-[#131B2E]"
                  >
                    <PinOff className="h-3.5 w-3.5 text-[#B88728] dark:text-[#F5C451]" />
                    Clear Pinning
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onReset();
                      setSettingsOpen(false);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-xl text-[#0A0E1A] dark:text-slate-200 hover:bg-[#FFF9EC] dark:hover:bg-[#131B2E]"
                  >
                    <RotateCw className="h-3.5 w-3.5 text-[#B88728] dark:text-[#F5C451]" />
                    Reset Filters
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onToggleAggregations();
                      setSettingsOpen(false);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-xl text-[#0A0E1A] dark:text-slate-200 hover:bg-[#FFF9EC] dark:hover:bg-[#131B2E]"
                  >
                    <Calculator className="h-3.5 w-3.5 text-[#B88728] dark:text-[#F5C451]" />
                    {showAggregations ? "Hide Summary Row" : "Show Summary Row"}
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onReset}
              title="Reset Filters"
              className="grid h-10 w-10 sm:h-11 sm:w-11 shrink-0 place-items-center rounded-2xl border border-red-200 dark:border-red-900/40 bg-red-50/70 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-900/40 text-red-600 dark:text-red-400 transition-all shadow-2xs cursor-pointer"
            >
              <RotateCw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {filtersOpen && (
          <div className="pt-2.5 border-t border-[#E7E0D2]/60 dark:border-white/[0.06] grid grid-cols-1 sm:grid-cols-2 gap-2">
            <FilterDropdown
              className="w-full"
              value={hasEntryType ? filters.entryType : ""}
              onChange={(val) => onChange("entryType", val)}
              options={entryTypeOptions}
              placeholder="Entry Type"
              fontSize={13}
              paddingHorizontal={12}
            />
            <div className="w-full min-w-0">
              <DateRangePicker
                from={parseFilterDate(filters.startDate)}
                to={parseFilterDate(filters.endDate)}
                align="end"
                onChange={(range) => {
                  onDateRangeChange(
                    range.from ? format(range.from, "yyyy-MM-dd") : "",
                    range.to ? format(range.to, "yyyy-MM-dd") : ""
                  );
                }}
                onClear={() => onDateRangeChange("", "")}
                placeholder="Date"
                className="w-full sm:w-full min-w-0 sm:min-w-0"
                triggerClassName="w-full sm:w-full min-w-0 sm:min-w-0 h-10 sm:h-11 py-0 px-3.5 text-xs sm:text-sm rounded-2xl border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] shadow-2xs"
              />
            </div>
          </div>
        )}
      </div>

      {/* Desktop (>= 1280px) */}
      <div className="hidden xl:flex flex-row items-center justify-between gap-3">
      {/* Left Filter Controls: Global Search -> Entry Type -> Date */}
      <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2.5 flex-1 min-w-0">
        {/* Global Search */}
        <SearchBar
          value={filters.search}
          onChange={(val) => onChange("search", val)}
          placeholder="Global search..."
          ariaLabel="Global search"
          className="w-full sm:w-[230px] flex-initial"
        />

        {/* Entry Type Dropdown */}
        <FilterDropdown
          className="w-full sm:w-[175px]"
          value={hasEntryType ? filters.entryType : ""}
          onChange={(val) => onChange("entryType", val)}
          options={entryTypeOptions}
          placeholder="Entry Type"
          fontSize={13}
          paddingHorizontal={12}
        />

        {/* Date Range Picker */}
        <div className="w-full sm:w-[260px]">
          <DateRangePicker
            from={parseFilterDate(filters.startDate)}
            to={parseFilterDate(filters.endDate)}
            onChange={(range) => {
              onDateRangeChange(
                range.from ? format(range.from, "yyyy-MM-dd") : "",
                range.to ? format(range.to, "yyyy-MM-dd") : ""
              );
            }}
            onClear={() => onDateRangeChange("", "")}
            placeholder="Date"
            triggerClassName="!min-w-0 w-full !h-10 sm:!h-11 sm:h-11 sm:!h-11 sm:!h-11 !py-0 text-xs"
          />
        </div>
      </div>

      {/* Right Columns & Table Options */}
      <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0 w-full sm:w-auto justify-start sm:justify-end">

        {/* Columns Toggle */}
        <div ref={columnsRef} className="static sm:relative">
          <button
            type="button"
            onClick={() => setColumnsOpen((o) => !o)}
            className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-3.5 text-xs font-semibold rounded-2xl bg-white dark:bg-[#131622] border border-[#E7E0D2] dark:border-white/[0.08] text-[#0A0E1A] dark:text-slate-200 hover:border-[#E8C16D] hover:bg-[#FFF9EC] dark:hover:bg-white/[0.04] transition-colors shadow-xs"
          >
            <Columns3 className="h-3.5 w-3.5 text-[#6A4D1D] dark:text-[#E8C16D]" />
            <span>Columns</span>
          </button>

          {columnsOpen && (
            <div className="absolute left-3 right-3 top-full sm:left-auto sm:right-0 sm:top-auto mt-1.5 w-auto sm:w-52 rounded-2xl bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.08] shadow-xl dark:shadow-black/50 p-1.5 z-50">
              <div className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#B88728] dark:text-[#E8C16D]">
                Visible Columns
              </div>
              {bankVoucherColumns.map((col) => {
                const checked = visibleColumns[col.key] !== false;
                return (
                  <button
                    key={col.key}
                    type="button"
                    onClick={() => onToggleColumn(col.key)}
                    className="w-full flex items-center justify-between px-3 py-2 text-xs font-semibold rounded-xl text-[#0A0E1A] dark:text-slate-200 hover:bg-[#FFF9EC] dark:hover:bg-[#131B2E] transition-colors"
                  >
                    <span>{col.label}</span>
                    {checked && <Check className="h-3.5 w-3.5 text-[#B88728] dark:text-[#F5C451]" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Table Settings */}
        <div ref={settingsRef} className="static sm:relative">
          <button
            type="button"
            onClick={() => setSettingsOpen((o) => !o)}
            className="inline-flex items-center justify-center h-10 w-10 sm:h-11 sm:w-11 rounded-2xl bg-white dark:bg-[#131622] border border-[#E7E0D2] dark:border-white/[0.08] text-[#0A0E1A] dark:text-slate-200 hover:border-[#E8C16D] hover:bg-[#FFF9EC] dark:hover:bg-white/[0.04] transition-colors shadow-xs"
            title="Table Options"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#B88728] dark:text-[#F5C451]" />
          </button>

          {settingsOpen && (
            <div className="absolute left-3 right-3 top-full sm:left-auto sm:right-0 sm:top-auto mt-1.5 w-auto sm:w-48 rounded-2xl bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.08] shadow-xl dark:shadow-black/50 p-1.5 z-50">
              <button
                type="button"
                onClick={() => {
                  onClearSorting();
                  setSettingsOpen(false);
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-xl text-[#0A0E1A] dark:text-slate-200 hover:bg-[#FFF9EC] dark:hover:bg-[#131B2E]"
              >
                <ArrowUpDown className="h-3.5 w-3.5 text-[#B88728] dark:text-[#F5C451]" />
                Clear Sorting
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetPinning();
                  setSettingsOpen(false);
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-xl text-[#0A0E1A] dark:text-slate-200 hover:bg-[#FFF9EC] dark:hover:bg-[#131B2E]"
              >
                <PinOff className="h-3.5 w-3.5 text-[#B88728] dark:text-[#F5C451]" />
                Clear Pinning
              </button>
              <button
                type="button"
                onClick={() => {
                  onReset();
                  setSettingsOpen(false);
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-xl text-[#0A0E1A] dark:text-slate-200 hover:bg-[#FFF9EC] dark:hover:bg-[#131B2E]"
              >
                <RotateCw className="h-3.5 w-3.5 text-[#B88728] dark:text-[#F5C451]" />
                Reset Filters
              </button>
              <button
                type="button"
                onClick={() => {
                  onToggleAggregations();
                  setSettingsOpen(false);
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-xl text-[#0A0E1A] dark:text-slate-200 hover:bg-[#FFF9EC] dark:hover:bg-[#131B2E]"
              >
                <Calculator className="h-3.5 w-3.5 text-[#B88728] dark:text-[#F5C451]" />
                {showAggregations ? "Hide Summary Row" : "Show Summary Row"}
              </button>
            </div>
          )}
        </div>
      </div>
      </div>
    </div>
  );
}
