"use client";

import React from "react";
import ReactSelect, { type SelectOption } from "./ReactSelect";

export type FilterDropdownOption = SelectOption;

export interface FilterDropdownProps {
  value: string;
  onChange: (value: string) => void;
  options: FilterDropdownOption[];
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
  height?: number;
  borderRadius?: number;
  fontSize?: number;
  paddingHorizontal?: number;
  isSearchable?: boolean;
  isDisabled?: boolean;
  fallbackToFirst?: boolean;
}

/**
 * Universal FilterDropdown matching allui.md (VMS Scans Toolbar style).
 * Wraps ReactSelect with string value/onChange ergonomics and OrderOS gold theme defaults.
 */
export default function FilterDropdown({
  value,
  onChange,
  options,
  placeholder = "Select...",
  ariaLabel,
  className,
  height = 44,
  borderRadius = 16,
  fontSize = 14,
  paddingHorizontal = 14,
  isSearchable = false,
  isDisabled = false,
  fallbackToFirst = true,
}: FilterDropdownProps) {
  const matched = options.find((opt) => opt.value === value);
  const selectedOption = matched ?? (fallbackToFirst ? options[0] ?? null : null);

  return (
    <div className={className}>
      <ReactSelect
        options={options}
        value={selectedOption}
        onChange={(option) => onChange(option?.value ?? "")}
        placeholder={placeholder}
        aria-label={ariaLabel || placeholder}
        height={height}
        fontSize={fontSize}
        paddingHorizontal={paddingHorizontal}
        borderRadius={borderRadius}
        isSearchable={isSearchable}
        isDisabled={isDisabled}
      />
    </div>
  );
}
