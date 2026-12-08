"use client";

import React from "react";
import { Plus, Download, FilePlus2 } from "lucide-react";

interface CreditNoteListHeaderProps {
  onCreate: () => void;
  onDownload: () => void;
}

export default function CreditNoteListHeader({
  onCreate,
  onDownload,
}: CreditNoteListHeaderProps) {
  return (
    <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm">
      <div className="flex flex-col gap-3.5 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3 min-w-0 md:flex-1">
          <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-12 md:w-12 xl:h-14 xl:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
            <FilePlus2 className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-5 md:w-5 xl:h-7 xl:w-7" />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-base lg:text-lg xl:text-[26px] font-black tracking-tight text-[#0A0E1A] dark:text-white md:truncate">
              Credit Note [ Sale Return ]
            </h1>
            <p className="text-xs xl:text-sm text-slate-500 dark:text-slate-400">
              Manage sale return record
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 md:flex md:flex-nowrap items-center gap-2 w-full md:w-auto shrink-0">
          <button
            type="button"
            onClick={onDownload}
            className="inline-flex w-full md:w-auto h-10 md:h-9 lg:h-10 xl:h-11 items-center justify-center gap-2 rounded-2xl border border-[#E8C16D] dark:border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] px-3 xl:px-4 text-xs xl:text-sm font-bold text-[#0A0E1A] dark:text-[#E8C16D] transition-all shadow-xs hover:bg-[#FFF3D6] dark:hover:bg-[#262014] ring-2 ring-[#E8C16D]/30 active:scale-[0.98] cursor-pointer whitespace-nowrap"
          >
            <Download size={16} className="text-[#B88728] dark:text-[#E8C16D] shrink-0" />
            <span>Download</span>
          </button>

          <button
            type="button"
            onClick={onCreate}
            className="inline-flex w-full md:w-auto h-10 md:h-9 lg:h-10 xl:h-11 items-center justify-center gap-1.5 rounded-2xl border border-transparent bg-[#E8C16D] dark:bg-[#F5C451] px-3.5 xl:px-4 text-xs xl:text-sm font-bold text-[#0A0E1A] dark:text-[#080B11] transition-all shadow-xs hover:bg-[#d4af5a] dark:hover:bg-[#e0b040] active:scale-[0.98] cursor-pointer shrink-0 whitespace-nowrap"
          >
            <Plus size={18} />
            <span>Create</span>
          </button>
        </div>
      </div>
    </section>
  );
}
