"use client";

import React from "react";
import { Upload } from "lucide-react";

export default function RequestedPOHeader() {
  return (
    <div className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="space-y-1.5 min-w-0 max-w-2xl">
          {/* Breadcrumb matching Product Analytics Amazon */}

          <div className="flex items-center gap-2.5 pt-0.5">
            <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/30 shrink-0 shadow-xs space-y-1.5">
              <Upload className="h-5 w-5 stroke-[2.2]" />
            </div>
            <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black tracking-tight text-[#0A0E1A] dark:text-white">
              Upload Requested PO
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Upload and manage requested purchase orders for webstores.
          </p>
        </div>
      </div>
    </div>
  );
}
