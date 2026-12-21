"use client";

import { Plus, Download, Package } from "lucide-react";
import { usePagePermissions } from "@/utils/pagePermissions";
import VendorProductImport from "./VendorProductImport";

interface Props {
  showVendorImport: boolean;
  onAddProduct: () => void;
  buttonLabel?: string;
  onDownloadDemoSheet?: () => void;
  demoSheetLabel?: string;
}

export default function ProductHeader({
  showVendorImport,
  onAddProduct,
  buttonLabel = "Add Product",
  onDownloadDemoSheet,
  demoSheetLabel = "Demo Sheet",
}: Props) {
  const { canCreate } = usePagePermissions("settings/manage-product");

  return (
    <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
      <div className="flex items-center gap-3.5 sm:gap-4 min-w-0 max-w-2xl">
        <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
          <Package className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
        </div>
        <div className="space-y-1.5 min-w-0">
          <div className="flex items-center gap-2.5 space-y-1.5">
            <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black tracking-tight text-[#0A0E1A] dark:text-white">
              Product Profile
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Manage all your product profiles, brands and categories from one place for inventory, order processing and marketplace integrations.
          </p>
        </div>
      </div>

      <div className="flex flex-row flex-wrap items-center gap-2 sm:gap-2.5 w-full xl:w-auto xl:justify-end xl:max-w-[65%] shrink-0">
        {canCreate && showVendorImport && <VendorProductImport />}
        {onDownloadDemoSheet && (
          <button
            type="button"
            onClick={onDownloadDemoSheet}
            className="inline-flex flex-1 sm:flex-initial w-auto min-h-[40px] sm:min-h-[44px] items-center justify-center gap-1.5 sm:gap-2 rounded-2xl border border-[#E7E0D2] bg-white hover:bg-slate-50 px-3 sm:px-5 py-1.5 sm:py-2 text-xs sm:text-sm font-bold text-[#0A0E1A] shadow-xs transition-all active:scale-[0.98] cursor-pointer dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white dark:hover:bg-white/[0.04]"
            title="Download demo Excel sheet"
          >
            <Download className="h-4 w-4 text-[#B88728] dark:text-[#F5C451]" />
            <span>{demoSheetLabel}</span>
          </button>
        )}

        {canCreate && (
          <button
            type="button"
            onClick={onAddProduct}
            className="inline-flex flex-1 sm:flex-initial w-auto min-h-[40px] sm:min-h-[44px] items-center justify-center gap-1.5 sm:gap-2 rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] px-3 sm:px-5 py-1.5 sm:py-2 text-xs sm:text-sm font-bold text-[#0A0E1A] shadow-sm transition-all active:scale-[0.97] cursor-pointer shrink-0"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            <span>{buttonLabel}</span>
          </button>
        )}
      </div>
    </div>
  );
}
