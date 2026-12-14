"use client";

import * as React from "react";
import {
  DayPicker,
  getDefaultClassNames,
  useDayPicker,
  type DayButton,
  type Locale,
  type MonthCaptionProps,
} from "react-day-picker";

import { cn } from "@/lib/utils";
import Button from "@/components/ui/Button";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronDownIcon,
} from "lucide-react";

function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  captionLayout = "label",
  buttonVariant = "ghost",
  locale,
  formatters,
  components,
  fixedSize = true,
  ...props
}: React.ComponentProps<typeof DayPicker> & {
  buttonVariant?: React.ComponentProps<typeof Button>["variant"];
  fixedSize?: boolean;
}) {
  const defaultClassNames = getDefaultClassNames();
  const [captionView, setCaptionView] = React.useState<"days" | "months" | "years">("days");
  const [yearPage, setYearPage] = React.useState(() => Math.floor(new Date().getFullYear() / 12) * 12);

  const ThemedMonthCaption = ({ calendarMonth, displayIndex, ...captionProps }: MonthCaptionProps) => {
    const { goToMonth } = useDayPicker();
    const currentDate = calendarMonth.date;
    const yearStart = Math.max(props.startMonth?.getFullYear() ?? yearPage, yearPage);
    const yearEnd = Math.min(props.endMonth?.getFullYear() ?? yearPage + 11, yearPage + 11);
    const years = Array.from({ length: Math.max(0, yearEnd - yearStart + 1) }, (_, index) => yearStart + index);
    const changeDate = (year: number, month: number) => {
      goToMonth(new Date(year, month, 1));
      setCaptionView("days");
    };

    if (captionView !== "days") {
      if (displayIndex > 0) return <div className="h-8 invisible" aria-hidden="true" />;
      return (
        <>
          <div className="h-8 invisible" aria-hidden="true" />
          <div className="absolute inset-0 z-20 flex h-full w-full flex-col pb-1">
            <div className="mb-2 flex h-8 shrink-0 items-center justify-between gap-1">
            <button
              type="button"
              aria-label={captionView === "months" ? "Previous year" : "Previous years"}
              onClick={() => {
                if (captionView === "months") {
                  goToMonth(new Date(currentDate.getFullYear() - 1, currentDate.getMonth(), 1));
                } else {
                  setYearPage((page) => page - 12);
                }
              }}
              className="flex h-8 w-8 items-center justify-center border border-[#E7E0D2] bg-[#E8C16D] text-black hover:bg-[#ddb75d] rounded-md transition cursor-pointer dark:border-white/[0.08] dark:bg-[#F5C451] dark:text-black dark:hover:bg-[#e6b540]"
            >
              <ChevronLeftIcon className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (captionView === "months") {
                  setYearPage(Math.floor(currentDate.getFullYear() / 12) * 12);
                  setCaptionView("years");
                } else {
                  setCaptionView("days");
                }
              }}
              className="rounded-lg px-2 py-1 text-sm font-bold text-[#0A0E1A] hover:bg-[#E8C16D]/20 dark:text-white dark:hover:bg-[#F5C451]/20 cursor-pointer transition-colors"
            >
              {captionView === "months" ? currentDate.getFullYear() : `${yearPage} - ${yearPage + 11}`}
            </button>
            <button
              type="button"
              aria-label={captionView === "months" ? "Next year" : "Next years"}
              onClick={() => {
                if (captionView === "months") {
                  goToMonth(new Date(currentDate.getFullYear() + 1, currentDate.getMonth(), 1));
                } else {
                  setYearPage((page) => page + 12);
                }
              }}
              className="flex h-8 w-8 items-center justify-center border border-[#E7E0D2] bg-[#E8C16D] text-black hover:bg-[#ddb75d] rounded-md transition cursor-pointer dark:border-white/[0.08] dark:bg-[#F5C451] dark:text-black dark:hover:bg-[#e6b540]"
            >
              <ChevronRightIcon className="size-4" />
            </button>
          </div>
          {captionView === "months" ? (
            <div className="grid min-h-0 flex-1 w-full grid-cols-2 grid-rows-6 gap-1 px-1">
              {Array.from({ length: 12 }, (_, month) => (
                <button key={month} type="button" onClick={() => changeDate(currentDate.getFullYear(), month)} className={cn("flex h-full w-full items-center justify-center rounded-xl px-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8C16D]", month === currentDate.getMonth() ? "bg-[#E8C16D]/25 text-[#6A4D1D] dark:bg-[#F5C451]/20 dark:text-[#F5C451]" : "text-slate-700 hover:bg-[#E8C16D]/25 dark:text-slate-200 dark:hover:bg-[#F5C451]/20")}>
                  {new Date(2020, month, 1).toLocaleString(locale?.code, { month: "long" })}
                </button>
              ))}
            </div>
          ) : (
            <div className="grid min-h-0 flex-1 w-full grid-cols-2 grid-rows-6 gap-1 px-1">
              {years.map((year) => (
                <button key={year} type="button" onClick={() => changeDate(year, currentDate.getMonth())} className={cn("flex h-full w-full items-center justify-center rounded-xl px-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8C16D]", year === currentDate.getFullYear() ? "bg-[#E8C16D]/25 text-[#6A4D1D] dark:bg-[#F5C451]/20 dark:text-[#F5C451]" : "text-slate-700 hover:bg-[#E8C16D]/25 dark:text-slate-200 dark:hover:bg-[#F5C451]/20")}>
                  {year}
                </button>
              ))}
            </div>
          )}
          </div>
        </>
      );
    }

    return (
      <div {...captionProps} className="flex h-8 w-full items-center justify-center gap-1 px-8">
        <button type="button" onClick={() => { setYearPage(Math.floor(currentDate.getFullYear() / 12) * 12); setCaptionView("months"); }} className="rounded-lg px-1.5 py-1 text-sm font-bold text-[#0A0E1A] hover:bg-[#E8C16D]/20 dark:text-white dark:hover:bg-[#F5C451]/20">
          {currentDate.toLocaleString(locale?.code, { month: "long" })}
        </button>
        <button type="button" onClick={() => { setYearPage(Math.floor(currentDate.getFullYear() / 12) * 12); setCaptionView("years"); }} className="rounded-lg px-1.5 py-1 text-sm font-bold text-[#0A0E1A] hover:bg-[#E8C16D]/20 dark:text-white dark:hover:bg-[#F5C451]/20">
          {currentDate.getFullYear()}
        </button>
      </div>
    );
  };

  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      className={cn(
        cn(
          "group/calendar box-border bg-background p-1 [--cell-radius:var(--radius-md)] [--cell-size:32px] sm:[--cell-size:33px] in-data-[slot=card-content]:bg-transparent in-data-[slot=popover-content]:bg-transparent",
          fixedSize ? "h-[276px] w-[252px]" : "w-fit",
        ),
        captionView !== "days" && "[&_.rdp-weekdays]:invisible [&_.rdp-weekdays]:pointer-events-none [&_.rdp-weeks]:invisible [&_.rdp-weeks]:pointer-events-none [&_.rdp-month_grid]:invisible [&_.rdp-month_grid]:pointer-events-none",
        String.raw`rtl:**:[.rdp-button\_next>svg]:rotate-180`,
        String.raw`rtl:**:[.rdp-button\_previous>svg]:rotate-180`,
        className,
      )}
      captionLayout={captionLayout}
      locale={locale}
      formatters={{
        formatMonthDropdown: (date) =>
          date.toLocaleString(locale?.code, { month: "short" }),
        ...formatters,
      }}
      classNames={{
        dropdowns: cn(
          "flex h-(--cell-size) w-full items-center justify-center gap-1.5 text-sm font-medium",
          defaultClassNames.dropdowns,
        ),
        dropdown_root: cn(
          "relative rounded-(--cell-radius)",
          defaultClassNames.dropdown_root,
        ),
        dropdown: cn(
          "absolute inset-0 bg-popover opacity-0",
          defaultClassNames.dropdown,
        ),
        caption_label: cn(
          "font-bold select-none text-[#0A0E1A] dark:text-white",
          captionLayout === "label"
            ? "text-base"
            : "flex items-center gap-1 rounded-(--cell-radius) text-base text-[#0A0E1A] dark:text-white [&>svg]:size-3.5 [&>svg]:text-[#0A0E1A] [&>svg]:dark:text-white",
          defaultClassNames.caption_label,
        ),
        weekday: cn(
          "w-(--cell-size) text-center rounded-(--cell-radius) text-[0.75rem] font-bold text-slate-700 dark:text-slate-400 select-none pb-0.5",
          defaultClassNames.weekday,
        ),
        week: cn("mt-1 flex w-full gap-0.5", defaultClassNames.week),
        week_number_header: cn(
          "w-(--cell-size) select-none",
          defaultClassNames.week_number_header,
        ),
        week_number: cn(
          "text-[0.8rem] text-muted-foreground select-none",
          defaultClassNames.week_number,
        ),
        day: cn(
          "group/day relative h-(--cell-size) w-(--cell-size) rounded-full p-0 text-center text-slate-800 dark:text-slate-200 select-none flex items-center justify-center [&:last-child[data-selected=true]_button]:rounded-r-full",
          props.showWeekNumber
            ? "[&:nth-child(2)[data-selected=true]_button]:rounded-l-full"
            : "[&:first-child[data-selected=true]_button]:rounded-l-full",
          defaultClassNames.day,
        ),
        range_start: cn(
          "relative isolate z-0 rounded-l-(--cell-radius) bg-muted after:absolute after:inset-y-0 after:right-0 after:w-4 after:bg-muted",
          defaultClassNames.range_start,
        ),
        range_middle: cn("rounded-none", defaultClassNames.range_middle),
        range_end: cn(
          "relative isolate z-0 rounded-r-(--cell-radius) bg-muted after:absolute after:inset-y-0 after:left-0 after:w-4 after:bg-muted",
          defaultClassNames.range_end,
        ),
        today: cn(
          "rounded-full border border-[#E8C16D] bg-[#E8C16D]/15 text-slate-900 font-bold data-[selected=true]:rounded-full dark:border-[#F5C451] dark:bg-[#F5C451]/15 dark:text-[#F5C451]",
          defaultClassNames.today,
        ),
        outside: cn(
          "text-slate-300 aria-selected:text-slate-300 dark:text-slate-600 dark:aria-selected:text-slate-600",
          defaultClassNames.outside,
        ),
        disabled: cn("text-slate-300 opacity-50 dark:text-slate-700", defaultClassNames.disabled),
        hidden: cn("invisible", defaultClassNames.hidden),
        ...classNames,
        root: cn(defaultClassNames.root, classNames?.root, fixedSize ? "h-full w-full" : "w-fit"),
        months: cn("relative flex flex-col gap-3 md:flex-row md:gap-3.5", defaultClassNames.months, classNames?.months, fixedSize && "h-full w-full"),
        month: cn("flex w-fit flex-col gap-1.5", defaultClassNames.month, classNames?.month, fixedSize && "h-full w-full"),
        month_caption: cn("flex h-8 w-full items-center justify-center px-8", defaultClassNames.month_caption, classNames?.month_caption, "h-8"),
        nav: cn(
          "pointer-events-none absolute inset-x-0 top-0 z-10 flex w-full items-center justify-between gap-1",
          captionView !== "days" && "hidden",
          defaultClassNames.nav,
          classNames?.nav
        ),
        button_previous: cn(
          "pointer-events-auto flex h-8 w-8 items-center justify-center border border-[#E7E0D2] bg-[#E8C16D] text-black hover:bg-[#ddb75d] rounded-md transition cursor-pointer dark:border-white/[0.08] dark:bg-[#F5C451] dark:text-black dark:hover:bg-[#e6b540]",
          defaultClassNames.button_previous,
          classNames?.button_previous
        ),
        button_next: cn(
          "pointer-events-auto flex h-8 w-8 items-center justify-center border border-[#E7E0D2] bg-[#E8C16D] text-black hover:bg-[#ddb75d] rounded-md transition cursor-pointer dark:border-white/[0.08] dark:bg-[#F5C451] dark:text-black dark:hover:bg-[#e6b540]",
          defaultClassNames.button_next,
          classNames?.button_next
        ),
        month_grid: cn("mx-auto w-fit border-collapse", defaultClassNames.month_grid, classNames?.month_grid, captionView !== "days" && "invisible pointer-events-none"),
        weeks: cn(defaultClassNames.weeks, classNames?.weeks, captionView !== "days" && "invisible pointer-events-none"),
        weekdays: cn("flex w-full gap-0.5", defaultClassNames.weekdays, classNames?.weekdays, captionView !== "days" && "invisible pointer-events-none"),
      }}
      components={{
        ...components,
        MonthCaption: ThemedMonthCaption,
        PreviousMonthButton: (buttonProps) => {
          const { goToMonth, months } = useDayPicker();
          return (
            <button
              {...buttonProps}
              onClick={(event) => {
                if (captionView === "days") {
                  buttonProps.onClick?.(event);
                } else if (captionView === "months") {
                  const month = months[0]?.date ?? new Date();
                  goToMonth(new Date(month.getFullYear() - 1, month.getMonth(), 1));
                } else {
                  setYearPage((page) => page - 12);
                }
              }}
            />
          );
        },
        NextMonthButton: (buttonProps) => {
          const { goToMonth, months } = useDayPicker();
          return (
            <button
              {...buttonProps}
              onClick={(event) => {
                if (captionView === "days") {
                  buttonProps.onClick?.(event);
                } else if (captionView === "months") {
                  const month = months[0]?.date ?? new Date();
                  goToMonth(new Date(month.getFullYear() + 1, month.getMonth(), 1));
                } else {
                  setYearPage((page) => page + 12);
                }
              }}
            />
          );
        },
        Root: ({ className, rootRef, ...props }) => {
          return (
            <div
              data-slot="calendar"
              ref={rootRef}
              className={cn(className)}
              {...props}
            />
          );
        },
        Chevron: ({ className, orientation, ...props }) => {
          if (orientation === "left") {
            return (
              <ChevronLeftIcon className={cn("size-4", className)} {...props} />
            );
          }

          if (orientation === "right") {
            return (
              <ChevronRightIcon
                className={cn("size-4", className)}
                {...props}
              />
            );
          }

          return (
            <ChevronDownIcon className={cn("size-4", className)} {...props} />
          );
        },
        DayButton: ({ ...props }) => (
          <CalendarDayButton locale={locale} {...props} />
        ),
        WeekNumber: ({ children, ...props }) => {
          return (
            <td {...props}>
              <div className="flex size-(--cell-size) items-center justify-center text-center">
                {children}
              </div>
            </td>
          );
        },
      }}
      {...props}
    />
  );
}

