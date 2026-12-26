"use client";

import React from "react";
import { CheckCircle2, Circle } from "lucide-react";

interface CircleSelectButtonProps {
  checked: boolean;
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
  disabled?: boolean;
  ariaLabel?: string;
}

/**
 * Circular gold selection toggle used in Party Details drawers.
 */
export default function CircleSelectButton({
  checked,
  onClick,
  disabled = false,
  ariaLabel = "Select item",
}: CircleSelectButtonProps) {
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      aria-pressed={checked}
      disabled={disabled}
      onClick={onClick}
      className="cursor-pointer inline-flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed"
    >
      {checked ? (
        <CheckCircle2 className="w-5 h-5 text-[#E8C16D]" />
      ) : (
        <Circle className="w-5 h-5 text-slate-400" />
      )}
    </button>
  );
}
