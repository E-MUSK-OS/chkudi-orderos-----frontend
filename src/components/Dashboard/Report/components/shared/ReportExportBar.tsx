"use client";

import React from "react";
import { FileSpreadsheet, FileText, X } from "lucide-react";

interface ReportExportBarProps {
  open: boolean;
  rowCount: number;
  onClose: () => void;
  onExportExcel: () => void;
  onExportPdf: () => void;
}

export default function ReportExportBar({
  open,
  rowCount,
  onClose,
  onExportExcel,
  onExportPdf,
}: ReportExportBarProps) {
  if (!open || rowCount <= 0) return null;

  return (
    <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 flex items-center gap-1.5 px-2.5 py-2 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white/95 dark:bg-[#0F1626]/95 backdrop-blur-md shadow-xl">
      <button
        type="button"
        onClick={onClose}
        className="inline-flex items-center gap-2 h-8 px-3 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FEFAEE]/60 dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer transition"
        title="Close export bar"
      >
        <span>{rowCount} rows</span>
        <X className="w-3.5 h-3.5 text-slate-400" />
      </button>

      <button
        type="button"
        onClick={onExportExcel}
        className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-3.5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer transition"
      >
        <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
        <span>Export Excel</span>
      </button>

      <button
        type="button"
        onClick={onExportPdf}
        className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-3.5 rounded-2xl bg-[#E8C16D] hover:bg-[#d9b25d] text-xs font-bold text-[#0A0E1A] shadow-xs cursor-pointer transition"
      >
        <FileText className="w-3.5 h-3.5" />
        <span>Export PDF</span>
      </button>
    </div>
  );
}
