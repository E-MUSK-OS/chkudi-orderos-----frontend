"use client";

import React, { useState, useRef, useEffect } from "react";
import { Search, ChevronDown, Check, FolderGit2, Plus, X } from "lucide-react";
import { useUserDropdownOptions, useSaveUserDropdownOption } from "../hooks/useManageUsers";
import { toast } from "sonner";
import { useDropdownManagementMode } from "@/components/Dashboard/Settings/Configuration/hooks/useDropdownManagementMode";

interface Props {
  value: string[];
  onChange: (value: string[]) => void;
  error?: string;
}

export default function DepartmentSelect({ value = [], onChange, error }: Props) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [isOtherActive, setIsOtherActive] = useState(false);
  const [customDept, setCustomDept] = useState("");
  const [localCustomDepts, setLocalCustomDepts] = useState<string[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);
  const customInputRef = useRef<HTMLInputElement>(null);

  const { data: dropdownData } = useUserDropdownOptions();
  const saveOptionMutation = useSaveUserDropdownOption();
  const { isSettingMastersOnly } = useDropdownManagementMode();

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    if (open) document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open]);

  // Synchronize when dropdown options are updated externally
  useEffect(() => {
    const handleSync = () => {
      setLocalCustomDepts([]);
    };
    window.addEventListener("dropdown_options_updated", handleSync);
    return () => window.removeEventListener("dropdown_options_updated", handleSync);
  }, []);

  // Combine DB-stored and local departments
  const allDepartments = React.useMemo(() => {
    const disabledDepts = new Set<string>();
    (dropdownData?.savedOptions || [])
      .filter((o: any) => o.field?.toLowerCase() === "department" && (o.isActive === false || o.label === "__DELETED__"))
      .forEach((o: any) => {
        if (o.value) disabledDepts.add(String(o.value).trim().toLowerCase());
        if (o.label && o.label !== "__DELETED__") disabledDepts.add(String(o.label).trim().toLowerCase());
      });

    const set = new Set<string>();
    (dropdownData?.departments || []).forEach((d: string) => {
      if (!disabledDepts.has(d.trim().toLowerCase())) set.add(d);
    });
    (dropdownData?.savedOptions || [])
      .filter((o: any) => o.field?.toLowerCase() === "department" && o.isActive !== false && o.label !== "__DELETED__")
      .forEach((o: any) => {
        const val = (o.label || o.value || "").trim();
        if (val && !disabledDepts.has(val.toLowerCase())) set.add(val);
      });
    localCustomDepts.forEach((d) => {
      if (!disabledDepts.has(d.trim().toLowerCase())) set.add(d);
    });
    value.forEach((d) => set.add(d));
    return Array.from(set);
  }, [dropdownData, localCustomDepts, value]);

  const filtered = allDepartments.filter((d) =>
    d.toLowerCase().includes(search.toLowerCase().trim())
  );

  const toggleDept = (dept: string) => {
    if (value.includes(dept)) {
      onChange(value.filter((item) => item !== dept));
    } else {
      onChange([...value, dept]);
    }
  };

  const handleAddCustomDept = () => {
    const trimmed = customDept.trim();
    if (!trimmed) {
      setIsOtherActive(false);
      return;
    }

    const existing = allDepartments.find(
      (d) => d.trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (existing) {
      if (!value.some((v) => v.trim().toLowerCase() === existing.trim().toLowerCase())) {
        onChange([...value, existing]);
      }
      toast.info(`"${existing}" is already in Departments and selected`);
      setCustomDept("");
      setIsOtherActive(false);
      return;
    }

    if (!value.some((v) => v.trim().toLowerCase() === trimmed.toLowerCase())) {
      onChange([...value, trimmed]);
    }
    setLocalCustomDepts((prev) =>
      prev.some((d) => d.trim().toLowerCase() === trimmed.toLowerCase())
        ? prev
        : [...prev, trimmed]
    );
    toast.success(`Added "${trimmed}" to Departments`);

    // Persist to database
    saveOptionMutation.mutate({
      field: "department",
      value: trimmed,
      label: trimmed,
    });

    setCustomDept("");
    setIsOtherActive(false);
  };

  const displayText =
    value.length === 0
      ? "Select Departments"
      : value.length === 1
      ? value[0]
      : `${value.length} Departments Selected`;

  return (
    <div className="relative w-full" ref={containerRef}>
      {/* Main Trigger / Custom Department Input */}
      {isOtherActive && !isSettingMastersOnly ? (
        <div className="flex items-center gap-2">
          <input aria-label="Enter custom department"
            ref={customInputRef}
            type="text"
            value={customDept}
            onChange={(e) => setCustomDept(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAddCustomDept();
              } else if (e.key === "Escape") {
                setIsOtherActive(false);
                setCustomDept("");
              }
            }}
            placeholder="Enter custom department..."
            className="flex-1 min-h-[46px] h-[46px] px-3.5 text-xs sm:text-sm font-semibold rounded-2xl border border-[#E8C16D] dark:border-[#F5C451] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:ring-2 focus:ring-[#E8C16D]/20 shadow-xs"
          />
          <button
            type="button"
            onClick={handleAddCustomDept}
            disabled={!customDept.trim() || saveOptionMutation.isPending}
            className="min-h-[46px] h-[46px] px-4 rounded-2xl border border-[#E8C16D]/60 dark:border-transparent bg-[#FEFAEE] text-[#6A4D1D] hover:bg-[#FDF2D1] hover:border-[#E8C16D] hover:text-[#4A3514] ring-1 ring-[#E8C16D]/20 dark:ring-0 dark:bg-[#F5C451] dark:text-black font-bold text-xs transition-all cursor-pointer flex items-center justify-center shrink-0 disabled:opacity-50"
          >
            Add
          </button>
          <button
            type="button"
            onClick={() => {
              setIsOtherActive(false);
              setCustomDept("");
            }}
            className="min-h-[46px] h-[46px] px-3 rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-slate-500 hover:text-slate-800 dark:hover:text-white transition-all cursor-pointer flex items-center justify-center shrink-0"
          >
            <X size={15} />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          className={`w-full min-h-[46px] px-3.5 py-2.5 rounded-2xl border text-left text-xs sm:text-sm font-semibold flex items-center justify-between transition-all bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white cursor-pointer shadow-xs ${
            error
              ? "border-red-500 focus:ring-1 focus:ring-red-500"
              : open
              ? "border-[#E8C16D] ring-2 ring-[#E8C16D]/30 dark:border-[#F5C451] dark:ring-[#F5C451]/30"
              : "border-slate-200 dark:border-white/[0.08] hover:border-[#E8C16D] focus:border-[#E8C16D]"
          }`}
        >
          <div className="flex items-center gap-2 truncate">
            <div className="grid h-5 w-5 place-items-center rounded-md bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] shrink-0 border border-[#E8C16D]/30">
              <FolderGit2 className="h-3 w-3" />
            </div>
            <span className={value.length === 0 ? "text-slate-400 dark:text-slate-500 font-normal" : "font-semibold truncate"}>
              {displayText}
            </span>
          </div>
          <ChevronDown size={14} className={`text-[#B88728] dark:text-[#E8C16D] transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
        </button>
      )}

      {open && !isOtherActive && (
        <div className="absolute z-50 left-0 top-[calc(100%+8px)] w-full min-w-[260px] rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-xl p-2 animate-in fade-in zoom-in-95 duration-100">
          {/* Search Header */}
          <div className="relative mb-2">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500"
            />
            <input aria-label="Search Department"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Department..."
              className="w-full h-10 sm:h-11 pl-9 pr-3 rounded-2xl text-xs bg-slate-50 dark:bg-[#080B11] border border-slate-200 dark:border-white/[0.08] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#E8C16D]"
            />
          </div>

          {/* Department List */}
          <div className="max-h-56 overflow-y-auto flex flex-col gap-0.5">
            {filtered.length === 0 ? (
              <div className="py-2.5 px-3 text-center text-xs text-slate-400 dark:text-slate-500 font-medium">
                No departments found
              </div>
            ) : (
              filtered.map((dept) => {
                const checked = value.includes(dept);
                return (
                  <button
                    key={dept}
                    type="button"
                    onClick={() => toggleDept(dept)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer text-left ${
                      checked
                        ? "bg-[#0A0E1A] text-[#E8C16D] dark:bg-[#F5C451] dark:text-black shadow-xs"
                        : "text-slate-700 hover:bg-[#FFF9EC] hover:text-[#B88728] dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
                    }`}
                  >
                    <span className="truncate">{dept}</span>
                    <div
                      className={`w-4 h-4 rounded-md border flex items-center justify-center transition-colors shrink-0 ${
                        checked
                          ? "bg-[#E8C16D] border-[#E8C16D] text-[#0A0E1A] dark:bg-black dark:border-black dark:text-[#F5C451]"
                          : "border-slate-300 dark:border-white/[0.2] bg-transparent"
                      }`}
                    >
                      {checked && <Check size={12} strokeWidth={3} />}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* "Other" Option button */}
          {!isSettingMastersOnly && (
            <div className="pt-2 mt-1 border-t border-slate-100 dark:border-white/[0.06]">
              <button
                type="button"
                onClick={() => {
                  setIsOtherActive(true);
                  setOpen(false);
                  setTimeout(() => customInputRef.current?.focus(), 50);
                }}
                className="w-full px-3 py-2 flex items-center gap-2 text-xs font-bold text-[#B88728] hover:bg-[#FFF9EC] dark:text-[#E8C16D] dark:hover:bg-[#E8C16D]/10 rounded-xl transition-colors text-left cursor-pointer"
              >
                <Plus size={14} />
                <span>+ Other (Enter custom value)</span>
              </button>
            </div>
          )}
        </div>
      )}

      {error && <p className="mt-1 text-xs text-red-500 font-semibold">{error}</p>}
    </div>
  );
}
