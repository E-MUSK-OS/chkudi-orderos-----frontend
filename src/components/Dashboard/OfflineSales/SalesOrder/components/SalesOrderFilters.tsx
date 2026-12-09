"use client";

import React, { useState, useRef, useEffect } from "react";
import SearchBar from "@/components/ui/SearchBar";
import {
  Search,
  Filter,
  RotateCw,
  Columns3,
  Check,
  SlidersHorizontal,
  ArrowUpDown,
  Calculator,
  PinOff,
  X,
  Building2,
} from "lucide-react";
import { format } from "date-fns";
import { SalesOrderFilterState } from "../types/salesOrder.types";
import ThemeSelectDropdown, { ThemeSelectOption } from "@/components/ui/ThemeSelectDropdown";
import DateRangePicker from "@/components/ui/DateRangePicker";

interface SalesOrderFiltersProps {
  filters: SalesOrderFilterState;
  onChange: (key: keyof SalesOrderFilterState, value: string) => void;
  onDateRangeChange?: (startDate: string, endDate: string) => void;
  onSearch: () => void;
  onReset: () => void;
  visibleColumns?: Record<string, boolean>;
  onToggleColumn?: (columnKey: string) => void;
  onClearSorting?: () => void;
  onClearAggregations?: () => void;
  onResetPinning?: () => void;
}

const statusOptions: ThemeSelectOption[] = [
  { value: "Pending", label: "Pending" },
  { value: "Partial", label: "Partial" },
  { value: "Completed", label: "Completed" },
];

const columnDefinitions = [
  { key: "date", label: "Date." },
  { key: "orderNo", label: "Order No." },
  { key: "party", label: "Party." },
  { key: "contactNo", label: "Contact No." },
  { key: "poNo", label: "PO No." },
  { key: "orderQty", label: "Order Qty." },
  { key: "deliveredQty", label: "Delivered Qty." },
  { key: "pendingQty", label: "Pending Qty." },
  { key: "totalAmount", label: "Total Amount." },
  { key: "deliveryStatus", label: "Delivery Status." },
  { key: "expDeliveryDate", label: "Exp. Delivery Date." },
  { key: "fulfillmentPlan", label: "Fulfillment Plan." },
  { key: "actions", label: "Actions" },
];

function parseFilterDate(str?: string): Date | undefined {
  if (!str || !str.trim()) return undefined;
  const parts = str.trim().split("-");
  if (parts.length !== 3) return undefined;
  const y = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10) - 1;
  const d = parseInt(parts[2], 10);
  const dt = new Date(y, m, d);
  return isNaN(dt.getTime()) ? undefined : dt;
}

