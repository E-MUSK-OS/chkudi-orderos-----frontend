"use client";

import React from "react";
import { ArrowUpDown, RotateCcw } from "lucide-react";
import SearchBar from "@/components/ui/SearchBar";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";

interface Props {
  search: string;
  onSearchChange: (search: string) => void;
  sort: string;
  onSortChange: (sort: string) => void;
  onReset?: () => void;
}

const SORT_OPTIONS = [
  { label: "Name (A - Z)", value: "name_asc" },
  { label: "Name (Z - A)", value: "name_desc" },
];

export default function UserToolbar({
  search,
  onSearchChange,
  sort,
  onSortChange,
  onReset,
}: Props) {
  const handleSortChange = (newSort: string) => {
    // If the active sort is clicked again, reset to default oldest first
    if (newSort === sort) {
      onSortChange("oldest");
    } else {
      onSortChange(newSort);
    }
  };

  const handleReset = () => {
    if (onReset) {
      onReset();
    } else {
      onSearchChange("");
      onSortChange("oldest");
    }
  };

  return (
    <div className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3 sm:p-4 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 sm:gap-4">
      {/* Search Bar matching allui.md */}
      <SearchBar
        value={search}
        onChange={onSearchChange}
        placeholder="Global search..."
        ariaLabel="Global search"
        className="min-w-[200px] max-w-md w-full"
      />

      {/* Right Controls: Sort & Reset */}
      <div className="flex items-center gap-2 sm:gap-2.5 w-full sm:w-auto">
        {/* Sort ThemeSelectDropdown Pill */}
        <ThemeSelectDropdown
          value={sort}
          onChange={handleSortChange}
          options={SORT_OPTIONS}
          icon={<ArrowUpDown className="h-3.5 w-3.5 text-[#B88728] dark:text-[#E8C16D]" />}
          placeholder="Sort"
          ariaLabel="Sort Users"
          className="flex-1 sm:flex-initial min-w-[120px]"
          buttonClassName="w-full sm:w-auto justify-between sm:justify-start rounded-2xl h-10 sm:h-11 px-3.5 sm:px-4 text-xs font-semibold bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.1] hover:border-[#E8C16D]"
        />

        {/* Reset Trigger Button Pill */}
        <button
          type="button"
          onClick={handleReset}
          className="h-10 w-10 sm:h-11 sm:w-11 flex items-center justify-center rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-slate-700 dark:text-slate-300 hover:border-[#E8C16D] hover:text-[#B88728] dark:hover:text-[#E8C16D] transition-colors cursor-pointer shadow-xs active:scale-95 shrink-0"
          title="Reset Search and Sort"
        >
          <RotateCcw size={15} />
        </button>
      </div>
    </div>
  );
}
