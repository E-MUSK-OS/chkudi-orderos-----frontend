"use client";

import { useEffect, useState } from "react";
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
import { CalendarIcon, Check, Trash2, X } from "lucide-react";

import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

interface ForecastDateRangePickerProps {
  from?: Date;
  to?: Date;
  onChange: (range: { from?: Date; to?: Date }) => void;
  placeholder?: string;
  className?: string;
  triggerClassName?: string;
}

type PresetItem = {
  label: string;
  getRange: () => { from: Date; to: Date };
};

const PRESETS: PresetItem[] = [
  {
    label: "Today",
    getRange: () => {
      const now = new Date();
      return { from: now, to: now };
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
      const prev = subWeeks(new Date(), 1);
      return {
        from: startOfWeek(prev, { weekStartsOn: 0 }),
        to: endOfWeek(prev, { weekStartsOn: 0 }),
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
      const prev = subMonths(new Date(), 1);
      return { from: startOfMonth(prev), to: endOfMonth(prev) };
    },
  },
  {
    label: "Last 6 month",
    getRange: () => {
      const now = new Date();
      return { from: subMonths(now, 6), to: now };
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
      const prev = subYears(new Date(), 1);
      return { from: startOfYear(prev), to: endOfYear(prev) };
    },
  },
];

export default function ForecastDateRangePicker({
  from,
  to,
  onChange,
  placeholder = "Select Date Range",
  className,
  triggerClassName,
}: ForecastDateRangePickerProps) {
  const [open, setOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [draftRange, setDraftRange] = useState<DateRange | undefined>({ from, to });
  const [pendingStart, setPendingStart] = useState<Date | null>(null);
  const [activePreset, setActivePreset] = useState<string | null>(null);

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(typeof window !== "undefined" && window.innerWidth < 768);
    };
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  useEffect(() => {
    setDraftRange({ from, to });
    setPendingStart(null);
  }, [from, to]);

  const label =
    from && to
      ? `${format(from, "MMM dd, yyyy")} - ${format(to, "MMM dd, yyyy")}`
      : from
        ? format(from, "MMM dd, yyyy")
        : placeholder;

  const isSelected = Boolean(from || to);

  const handleTriggerClear = (e: React.MouseEvent | React.KeyboardEvent) => {
    e.stopPropagation();
    e.preventDefault();
    setPendingStart(null);
    setActivePreset(null);
    setDraftRange({ from: undefined, to: undefined });
    onChange({ from: undefined, to: undefined });
  };

  const handleCalendarSelect = (
    _newRange: DateRange | undefined,
    triggerDate?: Date
  ) => {
    const clickedDate = triggerDate || _newRange?.from || _newRange?.to;
    if (!clickedDate) return;
    setActivePreset(null);

    if (!pendingStart) {
      setPendingStart(clickedDate);
      setDraftRange({ from: clickedDate, to: undefined });
    } else {
      const fromDate = clickedDate < pendingStart ? clickedDate : pendingStart;
      const toDate = clickedDate < pendingStart ? pendingStart : clickedDate;
      setDraftRange({ from: fromDate, to: toDate });
      setPendingStart(null);
    }
  };

  const handlePresetClick = (preset: PresetItem) => {
    const r = preset.getRange();
    setDraftRange({ from: r.from, to: r.to });
    setPendingStart(null);
    setActivePreset(preset.label);
  };

  const handleDiscard = () => {
    setDraftRange({ from, to });
    setPendingStart(null);
    setActivePreset(null);
    setOpen(false);
  };

  const handleClearDraft = () => {
    setDraftRange({ from: undefined, to: undefined });
    setPendingStart(null);
    setActivePreset(null);
  };

  const handleApply = () => {
    const resolvedFrom = draftRange?.from;
    const resolvedTo = draftRange?.to ?? draftRange?.from;
    onChange({ from: resolvedFrom, to: resolvedTo });
    setPendingStart(null);
    setOpen(false);
  };

  const handleOpenChange = (isOpen: boolean) => {
    setOpen(isOpen);
    if (isOpen) {
      setDraftRange({ from, to });
      setPendingStart(null);
    } else {
      setPendingStart(null);
      setDraftRange({ from, to });
    }
  };

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger
        className={cn(
          "flex h-10 w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] px-3 py-2 text-xs font-semibold text-[#0A0E1A] dark:text-white shadow-xs transition-all hover:border-[#E8C16D] focus-within:border-[#E8C16D] focus-within:ring-2 focus-within:ring-[#E8C16D]/30",
          className,
          triggerClassName
        )}
      >
        <div className="flex items-center gap-2 truncate">
          <div className="grid h-6 w-6 place-items-center rounded-md bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] shrink-0 border border-[#E8C16D]/30">
            <CalendarIcon className="h-3.5 w-3.5" />
          </div>
          <span
            className={cn(
              "truncate",
              isSelected
                ? "text-[#0A0E1A] dark:text-white font-semibold"
                : "text-slate-400 dark:text-slate-500 font-normal"
            )}
          >
            {label}
          </span>
        </div>

        {isSelected && (
          <span
            role="button"
            tabIndex={0}
            onClick={handleTriggerClear}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                handleTriggerClear(e);
              }
            }}
            className="grid h-5 w-5 place-items-center rounded-full text-slate-400 hover:text-red-500 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
            title="Clear date range"
          >
            <X className="h-3.5 w-3.5" />
          </span>
        )}
      </PopoverTrigger>

      <PopoverContent
        align={isMobile ? "center" : "start"}
        sideOffset={6}
        className="w-[var(--anchor-width)] min-w-[260px] max-w-[calc(100vw-24px)] md:w-auto md:min-w-0 md:max-w-none max-h-[min(var(--available-height,calc(100dvh-160px)),560px)] md:max-h-none overflow-y-auto overflow-x-hidden border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] p-2.5 sm:p-4 shadow-2xl rounded-2xl sm:rounded-3xl custom-scrollbar"
      >
        <div className="flex flex-col md:flex-row gap-3 sm:gap-4">
          {/* Left: Two-month Calendar (1-month on mobile/tablet) */}
          <div className="flex justify-center overflow-x-auto custom-scrollbar">
            <Calendar
              mode="range"
              defaultMonth={draftRange?.from || from || new Date()}
              selected={draftRange}
              onSelect={handleCalendarSelect}
              numberOfMonths={isMobile ? 1 : 2}
              className="bg-transparent"
              classNames={{
                day_button:
                  "size-8 text-xs font-medium rounded-lg text-[#0A0E1A] dark:text-slate-200 hover:bg-[#FEFAEE] hover:text-[#6A4D1D] dark:hover:bg-white/10 dark:hover:text-white transition-all cursor-pointer",
                today:
                  "bg-[#FEFAEE] dark:bg-[#131B2E] text-[#B88728] dark:text-[#F5C451] font-bold rounded-lg ring-1 ring-[#E8C16D]/50",
                selected:
                  "bg-[#E8C16D] dark:bg-[#F5C451] text-[#0A0E1A] font-bold hover:bg-[#d8b05c] dark:hover:bg-[#e5b540] rounded-lg",
                range_start:
                  "bg-[#E8C16D] dark:bg-[#F5C451] text-[#0A0E1A] font-bold rounded-l-lg",
                range_end:
                  "bg-[#E8C16D] dark:bg-[#F5C451] text-[#0A0E1A] font-bold rounded-r-lg",
                range_middle:
                  "bg-[#FEFAEE] dark:bg-[#F5C451]/15 text-[#6A4D1D] dark:text-[#FCD34D] rounded-none",
              }}
            />
          </div>

          {/* Right: Preset Buttons */}
          <div className="grid grid-cols-3 md:grid-cols-1 gap-1.5 md:w-36 md:border-l border-t md:border-t-0 border-[#F0EAE0] dark:border-white/[0.08] pt-2.5 md:pt-0 md:pl-3">
            {PRESETS.map((preset) => {
              const isActive = activePreset === preset.label;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => handlePresetClick(preset)}
                  className={cn(
                    "px-1.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold border transition-colors cursor-pointer text-center truncate",
                    isActive
                      ? "bg-[#E8C16D] text-[#0A0E1A] border-[#E8C16D] dark:bg-[#F5C451] dark:text-[#080B11] dark:border-[#F5C451]"
                      : "bg-[#FEFAEE]/70 dark:bg-[#131B2E] text-[#6A4D1D] dark:text-slate-200 border-[#E7E0D2] dark:border-white/[0.08] hover:bg-[#FEFAEE] dark:hover:bg-[#F5C451]/15 dark:hover:text-[#F5C451]"
                  )}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Bottom Action Bar */}
        <div className="mt-3 pt-3 border-t border-[#F0EAE0] dark:border-white/[0.08] flex flex-wrap items-center justify-between md:justify-end gap-2">
          <button
            type="button"
            onClick={handleDiscard}
            className="flex-1 md:flex-none px-3 sm:px-3.5 h-10 sm:h-11 rounded-2xl border border-[#E2E5EA] dark:border-white/[0.1] bg-white dark:bg-white/[0.04] text-xs font-bold text-[#0A0E1A] dark:text-slate-200 hover:bg-[#F8F8F8] dark:hover:bg-white/[0.08] transition-colors cursor-pointer"
          >
            Discard
          </button>

          <button
            type="button"
            onClick={handleClearDraft}
            className="flex-1 md:flex-none inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 h-10 sm:h-11 rounded-2xl border border-[#E2E5EA] dark:border-white/[0.1] bg-white dark:bg-white/[0.04] text-xs font-bold text-[#0A0E1A] dark:text-slate-200 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 dark:hover:bg-rose-500/10 dark:hover:text-rose-400 dark:hover:border-rose-500/20 transition-colors cursor-pointer"
          >
            <span>Clear</span>
            <Trash2 size={13} />
          </button>

          <button
            type="button"
            onClick={handleApply}
            disabled={!draftRange?.from}
            className="flex-1 md:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 sm:px-4 h-10 sm:h-11 rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] dark:bg-[#F5C451] dark:hover:bg-[#e5b540] text-[#0A0E1A] text-xs font-bold shadow-xs transition-colors cursor-pointer disabled:opacity-50"
          >
            <span>Apply</span>
            <Check size={14} />
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
