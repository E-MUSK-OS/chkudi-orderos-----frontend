"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Filter,
  Search,
  Columns3,
  RotateCw,
  Check,
  SlidersHorizontal,
  ArrowUpDown,
  Calculator,
  PinOff,
  Building2,
  FileText,
  Layers,
  Clock,
} from "lucide-react";
import ThemeSelectDropdown, { ThemeSelectOption } from "@/components/ui/ThemeSelectDropdown";
import DateRangePicker from "@/components/ui/DateRangePicker";
import { format } from "date-fns";

import SearchBar from "@/components/ui/SearchBar";
export interface MaterialChallanColumnOption {
  id: string;
  label: string;
  visible: boolean;
}

interface MaterialChallanFiltersProps {
  party: string;
  onPartyChange: (v: string) => void;
  partyChallanNo: string;
  onPartyChallanNoChange: (v: string) => void;
  challanFor: string;
  onChallanForChange: (v: string) => void;
  material: string;
  onMaterialChange: (v: string) => void;
  materialOptions: ThemeSelectOption[];
  invoiceStatus: string;
  onInvoiceStatusChange: (v: string) => void;
  startDate: string;
  endDate: string;
  onDateRangeChange: (s: string, e: string) => void;
  search: string;
  onSearchChange: (v: string) => void;
  columns: MaterialChallanColumnOption[];
  onToggleColumn: (colId: string) => void;
  onClearFilters: () => void;
  onToggleAggregations?: () => void;
}

function parseFilterDate(dateStr?: string): Date | undefined {
  if (!dateStr) return undefined;
  const parts = dateStr.split("-");
  if (parts.length !== 3) return undefined;
  const [y, m, d] = parts.map(Number);
  if (isNaN(y) || isNaN(m) || isNaN(d)) return undefined;
  return new Date(y, m - 1, d);
}

const challanForOptions: ThemeSelectOption[] = [
  { value: "All", label: "All" },
  { value: "Purchase", label: "Purchase" },
  { value: "Job Work", label: "Job Work" },
  { value: "Return", label: "Return" },
  { value: "Other", label: "Other" },
];

const invoiceStatusOptions: ThemeSelectOption[] = [
  { value: "All", label: "All" },
  { value: "Pending", label: "Pending" },
  { value: "Invoiced", label: "Invoiced" },
];

