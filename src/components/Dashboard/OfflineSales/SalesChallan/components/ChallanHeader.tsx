"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { Plus, Save, ArrowLeft, FileSpreadsheet, Download, Upload } from "lucide-react";
import DownloadDropdown, { DownloadOption } from "@/components/ui/DownloadDropdown";

interface ChallanHeaderProps {
  viewMode: "list" | "create" | "edit";
  onAddNew?: () => void;
  onBack?: () => void;
  onSave?: () => void;
  onDownloadAll?: () => void;
  onDownloadSkuWise?: () => void;
  saving?: boolean;
}

export default function ChallanHeader({
  viewMode,
  onAddNew,
  onBack,
  onSave,
  onDownloadAll,
  onDownloadSkuWise,
  saving = false,
}: ChallanHeaderProps) {
  const router = useRouter();
  const downloadOptions: DownloadOption[] = [
    ...(onDownloadAll
      ? [
        {
          id: "all",
          label: "Download",
          onClick: onDownloadAll,
        },
      ]
      : []),
    ...(onDownloadSkuWise
      ? [
        {
          id: "sku-wise",
          label: "Download SKU Wise",
          onClick: onDownloadSkuWise,
        },
      ]
      : []),
  ];

  return (
    <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm">
      <div
        className={
          viewMode === "list"
            ? "flex flex-col gap-3.5 md:grid md:grid-cols-[1fr_auto] md:items-center xl:flex xl:flex-row xl:items-center xl:justify-between"
            : "flex flex-col gap-3.5 md:flex-row md:items-center md:justify-between"
        }
      >
        {/* Title & Badge */}
        <div className="flex items-center gap-3 min-w-0 md:col-start-1 md:row-start-1 xl:flex-1">
          <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
            <FileSpreadsheet className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
          </div>

          <div className="min-w-0 flex-1 space-y-1">
            <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black tracking-tight text-[#0A0E1A] dark:text-white truncate">
              {viewMode === "create"
                ? "Create Sales Challan"
                : viewMode === "edit"
                  ? "Edit Sales Challan"
                  : "Sales Challan"}
            </h1>

            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              {viewMode === "list"
                ? "Sales • Manage sales delivery notes, parties, and dispatches."
                : "Enter consignment details, recipient party, item quantities, and delivery terms."}
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        {viewMode === "list" ? (
          <>
            <button
              type="button"
              onClick={onAddNew}
              className="inline-flex w-full md:col-start-2 md:row-start-1 xl:order-3 xl:w-auto items-center justify-center gap-1.5 rounded-2xl border border-transparent bg-[#E8C16D] px-3.5 xl:px-5 h-10 xl:h-11 text-xs xl:text-sm font-bold text-[#0A0E1A] transition-all shadow-xs hover:bg-[#d4af5a] active:scale-[0.98] cursor-pointer shrink-0 whitespace-nowrap"
            >
              <Plus size={18} />
              <span>New Challan</span>
            </button>

            <div className="grid grid-cols-2 gap-2 w-full md:col-span-2 md:row-start-2 md:flex md:items-center md:justify-end xl:col-span-1 xl:row-start-1 xl:order-2 xl:w-auto shrink-0">
              {downloadOptions.length > 0 && (
                <DownloadDropdown
                  options={downloadOptions}
                  label="Download"
                  className="w-full md:w-auto"
                  buttonClassName="w-full md:w-auto justify-center"
                />
              )}

              <button
                type="button"
                onClick={() => router.push("/dashboard/settings/upload-excel?tab=salesChallan")}
                className="inline-flex w-full md:w-auto min-w-0 items-center justify-center gap-1.5 rounded-2xl border border-[#E8C16D] dark:border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] px-3 xl:px-4 h-10 xl:h-11 text-xs xl:text-sm font-bold text-[#0A0E1A] dark:text-[#E8C16D] transition-all shadow-xs hover:bg-[#FFF3D6] dark:hover:bg-[#262014] ring-2 ring-[#E8C16D]/30 active:scale-[0.98] cursor-pointer whitespace-nowrap"
              >
                <Upload size={16} className="text-[#B88728] dark:text-[#E8C16D] shrink-0" />
                <span>Import</span>
              </button>
            </div>
          </>
        ) : (
          <div className="flex flex-wrap md:flex-nowrap items-center gap-2 lg:gap-2.5 w-full md:w-auto shrink-0">
            <>
              <button
                type="button"
                onClick={onBack}
                className="inline-flex flex-1 md:flex-none items-center justify-center gap-1.5 rounded-2xl border border-[#E8C16D] dark:border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] px-3 xl:px-4 h-10 md:h-9 lg:h-10 xl:h-11 text-xs xl:text-sm font-bold text-[#0A0E1A] dark:text-[#E8C16D] transition-all shadow-xs hover:bg-[#FFF3D6] dark:hover:bg-[#262014] ring-2 ring-[#E8C16D]/30 active:scale-[0.98] cursor-pointer whitespace-nowrap"
              >
                <ArrowLeft size={16} className="text-[#B88728] dark:text-[#E8C16D] shrink-0" />
                <span>Back to List</span>
              </button>

              {onDownloadAll && (
                <button
                  type="button"
                  onClick={onDownloadAll}
                  className="inline-flex flex-1 md:flex-none items-center justify-center gap-1.5 rounded-2xl border border-[#E8C16D] dark:border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] px-3 xl:px-4 h-10 md:h-9 lg:h-10 xl:h-11 text-xs xl:text-sm font-bold text-[#0A0E1A] dark:text-[#E8C16D] transition-all shadow-xs hover:bg-[#FFF3D6] dark:hover:bg-[#262014] ring-2 ring-[#E8C16D]/30 active:scale-[0.98] cursor-pointer whitespace-nowrap"
                >
                  <Download size={16} className="text-[#B88728] dark:text-[#E8C16D] shrink-0" />
                  <span>Export</span>
                </button>
              )}

              <button
                type="button"
                onClick={onSave}
                disabled={saving}
                className="inline-flex flex-1 md:flex-none items-center justify-center gap-1.5 rounded-2xl border border-transparent bg-[#E8C16D] px-4 xl:px-6 h-10 md:h-9 lg:h-10 xl:h-11 text-xs xl:text-sm font-bold text-[#0A0E1A] transition-all shadow-xs hover:bg-[#d4af5a] active:scale-[0.98] cursor-pointer shrink-0 disabled:opacity-50 whitespace-nowrap"
              >
                <Save size={18} />
                <span>{saving ? "Saving..." : "Save Challan"}</span>
              </button>
            </>
          </div>
        )}
      </div>
    </section>
  );
}
