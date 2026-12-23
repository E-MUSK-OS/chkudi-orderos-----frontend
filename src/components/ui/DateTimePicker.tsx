"use client";

import React, { useMemo, useState } from "react";
import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { CalendarIcon, ChevronLeft, ChevronRight } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

interface DateTimePickerProps {
  value: string; // "YYYY-MM-DDTHH:mm"
  onChange: (next: string) => void;
  placeholder?: string;
  className?: string;
  triggerClassName?: string;
  align?: "start" | "center" | "end";
}

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function parseLocalDateTime(val: string): Date {
  if (val) {
    const dt = new Date(val);
    if (!Number.isNaN(dt.getTime())) return dt;
  }
  return new Date();
}

function toLocalIsoMinute(dt: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(
    dt.getHours()
  )}:${pad(dt.getMinutes())}`;
}

export default function DateTimePicker({
  value,
  onChange,
  placeholder = "Select Date & Time",
  className,
  triggerClassName,
  align = "start",
}: DateTimePickerProps) {
  const [open, setOpen] = useState(false);
  const current = useMemo(() => parseLocalDateTime(value), [value]);
  const [viewMonth, setViewMonth] = useState<Date>(() => startOfMonth(current));
  const [pickerMode, setPickerMode] = useState<"day" | "month" | "year">("day");
  const [yearRangeStart, setYearRangeStart] = useState<number>(() => current.getFullYear() - 10);

  const hours24 = current.getHours();
  const isPm = hours24 >= 12;
  const hour12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const minute = current.getMinutes();

  const updateDatePart = (selected: Date) => {
    const next = new Date(current);
    next.setFullYear(selected.getFullYear(), selected.getMonth(), selected.getDate());
    setViewMonth(startOfMonth(next));
    onChange(toLocalIsoMinute(next));
  };

  const updateTime = (nextHour12: number, nextMinute: number, nextPm: boolean) => {
    const next = new Date(current);
    let h24 = nextHour12 % 12;
    if (nextPm) h24 += 12;
    next.setHours(h24, nextMinute, 0, 0);
    onChange(toLocalIsoMinute(next));
  };

  const calendarDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(viewMonth), { weekStartsOn: 0 });
    const end = endOfWeek(endOfMonth(viewMonth), { weekStartsOn: 0 });
    const days: Date[] = [];
    let cursor = start;
    while (cursor <= end) {
      days.push(cursor);
      cursor = addDays(cursor, 1);
    }
    return days;
  }, [viewMonth]);

  const currentYear = viewMonth.getFullYear();

  const label = value ? format(current, "dd MMM yyyy, hh:mm a") : placeholder;

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (nextOpen) {
          setViewMonth(startOfMonth(current));
          setYearRangeStart(current.getFullYear() - 10);
          setPickerMode("day");
        }
      }}
    >
      <PopoverTrigger
        className={cn(
          "flex h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] px-3 text-xs font-semibold text-[#0A0E1A] dark:text-white transition hover:border-[#E8C16D] focus-within:border-[#E8C16D]",
          className,
          triggerClassName
        )}
      >
        <span className="flex items-center gap-2 truncate">
          <CalendarIcon className="h-3.5 w-3.5 shrink-0 text-[#B88728] dark:text-[#E8C16D]" />
          <span className={cn("truncate", !value && "text-slate-400 font-normal")}>
            {label}
          </span>
        </span>
      </PopoverTrigger>

      <PopoverContent
        align={align}
        side="bottom"
        sideOffset={6}
        className="w-auto max-w-[calc(100vw-1.5rem)] p-3.5 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0B0F19] shadow-2xl z-[120] space-y-3"
      >
        <div className="flex flex-col sm:flex-row gap-3">
          {/* Left: Custom Calendar */}
          <div className="w-full sm:w-[272px] space-y-2.5">
            {/* Month / Year Navigation */}
            <div className="flex items-center justify-between gap-1.5">
              <button
                type="button"
                onClick={() => {
                  if (pickerMode === "year") {
                    setYearRangeStart((y) => y - 12);
                  } else if (pickerMode === "month") {
                    setViewMonth((m) => new Date(m.getFullYear() - 1, m.getMonth(), 1));
                  } else {
                    setViewMonth((m) => subMonths(m, 1));
                  }
                }}
                aria-label="Previous"
                className="h-8 w-8 shrink-0 rounded-xl bg-[#F4C857] text-[#0A0E1A] hover:bg-[#e5b846] flex items-center justify-center cursor-pointer transition"
              >
                <ChevronLeft className="w-4 h-4 stroke-[2.5]" />
              </button>

              {pickerMode === "day" ? (
                <div className="flex flex-1 items-center justify-center gap-1.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => setPickerMode("month")}
                    className="h-8 px-2.5 rounded-xl hover:bg-[#FAF8F3] dark:hover:bg-[#141B29] text-xs font-bold text-[#0A0E1A] dark:text-white transition cursor-pointer"
                  >
                    {MONTHS[viewMonth.getMonth()]}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setYearRangeStart(currentYear - 10);
                      setPickerMode("year");
                    }}
                    className="h-8 px-2.5 rounded-xl hover:bg-[#FAF8F3] dark:hover:bg-[#141B29] text-xs font-bold text-[#0A0E1A] dark:text-white transition cursor-pointer"
                  >
                    {currentYear}
                  </button>
                </div>
              ) : pickerMode === "month" ? (
                <button
                  type="button"
                  onClick={() => {
                    setYearRangeStart(currentYear - 10);
                    setPickerMode("year");
                  }}
                  className="h-8 px-3 rounded-xl hover:bg-[#FAF8F3] dark:hover:bg-[#141B29] text-xs font-bold text-[#0A0E1A] dark:text-white transition cursor-pointer"
                >
                  {currentYear}
                </button>
              ) : (
                <span className="text-xs font-bold text-[#0A0E1A] dark:text-white">
                  {yearRangeStart} - {yearRangeStart + 11}
                </span>
              )}

              <button
                type="button"
                onClick={() => {
                  if (pickerMode === "year") {
                    setYearRangeStart((y) => y + 12);
                  } else if (pickerMode === "month") {
                    setViewMonth((m) => new Date(m.getFullYear() + 1, m.getMonth(), 1));
                  } else {
                    setViewMonth((m) => addMonths(m, 1));
                  }
                }}
                aria-label="Next"
                className="h-8 w-8 shrink-0 rounded-xl bg-[#F4C857] text-[#0A0E1A] hover:bg-[#e5b846] flex items-center justify-center cursor-pointer transition"
              >
                <ChevronRight className="w-4 h-4 stroke-[2.5]" />
              </button>
            </div>

            {pickerMode === "day" ? (
              <>
                {/* Weekday Header */}
                <div className="grid grid-cols-7 text-center text-[11px] font-semibold text-slate-400 pt-0.5">
                  {WEEKDAYS.map((d) => (
                    <span key={d} className="py-1">
                      {d}
                    </span>
                  ))}
                </div>

                {/* Calendar Days Grid */}
                <div className="grid grid-cols-7 gap-y-1 text-center">
                  {calendarDays.map((day) => {
                    const selected = isSameDay(day, current);
                    const inMonth = isSameMonth(day, viewMonth);
                    return (
                      <button
                        key={day.toISOString()}
                        type="button"
                        onClick={() => updateDatePart(day)}
                        className={cn(
                          "mx-auto h-8 w-8 rounded-xl text-xs font-semibold transition flex items-center justify-center cursor-pointer",
                          selected
                            ? "bg-[#F4C857] text-[#0A0E1A] font-bold shadow-xs"
                            : inMonth
                              ? "text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06]"
                              : "text-slate-400/50 dark:text-slate-600 hover:bg-slate-100/50 dark:hover:bg-white/[0.03]"
                        )}
                      >
                        {day.getDate()}
                      </button>
                    );
                  })}
                </div>
              </>
            ) : pickerMode === "month" ? (
              <div className="grid grid-cols-2 gap-1.5 py-1">
                {MONTHS.map((m, idx) => {
                  const active = idx === viewMonth.getMonth();
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setViewMonth(new Date(currentYear, idx, 1));
                        setPickerMode("day");
                      }}
                      className={cn(
                        "h-8 rounded-full text-xs font-semibold transition cursor-pointer",
                        active
                          ? "bg-[#3B311E] text-[#F4C857] font-bold"
                          : "text-[#0A0E1A] dark:text-slate-200 hover:bg-[#FAF8F3] dark:hover:bg-white/[0.06]"
                      )}
                    >
                      {m}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-1.5 py-1">
                {Array.from({ length: 12 }, (_, i) => yearRangeStart + i).map((y) => {
                  const active = y === currentYear;
                  return (
                    <button
                      key={y}
                      type="button"
                      onClick={() => {
                        setViewMonth(new Date(y, viewMonth.getMonth(), 1));
                        setPickerMode("month");
                      }}
                      className={cn(
                        "h-8 rounded-full text-xs font-semibold transition cursor-pointer",
                        active
                          ? "bg-[#3B311E] text-[#F4C857] font-bold"
                          : "text-[#0A0E1A] dark:text-slate-200 hover:bg-[#FAF8F3] dark:hover:bg-white/[0.06]"
                      )}
                    >
                      {y}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Scrollable Time Columns */}
          <div className="w-full sm:w-[162px] rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3] dark:bg-[#0D1320] p-2.5 flex flex-col">
            <div className="text-center text-xs font-bold text-[#0A0E1A] dark:text-white pb-2">
              Time
            </div>

            <div className="grid grid-cols-3 gap-1.5 flex-1">
              {/* Hours (01 - 12) */}
              <div className="max-h-[220px] overflow-y-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden space-y-1">
                {Array.from({ length: 12 }, (_, i) => i + 1).map((h) => {
                  const active = h === hour12;
                  return (
                    <button
                      key={h}
                      type="button"
                      onClick={() => updateTime(h, minute, isPm)}
                      className={cn(
                        "w-full h-8 rounded-xl text-xs font-bold transition flex items-center justify-center cursor-pointer",
                        active
                          ? "bg-[#F4C857] text-[#0A0E1A]"
                          : "text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/[0.06]"
                      )}
                    >
                      {String(h).padStart(2, "0")}
                    </button>
                  );
                })}
              </div>

              {/* Minutes (00 - 59) */}
              <div className="max-h-[220px] overflow-y-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden space-y-1">
                {Array.from({ length: 60 }, (_, i) => i).map((m) => {
                  const active = m === minute;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => updateTime(hour12, m, isPm)}
                      className={cn(
                        "w-full h-8 rounded-xl text-xs font-bold transition flex items-center justify-center cursor-pointer",
                        active
                          ? "bg-[#F4C857] text-[#0A0E1A]"
                          : "text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/[0.06]"
                      )}
                    >
                      {String(m).padStart(2, "0")}
                    </button>
                  );
                })}
              </div>

              {/* AM / PM */}
              <div className="space-y-1">
                {(["AM", "PM"] as const).map((period) => {
                  const active = (period === "PM") === isPm;
                  return (
                    <button
                      key={period}
                      type="button"
                      onClick={() => updateTime(hour12, minute, period === "PM")}
                      className={cn(
                        "w-full h-8 rounded-xl text-xs font-bold transition flex items-center justify-center cursor-pointer",
                        active
                          ? "bg-[#F4C857] text-[#0A0E1A]"
                          : "text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/[0.06]"
                      )}
                    >
                      {period}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Footer: Now + Done */}
        <div className="flex items-center justify-between pt-0.5">
          <button
            type="button"
            onClick={() => {
              const now = new Date();
              setViewMonth(startOfMonth(now));
              onChange(toLocalIsoMinute(now));
            }}
            className="px-2 py-1 text-xs font-bold text-[#0A0E1A] dark:text-white hover:text-[#B88728] dark:hover:text-[#F4C857] cursor-pointer"
          >
            Now
          </button>

          <button
            type="button"
            onClick={() => setOpen(false)}
            className="h-9 px-5 rounded-xl bg-[#F4C857] hover:bg-[#e5b846] text-xs font-bold text-[#0A0E1A] shadow-xs cursor-pointer"
          >
            Done
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
