"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Check, Search } from "lucide-react";
import { cn, getAvailableVerticalSpace } from "@/lib/utils";

export interface ThemeSelectOption {
  value: string;
  label: string;
}

export interface ThemeSelectDropdownProps {
  value: string;
  onChange: (value: string) => void;
  options: ThemeSelectOption[];
  icon?: React.ReactNode;
  placeholder?: string;
  className?: string;
  buttonClassName?: string;
  menuClassName?: string;
  align?: "left" | "right";
  ariaLabel?: string;
  disabled?: boolean;
  dropDirection?: "auto" | "up" | "down";
  onOpenChange?: (isOpen: boolean) => void;
  usePortal?: boolean;
  showAllLabel?: boolean;
  searchable?: boolean;
  searchPlaceholder?: string;
  selectedOptionTone?: "gold" | "neutral";
}

export default function ThemeSelectDropdown({
  value,
  onChange,
  options,
  icon,
  placeholder = "Select...",
  className = "",
  buttonClassName = "",
  menuClassName = "",
  align = "left",
  ariaLabel,
  disabled = false,
  dropDirection = "auto",
  onOpenChange,
  usePortal = false,
  searchable = false,
  searchPlaceholder = "Search select...",
  selectedOptionTone = "gold",
  showAllLabel = false,
}: ThemeSelectDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [openUpward, setOpenUpward] = useState(false);
  const [effectiveAlign, setEffectiveAlign] = useState<"left" | "right">(align);
  const [maxMenuHeight, setMaxMenuHeight] = useState<number | undefined>(undefined);
  const [portalStyle, setPortalStyle] = useState<React.CSSProperties | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // Determine whether to open upward or downward and alignment
  const determineDirection = useCallback(() => {
    if (!containerRef.current) return;
    const { rect, viewportWidth, spaceBelow, spaceAbove } =
      getAvailableVerticalSpace(containerRef.current);

    // Estimate menu height: ~38px per option + padding + optional search bar, capped at 280px
    const searchExtra = searchable ? 48 : 0;
    const estimatedMenuHeight = Math.min(
      Math.max(options.length * 38 + 16 + searchExtra, 56 + searchExtra),
      280
    );

    let up = false;
    if (dropDirection === "up") {
      up = true;
    } else if (dropDirection === "down") {
      up = false;
    } else {
      if (spaceBelow >= estimatedMenuHeight) {
        up = false;
      } else if (spaceAbove >= estimatedMenuHeight) {
        up = true;
      } else {
        up = spaceAbove > spaceBelow;
      }
    }

    setOpenUpward(up);

    const availableSpace = (up ? spaceAbove : spaceBelow) - 16;
    const maxH = Math.min(280, Math.max(availableSpace, Math.min(estimatedMenuHeight, 180)));
    setMaxMenuHeight(maxH);

    // Auto-adjust alignment if right edge would overflow
    let nextAlign: "left" | "right" = align;
    if (align === "right") {
      nextAlign = "right";
    } else if (rect.left + 260 > viewportWidth && rect.right >= 200) {
      nextAlign = "right";
    } else {
      nextAlign = "left";
    }
    setEffectiveAlign(nextAlign);

    if (usePortal) {
      const matchTriggerWidth = menuClassName?.includes("w-full");
      setPortalStyle({
        position: "fixed",
        zIndex: 9999,
        minWidth: rect.width,
        maxWidth: "calc(100vw - 24px)",
        ...(matchTriggerWidth ? { width: rect.width } : {}),
        ...(up
          ? { bottom: window.innerHeight - rect.top + 6 }
          : { top: rect.bottom + 6 }),
        ...(nextAlign === "right"
          ? { right: Math.max(12, window.innerWidth - rect.right) }
          : { left: Math.max(12, rect.left) }),
      });
    }
  }, [dropDirection, options.length, align, usePortal, menuClassName]);

  // Recalculate on scroll or resize while open
  useEffect(() => {
    if (!isOpen) return;
    const handleScrollOrResize = (e?: Event) => {
      if (e?.target && menuRef.current?.contains(e.target as Node)) return;
      determineDirection();
    };
    window.addEventListener("resize", handleScrollOrResize, { passive: true });
    window.addEventListener("scroll", handleScrollOrResize, { passive: true, capture: true });
    return () => {
      window.removeEventListener("resize", handleScrollOrResize);
      window.removeEventListener("scroll", handleScrollOrResize, true);
    };
  }, [isOpen, determineDirection]);

  // Close on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        (!menuRef.current || !menuRef.current.contains(target))
      ) {
        setIsOpen(false);
        onOpenChange?.(false);
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleOutsideClick);
    }
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, [isOpen]);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        setIsOpen(false);
        onOpenChange?.(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  const selectedOption = options.find(
    (opt) => opt.value.toLowerCase() === (value || "").toLowerCase()
  );
  const hasSelectedValue = Boolean(
    selectedOption &&
      (showAllLabel || selectedOption.value !== "All" || selectedOption.label !== "All")
  );

  const handleToggle = () => {
    if (disabled) return;
    const next = !isOpen;
    if (next) {
      determineDirection();
    }
    setIsOpen(next);
    onOpenChange?.(next);
  };

  return (
    <div
      className={cn(
        "relative",
        className?.includes("w-full") ? "block w-full" : "inline-block",
        isOpen ? "z-50" : "z-0",
        className
      )}
      ref={containerRef}
    >
      <button
        type="button"
        disabled={disabled}
        aria-label={ariaLabel || placeholder}
        onClick={handleToggle}
        className={cn(
          "inline-flex h-10 sm:h-11 items-center gap-2 rounded-2xl border px-3.5 sm:px-4 text-xs sm:text-sm font-bold text-[#0A0E1A] transition-all shadow-xs outline-none select-none",
          "bg-white dark:bg-[#131622] dark:text-white border-[#E7E0D2] dark:border-white/[0.08]",
          disabled
            ? "opacity-50 cursor-not-allowed pointer-events-none"
            : "cursor-pointer hover:border-[#E8C16D] hover:bg-slate-50 focus:border-[#E8C16D] focus:ring-2 focus:ring-[#E8C16D]/30 dark:hover:border-[#F5C451]/50 dark:hover:bg-white/[0.04] dark:focus:border-[#F5C451] dark:focus:ring-[#F5C451]/30",
          buttonClassName,
          isOpen && "border-[#E8C16D] ring-2 ring-[#E8C16D]/30 dark:border-[#F5C451] dark:ring-[#F5C451]/30"
        )}
      >
        {icon && (
          <div className="grid h-5 w-5 place-items-center rounded-md bg-[#FFF9EC] text-[#B88728] dark:bg-[#F5C451]/15 dark:text-[#F5C451] shrink-0">
            {icon}
          </div>
        )}
        <span
          className={cn(
            "truncate flex-1 min-w-0 text-left whitespace-nowrap",
            !hasSelectedValue && "font-medium text-slate-400 dark:text-slate-500"
          )}
        >
          {hasSelectedValue ? selectedOption!.label : placeholder}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-[#B88728] dark:text-[#F5C451] transition-transform duration-200 ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      {/* Dropdown Options Popup */}
      {isOpen && (() => {
        const menuNode = (
          <div
            ref={menuRef}
            style={usePortal && portalStyle ? portalStyle : undefined}
            className={cn(
              usePortal ? "rounded-2xl border border-[#E7E0D2] bg-white p-1.5 shadow-xl duration-100" : "absolute z-50 rounded-2xl border border-[#E7E0D2] bg-white p-1.5 shadow-xl duration-100",
              openUpward
                ? (usePortal ? "origin-bottom animate-in fade-in zoom-in-95" : "bottom-full mb-2 origin-bottom animate-in fade-in zoom-in-95")
                : (usePortal ? "origin-top animate-in fade-in zoom-in-95" : "top-full mt-2 origin-top animate-in fade-in zoom-in-95"),
              "dark:border-white/[0.08] dark:bg-[#0F1626] dark:shadow-black/50",
              !usePortal && (menuClassName?.includes("w-full")
                ? "left-0 right-0 w-full"
                : effectiveAlign === "right"
                ? "right-0"
                : "left-0"),
              usePortal
                ? (menuClassName ? menuClassName.replace(/\bw-full\b/g, "").trim() : "w-max max-w-[calc(100vw-24px)]")
                : (menuClassName || "min-w-full w-max max-w-[280px]")
            )}
          >
            <div
              className="overflow-y-auto overscroll-contain flex flex-col gap-0.5 pr-1 custom-scrollbar"
              style={{
                maxHeight: `${maxMenuHeight || 240}px`,
              }}
            >
              {searchable && (
                <div className="sticky top-0 z-10 bg-white dark:bg-[#0F1626] pb-1.5 mb-1 border-b border-[#E7E0D2]/70 dark:border-white/[0.08]">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input aria-label="Input field"
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      onClick={(e) => e.stopPropagation()}
                      placeholder={searchPlaceholder}
                      className="w-full h-8 pl-8 pr-2.5 text-xs rounded-lg border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/40 dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 outline-none focus:border-[#E8C16D]"
                    />
                  </div>
                </div>
              )}
              {options
                .filter(
                  (opt) =>
                    !searchable ||
                    !searchQuery.trim() ||
                    opt.label.toLowerCase().includes(searchQuery.trim().toLowerCase())
                )
                .map((opt, idx) => {
                const isSelected = opt.value.toLowerCase() === (value || "").toLowerCase();
                return (
                  <button
                    key={`${opt.value}-${idx}`}
                    type="button"
                    onClick={() => {
                      onChange(opt.value);
                      setSearchQuery("");
                      setIsOpen(false);
                      onOpenChange?.(false);
                    }}
                    className={`
                      shrink-0
                      flex
                      items-center
                      justify-between
                      gap-2.5
                      rounded-xl
                      px-3
                      py-2
                      text-xs
                      sm:text-sm
                      font-bold
                      transition-all
                      cursor-pointer
                      text-left
                      ${
                        isSelected
                          ? selectedOptionTone === "neutral"
                            ? "bg-slate-200 text-slate-900 shadow-xs font-bold dark:bg-[#34343A] dark:text-white"
                            : "bg-[#F5C451] text-slate-900 shadow-xs font-bold"
                          : "text-slate-700 hover:bg-[#FFF9EC] hover:text-[#B88728] dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
                      }
                    `}
                  >
                    <span className="whitespace-nowrap">{opt.label}</span>
                    {isSelected && (
                      <Check
                        className={`h-3.5 w-3.5 shrink-0 stroke-[2.5] ${
                          selectedOptionTone === "neutral"
                            ? "text-slate-900 dark:text-white"
                            : "text-slate-900"
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        );

        return usePortal && typeof document !== "undefined"
          ? createPortal(menuNode, document.body)
          : menuNode;
      })()}
    </div>
  );
}
