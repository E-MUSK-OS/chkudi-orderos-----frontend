"use client";

import React from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, ArrowRight, Check, RotateCcw, X } from "lucide-react";
import type { UnmatchedExcelOrder } from "../utils/validateExcelAgainstZpl";

interface ExcelMismatchModalProps {
  open: boolean;
  matchedCount: number;
  totalExcelRows: number;
  unmatchedOrders: UnmatchedExcelOrder[];
  onContinue: () => void;
  onReuploadExcel: () => void;
}

function StatusBadge({ available }: { available: boolean }) {
  return available ? (
    <span
      className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/50"
      title="Available"
    >
      <Check className="h-3.5 w-3.5 stroke-[2.5]" />
    </span>
  ) : (
    <span
      className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800/50"
      title="Not Found"
    >
      <X className="h-3.5 w-3.5 stroke-[2.5]" />
    </span>
  );
}

export default function ExcelMismatchModal({
  open,
  matchedCount,
  totalExcelRows,
  unmatchedOrders,
  onContinue,
  onReuploadExcel,
}: ExcelMismatchModalProps) {
  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/60 p-3 sm:p-4 backdrop-blur-xs">
      <div className="w-full max-w-4xl overflow-hidden rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] shadow-2xl">
        {/* Header */}
        <div className="flex items-start gap-3 border-b border-[#E7E0D2]/70 dark:border-white/[0.08] bg-[#FFFDF8] dark:bg-[#0F1626] p-4 sm:p-6">
          <div className="grid h-10 w-10 sm:h-11 sm:w-11 shrink-0 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/40">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-base sm:text-lg font-bold text-[#0A0E1A] dark:text-white">
              Unmatched Orders Detected ({unmatchedOrders.length})
            </h3>
            <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              {matchedCount} of {totalExcelRows} Excel order(s) matched and will be saved to Marketing SaaS. Review the unmatched orders below before continuing.
            </p>
          </div>
        </div>

        {/* Unmatched Orders Table */}
        <div className="max-h-[52vh] overflow-auto p-4 sm:p-6 bg-white dark:bg-[#0F1626]">
          <div className="overflow-x-auto rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF8F5] dark:bg-[#080B11] text-slate-700 dark:text-slate-300 border-b border-[#E7E0D2] dark:border-white/[0.08]">
                <tr>
                  <th className="px-3 py-2.5 font-bold whitespace-nowrap">Order ID</th>
                  <th className="px-3 py-2.5 font-bold whitespace-nowrap">Invoice No</th>
                  <th className="px-3 py-2.5 font-bold whitespace-nowrap">Tracking ID</th>
                  <th className="px-3 py-2.5 font-bold whitespace-nowrap">SKU</th>
                  <th className="px-3 py-2.5 font-bold whitespace-nowrap">Customer</th>
                  <th className="px-3 py-2.5 font-bold text-center whitespace-nowrap">Combined</th>
                  <th className="px-3 py-2.5 font-bold text-center whitespace-nowrap">Excel</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E0D2]/60 dark:divide-white/[0.06]">
                {unmatchedOrders.map((row, idx) => (
                  <tr
                    key={`${row.orderId}_${row.trackingId}_${idx}`}
                    className="hover:bg-[#FFFDF8] dark:hover:bg-white/[0.02] transition-colors"
                  >
                    <td className="px-3 py-2.5 font-semibold text-[#0A0E1A] dark:text-white whitespace-nowrap">
                      {row.orderId}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {row.invoiceNo}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {row.trackingId}
                    </td>
                    <td className="px-3 py-2.5 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {row.sku}
                    </td>
                    <td className="px-3 py-2.5 text-slate-600 dark:text-slate-400 max-w-[160px] truncate">
                      {row.shipToName}
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <StatusBadge available={row.inCombined} />
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <StatusBadge available={row.inExcel} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 border-t border-[#E7E0D2]/70 dark:border-white/[0.08] bg-[#FAF8F5] dark:bg-[#080B11]/80 p-4 sm:px-6">
          <button
            type="button"
            onClick={onReuploadExcel}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] px-4 text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] transition cursor-pointer"
          >
            <RotateCcw className="h-4 w-4 text-[#B88728] dark:text-[#E8C16D]" />
            <span>Re-upload Latest Excel</span>
          </button>

          <button
            type="button"
            onClick={onContinue}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#E8C16D] px-5 text-xs sm:text-sm font-bold text-[#0A0E1A] hover:bg-[#d4af5a] transition cursor-pointer shadow-xs"
          >
            <span>Continue</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