export default function SalesOrderFilters({
  filters,
  onChange,
  onDateRangeChange,
  onSearch,
  onReset,
  visibleColumns,
  onToggleColumn,
  onClearSorting,
  onClearAggregations,
  onResetPinning,
}: SalesOrderFiltersProps) {
  const [columnsMenuOpen, setColumnsMenuOpen] = useState(false);
  const [tableSettingsOpen, setTableSettingsOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const columnsDropdownRef = useRef<HTMLDivElement>(null);
  const tableSettingsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && !target.closest("[data-so-cols]")) {
        setColumnsMenuOpen(false);
      }
      if (target && !target.closest("[data-so-settings]")) {
        setTableSettingsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const hasActiveFilters = Boolean(
    filters.party ||
      (filters.status && filters.status !== "All") ||
      filters.startDate ||
      filters.endDate ||
      filters.search
  );

  return (
    <div className="relative rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 sm:p-4 shadow-sm">
      {/* Mobile, Tablet & Laptop (< 1280px) */}
      <div className="xl:hidden space-y-2.5">
        <div className="relative flex flex-wrap items-center gap-2">
          {/* Global Search */}
          <div className="order-1 w-full min-[375px]:flex-1 min-[375px]:w-auto min-w-0 md:order-2">
            <SearchBar
              value={filters.search}
              onChange={(val) => onChange("search", val)}
              onKeyDown={(e) => e.key === "Enter" && onSearch()}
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
                filters.party ||
                  (filters.status && filters.status !== "All" && filters.status !== "") ||
                  filters.startDate ||
                  filters.endDate
              )
                ? "border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D]"
                : "border-[#E7E0D2] dark:border-white/[0.08] bg-[#FFF9EC]/60 dark:bg-[#1A160E]/60 text-[#B88728] dark:text-[#E8C16D]"
            }`}
          >
            <Filter className="w-4 h-4 shrink-0" />
            <span className="inline min-[375px]:hidden">Filters</span>
          </button>

          {/* Columns + Settings + Reset */}
          <div className="order-3 shrink-0 min-[375px]:w-full min-[425px]:order-2 min-[425px]:w-auto md:order-3 flex items-center gap-2">
            <div data-so-cols className="static sm:relative flex-1 min-[425px]:flex-none">
              <button
                type="button"
                onClick={() => {
                  setColumnsMenuOpen((o) => !o);
                  setTableSettingsOpen(false);
                }}
                title="Columns"
                className="w-full min-[425px]:w-auto inline-flex items-center justify-center gap-1.5 h-10 sm:h-11 px-2.5 min-[375px]:px-3.5 min-[425px]:px-3 md:px-3.5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#E8C16D] cursor-pointer"
              >
                <Columns3 className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D] shrink-0" />
                <span className="hidden min-[375px]:inline">Columns</span>
              </button>

              {columnsMenuOpen && visibleColumns && onToggleColumn && (
                <div className="absolute left-0 right-0 top-full sm:left-auto sm:right-0 sm:top-auto mt-1.5 w-auto sm:w-52 p-2 rounded-2xl bg-white dark:bg-[#0F1626] border border-slate-200 dark:border-white/[0.1] shadow-2xl z-50">
                  <div className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Toggle Columns
                  </div>
                  <div className="space-y-0.5 max-h-60 overflow-y-auto custom-scrollbar">
                    {columnDefinitions.map((col) => {
                      const isVisible = visibleColumns[col.key] !== false;
                      return (
                        <button
                          key={col.key}
                          type="button"
                          onClick={() => onToggleColumn(col.key)}
                          className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer text-left"
                        >
                          <span>{col.label}</span>
                          <div
                            className={`grid h-4 w-4 place-items-center rounded border ${
                              isVisible
                                ? "bg-[#E8C16D] border-[#E8C16D] text-black"
                                : "border-slate-300 dark:border-white/20"
                            }`}
                          >
                            {isVisible && <Check className="h-3 w-3 stroke-[3]" />}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div data-so-settings className="static sm:relative shrink-0">
              <button
                type="button"
                onClick={() => {
                  setTableSettingsOpen((o) => !o);
                  setColumnsMenuOpen(false);
                }}
                className="grid h-10 w-10 sm:h-11 sm:w-11 place-items-center rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#B88728] dark:text-[#F5C451] hover:border-[#E8C16D] cursor-pointer"
                title="Table Settings"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
              </button>
              {tableSettingsOpen && (
                <div className="absolute left-0 right-0 top-full sm:left-auto sm:right-0 sm:top-auto mt-1.5 w-auto sm:w-48 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] p-1.5 shadow-xl z-40">
                  {onClearSorting && (
                    <button
                      type="button"
                      onClick={() => {
                        onClearSorting();
                        setTableSettingsOpen(false);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-slate-700 dark:text-slate-200 hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
                    >
                      <ArrowUpDown className="w-3.5 h-3.5" />
                      <span>Clear Sorting</span>
                    </button>
                  )}
                  {onClearAggregations && (
                    <button
                      type="button"
                      onClick={() => {
                        onClearAggregations();
                        setTableSettingsOpen(false);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-slate-700 dark:text-slate-200 hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
                    >
                      <Calculator className="w-3.5 h-3.5" />
                      <span>Toggle Sum Row</span>
                    </button>
                  )}
                  {onResetPinning && (
                    <button
                      type="button"
                      onClick={() => {
                        onResetPinning();
                        setTableSettingsOpen(false);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-slate-700 dark:text-slate-200 hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
                    >
                      <PinOff className="w-3.5 h-3.5" />
                      <span>Reset Pinning</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onReset}
              className="grid h-10 w-10 sm:h-11 sm:w-11 shrink-0 place-items-center rounded-2xl border border-red-200 dark:border-red-500/30 bg-white dark:bg-[#080B11] text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 cursor-pointer"
              title="Reset Filters"
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {filtersOpen && (
          <div className="pt-2.5 border-t border-[#E7E0D2]/60 dark:border-white/[0.06] grid grid-cols-2 md:grid-cols-3 gap-2">
            {/* Party */}
            <div className="relative min-w-0">
              <Building2 className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                aria-label="Party"
                type="text"
                value={filters.party}
                onChange={(e) => onChange("party", e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && onSearch()}
                placeholder="Party"
                className="w-full min-w-0 h-10 sm:h-11 pl-10 pr-3 text-xs sm:text-sm font-semibold rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:font-normal placeholder:text-slate-400 dark:placeholder:text-slate-500 shadow-2xs outline-none transition focus:border-[#E8C16D] focus:ring-2 focus:ring-[#E8C16D]/30"
              />
            </div>

            {/* Status */}
            <div className="min-w-0">
              <ThemeSelectDropdown
                value={filters.status || ""}
                onChange={(val) => onChange("status", val)}
                options={statusOptions}
                placeholder="Status"
                icon={<Search className="w-4 h-4 text-slate-400 dark:text-slate-500" />}
                className="w-full"
                buttonClassName={`w-full justify-between h-10 sm:h-11 px-3.5 text-xs sm:text-sm rounded-2xl border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] shadow-2xs ${
                  filters.status
                    ? "font-semibold text-[#0A0E1A] dark:text-white"
                    : "font-normal text-slate-400 dark:text-slate-500"
                }`}
              />
            </div>

            {/* Order Date */}
            <div className="col-span-2 md:col-span-1 min-w-0">
              <DateRangePicker
                from={parseFilterDate(filters.startDate)}
                to={parseFilterDate(filters.endDate)}
                align="end"
                className="w-full sm:w-full min-w-0 sm:min-w-0"
                triggerClassName="w-full sm:w-full min-w-0 sm:min-w-0 h-10 sm:h-11 py-0 px-3.5 text-xs sm:text-sm rounded-2xl border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] shadow-2xs"
                onChange={(range) => {
                  const s = range?.from ? format(range.from, "yyyy-MM-dd") : "";
                  const e = range?.to ? format(range.to, "yyyy-MM-dd") : s;
                  if (onDateRangeChange) {
                    onDateRangeChange(s, e);
                  } else {
                    onChange("startDate", s);
                    onChange("endDate", e);
                  }
                }}
                onClear={() => {
                  if (onDateRangeChange) {
                    onDateRangeChange("", "");
                  } else {
                    onChange("startDate", "");
                    onChange("endDate", "");
                  }
                }}
                placeholder="Order Date"
              />
            </div>
          </div>
        )}
      </div>

      {/* Desktop (>= 1280px): Original Row */}
      <div className="hidden xl:flex flex-row items-center justify-between gap-2.5">
        {/* Row 1: Filter Inputs & Dropdowns */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 xl:flex-1 min-w-0">
          {/* 1. Funnel Icon + Party */}
          <div className="flex items-center gap-2 min-w-0">
            <div className="grid h-10 w-10 sm:h-11 sm:w-11 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
              <Filter className="w-4 h-4" />
            </div>

            <div className="relative flex-1 min-w-0">
              <Building2 className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input aria-label="Party"
                type="text"
                value={filters.party}
                onChange={(e) => onChange("party", e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && onSearch()}
                placeholder="Party"
                className="w-full min-w-0 h-10 sm:h-11 pl-8 pr-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 outline-none focus:border-[#E8C16D]"
              />
            </div>
          </div>

          {/* 2. Status */}
          <div className="min-w-0">
            <ThemeSelectDropdown
              value={filters.status || ""}
              onChange={(val) => onChange("status", val)}
              options={statusOptions}
              placeholder="Status"
              icon={<Search className="w-3.5 h-3.5 text-slate-400" />}
              className="w-full"
              buttonClassName={`w-full justify-between h-10 sm:h-11 px-3 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] ${
                filters.status
                  ? "font-semibold text-[#0A0E1A] dark:text-white"
                  : "font-normal text-slate-400 dark:text-slate-500"
              }`}
            />
          </div>

          {/* 3. Order Date */}
          <div className="col-span-2 sm:col-span-1 min-w-0">
            <DateRangePicker
              from={parseFilterDate(filters.startDate)}
              to={parseFilterDate(filters.endDate)}
              className="w-full"
              triggerClassName="w-full sm:w-full min-w-0 sm:min-w-0 h-10 sm:h-11 sm:h-10 sm:h-11 py-0 px-3 text-xs sm:text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11]"
              onChange={(range) => {
                const s = range?.from ? format(range.from, "yyyy-MM-dd") : "";
                const e = range?.to ? format(range.to, "yyyy-MM-dd") : s;
                if (onDateRangeChange) {
                  onDateRangeChange(s, e);
                } else {
                  onChange("startDate", s);
                  onChange("endDate", e);
                }
              }}
              onClear={() => {
                if (onDateRangeChange) {
                  onDateRangeChange("", "");
                } else {
                  onChange("startDate", "");
                  onChange("endDate", "");
                }
              }}
              placeholder="Order Date"
            />
          </div>
        </div>

        {/* Row 2: Right Controls */}
        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 w-full xl:w-auto xl:shrink-0 xl:flex-nowrap">
          <SearchBar
            value={filters.search}
            onChange={(val) => onChange("search", val)}
            onKeyDown={(e) => e.key === "Enter" && onSearch()}
            placeholder="Global search.."
            ariaLabel="Global search.."
            className="w-full sm:flex-1 xl:flex-none xl:w-52"
          />

          <div className="flex items-center justify-end gap-2 w-full sm:w-auto shrink-0">

          {/* Columns */}
          <div className="relative" data-so-cols>
            <button
              type="button"
              onClick={() => setColumnsMenuOpen((o) => !o)}
              className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-3.5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#E8C16D] cursor-pointer"
            >
              <Columns3 className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
              <span>Columns</span>
            </button>

            {columnsMenuOpen && visibleColumns && onToggleColumn && (
              <div className="absolute right-0 top-full mt-1.5 w-52 p-2 rounded-2xl bg-white dark:bg-[#0F1626] border border-slate-200 dark:border-white/[0.1] shadow-2xl z-50">
                <div className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Toggle Columns
                </div>
                <div className="space-y-0.5 max-h-60 overflow-y-auto custom-scrollbar">
                  {columnDefinitions.map((col) => {
                    const isVisible = visibleColumns[col.key] !== false;
                    return (
                      <button
                        key={col.key}
                        type="button"
                        onClick={() => onToggleColumn(col.key)}
                        className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer text-left"
                      >
                        <span>{col.label}</span>
                        <div
                          className={`grid h-4 w-4 place-items-center rounded border ${
                            isVisible
                              ? "bg-[#E8C16D] border-[#E8C16D] text-black"
                              : "border-slate-300 dark:border-white/20"
                          }`}
                        >
                          {isVisible && <Check className="h-3 w-3 stroke-[3]" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Table Settings */}
          <div className="static sm:relative" data-so-settings>
            <button
              type="button"
              onClick={() => setTableSettingsOpen((o) => !o)}
              className="grid h-10 w-10 sm:h-11 sm:w-11 place-items-center rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#B88728] dark:text-[#F5C451] hover:border-[#E8C16D] cursor-pointer"
              title="Table Settings"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>
            {tableSettingsOpen && (
              <div className="absolute left-3 right-3 top-full sm:left-auto sm:right-0 sm:top-auto mt-1.5 w-auto sm:w-48 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] p-1.5 shadow-xl z-40">
                {onClearSorting && (
                  <button
                    type="button"
                    onClick={() => {
                      onClearSorting();
                      setTableSettingsOpen(false);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-slate-700 dark:text-slate-200 hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
                  >
                    <ArrowUpDown className="w-3.5 h-3.5" />
                    <span>Clear Sorting</span>
                  </button>
                )}
                {onClearAggregations && (
                  <button
                    type="button"
                    onClick={() => {
                      onClearAggregations();
                      setTableSettingsOpen(false);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-slate-700 dark:text-slate-200 hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
                  >
                    <Calculator className="w-3.5 h-3.5" />
                    <span>Toggle Sum Row</span>
                  </button>
                )}
                {onResetPinning && (
                  <button
                    type="button"
                    onClick={() => {
                      onResetPinning();
                      setTableSettingsOpen(false);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-slate-700 dark:text-slate-200 hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
                  >
                    <PinOff className="w-3.5 h-3.5" />
                    <span>Reset Pinning</span>
                  </button>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onReset}
            className="grid h-10 w-10 sm:h-11 sm:w-11 place-items-center rounded-2xl border border-red-200 dark:border-red-500/30 bg-white dark:bg-[#080B11] text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 cursor-pointer"
            title="Reset Filters"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
          </div>
        </div>
      </div>
    </div>
  );
}
