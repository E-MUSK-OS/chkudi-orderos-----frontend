"use client";

import React from "react";
import { Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
  inputClassName?: string;
  disabled?: boolean;
  autoFocus?: boolean;
  clearable?: boolean;
  onClear?: () => void;
  onKeyDown?: React.KeyboardEventHandler<HTMLInputElement>;
  name?: string;
  id?: string;
}

/**
 * Universal SearchBar matching allui.md (VMS Scans Toolbar style).
 * Drop-in replacement for page filter search inputs across the dashboard.
 */
export default function SearchBar({
  value,
  onChange,
  placeholder = "Search...",
  ariaLabel,
  className,
  inputClassName,
  disabled = false,
  autoFocus = false,
  clearable = true,
  onClear,
  onKeyDown,
  name,
  id,
}: SearchBarProps) {
  const showClear = clearable && value.length > 0 && !disabled;

  const handleClear = () => {
    if (onClear) {
      onClear();
    } else {
      onChange("");
    }
  };

  return (
    <div className={cn("relative flex-1 min-w-[160px]", className)}>
      <Search
        size={17}
        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 pointer-events-none"
      />
      <input
        id={id}
        name={name}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        aria-label={ariaLabel || placeholder}
        disabled={disabled}
        autoFocus={autoFocus}
        className={cn(
          "h-10 sm:h-11 w-full rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] pl-10 text-xs sm:text-sm font-semibold text-[#0A0E1A] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 placeholder:font-normal outline-none transition focus:border-[#E8C16D] focus:ring-2 focus:ring-[#E8C16D]/30 shadow-2xs disabled:opacity-60 disabled:cursor-not-allowed",
          showClear ? "pr-9" : "pr-3",
          inputClassName
        )}
      />
      {showClear && (
        <button
          type="button"
          onClick={handleClear}
          aria-label="Clear search"
          className="absolute right-2.5 top-1/2 -translate-y-1/2 grid h-6 w-6 place-items-center rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:text-slate-200 dark:hover:bg-white/[0.08] transition-colors cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
