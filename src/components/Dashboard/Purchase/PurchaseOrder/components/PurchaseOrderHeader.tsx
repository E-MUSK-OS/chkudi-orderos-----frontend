"use client";

import React from "react";
import { Download, ShoppingBag } from "lucide-react";

interface PurchaseOrderHeaderProps {
  onDownload: () => void;
  onCreateOrder?: () => void;
}

export default function PurchaseOrderHeader({
  onDownload,
  onCreateOrder,
}: PurchaseOrderHeaderProps) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 bg-white dark:bg-[#0F1626] rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] shadow-xs">
      <div className="flex items-center gap-3.5 sm:gap-4 min-w-0 flex-1">
        <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
          <ShoppingBag className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7 stroke-[2]" />
        </div>
        <div className="space-y-1.5 min-w-0 flex-1">
          <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black tracking-tight text-[#0A0E1A] dark:text-white truncate">
            Order [ Purchase Product ]
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Manage purchase finishgood orders
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2.5 sm:gap-3 w-full sm:w-auto shrink-0">
        <button
          type="button"
          onClick={onDownload}
          className="inline-flex w-full sm:w-auto items-center justify-center gap-2 h-10 sm:h-11 px-4 rounded-2xl text-xs sm:text-sm font-bold border border-[#E8C16D] dark:border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] hover:bg-[#FFF3D6] dark:hover:bg-[#262014] transition-all shadow-xs cursor-pointer active:scale-[0.98]"
        >
          <Download className="w-4 h-4" />
          <span>Download</span>
        </button>
      </div>
    </div>
  );
}