function CalendarDayButton({
  className,
  day,
  modifiers,
  locale,
  ...props
}: React.ComponentProps<typeof DayButton> & { locale?: Partial<Locale> }) {
  const defaultClassNames = getDefaultClassNames();

  const ref = React.useRef<HTMLButtonElement>(null);
  React.useEffect(() => {
    if (modifiers.focused) ref.current?.focus();
  }, [modifiers.focused]);

  return (
    <Button
      variant="ghost"
      size="icon"
      data-day={day.date.toLocaleDateString(locale?.code)}
      data-selected-single={
        modifiers.selected &&
        !modifiers.range_start &&
        !modifiers.range_end &&
        !modifiers.range_middle
      }
      data-range-start={modifiers.range_start}
      data-range-end={modifiers.range_end}
      data-range-middle={modifiers.range_middle}
      className={cn(
        `
    relative
    isolate
    z-10

    flex
    !h-(--cell-size)
    !w-(--cell-size)
    aspect-square
    min-h-0
    min-w-0
    p-0
    items-center
    justify-center
    !rounded-full

    border-0

    text-xs
    text-slate-800
    dark:text-slate-200

    hover:text-slate-900
    dark:hover:text-white

    hover:bg-[#E8C16D]/20
    dark:hover:bg-[#F5C451]/20

    font-semibold

    data-[selected-single=true]:bg-[#E8C16D]
    data-[selected-single=true]:text-black
    data-[selected-single=true]:ring-1
    data-[selected-single=true]:ring-[#B88728]/50
    data-[selected-single=true]:rounded-full
    dark:data-[selected-single=true]:bg-[#F5C451]
    dark:data-[selected-single=true]:text-black
    dark:data-[selected-single=true]:ring-[#F5C451]/60

    data-[range-start=true]:bg-[#E8C16D]
    data-[range-start=true]:text-black
    dark:data-[range-start=true]:bg-[#F5C451]
    dark:data-[range-start=true]:text-black

    data-[range-end=true]:bg-[#E8C16D]
    data-[range-end=true]:text-black
    dark:data-[range-end=true]:bg-[#F5C451]
    dark:data-[range-end=true]:text-black

    data-[range-middle=true]:bg-[#E8C16D]/20
    data-[range-middle=true]:text-slate-900
    dark:data-[range-middle=true]:bg-[#F5C451]/20
    dark:data-[range-middle=true]:text-white
    `,
        className,
      )}
      {...props}
    />
  );
}

export { Calendar, CalendarDayButton };
