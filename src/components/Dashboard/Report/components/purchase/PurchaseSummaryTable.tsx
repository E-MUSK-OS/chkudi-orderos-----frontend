"use client";

import React from "react";
import { PurchaseSummaryRow, PurchaseSummaryTotal } from "../../services/report.service";
import { fmtMoney } from "../shared/reportFormatters";

interface PurchaseSummaryTableProps {
  loading: boolean;
  selectedLabel: string;
  groupBy: "month-sku" | "sku";
  rows: PurchaseSummaryRow[];
  total: PurchaseSummaryTotal;
}

export default function PurchaseSummaryTable({
  loading,
  selectedLabel,
  groupBy,
  rows,
  total,
}: PurchaseSummaryTableProps) {
  return (
    <div className="flex-1 p-4 sm:p-5 flex flex-col">
      <div className="overflow-x-auto custom-scrollbar rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626]">
        <table className="w-full text-left border-collapse min-w-[920px] font-sans">
          <thead>
 <tr className="border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] text-xs sm:text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
 {groupBy === "month-sku" && <th className="py-2.5 sm:py-3 px-3 text-left">Month</th>}
 <th className="py-2.5 sm:py-3 px-3 text-left">SKU</th>
 <th className="py-2.5 sm:py-3 px-3 text-left">Source</th>
 <th className="py-2.5 sm:py-3 px-3 text-left">Purchase Qty</th>
 <th className="py-2.5 sm:py-3 px-3 text-left">Purchase Amount</th>
 <th className="py-2.5 sm:py-3 px-3 text-left">Return Qty</th>
 <th className="py-2.5 sm:py-3 px-3 text-left">Return Amount</th>
 <th className="py-2.5 sm:py-3 px-3 text-left">Net Qty</th>
 <th className="py-2.5 sm:py-3 px-3 text-left">Net Amount</th>
 </tr>
 </thead>
          <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.05] text-xs sm:text-sm bg-white dark:bg-[#0F1626]">
            {loading ? (
              <tr>
                <td
                  colSpan={groupBy === "month-sku" ? 9 : 8}
                  className="py-16 text-center text-slate-400"
                >
                  Loading {selectedLabel}...
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td
                  colSpan={groupBy === "month-sku" ? 9 : 8}
                  className="py-16 text-center text-slate-400"
                >
                  No purchase summary records found for the selected filters.
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr
                  key={r.key}
                  className="bg-white dark:bg-[#0F1626] hover:bg-[#FFFDF7] dark:hover:bg-white/[0.03] transition-colors"
                >
                  {groupBy === "month-sku" && (
                    <td className="py-2.5 px-3 whitespace-nowrap text-slate-600 dark:text-slate-300 font-medium text-left">
                      {r.month}
                    </td>
                  )}
                  <td className="py-2.5 px-3 whitespace-nowrap font-bold text-[#0A0E1A] dark:text-white text-left">
                    {r.sku}
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap text-slate-600 dark:text-slate-300 text-left">
                    {r.source}
                  </td>
                  <td className="py-2 px-3 text-left font-mono">
                    <div className="font-bold text-[#0A0E1A] dark:text-white">
                      {r.purchaseQty}
                    </div>
                    <div className="text-[10px] text-slate-400 uppercase">
                      {r.unit}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-left font-mono font-bold whitespace-nowrap text-[#0A0E1A] dark:text-white">
                    {fmtMoney(r.purchaseAmount)}
                  </td>
                  <td className="py-2 px-3 text-left font-mono">
                    <div className="font-bold text-slate-600 dark:text-slate-300">
                      {r.returnQty}
                    </div>
                    <div className="text-[10px] text-slate-400 uppercase">
                      {r.unit}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-left font-mono whitespace-nowrap text-slate-600 dark:text-slate-300">
                    {fmtMoney(r.returnAmount)}
                  </td>
                  <td className="py-2 px-3 text-left font-mono">
                    <div className="font-bold text-[#0A0E1A] dark:text-white">
                      {r.netQty}
                    </div>
                    <div className="text-[10px] text-slate-400 uppercase">
                      {r.unit}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-left font-mono font-bold whitespace-nowrap text-[#B88728] dark:text-[#E8C16D]">
                    {fmtMoney(r.netAmount)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
          {rows.length > 0 && (
            <tfoot>
              <tr className="border-t border-[#F5E6BE] bg-[#FEFAEE] dark:bg-[#080B11] text-xs sm:text-sm font-bold">
                <td
                  colSpan={groupBy === "month-sku" ? 3 : 2}
                  className="py-3 sm:py-3.5.5 px-3 text-emerald-600 dark:text-emerald-400"
                >
                  total: {total.count}
                </td>
                <td className="py-3 sm:py-3.5.5 px-3 text-left font-mono">
                  {total.purchaseQty.toLocaleString("en-IN")}
                </td>
                <td className="py-3 sm:py-3.5.5 px-3 text-left font-mono whitespace-nowrap">
                  {fmtMoney(total.purchaseAmount)}
                </td>
                <td className="py-3 sm:py-3.5.5 px-3 text-left font-mono">
                  {total.returnQty.toLocaleString("en-IN")}
                </td>
                <td className="py-3 sm:py-3.5.5 px-3 text-left font-mono whitespace-nowrap">
                  {fmtMoney(total.returnAmount)}
                </td>
                <td className="py-3 sm:py-3.5.5 px-3 text-left font-mono">
                  {total.netQty.toLocaleString("en-IN")}
                </td>
                <td className="py-3 sm:py-3.5.5 px-3 text-left font-mono whitespace-nowrap text-[#B88728] dark:text-[#E8C16D]">
                  {fmtMoney(total.netAmount)}
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
