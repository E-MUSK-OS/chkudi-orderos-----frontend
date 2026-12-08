"use client";

import * as React from "react";
import {
  DayPicker,
  getDefaultClassNames,
  type DayButton,
  type Locale,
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
  ...props
}: React.ComponentProps<typeof DayPicker> & {
  buttonVariant?: React.ComponentProps<typeof Button>["variant"];
}) {
  const defaultClassNames = getDefaultClassNames();

  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      className={cn(
        "group/calendar bg-background p-1 [--cell-radius:var(--radius-md)] [--cell-size:32px] sm:[--cell-size:33px] in-data-[slot=card-content]:bg-transparent in-data-[slot=popover-content]:bg-transparent",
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
        root: cn("w-fit", defaultClassNames.root),
        months: cn(
          "relative flex flex-col gap-3 md:flex-row md:gap-3.5",
          defaultClassNames.months,
        ),
        month: cn("flex w-fit flex-col gap-1.5", defaultClassNames.month),
        nav: cn(
          "absolute inset-x-0 top-0 flex w-full items-center justify-between gap-1",
          defaultClassNames.nav,
        ),
        button_previous: cn(
          "flex h-8 w-8 items-center justify-center border border-[#E7E0D2] bg-[#E8C16D] text-black hover:bg-[#ddb75d] rounded-md transition dark:border-white/[0.08] dark:bg-[#F5C451] dark:text-black dark:hover:bg-[#e6b540]",
          defaultClassNames.button_previous,
        ),
        button_next: cn(
          "flex h-8 w-8 items-center justify-center border border-[#E7E0D2] bg-[#E8C16D] text-black hover:bg-[#ddb75d] rounded-md transition dark:border-white/[0.08] dark:bg-[#F5C451] dark:text-black dark:hover:bg-[#e6b540]",
          defaultClassNames.button_next,
        ),
        month_caption: cn(
          "flex h-8 w-full items-center justify-center px-8",
          defaultClassNames.month_caption,
        ),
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
        month_grid: cn("w-fit border-collapse", defaultClassNames.month_grid),
        weekdays: cn("flex w-full gap-0.5", defaultClassNames.weekdays),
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
      }}
      components={{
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
        ...components,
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
