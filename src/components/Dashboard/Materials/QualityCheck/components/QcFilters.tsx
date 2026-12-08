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
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import MinDateRangePicker from "../../MIN/components/MinDateRangePicker";

export interface QcColumnOption {
  id: string;
  label: string;
  visible: boolean;
}

interface QcFiltersProps {
  category: string;
  onCategoryChange: (cat: string) => void;
  takaNo: string;
  onTakaNoChange: (v: string) => void;
  refNo: string;
  onRefNoChange: (v: string) => void;
  isIssued?: string;
  onIsIssuedChange?: (v: string) => void;
  qcType?: string;
  onQcTypeChange?: (v: string) => void;
  showIsIssuedFilter?: boolean;
  showQcTypeFilter?: boolean;
  startDate: string;
  endDate: string;
  onDateRangeChange: (start: string, end: string) => void;
  search: string;
  onSearchChange: (v: string) => void;
  columns: QcColumnOption[];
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

const CATEGORIES = ["All", "Fabric", "Trim", "Other"];

export default function QcFilters({
  category,
  onCategoryChange,
  takaNo,
  onTakaNoChange,
  refNo,
  onRefNoChange,
  isIssued = "All",
  onIsIssuedChange,
  qcType = "All",
  onQcTypeChange,
  showIsIssuedFilter = true,
  showQcTypeFilter = false,
  startDate,
  endDate,
  onDateRangeChange,
  search,
  onSearchChange,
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
}: QcFiltersProps) {
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const columnsRef = useRef<HTMLDivElement>(null);
  const settingsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && !target.closest("[data-qc-columns]")) {
        setColumnsOpen(false);
      }
      if (target && !target.closest("[data-qc-settings]")) {
        setSettingsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const hasActiveFilters = Boolean(
    category !== "All" ||
      takaNo.trim() ||
      refNo.trim() ||
      isIssued !== "All" ||
      qcType !== "All" ||
      startDate ||
      endDate ||
      search.trim()
  );
  const hasHiddenColumns = columns.some((c) => !c.visible);

  const renderActions = (mobileIconOnly = false) => (
    <div className="flex items-center gap-2 shrink-0">
      <div className="static sm:relative shrink-0" data-qc-columns>
        <button
          type="button"
          onClick={() => {
            setColumnsOpen((o) => !o);
            setSettingsOpen(false);
          }}
          title="Columns"
          className={`inline-flex h-10 sm:h-11 items-center justify-center rounded-2xl border border-[#E7E0D2] bg-white text-xs sm:text-sm font-bold text-[#0A0E1A] hover:border-[#E8C16D] hover:bg-[#FFF9EC]/50 dark:border-white/[0.08] dark:bg-[#080B11] dark:text-slate-200 dark:hover:border-[#F5C451]/50 dark:hover:bg-white/[0.04] transition-all cursor-pointer shadow-2xs ${
            mobileIconOnly ? "w-10 sm:w-11 md:w-auto md:gap-1.5 md:px-3.5" : "gap-1.5 px-3.5"
          }`}
        >
          <Columns3 className="h-4 w-4 text-[#B88728] dark:text-[#F5C451]" />
          <span className={mobileIconOnly ? "hidden md:inline" : ""}>Columns</span>
          <ChevronDown className={mobileIconOnly ? "hidden md:inline h-3.5 w-3.5 opacity-70" : "h-3.5 w-3.5 opacity-70"} />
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

      <div className="static sm:relative shrink-0" data-qc-settings>
        <button
          type="button"
          onClick={() => {
            setSettingsOpen((o) => !o);
            setColumnsOpen(false);
          }}
          title="Table Settings"
          className="inline-flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-2xl border border-[#E7E0D2] bg-white text-[#0A0E1A] hover:border-[#E8C16D] hover:bg-[#FFF9EC]/50 dark:border-white/[0.08] dark:bg-[#080B11] dark:text-slate-200 dark:hover:border-[#F5C451]/50 dark:hover:bg-white/[0.04] transition-all cursor-pointer shadow-2xs relative"
        >
          <SlidersHorizontal className="h-4 w-4 text-[#B88728] dark:text-[#F5C451]" />
          {(hasActiveSorting || hasActiveFilters || hasHiddenColumns || hasActivePinning || showSumRow) && (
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
          </div>
        )}
      </div>
    </div>
  );

  const hasBothFilters = Boolean(showIsIssuedFilter && showQcTypeFilter);

  return (
    <div className="relative rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3 sm:p-4 shadow-sm space-y-3">
      {/* Row 1: Category Segmented Filter Pill Container (+ Tablet/Compact-Laptop Columns & Settings on right) */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center overflow-x-auto no-scrollbar min-w-0">
          <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-[#FEFAEE] dark:bg-[#080B11] border border-[#E7E0D2] dark:border-white/[0.08]">
            {CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => onCategoryChange(cat)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                    active
                      ? "bg-[#0A0E1A] dark:bg-[#1A160E] text-[#E8C16D] border border-[#E8C16D]/40 shadow-xs"
                      : "text-slate-600 dark:text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white hover:bg-white/70 dark:hover:bg-white/[0.06]"
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        {/* Tablet (and 1024px Laptop when both filters are active): Columns + Settings on Row 1 right */}
        <div className={`hidden md:flex ${hasBothFilters ? "xl:hidden" : "lg:hidden"} shrink-0`}>
          {renderActions(false)}
        </div>
      </div>

      {/* Row 2: Search + Filters (+ Mobile icon-only Columns/Settings next to Search; + Desktop Columns/Settings on right) */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
        <div className="flex flex-col md:flex-row md:items-center gap-2 w-full lg:flex-1 min-w-0">
          {/* Mobile (<768px): Search + icon-only Columns & Settings on same line; Tablet/Laptop: Search widest */}
          <div
            className={`flex items-center gap-2 w-full md:flex-1 md:min-w-[160px] ${
              hasBothFilters ? "xl:max-w-xs" : "lg:max-w-xs"
            } min-w-0`}
          >
            <SearchBar
              value={search}
              onChange={onSearchChange}
              placeholder="Global search..."
              ariaLabel="Global search"
              className="flex-1 min-w-0"
            />
            <div className="md:hidden shrink-0">
              {renderActions(true)}
            </div>
          </div>

          <div className="grid grid-cols-2 md:flex items-center gap-2 w-full md:w-auto shrink-0">
            {showIsIssuedFilter && onIsIssuedChange && (
              <div className="w-full md:w-28 lg:w-32 xl:w-36 shrink-0">
                <ThemeSelectDropdown
                  value={isIssued}
                  onChange={onIsIssuedChange}
                  options={[
                    { value: "All", label: "All" },
                    { value: "true", label: "Issued" },
                    { value: "false", label: "Not Issued" },
                  ]}
                  placeholder="Is Issued"
                  className="w-full"
                  buttonClassName="w-full h-10 sm:h-11 px-3 text-xs sm:text-sm rounded-2xl border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11]"
                  usePortal
                />
              </div>
            )}

            {showQcTypeFilter && onQcTypeChange && (
              <div className="w-full md:w-28 lg:w-32 xl:w-36 shrink-0">
                <ThemeSelectDropdown
                  value={qcType}
                  onChange={onQcTypeChange}
                  options={[
                    { value: "All", label: "All Types" },
                    { value: "Reduce", label: "Reduce" },
                    { value: "Split", label: "Split" },
                    { value: "Reject", label: "Reject" },
                  ]}
                  placeholder="QC Type"
                  className="w-full"
                  buttonClassName="w-full h-10 sm:h-11 px-3 text-xs sm:text-sm rounded-2xl border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11]"
                  usePortal
                />
              </div>
            )}

            <div
              className={`${
                hasBothFilters ? "col-span-2 md:col-span-1 " : ""
              }w-full md:w-auto min-w-0`}
            >
              <MinDateRangePicker
                startDate={startDate}
                endDate={endDate}
                onChange={onDateRangeChange}
              />
            </div>
          </div>
        </div>

        {/* Desktop (>= 1024px, or >= 1280px when both filters are active): Columns + Table Settings on Row 2 right */}
        <div className={`hidden ${hasBothFilters ? "xl:flex" : "lg:flex"} shrink-0`}>
          {renderActions(false)}
        </div>
      </div>
    </div>
  );
}
