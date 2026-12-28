"use client";

import React, { useState, useRef } from "react";
import {
  ChevronDown,
  ChevronUp,
  Download,
  Upload,
  Check,
  Loader2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import ThemeSelectDropdown, { ThemeSelectOption } from "@/components/ui/ThemeSelectDropdown";
import ThemeMultiSelectFilter from "./ThemeMultiSelectFilter";
import { toast } from "sonner";
import {
  handleDownloadBlankTemplate,
  handleDownloadFilteredData,
  handleUploadFile,
} from "../services/uploadExcel.service";
import type { ProfileKey, SectionConfig } from "../constants/uploadExcel.constants";
import { useUploadExcelFilters } from "../hooks/useUploadExcelFilters";
import { availableVariants, selectedSkus } from "../skuFilters";
import ExcelUploadProgressModal from "@/components/Dashboard/Products/ManageProducts/components/ExcelUploadProgressModal";
import { useExcelUploadProgress } from "@/components/Dashboard/Products/ManageProducts/hooks/useExcelUploadProgress";

interface ExcelAccordionSectionProps {
  profile: ProfileKey;
  section: SectionConfig;
  defaultOpen?: boolean;
}

export default function ExcelAccordionSection({
  profile,
  section,
  defaultOpen = false,
}: ExcelAccordionSectionProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [activeDropdownKey, setActiveDropdownKey] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { getOptionsForFilterKey, variantIndex } = useUploadExcelFilters(profile);
  const { progressState, runWithProgress } = useExcelUploadProgress();

  const availableFields = section.fields || [];
  const fixedFields = section.fixedFields || [];
  const [selectedFields, setSelectedFields] = useState<string[]>([]);

  const [filters, setFilters] = useState<Record<string, string | string[]>>({});

  const variantOptions = React.useMemo(
    () => Array.from(availableVariants(variantIndex, filters.masterSku), (sku) => ({ label: sku, value: sku })),
    [variantIndex, filters.masterSku]
  );

  const handleFilterChange = (key: string, value: string | string[]) => {
    setFilters((prev) => {
      const next = { ...prev, [key]: value };
      if ((profile === "product" || profile === "material") && key === "masterSku") {
        const allowed = availableVariants(variantIndex, value);
        const kept = [...selectedSkus(prev.variantSku)].filter((sku) => allowed.has(sku));
        next.variantSku = kept;
      }
      return next;
    });
  };

  const handleToggleField = (field: string) => {
    setSelectedFields((prev) =>
      prev.includes(field) ? prev.filter((f) => f !== field) : [...prev, field]
    );
  };

  const isAllSelected =
    availableFields.length > 0 && selectedFields.length === availableFields.length;

  const handleSelectAll = () => {
    setSelectedFields(isAllSelected ? [] : [...availableFields]);
  };

  const handleBlankTemplateClick = async () => {
    try {
      setIsDownloading(true);
      await handleDownloadBlankTemplate(profile);
    } finally {
      setIsDownloading(false);
    }
  };

  const handleDownloadClick = async () => {
    if (availableFields.length > 0 && selectedFields.length === 0) {
      toast.warning("Please select at least one field to export.");
      return;
    }
    const nonFixedSelected = selectedFields.filter((f) => !fixedFields.includes(f));
    if (availableFields.length > 0 && fixedFields.length > 0 && nonFixedSelected.length === 0) {
      toast.warning(`Please select at least one field to update alongside ${fixedFields.join(" & ")}.`);
      return;
    }

    if (section.filterKeys.length > 0) {
      const hasFilterSelected = section.filterKeys.some((key) => {
        const val = filters[key];
        return Array.isArray(val) ? val.length > 0 : Boolean(val && val !== "All");
      });
      if (!hasFilterSelected) {
        toast.error("Please select at least one filter first, then download.");
        return;
      }
    }

    try {
      setIsDownloading(true);
      await handleDownloadFilteredData({
        profile,
        sectionId: section.id,
        selectedFields: [...fixedFields, ...nonFixedSelected],
        filters,
      });
    } finally {
      setIsDownloading(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsUploading(true);
      const res = await runWithProgress(file.name, () =>
        handleUploadFile({
          profile,
          sectionId: section.id,
          file,
          selectedFields,
        })
      );
      if (res.success) {
        toast.success(res.message);
      } else {
        toast.error(res.message || "Failed to process file.");
      }
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to upload file.");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return (
    <>
      <ExcelUploadProgressModal
        isOpen={progressState.isOpen}
        progress={progressState.progress}
        currentStage={progressState.currentStage}
        fileName={progressState.fileName}
        title={`Uploading ${section.title}`}
        subtitle="Processing your Excel spreadsheet & syncing records in real-time."
      />
      <div
        data-dropdown-boundary
        className={cn(
        "rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm mb-3 sm:mb-3.5 transition-all hover:border-[#E8C16D]/40 dark:hover:border-white/[0.14]",
        activeDropdownKey
          ? "relative z-50 overflow-visible"
          : isOpen
          ? "relative z-10 overflow-visible"
          : "relative z-0 overflow-hidden"
      )}>
      {/* Clean Accordion Header matching screenshots & OrderOS theme */}
      <div
        className={cn(
          "flex items-center justify-between px-4 sm:px-6 py-3.5 sm:py-4 cursor-pointer select-none transition-colors",
          isOpen
            ? "rounded-t-2xl sm:rounded-t-3xl border-b border-[#E7E0D2]/60 dark:border-white/[0.06] hover:bg-slate-50/60 dark:hover:bg-white/[0.02]"
            : "rounded-2xl sm:rounded-3xl hover:bg-slate-50/60 dark:hover:bg-white/[0.02]"
        )}
        onClick={() => {
          if (isOpen) {
            setActiveDropdownKey(null);
          }
          setIsOpen(!isOpen);
        }}
      >
        <span className="text-sm sm:text-base font-bold text-[#0A0E1A] dark:text-slate-100 truncate pr-2">
          {section.title}
        </span>

        <div className="grid h-6 w-6 place-items-center text-slate-400 dark:text-slate-400 shrink-0 ml-1">
          {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </div>
      </div>

      {/* Accordion Body matching screenshots & OrderOS theme for Light and Dark mode */}
      {isOpen && (
        <div className="px-4 sm:px-6 pb-5 sm:pb-6 pt-5 space-y-4 sm:space-y-5 animate-in fade-in duration-150 rounded-b-2xl sm:rounded-b-3xl">
          {section.isCreate ? (
            <div className="flex flex-wrap items-center gap-2 sm:gap-3 pt-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={handleBlankTemplateClick}
                disabled={isDownloading}
                className="group inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-2xl border border-[#E8C16D]/60 dark:border-white/[0.15] bg-[#FEFAEE] dark:bg-[#080B11] text-[#6A4D1D] dark:text-[#E8C16D] px-2.5 min-[375px]:px-3.5 sm:px-6 py-2 sm:py-2.5 min-h-[40px] sm:h-11 text-xs sm:text-sm font-bold shadow-xs hover:bg-[#FDF2D1] hover:border-[#E8C16D] hover:text-[#4A3514] dark:hover:bg-[#E8C16D] dark:hover:text-[#0A0E1A] ring-1 ring-[#E8C16D]/20 dark:ring-0 active:scale-[0.98] cursor-pointer transition-all disabled:opacity-60 flex-1 sm:flex-initial min-w-0 whitespace-nowrap"
              >
                {isDownloading ? (
                  <Loader2 className="h-3.5 w-3.5 min-[375px]:h-4 min-[375px]:w-4 animate-spin text-[#B88728] dark:text-[#E8C16D] group-hover:text-[#4A3514] dark:group-hover:text-[#0A0E1A] shrink-0" />
                ) : (
                  <Download className="h-3.5 w-3.5 min-[375px]:h-4 min-[375px]:w-4 text-[#B88728] dark:text-[#E8C16D] group-hover:text-[#4A3514] dark:group-hover:text-[#0A0E1A] shrink-0" />
                )}
                <span>Blank Template</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                className="inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] active:scale-[0.97] text-[#0A0E1A] px-2.5 min-[375px]:px-4 sm:px-6 py-2 sm:py-2.5 min-h-[40px] sm:h-11 text-xs sm:text-sm font-bold shadow-sm cursor-pointer transition-all disabled:opacity-60 flex-1 sm:flex-initial min-w-0 whitespace-nowrap"
              >
                {isUploading ? (
                  <Loader2 className="h-3.5 w-3.5 min-[375px]:h-4 min-[375px]:w-4 animate-spin text-[#0A0E1A] shrink-0" />
                ) : (
                  <Upload className="h-3.5 w-3.5 min-[375px]:h-4 min-[375px]:w-4 text-[#0A0E1A] shrink-0" />
                )}
                <span>Upload</span>
              </button>
            </div>
          ) : (
            <>
              {/* Fields Section with horizontal divider */}
              {availableFields.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      Fields.
                    </span>
                    <div className="h-px flex-1 bg-slate-200 dark:bg-white/[0.08]" />
                  </div>

                  <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400 px-0.5">
                    <span>Field.</span>
                    <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={isAllSelected}
                        onChange={handleSelectAll}
                        className="h-3.5 w-3.5 rounded border-slate-300 dark:border-white/[0.2] text-[#B88728] focus:ring-0 cursor-pointer"
                      />
                      <span className="text-xs text-slate-700 dark:text-slate-300 font-medium">Select All</span>
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 pt-0.5">
                    {availableFields.map((field) => {
                      const isFixed = fixedFields.includes(field);
                      const isSelected = selectedFields.includes(field);
                      return (
                        <button
                          key={field}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => handleToggleField(field)}
                          className={cn(
                            "inline-flex items-center gap-1 sm:gap-1.5 px-2.5 py-1 text-[11px] sm:px-3 sm:py-1.5 sm:text-xs rounded-2xl transition-all select-none border",
                            isSelected
                              ? "bg-[#FFF9EC] dark:bg-transparent border-[#B88728] dark:border-white text-[#B88728] dark:text-white font-semibold shadow-2xs"
                              : "bg-white dark:bg-[#1A1D27] border-slate-300 dark:border-white/[0.08] text-slate-700 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-500",
                            "cursor-pointer"
                          )}
                        >
                          {isSelected && <Check className="h-3 w-3 stroke-[2.5]" />}
                          <span>{field}</span>
                          {isFixed && (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-md bg-[#B88728]/15 dark:bg-white/10 text-[#8B651B] dark:text-[#E8C16D] uppercase tracking-wider ml-0.5">
                              Included in Excel
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Filters Section with horizontal divider */}
              {section.filterKeys.length > 0 && (
                <div className="space-y-3 pt-2">
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      Filters.
                    </span>
                    <div className="h-px flex-1 bg-slate-200 dark:bg-white/[0.08]" />
                  </div>

                  <div className="grid grid-cols-1 min-[425px]:grid-cols-2 lg:grid-cols-3 gap-3">
                    {section.filterKeys.map((filterKey) => {
                      const label =
                        filterKey === "masterSku"
                          ? "Master SKU"
                          : filterKey === "variantSku"
                          ? "Variant SKU"
                          : filterKey === "subCategory"
                          ? "Sub Category"
                          : filterKey === "warehouse"
                          ? "Warehouse"
                          : filterKey.charAt(0).toUpperCase() + filterKey.slice(1);
                      const options = filterKey === "variantSku" ? variantOptions : getOptionsForFilterKey(filterKey);
                      const currentVal = filters[filterKey] ?? "";

                      const isMulti = true;

                      if (isMulti) {
                        const selectedArray = Array.isArray(currentVal)
                          ? currentVal
                          : !currentVal
                          ? []
                          : [currentVal];

                        return (
                          <div key={filterKey} className="flex flex-col gap-1.5 min-w-0 sm:flex-row sm:items-center sm:gap-1.5 text-xs">
                            <span className="text-slate-500 dark:text-slate-400 font-medium sm:w-20 sm:shrink-0 truncate">
                              {label}
                            </span>
                            <ThemeMultiSelectFilter
                              value={selectedArray}
                              onChange={(val) => handleFilterChange(filterKey, val)}
                              options={options}
                              placeholder={`Select ${label}`}
                              className="w-full sm:flex-1 sm:min-w-0"
                              buttonClassName="h-10 sm:h-11 w-full px-3.5 text-xs sm:text-sm rounded-2xl bg-white dark:bg-[#131622] border border-[#E7E0D2] dark:border-white/[0.08] text-slate-800 dark:text-white font-medium hover:border-[#E8C16D] dark:hover:border-[#F5C451]/50 shadow-xs"
                              onOpenChange={(open) => setActiveDropdownKey((prev) => (open ? filterKey : prev === filterKey ? null : prev))}
                            />
                          </div>
                        );
                      }

                      return (
                        <div key={filterKey} className="flex flex-col gap-1.5 min-w-0 sm:flex-row sm:items-center sm:gap-1.5 text-xs">
                          <span className="text-slate-500 dark:text-slate-400 font-medium sm:w-20 sm:shrink-0 truncate">
                            {label}
                          </span>
                          <ThemeSelectDropdown
                            value={typeof currentVal === "string" ? currentVal : ""}
                            placeholder={`Select ${label}`}
                            showAllLabel
                            onChange={(val) => handleFilterChange(filterKey, val)}
                            options={options as ThemeSelectOption[]}
                            className="w-full sm:flex-1 sm:min-w-0"
                            buttonClassName="h-10 sm:h-11 w-full px-3.5 text-xs sm:text-sm rounded-2xl bg-white dark:bg-[#131622] border border-[#E7E0D2] dark:border-white/[0.08] text-slate-800 dark:text-white font-medium hover:border-[#E8C16D] dark:hover:border-[#F5C451]/50 shadow-xs"
                            onOpenChange={(open) => setActiveDropdownKey((prev) => (open ? filterKey : prev === filterKey ? null : prev))}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Action Buttons matching OrderOS theme */}
              <div className="flex flex-wrap items-center gap-2 sm:gap-3 pt-3 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={handleDownloadClick}
                  disabled={isDownloading}
                className="group inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-2xl border border-[#E8C16D]/60 dark:border-white/[0.15] bg-[#FEFAEE] dark:bg-[#080B11] text-[#6A4D1D] dark:text-[#E8C16D] px-2.5 min-[375px]:px-3.5 sm:px-6 py-2 sm:py-2.5 min-h-[40px] sm:h-11 text-xs sm:text-sm font-bold shadow-xs hover:bg-[#FDF2D1] hover:border-[#E8C16D] hover:text-[#4A3514] dark:hover:bg-[#E8C16D] dark:hover:text-[#0A0E1A] ring-1 ring-[#E8C16D]/20 dark:ring-0 active:scale-[0.98] cursor-pointer transition-all disabled:opacity-60 flex-1 sm:flex-initial min-w-0 whitespace-nowrap"
              >
                {isDownloading ? (
                  <Loader2 className="h-3.5 w-3.5 min-[375px]:h-4 min-[375px]:w-4 animate-spin text-[#B88728] dark:text-[#E8C16D] group-hover:text-[#4A3514] dark:group-hover:text-[#0A0E1A] shrink-0" />
                ) : (
                  <Download className="h-3.5 w-3.5 min-[375px]:h-4 min-[375px]:w-4 text-[#B88728] dark:text-[#E8C16D] group-hover:text-[#4A3514] dark:group-hover:text-[#0A0E1A] shrink-0" />
                  )}
                  <span>Download</span>
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploading}
                className="inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] active:scale-[0.97] text-[#0A0E1A] px-2.5 min-[375px]:px-4 sm:px-6 py-2 sm:py-2.5 min-h-[40px] sm:h-11 text-xs sm:text-sm font-bold shadow-sm cursor-pointer transition-all disabled:opacity-60 flex-1 sm:flex-initial min-w-0 whitespace-nowrap"
              >
                {isUploading ? (
                  <Loader2 className="h-3.5 w-3.5 min-[375px]:h-4 min-[375px]:w-4 animate-spin text-[#0A0E1A] shrink-0" />
                ) : (
                  <Upload className="h-3.5 w-3.5 min-[375px]:h-4 min-[375px]:w-4 text-[#0A0E1A] shrink-0" />
                  )}
                  <span>Upload & Update</span>
                </button>
              </div>
            </>
          )}

          <input aria-label="Upload file"
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept=".xlsx, .xls, .csv"
            className="hidden"
          />
        </div>
      )}
    </div>
    </>
  );
}
