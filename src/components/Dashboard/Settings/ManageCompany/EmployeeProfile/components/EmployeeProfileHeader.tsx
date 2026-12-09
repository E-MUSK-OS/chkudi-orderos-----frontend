"use client";

import React from "react";
import Link from "next/link";
import { Plus, Users, FileSpreadsheet } from "lucide-react";

export default function EmployeeProfileHeader() {
  return (
    <div className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        {/* Title & Breadcrumbs matching Ledger Book & Company Profile theme */}
        <div className="flex items-center gap-3.5 sm:gap-4 min-w-0 max-w-2xl">
          <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
            <Users className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
          </div>
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-3 space-y-1.5">
              <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black tracking-tight text-[#0A0E1A] dark:text-white truncate">
                Employee Profile
              </h1>
            </div>

            {/* One line page description */}
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium ml-0.5 sm:ml-1">
              Manage employee profiles, emergency contacts, identity documents, and credentials.
            </p>
          </div>
        </div>

        {/* Action Button matching theme */}
        <div className="grid grid-cols-2 md:flex items-center gap-2 sm:gap-3 w-full md:w-auto shrink-0">
          <Link
            href="/dashboard/settings/upload-excel?tab=employee"
            className="inline-flex w-full md:w-auto min-h-[40px] sm:min-h-[44px] items-center justify-center gap-2 rounded-2xl border border-[#E8C16D]/60 dark:border-white/[0.15] bg-[#FEFAEE] dark:bg-[#080B11] px-3 sm:px-5 py-1.5 sm:py-2.5 text-xs sm:text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] transition-all hover:bg-[#FDF2D1] hover:border-[#E8C16D] hover:text-[#4A3514] dark:hover:bg-[#E8C16D] dark:hover:text-[#0A0E1A] ring-1 ring-[#E8C16D]/20 dark:ring-0 cursor-pointer shadow-xs whitespace-nowrap"
            title="Upload Excel"
          >
            <FileSpreadsheet size={16} className="shrink-0" />
            <span>Upload Excel</span>
          </Link>

          <Link
            href="/dashboard/setting/manage-company/employee-profile/new"
            className="inline-flex w-full md:w-auto h-10 sm:h-11 items-center justify-center gap-1.5 rounded-2xl border border-transparent bg-[#E8C16D] dark:bg-[#F5C451] px-3 sm:px-4 text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-[#080B11] transition-all shadow-xs hover:bg-[#d4af5a] dark:hover:bg-[#e0b040] active:scale-[0.98] cursor-pointer shrink-0 whitespace-nowrap"
          >
            <Plus size={18} strokeWidth={2.5} />
            <span>Create Employee</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
