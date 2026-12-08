"use client";

import { useState } from "react";
import { Download, FileSpreadsheet, Loader2, Upload } from "lucide-react";
import SearchBar from "@/components/ui/SearchBar";
import {
  downloadDemoSheet,
  downloadAllRecordsSheet,
} from "../utils/skuExcelUtils";

interface Props {
  search: string;
  onSearchChange: (value: string) => void;
  total: number;
  onImport: () => void;
  onGenerateSheet: () => void;
}

export default function Toolbar({
  search,
  onSearchChange,
  total,
  onImport,
  onGenerateSheet,
}: Props) {
  const [isExporting, setIsExporting] = useState(false);

  const handleExport = async () => {
    if (total > 0) {
      setIsExporting(true);
      try {
        await downloadAllRecordsSheet(search);
      } finally {
        setIsExporting(false);
      }
    } else {
      await downloadDemoSheet();
    }
  };

  return (
    <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 sm:p-4 shadow-sm flex flex-col xl:flex-row xl:items-center justify-between gap-3 sm:gap-4">
      {/* Left side: Searchbar matching allui.md */}
      <SearchBar
        value={search}
        onChange={onSearchChange}
        placeholder="Search Short SKU, Full SKU, Barcode SKU..."
        ariaLabel="Search Short SKU, Full SKU, Barcode SKU"
        className="w-full xl:max-w-md sm:w-80 md:w-96 lg:w-[420px] flex-initial"
      />

      {/* Right side: Total and Action Buttons */}
      <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 shrink-0">
        {/* Total Badge */}
        <div className="inline-flex h-10 sm:h-11 items-center gap-2 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-slate-50/80 dark:bg-white/[0.04] px-3.5 sm:px-4 shadow-xs">
          <span className="text-xs sm:text-sm font-semibold text-slate-500 dark:text-slate-400">Total:</span>
          <span className="rounded-lg bg-[#0A0E1A] dark:bg-[#131926] px-2.5 py-0.5 text-xs sm:text-sm font-bold text-[#E8C16D] dark:text-[#F5C451]">
            {total}
          </span>
        </div>

        {/* Generate Sheet */}
        <button
          type="button"
          onClick={onGenerateSheet}
          className="inline-flex h-10 sm:h-11 items-center justify-center gap-2 rounded-2xl border border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#E8C16D]/10 px-3.5 sm:px-4 text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-[#F5C451] transition-all shadow-xs hover:bg-[#FFF3D6] dark:hover:bg-[#E8C16D]/20 ring-2 ring-[#E8C16D]/30 active:scale-[0.98] cursor-pointer"
        >
          <FileSpreadsheet className="h-4 w-4 text-[#B88728] dark:text-[#F5C451]" />
          <span>Generate Sheet</span>
        </button>

        {/* Download Sheet / Demo Sheet */}
        {total > 0 ? (
          <button
            type="button"
            disabled={isExporting}
            onClick={handleExport}
            className="inline-flex h-10 sm:h-11 items-center justify-center gap-2 rounded-2xl border border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#E8C16D]/10 px-3.5 sm:px-4 text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-[#F5C451] transition-all shadow-xs hover:bg-[#FFF3D6] dark:hover:bg-[#E8C16D]/20 ring-2 ring-[#E8C16D]/30 active:scale-[0.98] cursor-pointer disabled:opacity-60"
          >
            {isExporting ? (
              <Loader2 className="h-4 w-4 animate-spin text-[#B88728] dark:text-[#F5C451]" />
            ) : (
              <Download className="h-4 w-4 text-[#B88728] dark:text-[#F5C451]" />
            )}
            <span>Download Sheet</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex h-10 sm:h-11 items-center justify-center gap-2 rounded-2xl border border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#E8C16D]/10 px-3.5 sm:px-4 text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-[#F5C451] transition-all shadow-xs hover:bg-[#FFF3D6] dark:hover:bg-[#E8C16D]/20 ring-2 ring-[#E8C16D]/30 active:scale-[0.98] cursor-pointer"
            title="Download sample Excel template"
          >
            <Download className="h-4 w-4 text-[#B88728] dark:text-[#F5C451]" />
            <span>Demo Sheet</span>
          </button>
        )}

        {/* Import Excel */}
        <button
          type="button"
          onClick={onImport}
          className="inline-flex h-10 sm:h-11 items-center justify-center gap-2 rounded-2xl border border-transparent bg-[#E8C16D] px-4 sm:px-5 text-xs sm:text-sm font-bold text-[#0A0E1A] transition-all shadow-xs hover:bg-[#d4af5a] active:scale-[0.98] cursor-pointer"
        >
          <Upload className="h-4 w-4" />
          <span>Import Excel</span>
        </button>
      </div>
    </div>
  );
}
