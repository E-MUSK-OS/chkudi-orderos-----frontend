"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  Columns3,
  Check,
  SlidersHorizontal,
  ArrowUpDown,
  Calculator,
  PinOff,
  RotateCw,
} from "lucide-react";
import { format } from "date-fns";
import SearchBar from "@/components/ui/SearchBar";
import FilterDropdown from "@/components/ui/FilterDropdown";
import DateRangePicker from "@/components/ui/DateRangePicker";
import type { ThemeSelectOption } from "@/components/ui/ThemeSelectDropdown";

export const courierExpenseColumns = [
  { key: "no", label: "No." },
  { key: "date", label: "Date" },
  { key: "courierPartner", label: "Courier Partner" },
  { key: "orderNo", label: "Order No" },
  { key: "invoiceNo", label: "Invoice No" },
  { key: "trackingNo", label: "Tracking No" },
  { key: "weight", label: "Weight" },
  { key: "amount", label: "Amount" },
  { key: "mode", label: "Mode" },
  { key: "preparedBy", label: "Prepared By" },
  { key: "edit", label: "Edit" },
];

interface CourierExpenseFiltersProps {
  search: string;
  courierPartner: string;
  startDate: string;
  endDate: string;
  partnerOptions: ThemeSelectOption[];
  onSearchChange: (val: string) => void;
  onPartnerChange: (val: string) => void;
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

export default function CourierExpenseFilters({
  search,
  courierPartner,
  startDate,
  endDate,
  partnerOptions,
  onSearchChange,
  onPartnerChange,
  onDateRangeChange,
  onReset,
  visibleColumns,
  onToggleColumn,
  onClearSorting,
  onResetPinning,
  onToggleAggregations,
  showAggregations,
}: CourierExpenseFiltersProps) {
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const columnsRef = useRef<HTMLDivElement>(null);
  const settingsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!columnsRef.current || !columnsRef.current.contains(target)) {
        setColumnsOpen(false);
      }
      if (!settingsRef.current || !settingsRef.current.contains(target)) {
        setSettingsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  return (
    <div className="relative rounded-2xl sm:rounded-3xl bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.08] p-3 sm:p-4 shadow-sm">
      <div className="flex flex-col md:flex-row md:flex-wrap xl:flex-nowrap items-stretch md:items-center justify-between gap-2.5 sm:gap-3">
        {/* Left Filter Controls */}
        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 flex-1 min-w-0">
          <SearchBar
            value={search}
            onChange={onSearchChange}
            placeholder="Global search..."
            ariaLabel="Global search"
            className="w-full sm:w-auto sm:max-w-md sm:flex-1"
          />

          <FilterDropdown
            className="w-full sm:w-[190px]"
            value={courierPartner}
            onChange={onPartnerChange}
            options={partnerOptions}
            placeholder="Courier Partner"
            fontSize={13}
            paddingHorizontal={12}
          />

          <div className="w-full sm:w-auto shrink-0">
            <DateRangePicker
              compact
              from={parseFilterDate(startDate)}
              to={parseFilterDate(endDate)}
              onChange={(range) => {
                onDateRangeChange(
                  range.from ? format(range.from, "yyyy-MM-dd") : "",
                  range.to ? format(range.to, "yyyy-MM-dd") : ""
                );
              }}
              onClear={() => onDateRangeChange("", "")}
              triggerClassName="min-w-0 sm:min-w-[200px]"
            />
          </div>
        </div>

        {/* Right Columns & Table Options (matching Journal Voucher) */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0 w-full sm:w-auto justify-end">
          {/* Columns Toggle */}
          <div ref={columnsRef} className="static sm:relative">
            <button
              type="button"
              onClick={() => {
                setColumnsOpen((o) => !o);
                setSettingsOpen(false);
              }}
              className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-3.5 text-xs font-semibold rounded-2xl bg-white dark:bg-[#131622] border border-[#E7E0D2] dark:border-white/[0.08] text-[#0A0E1A] dark:text-slate-200 hover:border-[#E8C16D] hover:bg-[#FFF9EC] dark:hover:bg-white/[0.04] transition-colors shadow-xs cursor-pointer"
            >
              <Columns3 className="h-3.5 w-3.5 text-[#6A4D1D] dark:text-[#E8C16D]" />
              <span>Columns</span>
            </button>

            {columnsOpen && (
              <div className="absolute left-3 right-3 top-full sm:left-auto sm:right-0 sm:top-auto mt-1.5 w-auto sm:w-52 rounded-2xl bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.08] shadow-xl dark:shadow-black/50 p-1.5 z-50">
                <div className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#B88728] dark:text-[#E8C16D]">
                  Visible Columns
                </div>
                {courierExpenseColumns.map((col) => {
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

          {/* Table Options */}
          <div ref={settingsRef} className="static sm:relative">
            <button
              type="button"
              onClick={() => {
                setSettingsOpen((o) => !o);
                setColumnsOpen(false);
              }}
              className="inline-flex items-center justify-center h-10 w-10 sm:h-11 sm:w-11 rounded-2xl bg-white dark:bg-[#131622] border border-[#E7E0D2] dark:border-white/[0.08] text-[#0A0E1A] dark:text-slate-200 hover:border-[#E8C16D] hover:bg-[#FFF9EC] dark:hover:bg-white/[0.04] transition-colors shadow-xs cursor-pointer"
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
                  className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-xl text-[#0A0E1A] dark:text-slate-200 hover:bg-[#FFF9EC] dark:hover:bg-[#131B2E] cursor-pointer"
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
                  className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-xl text-[#0A0E1A] dark:text-slate-200 hover:bg-[#FFF9EC] dark:hover:bg-[#131B2E] cursor-pointer"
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
                  className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-xl text-[#0A0E1A] dark:text-slate-200 hover:bg-[#FFF9EC] dark:hover:bg-[#131B2E] cursor-pointer"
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
                  className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-xl text-[#0A0E1A] dark:text-slate-200 hover:bg-[#FFF9EC] dark:hover:bg-[#131B2E] cursor-pointer"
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
