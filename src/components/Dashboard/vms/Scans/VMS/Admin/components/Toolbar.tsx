"use client";

import { RotateCw, Download } from "lucide-react";

import SearchBar from "@/components/ui/SearchBar";
import FilterDropdown from "@/components/ui/FilterDropdown";
import DateRangePicker from "@/components/ui/DateRangePicker";

interface Props {
  search: string;
  onSearchChange: (value: string) => void;

  status: string;
  onStatusChange: (value: string) => void;

  operator: string;
  onOperatorChange: (value: string) => void;

  operatorOptions: {
    label: string;
    value: string;
  }[];

  account: string;
  onAccountChange: (value: string) => void;

  accountOptions: {
    label: string;
    value: string;
  }[];

  fromDate?: Date;
  toDate?: Date;

  onFromDateChange: (date?: Date) => void;
  onToDateChange: (date?: Date) => void;
  onDownload: () => void;

  onRefresh: () => void;
}

const statusOptions = [
  {
    label: "All Status",
    value: "",
  },
  {
    label: "Completed",
    value: "COMPLETED",
  },
  {
    label: "Pending",
    value: "PENDING",
  },
  {
    label: "Failed",
    value: "FAILED",
  },
];

export default function Toolbar({
  search,
  onSearchChange,
  status,
  onStatusChange,
  operator,
  onOperatorChange,
  operatorOptions,
  account,
  onAccountChange,
  accountOptions,
  fromDate,
  toDate,
  onFromDateChange,
  onToDateChange,
  onDownload,
  onRefresh,
}: Props) {
  const renderSearch = (className = "relative flex-1 min-w-[160px]") => (
    <SearchBar
      value={search}
      onChange={onSearchChange}
      placeholder="Search Tracking ID..."
      ariaLabel="Search Tracking ID"
      className={className}
    />
  );

  const renderStatus = (
    className = "w-full sm:w-36 md:w-40 shrink-0",
    fontSize = 14,
    paddingHorizontal = 14
  ) => (
    <FilterDropdown
      className={className}
      options={statusOptions}
      value={status}
      onChange={onStatusChange}
      placeholder="Status"
      fontSize={fontSize}
      paddingHorizontal={paddingHorizontal}
    />
  );

  const renderOperator = (
    className = "w-full sm:w-40 md:w-44 shrink-0",
    fontSize = 14,
    paddingHorizontal = 14
  ) => (
    <FilterDropdown
      className={className}
      options={operatorOptions}
      value={operator}
      onChange={onOperatorChange}
      placeholder="Operator"
      fontSize={fontSize}
      paddingHorizontal={paddingHorizontal}
    />
  );

  const renderAccount = (
    className = "w-full sm:w-36 md:w-40 shrink-0",
    fontSize = 14,
    paddingHorizontal = 14
  ) => (
    <FilterDropdown
      className={className}
      options={accountOptions}
      value={account}
      onChange={onAccountChange}
      placeholder="Account"
      fontSize={fontSize}
      paddingHorizontal={paddingHorizontal}
    />
  );

  const renderDateRange = (
    className = "w-full sm:w-auto shrink-0",
    triggerClassName = "min-w-0 sm:min-w-[200px]"
  ) => (
    <div className={className}>
      <DateRangePicker
        compact
        from={fromDate}
        to={toDate}
        onChange={(range) => {
          onFromDateChange(range.from);
          onToDateChange(range.to);
        }}
        triggerClassName={triggerClassName}
      />
    </div>
  );

  const renderButtons = (
    className = "flex items-center justify-start sm:justify-end gap-2 shrink-0",
    fullWidthButtons = false
  ) => (
    <div className={className}>
      <button
        type="button"
        onClick={onDownload}
        className={`inline-flex items-center justify-center gap-1.5 rounded-2xl border border-[#E8C16D] dark:border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] px-3 sm:px-3.5 py-2 sm:py-2.5 text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-[#E8C16D] transition-all shadow-xs hover:bg-[#FFF3D6] dark:hover:bg-[#251F14] ring-2 ring-[#E8C16D]/30 active:scale-[0.98] cursor-pointer shrink-0 ${fullWidthButtons ? "w-full h-10 sm:h-11" : ""
          }`}
      >
        <Download className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#B88728] dark:text-[#E8C16D]" />
        <span>Download</span>
      </button>

      <button
        type="button"
        onClick={onRefresh}
        className={`inline-flex items-center justify-center gap-1.5 rounded-2xl border border-transparent bg-[#E8C16D] dark:bg-[#F5C451] px-3 sm:px-4 py-2 sm:py-2.5 text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-[#080B11] transition-all shadow-xs hover:bg-[#d4af5a] dark:hover:bg-[#e0b040] cursor-pointer active:scale-[0.98] shrink-0 ${fullWidthButtons ? "w-full h-10 sm:h-11" : ""
          }`}
      >
        <RotateCw className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
        <span>Refresh</span>
      </button>
    </div>
  );

  return (
    <div className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-5 shadow-sm">
      {/* Laptop L / Desktop View (>= 1280px): Single Row (Search widest + Status + Operators + Accounts + Date + Download + Refresh) */}
      <div className="hidden xl:flex xl:items-center gap-2 2xl:gap-2.5 w-full">
        {renderSearch("relative flex-1 min-w-[110px] 2xl:max-w-xs")}
        {renderStatus("w-[105px] 2xl:w-36 shrink-0", 13, 10)}
        {renderOperator("w-[120px] 2xl:w-44 shrink-0", 13, 10)}
        {renderAccount("w-[115px] 2xl:w-44 shrink-0", 13, 10)}
        {renderDateRange(
          "w-[155px] 2xl:w-[210px] shrink-0",
          "w-full sm:w-full min-w-0 sm:min-w-0 px-2.5 xl:px-3 h-10 sm:h-11 text-xs sm:text-sm"
        )}
        {renderButtons("ml-auto flex items-center justify-end gap-2 shrink-0")}
      </div>

      {/* Laptop (1024px - 1279px), Tablet (640px - 1023px) & Mobile (< 640px) View */}
      <div className="xl:hidden flex flex-col gap-3">
        {/* Tablet Row 1: Search (half) + Download & Refresh (right) */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          {renderSearch("relative w-full min-w-0 sm:col-span-2")}
          {renderButtons("hidden sm:grid sm:grid-cols-2 sm:col-span-2 gap-3 w-full", true)}
        </div>

        {/* Tablet Row 2: Four equal filters (Status, Operators, Accounts, Date) */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          {renderStatus("w-full min-w-0", 13, 10)}
          {renderOperator("w-full min-w-0", 13, 10)}
          {renderAccount("w-full min-w-0", 13, 10)}
          {renderDateRange("w-full min-w-0", "w-full sm:w-full min-w-0 sm:min-w-0 px-2.5 h-10 sm:h-11 text-xs sm:text-sm")}
        </div>

        {/* Mobile Only (< 640px): Equal-width Download & Refresh at bottom */}
        {renderButtons("grid sm:hidden grid-cols-2 gap-2.5 w-full", true)}
      </div>
    </div>
  );
}