export default function MaterialChallanFilters({
  party,
  onPartyChange,
  partyChallanNo,
  onPartyChallanNoChange,
  challanFor,
  onChallanForChange,
  material,
  onMaterialChange,
  materialOptions,
  invoiceStatus,
  onInvoiceStatusChange,
  startDate,
  endDate,
  onDateRangeChange,
  search,
  onSearchChange,
  columns,
  onToggleColumn,
  onClearFilters,
  onToggleAggregations,
}: MaterialChallanFiltersProps) {
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const columnsRef = useRef<HTMLDivElement>(null);
  const settingsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (
        !target.closest("[data-mc-cols]") &&
        (!columnsRef.current || !columnsRef.current.contains(target))
      ) {
        setColumnsOpen(false);
      }
      if (
        !target.closest("[data-mc-settings]") &&
        (!settingsRef.current || !settingsRef.current.contains(target))
      ) {
        setSettingsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const handleDateRange = (range: { from?: Date; to?: Date }) => {
    const s = range.from ? format(range.from, "yyyy-MM-dd") : "";
    const e = range.to ? format(range.to, "yyyy-MM-dd") : "";
    onDateRangeChange(s, e);
  };

  return (
    <div className="relative rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 sm:p-4 shadow-sm">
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
                party ||
                  partyChallanNo ||
                  (challanFor && challanFor !== "All") ||
                  (material && material !== "All") ||
                  (invoiceStatus && invoiceStatus !== "All") ||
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

          {/* Columns + Settings + Reset */}
          <div className="order-3 shrink-0 min-[375px]:w-full min-[425px]:order-2 min-[425px]:w-auto md:order-3 flex items-center gap-2">
            <div data-mc-cols className="static sm:relative flex-1 min-[425px]:flex-none">
              <button
                type="button"
                onClick={() => {
                  setColumnsOpen((o) => !o);
                  setSettingsOpen(false);
                }}
                title="Columns"
                className="w-full min-[425px]:w-auto inline-flex items-center justify-center gap-1.5 h-10 sm:h-11 px-2.5 min-[375px]:px-3.5 min-[425px]:px-3 md:px-3.5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#E8C16D] cursor-pointer"
              >
                <Columns3 className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D] shrink-0" />
                <span className="hidden min-[375px]:inline">Columns</span>
              </button>

              {columnsOpen && (
                <div className="absolute left-0 right-0 top-full sm:left-auto sm:right-0 sm:top-auto mt-1.5 w-auto sm:w-52 p-2 rounded-2xl bg-white dark:bg-[#0F1626] border border-slate-200 dark:border-white/[0.1] shadow-2xl z-50">
                  <div className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Toggle Columns
                  </div>
                  <div className="space-y-0.5 max-h-60 overflow-y-auto custom-scrollbar">
                    {columns.map((col) => (
                      <button
                        key={col.id}
                        type="button"
                        onClick={() => onToggleColumn(col.id)}
                        className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer text-left"
                      >
                        <span>{col.label}</span>
                        <div
                          className={`grid h-4 w-4 place-items-center rounded border ${
                            col.visible
                              ? "bg-[#E8C16D] border-[#E8C16D] text-black"
                              : "border-slate-300 dark:border-white/20"
                          }`}
                        >
                          {col.visible && <Check className="h-3 w-3 stroke-[3]" />}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div data-mc-settings className="static sm:relative shrink-0">
              <button
                type="button"
                onClick={() => {
                  setSettingsOpen((o) => !o);
                  setColumnsOpen(false);
                }}
                className="grid h-10 w-10 sm:h-11 sm:w-11 place-items-center rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#B88728] dark:text-[#F5C451] hover:border-[#E8C16D] cursor-pointer"
                title="Table Settings"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
              </button>
              {settingsOpen && (
                <div className="absolute left-0 right-0 top-full sm:left-auto sm:right-0 sm:top-auto mt-1.5 w-auto sm:w-48 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] p-1.5 shadow-xl z-40">
                  <button
                    type="button"
                    onClick={() => {
                      onClearFilters();
                      setSettingsOpen(false);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-slate-700 dark:text-slate-200 hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
                  >
                    <PinOff className="w-3.5 h-3.5" />
                    <span>Reset Filters</span>
                  </button>
                  {onToggleAggregations && (
                    <button
                      type="button"
                      onClick={() => {
                        onToggleAggregations();
                        setSettingsOpen(false);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-slate-700 dark:text-slate-200 hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
                    >
                      <Calculator className="w-3.5 h-3.5" />
                      <span>Toggle Sum Row</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onClearFilters}
              className="grid h-10 w-10 sm:h-11 sm:w-11 shrink-0 place-items-center rounded-2xl border border-red-200 dark:border-red-900/40 bg-red-50/70 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-900/40 text-red-600 dark:text-red-400 transition-all shadow-2xs active:scale-[0.98] cursor-pointer"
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
                value={party}
                onChange={(e) => onPartyChange(e.target.value)}
                placeholder="Party"
                className="w-full min-w-0 h-10 sm:h-11 pl-10 pr-3 text-xs sm:text-sm font-semibold rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:font-normal placeholder:text-slate-400 dark:placeholder:text-slate-500 shadow-2xs outline-none transition focus:border-[#E8C16D] focus:ring-2 focus:ring-[#E8C16D]/30"
              />
            </div>

            {/* Party Challan No */}
            <div className="relative min-w-0">
              <FileText className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                aria-label="Party Challan No"
                type="text"
                value={partyChallanNo}
                onChange={(e) => onPartyChallanNoChange(e.target.value)}
                placeholder="Party Challan No"
                className="w-full min-w-0 h-10 sm:h-11 pl-10 pr-3 text-xs sm:text-sm font-semibold rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:font-normal placeholder:text-slate-400 dark:placeholder:text-slate-500 shadow-2xs outline-none transition focus:border-[#E8C16D] focus:ring-2 focus:ring-[#E8C16D]/30"
              />
            </div>

            {/* Challan For */}
            <div className="min-w-0">
              <ThemeSelectDropdown
                value={challanFor}
                onChange={onChallanForChange}
                options={challanForOptions}
                placeholder="Challan For"
                showAllLabel
                icon={<Layers className="w-4 h-4 text-slate-400 dark:text-slate-500" />}
                className="w-full"
                buttonClassName={`w-full justify-between h-10 sm:h-11 px-3.5 text-xs sm:text-sm rounded-2xl border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] shadow-2xs ${
                  !challanFor
                    ? "font-normal text-slate-400 dark:text-slate-400"
                    : "font-semibold text-[#0A0E1A] dark:text-white"
                }`}
              />
            </div>

            {/* Material */}
            <div className="min-w-0">
              <ThemeSelectDropdown
                value={material}
                onChange={onMaterialChange}
                options={[{ value: "All", label: "All" }, ...materialOptions]}
                placeholder="Material"
                showAllLabel
                icon={<Search className="w-4 h-4 text-slate-400 dark:text-slate-500" />}
                className="w-full"
                buttonClassName={`w-full justify-between h-10 sm:h-11 px-3.5 text-xs sm:text-sm rounded-2xl border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] shadow-2xs ${
                  !material
                    ? "font-normal text-slate-400 dark:text-slate-400"
                    : "font-semibold text-[#0A0E1A] dark:text-white"
                }`}
              />
            </div>

            {/* Invoice Status */}
            <div className="min-w-0">
              <ThemeSelectDropdown
                value={invoiceStatus}
                onChange={onInvoiceStatusChange}
                options={invoiceStatusOptions}
                placeholder="Invoice Status"
                showAllLabel
                icon={<Clock className="w-4 h-4 text-slate-400 dark:text-slate-500" />}
                className="w-full"
                buttonClassName={`w-full justify-between h-10 sm:h-11 px-3.5 text-xs sm:text-sm rounded-2xl border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] shadow-2xs ${
                  !invoiceStatus
                    ? "font-normal text-slate-400 dark:text-slate-400"
                    : "font-semibold text-[#0A0E1A] dark:text-white"
                }`}
              />
            </div>

            {/* Select Date */}
            <div className="min-w-0">
              <DateRangePicker
                from={parseFilterDate(startDate)}
                to={parseFilterDate(endDate)}
                align="end"
                onChange={handleDateRange}
                onClear={() => handleDateRange({ from: undefined, to: undefined })}
                placeholder="Select Date"
                className="w-full sm:w-full min-w-0 sm:min-w-0"
                triggerClassName="w-full sm:w-full min-w-0 sm:min-w-0 h-10 sm:h-11 py-0 px-3.5 text-xs sm:text-sm rounded-2xl border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] shadow-2xs"
              />
            </div>
          </div>
        )}
      </div>

      {/* Desktop (>= 1280px) */}
      <div className="hidden xl:flex flex-col 2xl:flex-row 2xl:items-center 2xl:justify-between gap-2.5">
        {/* Row 1: 6 Filters */}
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2 2xl:flex-1 min-w-0">
          {/* 1. Funnel Icon + Party */}
          <div className="flex items-center gap-2 min-w-0">
            <div className="grid h-10 w-10 sm:h-11 sm:w-11 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
              <Filter className="w-4 h-4" />
            </div>

            <div className="relative flex-1 min-w-0">
              <Building2 className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input aria-label="Party"
                type="text"
                value={party}
                onChange={(e) => onPartyChange(e.target.value)}
                placeholder="Party"
                className="w-full min-w-0 h-10 sm:h-11 pl-8 pr-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 outline-none focus:border-[#E8C16D]"
              />
            </div>
          </div>

          {/* 2. Party Challan No */}
          <div className="relative min-w-0">
            <FileText className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input aria-label="Party Challan No"
              type="text"
              value={partyChallanNo}
              onChange={(e) => onPartyChallanNoChange(e.target.value)}
              placeholder="Party Challan No"
              className="w-full min-w-0 h-10 sm:h-11 pl-8 pr-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 outline-none focus:border-[#E8C16D]"
            />
          </div>

          {/* 3. Challan For */}
          <div className="min-w-0">
            <ThemeSelectDropdown
              value={challanFor}
              onChange={onChallanForChange}
              options={challanForOptions}
              placeholder="Challan For"
              showAllLabel
              icon={<Layers className="w-3.5 h-3.5 text-slate-400" />}
              className="w-full"
              buttonClassName={`w-full justify-between h-10 sm:h-11 px-3 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] ${
                !challanFor
                  ? "font-normal text-slate-400 dark:text-slate-400"
                  : "font-semibold text-[#0A0E1A] dark:text-white"
              }`}
            />
          </div>

          {/* 4. Material */}
          <div className="min-w-0">
            <ThemeSelectDropdown
              value={material}
              onChange={onMaterialChange}
              options={[{ value: "All", label: "All" }, ...materialOptions]}
              placeholder="Material"
              showAllLabel
              icon={<Search className="w-3.5 h-3.5 text-slate-400" />}
              className="w-full"
              buttonClassName={`w-full justify-between h-10 sm:h-11 px-3 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] ${
                !material
                  ? "font-normal text-slate-400 dark:text-slate-400"
                  : "font-semibold text-[#0A0E1A] dark:text-white"
              }`}
            />
          </div>

          {/* 5. Invoice Status */}
          <div className="min-w-0">
            <ThemeSelectDropdown
              value={invoiceStatus}
              onChange={onInvoiceStatusChange}
              options={invoiceStatusOptions}
              placeholder="Invoice Status"
              showAllLabel
              icon={<Clock className="w-3.5 h-3.5 text-slate-400" />}
              className="w-full"
              buttonClassName={`w-full justify-between h-10 sm:h-11 px-3 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] ${
                !invoiceStatus
                  ? "font-normal text-slate-400 dark:text-slate-400"
                  : "font-semibold text-[#0A0E1A] dark:text-white"
              }`}
            />
          </div>

          {/* 6. Select Date */}
          <div className="min-w-0">
            <DateRangePicker
              from={parseFilterDate(startDate)}
              to={parseFilterDate(endDate)}
              onChange={handleDateRange}
              onClear={() => handleDateRange({ from: undefined, to: undefined })}
              placeholder="Select Date"
              className="w-full"
              triggerClassName="w-full sm:w-full min-w-0 sm:min-w-0 h-10 sm:h-11 sm:h-10 sm:h-11 py-0 px-3 text-xs sm:text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11]"
            />
          </div>
        </div>

        {/* Row 2: Global Search, Columns, Settings, Reset */}
        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 w-full 2xl:w-auto 2xl:shrink-0 2xl:flex-nowrap">
          <SearchBar
            value={search}
            onChange={onSearchChange}
            placeholder="Global search..."
            className="w-full sm:flex-1 2xl:flex-none 2xl:w-48"
          />

          <div className="flex items-center justify-end gap-2 w-full sm:w-auto shrink-0">
            {/* Columns */}
            <div className="static sm:relative" ref={columnsRef}>
              <button
                type="button"
                onClick={() => setColumnsOpen((o) => !o)}
                className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-3.5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#E8C16D] cursor-pointer"
              >
                <Columns3 className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                <span>Columns</span>
              </button>

              {columnsOpen && (
                <div className="absolute left-3 right-3 top-full sm:left-auto sm:right-0 sm:top-auto top-full mt-1.5 w-auto sm:w-52 p-2 rounded-2xl bg-white dark:bg-[#0F1626] border border-slate-200 dark:border-white/[0.1] shadow-2xl z-50">
                  <div className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Toggle Columns
                  </div>
                  <div className="space-y-0.5 max-h-60 overflow-y-auto custom-scrollbar">
                    {columns.map((col) => (
                      <button
                        key={col.id}
                        type="button"
                        onClick={() => onToggleColumn(col.id)}
                        className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer text-left"
                      >
                        <span>{col.label}</span>
                        <div
                          className={`grid h-4 w-4 place-items-center rounded border ${
                            col.visible
                              ? "bg-[#E8C16D] border-[#E8C16D] text-black"
                              : "border-slate-300 dark:border-white/20"
                          }`}
                        >
                          {col.visible && <Check className="h-3 w-3 stroke-[3]" />}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Table Settings */}
            <div className="static sm:relative" ref={settingsRef}>
              <button
                type="button"
                onClick={() => setSettingsOpen((o) => !o)}
                className="grid h-10 w-10 sm:h-11 sm:w-11 place-items-center rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-slate-600 dark:text-slate-300 hover:border-[#E8C16D] cursor-pointer"
                title="Table Settings"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
              </button>
              {settingsOpen && (
                <div className="absolute left-3 right-3 top-full sm:left-auto sm:right-0 sm:top-auto mt-1.5 w-auto sm:w-48 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] p-1.5 shadow-xl z-40">
                  <button
                    type="button"
                    onClick={() => {
                      onClearFilters();
                      setSettingsOpen(false);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-slate-700 dark:text-slate-200 hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
                  >
                    <PinOff className="w-3.5 h-3.5" />
                    <span>Reset Filters</span>
                  </button>
                  {onToggleAggregations && (
                    <button
                      type="button"
                      onClick={() => {
                        onToggleAggregations();
                        setSettingsOpen(false);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-slate-700 dark:text-slate-200 hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
                    >
                      <Calculator className="w-3.5 w-3.5" />
                      <span>Toggle Sum Row</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Reset */}
            <button
              type="button"
              onClick={onClearFilters}
              className="grid h-10 w-10 sm:h-11 sm:w-11 place-items-center rounded-2xl border border-red-200 dark:border-red-900/40 bg-red-50/70 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-900/40 text-red-600 dark:text-red-400 transition-all shadow-2xs active:scale-[0.98] cursor-pointer"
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
