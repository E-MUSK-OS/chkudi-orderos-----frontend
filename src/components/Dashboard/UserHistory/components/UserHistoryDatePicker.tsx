"use client";

import React, { useEffect, useState } from "react";
import { DateRange } from "react-day-picker";
import {
  endOfDay,
  format,
  startOfDay,
  subDays,
} from "date-fns";
import { CalendarIcon, X } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { DateFilterValue } from "../types/userHistory.types";

interface UserHistoryDatePickerProps {
  value: DateFilterValue;
  onChange: (next: DateFilterValue) => void;
}

function parseDateStr(str?: string): Date | undefined {
  if (!str) return undefined;
  const parts = str.split("-").map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return undefined;
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

export function getTodayStr(): string {
  return format(new Date(), "yyyy-MM-dd");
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
    label: "Last 3 Days",
    getRange: () => {
      const now = new Date();
      return { from: subDays(now, 2), to: now };
    },
  },
  {
    label: "Last 7 Days",
    getRange: () => {
      const now = new Date();
      return { from: subDays(now, 6), to: now };
    },
  },
];

export default function UserHistoryDatePicker({
  value,
  onChange,
}: UserHistoryDatePickerProps) {
  const [open, setOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [draftMode, setDraftMode] = useState<"range" | "multiple">(value.mode);
  const [draftRange, setDraftRange] = useState<DateRange | undefined>(() => ({
    from: parseDateStr(value.startDate),
    to: parseDateStr(value.endDate),
  }));
  const [draftDates, setDraftDates] = useState<Date[]>(() =>
    (value.dates || []).map(parseDateStr).filter((d): d is Date => Boolean(d))
  );
  const [activePreset, setActivePreset] = useState<string | null>("Today");

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    setDraftMode(value.mode);
    setDraftRange({
      from: parseDateStr(value.startDate),
      to: parseDateStr(value.endDate),
    });
    setDraftDates(
      (value.dates || []).map(parseDateStr).filter((d): d is Date => Boolean(d))
    );
  }, [value]);

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (nextOpen) {
      setDraftMode(value.mode);
      setDraftRange({
        from: parseDateStr(value.startDate),
        to: parseDateStr(value.endDate),
      });
      setDraftDates(
        (value.dates || []).map(parseDateStr).filter((d): d is Date => Boolean(d))
      );
    }
  };

  const handlePresetClick = (preset: (typeof PRESETS)[number]) => {
    const range = preset.getRange();
    setDraftMode("range");
    setDraftRange(range);
    setActivePreset(preset.label);
  };

  const handleApply = () => {
    if (draftMode === "multiple") {
      const sorted = [...draftDates].sort((a, b) => a.getTime() - b.getTime());
      if (sorted.length === 0) {
        const today = getTodayStr();
        onChange({ mode: "range", startDate: today, endDate: today, dates: [] });
      } else {
        onChange({
          mode: "multiple",
          startDate: "",
          endDate: "",
          dates: sorted.map((d) => format(d, "yyyy-MM-dd")),
        });
      }
    } else {
      const s = draftRange?.from ? format(draftRange.from, "yyyy-MM-dd") : getTodayStr();
      const e = draftRange?.to ? format(draftRange.to, "yyyy-MM-dd") : s;
      onChange({ mode: "range", startDate: s, endDate: e, dates: [] });
    }
    setOpen(false);
  };

  const handleResetToday = () => {
    const today = getTodayStr();
    const tDate = parseDateStr(today);
    setDraftMode("range");
    setDraftRange({ from: tDate, to: tDate });
    setDraftDates([]);
    setActivePreset("Today");
    onChange({ mode: "range", startDate: today, endDate: today, dates: [] });
    setOpen(false);
  };

  const minSelectableDate = startOfDay(subDays(new Date(), 6));
  const maxSelectableDate = endOfDay(new Date());
  const isDateDisabled = (date: Date) =>
    date < minSelectableDate || date > maxSelectableDate;

  const todayStr = getTodayStr();
  const isTodayOnly =
    value.mode === "range" && value.startDate === todayStr && value.endDate === todayStr;

  let displayText = "Today";
  if (value.mode === "multiple" && value.dates.length > 0) {
    if (value.dates.length === 1) {
      const d = parseDateStr(value.dates[0]);
      displayText = d ? format(d, "dd MMM yyyy") : value.dates[0];
    } else {
      displayText = `${value.dates.length} Dates Selected`;
    }
  } else if (!isTodayOnly && value.startDate) {
    const s = parseDateStr(value.startDate);
    const e = parseDateStr(value.endDate || value.startDate);
    if (s && e) {
      displayText =
        value.startDate === value.endDate
          ? format(s, "dd MMM yyyy")
          : `${format(s, "dd MMM yyyy")} - ${format(e, "dd MMM yyyy")}`;
    }
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger
        nativeButton={false}
        render={
          <div
            role="button"
            tabIndex={0}
            className="h-10 sm:h-11 w-full sm:w-auto px-3 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] hover:bg-[#FFF9EC] dark:hover:bg-[#131B2E] text-xs font-semibold text-[#0A0E1A] dark:text-slate-200 flex items-center justify-between sm:justify-start gap-2 transition-colors cursor-pointer whitespace-nowrap shadow-2xs"
          />
        }
      >
        <span className="flex items-center gap-2 min-w-0">
          <CalendarIcon className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D] shrink-0" />
          <span className="truncate">{displayText}</span>
        </span>
        {!isTodayOnly && (
          <span
            role="button"
            tabIndex={0}
            title="Reset to Today"
            onClick={(e) => {
              e.stopPropagation();
              handleResetToday();
            }}
            className="ml-0.5 rounded-full p-0.5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-400 hover:text-slate-700 dark:hover:text-white"
          >
            <X className="w-3 h-3" />
          </span>
        )}
      </PopoverTrigger>

      <PopoverContent
        align={isMobile ? "center" : "end"}
        className="w-auto max-w-[calc(100vw-24px)] p-0 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] shadow-2xl overflow-hidden"
      >
        {/* Mode Switcher Bar */}
        <div className="px-4 py-2.5 border-b border-[#E7E0D2]/70 dark:border-white/[0.08] bg-[#FEFAEE]/70 dark:bg-[#080B11] flex items-center justify-between gap-3">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#B88728] dark:text-[#E8C16D]">
            Filter Mode
          </span>
          <div className="inline-flex p-0.5 rounded-lg bg-[#F3EFE6] dark:bg-white/[0.06] border border-[#E7E0D2] dark:border-white/[0.08]">
            <button
              type="button"
              onClick={() => {
                setDraftMode("range");
                setActivePreset(null);
              }}
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                draftMode === "range"
                  ? "bg-[#E8C16D] text-[#0A0E1A] shadow-2xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-[#0A0E1A] dark:hover:text-white"
              }`}
            >
              Date Range
            </button>
            <button
              type="button"
              onClick={() => {
                setDraftMode("multiple");
                setActivePreset(null);
              }}
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                draftMode === "multiple"
                  ? "bg-[#E8C16D] text-[#0A0E1A] shadow-2xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-[#0A0E1A] dark:hover:text-white"
              }`}
            >
              Multiple Dates
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row">
          {/* Left Presets */}
          <div className="w-full sm:w-36 border-b sm:border-b-0 sm:border-r border-[#E7E0D2]/70 dark:border-white/[0.08] p-2.5 flex flex-row sm:flex-col gap-1 overflow-x-auto sm:overflow-visible">
            {PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => handlePresetClick(preset)}
                className={`text-left px-2.5 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  activePreset === preset.label && draftMode === "range"
                    ? "bg-[#E8C16D]/25 text-[#6A4D1D] dark:text-[#E8C16D]"
                    : "text-slate-600 dark:text-slate-300 hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05]"
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          {/* Calendar (Restricted to Last 7 Days) */}
          <div className="p-3">
            {draftMode === "range" ? (
              <Calendar
                mode="range"
                selected={draftRange}
                onSelect={(range) => {
                  setDraftRange(range);
                  setActivePreset(null);
                }}
                disabled={isDateDisabled}
                startMonth={minSelectableDate}
                endMonth={maxSelectableDate}
                numberOfMonths={1}
              />
            ) : (
              <Calendar
                mode="multiple"
                selected={draftDates}
                onSelect={(dates) => {
                  setDraftDates(dates || []);
                  setActivePreset(null);
                }}
                disabled={isDateDisabled}
                startMonth={minSelectableDate}
                endMonth={maxSelectableDate}
                numberOfMonths={1}
              />
            )}

            <div className="mt-3 pt-2.5 border-t border-[#E7E0D2]/70 dark:border-white/[0.08] flex items-center justify-between gap-2">
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {draftMode === "multiple"
                  ? `${draftDates.length} date(s) selected`
                  : draftRange?.from
                    ? `${format(draftRange.from, "dd MMM")}${
                        draftRange.to ? ` → ${format(draftRange.to, "dd MMM")}` : ""
                      }`
                    : "Select date"}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleResetToday}
                  className="h-8 px-3 rounded-lg text-xs font-semibold border border-[#E7E0D2] dark:border-white/[0.1] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/[0.05] cursor-pointer"
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={handleApply}
                  className="h-8 px-3.5 rounded-lg text-xs font-bold bg-[#E8C16D] hover:bg-[#d8b05c] text-[#0A0E1A] shadow-2xs cursor-pointer"
                >
                  Apply
                </button>
              </div>
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
