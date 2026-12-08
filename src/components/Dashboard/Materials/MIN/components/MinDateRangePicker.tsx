"use client";

import React, { useEffect, useState } from "react";
import { DateRange } from "react-day-picker";
import {
  endOfMonth,
  endOfWeek,
  endOfYear,
  format,
  startOfMonth,
  startOfWeek,
  startOfYear,
  subDays,
  subMonths,
  subWeeks,
  subYears,
} from "date-fns";
import { CalendarIcon, X } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

interface MinDateRangePickerProps {
  startDate: string;
  endDate: string;
  onChange: (start: string, end: string) => void;
}

function parseDateStr(str?: string): Date | undefined {
  if (!str) return undefined;
  const parts = str.split("-").map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return undefined;
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

const PRESETS = [
  {
    label: "Today",
    getRange: () => {
      const t = new Date();
      return { from: t, to: t };
    },
  },
  {
    label: "Yesterday",
    getRange: () => {
      const y = subDays(new Date(), 1);
      return { from: y, to: y };
    },
  },
  {
    label: "This Week",
    getRange: () => {
      const now = new Date();
      return {
        from: startOfWeek(now, { weekStartsOn: 0 }),
        to: endOfWeek(now, { weekStartsOn: 0 }),
      };
    },
  },
  {
    label: "Last Week",
    getRange: () => {
      const last = subWeeks(new Date(), 1);
      return {
        from: startOfWeek(last, { weekStartsOn: 0 }),
        to: endOfWeek(last, { weekStartsOn: 0 }),
      };
    },
  },
  {
    label: "This Month",
    getRange: () => {
      const now = new Date();
      return { from: startOfMonth(now), to: endOfMonth(now) };
    },
  },
  {
    label: "Last Month",
    getRange: () => {
      const last = subMonths(new Date(), 1);
      return { from: startOfMonth(last), to: endOfMonth(last) };
    },
  },
  {
    label: "Last 6 Months",
    getRange: () => {
      const now = new Date();
      return { from: startOfMonth(subMonths(now, 5)), to: endOfMonth(now) };
    },
  },
  {
    label: "This Year",
    getRange: () => {
      const now = new Date();
      return { from: startOfYear(now), to: endOfYear(now) };
    },
  },
  {
    label: "Last Year",
    getRange: () => {
      const last = subYears(new Date(), 1);
      return { from: startOfYear(last), to: endOfYear(last) };
    },
  },
];

export default function MinDateRangePicker({
  startDate,
  endDate,
  onChange,
}: MinDateRangePickerProps) {
  const [open, setOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [draftRange, setDraftRange] = useState<DateRange | undefined>(() => ({
    from: parseDateStr(startDate),
    to: parseDateStr(endDate),
  }));
  const [activePreset, setActivePreset] = useState<string | null>(null);

  useEffect(() => {
    const check = () => setIsMobile(typeof window !== "undefined" && window.innerWidth < 768);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  useEffect(() => {
    setDraftRange({
      from: parseDateStr(startDate),
      to: parseDateStr(endDate),
    });
    if (!startDate && !endDate) setActivePreset(null);
  }, [startDate, endDate]);

  const fromDate = parseDateStr(startDate);
  const toDate = parseDateStr(endDate);
  const hasValue = Boolean(fromDate || toDate);

  const label =
    fromDate && toDate
      ? `${format(fromDate, "dd-MM-yyyy")} - ${format(toDate, "dd-MM-yyyy")}`
      : fromDate
        ? format(fromDate, "dd-MM-yyyy")
        : "Date";

  const handleApply = () => {
    const s = draftRange?.from ? format(draftRange.from, "yyyy-MM-dd") : "";
    const e = draftRange?.to
      ? format(draftRange.to, "yyyy-MM-dd")
      : draftRange?.from
        ? format(draftRange.from, "yyyy-MM-dd")
        : "";
    onChange(s, e);
    setOpen(false);
  };

  const handleClear = () => {
    setDraftRange(undefined);
    setActivePreset(null);
    onChange("", "");
    setOpen(false);
  };

  const pickerBody = (
    <>
      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar flex flex-col md:flex-row">
        {/* Calendar Area */}
        <div className="p-1.5 sm:p-2.5 flex justify-center">
          <Calendar
            mode="range"
            numberOfMonths={isMobile ? 1 : 2}
            selected={draftRange}
            onSelect={(r) => {
              setDraftRange(r);
              setActivePreset(null);
            }}
            className="p-0 [--cell-size:1.7rem]"
            classNames={{
              months: "flex gap-3 flex-col md:flex-row relative",
              month: "flex flex-col w-full gap-2",
              week: "flex w-full mt-1",
            }}
          />
        </div>

        {/* Right Presets Panel */}
        <div className="border-t md:border-t-0 md:border-l border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/60 dark:bg-[#080B11]/70 p-2 grid grid-cols-3 md:flex md:flex-col gap-1 md:min-w-[124px]">
          {PRESETS.map((preset) => {
            const isSelected = activePreset === preset.label;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  const r = preset.getRange();
                  setDraftRange(r);
                  setActivePreset(preset.label);
                }}
                className={`px-2 py-1 rounded-xl text-[10px] sm:text-[11px] font-bold text-center border transition-all cursor-pointer whitespace-nowrap ${
                  isSelected
                    ? "bg-[#E8C16D] border-[#E8C16D] text-[#0A0E1A] shadow-xs"
                    : "bg-white dark:bg-[#0F1626] border-[#E7E0D2] dark:border-white/[0.1] text-[#0A0E1A] dark:text-slate-200 hover:border-[#E8C16D] hover:bg-[#FEFAEE] dark:hover:bg-[#131B2E]"
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Footer: Clear / Cancel / Apply */}
      <div className="shrink-0 flex items-center justify-between gap-2 px-3 py-2 border-t border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11]">
        <button
          type="button"
          onClick={handleClear}
          className="text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-[#0A0E1A] dark:hover:text-white cursor-pointer"
        >
          Clear
        </button>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="h-8 px-3.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#0F1626] text-xs font-bold text-[#0A0E1A] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.06] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!draftRange?.from}
            onClick={handleApply}
            className="h-8 px-4 rounded-xl bg-[#E8C16D] hover:bg-[#d8b05c] text-xs font-bold text-[#0A0E1A] shadow-xs disabled:opacity-40 cursor-pointer"
          >
            Apply
          </button>
        </div>
      </div>
    </>
  );

  if (isMobile) {
    return (
      <>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="w-full inline-flex h-10 sm:h-11 items-center justify-between gap-2 px-3.5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-xs sm:text-sm font-semibold text-[#0A0E1A] dark:text-slate-100 hover:border-[#E8C16D] transition-all cursor-pointer shadow-2xs"
        >
          <span className="inline-flex items-center gap-2 truncate">
            <CalendarIcon className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D] shrink-0" />
            <span className={hasValue ? "" : "text-slate-400 dark:text-slate-500"}>
              {label}
            </span>
          </span>
          {hasValue && (
            <span
              role="button"
              tabIndex={0}
              onClick={(e) => {
                e.stopPropagation();
                handleClear();
              }}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </span>
          )}
        </button>

        {open && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-3"
            onClick={() => setOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[360px] max-h-[85dvh] flex flex-col rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] shadow-2xl overflow-hidden"
            >
              {pickerBody}
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        type="button"
        className="w-full sm:w-auto inline-flex h-10 sm:h-11 items-center justify-between gap-2 px-3.5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-xs sm:text-sm font-semibold text-[#0A0E1A] dark:text-slate-100 hover:border-[#E8C16D] transition-all cursor-pointer shadow-2xs min-w-[110px]"
      >
        <span className="inline-flex items-center gap-2 truncate">
          <CalendarIcon className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D] shrink-0" />
          <span className={hasValue ? "" : "text-slate-400 dark:text-slate-500"}>
            {label}
          </span>
        </span>
        {hasValue && (
          <span
            role="button"
            tabIndex={0}
            onClick={(e) => {
              e.stopPropagation();
              handleClear();
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.stopPropagation();
                handleClear();
              }
            }}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </span>
        )}
      </PopoverTrigger>

      <PopoverContent
        align="start"
        className="w-auto max-w-[calc(100vw-24px)] flex flex-col p-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] shadow-2xl overflow-hidden"
      >
        {pickerBody}
      </PopoverContent>
    </Popover>
  );
}
