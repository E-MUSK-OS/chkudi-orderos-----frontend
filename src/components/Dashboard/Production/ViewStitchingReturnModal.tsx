"use client";

import React from "react";
import { Printer, X } from "lucide-react";
import { StitchingReturnRecord } from "./services/stitchingReturn.service";

interface ViewStitchingReturnModalProps {
  record: StitchingReturnRecord | null;
  onClose: () => void;
}

function fmtDate(val?: string | null): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "-";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`;
}

export default function ViewStitchingReturnModal({
  record,
  onClose,
}: ViewStitchingReturnModalProps) {
  if (!record) return null;

  const bundles = Array.isArray(record.bundles) ? record.bundles : [];
  const totalReturn = bundles.reduce((s, b) => s + (Number(b.returnQty) || 0), 0) || Number(record.returnQty || 0);
  const totalShort = bundles.reduce((s, b) => s + (Number(b.shortQty) || 0), 0) || Number(record.shortQty || 0);

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 print:static print:bg-white print:p-0">
      <div className="w-full max-w-4xl max-h-[90vh] rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0B0E14] shadow-2xl flex flex-col overflow-hidden print:max-h-none print:border-0 print:shadow-none">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E7E0D2] dark:border-white/[0.08] print:hidden">
          <div>
            <h2 className="text-base font-extrabold text-[#0A0E1A] dark:text-white">
              Stitching Return — {record.sprNo}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Date: {fmtDate(record.returnDate)} • {record.returnMode || "By Manual"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-[#E8C16D]/50 bg-[#FFF9EC] dark:bg-[#1A160E] text-xs font-bold text-[#B88728] dark:text-[#E8C16D] cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF7F2] dark:bg-[#0F1626] p-3">
              <div className="text-[10px] text-slate-400">SPR No.</div>
              <div className="font-bold text-[#0A0E1A] dark:text-white">{record.sprNo}</div>
            </div>
            <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF7F2] dark:bg-[#0F1626] p-3">
              <div className="text-[10px] text-slate-400">Party</div>
              <div className="font-bold text-[#0A0E1A] dark:text-white">{record.partyName || "—"}</div>
            </div>
            <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF7F2] dark:bg-[#0F1626] p-3">
              <div className="text-[10px] text-slate-400">Worksite &amp; Process</div>
              <div className="font-bold text-[#0A0E1A] dark:text-white">
                {record.worksiteType} • {record.processName}
              </div>
            </div>
            <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF7F2] dark:bg-[#0F1626] p-3">
              <div className="text-[10px] text-slate-400">Lot No. / SKU</div>
              <div className="font-bold text-[#0A0E1A] dark:text-white">
                {record.lotNo || "—"} {record.productSku ? `(${record.productSku})` : ""}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                  <th className="py-2.5 px-3">No.</th>
                  <th className="py-2.5 px-3">Bundle No.</th>
                  <th className="py-2.5 px-3">Lot No.</th>
                  <th className="py-2.5 px-3">Size</th>
                  <th className="py-2.5 px-3 text-right">Return Qty</th>
                  <th className="py-2.5 px-3 text-right">Short Qty</th>
                  <th className="py-2.5 px-3">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                {bundles.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-slate-400">
                      No bundle lines recorded.
                    </td>
                  </tr>
                ) : (
                  bundles.map((b, i) => (
                    <tr key={`${b.bundleNo}-${i}`}>
                      <td className="py-2 px-3 text-slate-500">{i + 1}</td>
                      <td className="py-2 px-3 font-semibold text-[#0A0E1A] dark:text-white">{b.bundleNo}</td>
                      <td className="py-2 px-3 text-slate-700 dark:text-slate-300">{b.lotNo || record.lotNo}</td>
                      <td className="py-2 px-3 text-slate-700 dark:text-slate-300">{b.size || "FREE"}</td>
                      <td className="py-2 px-3 text-right font-semibold text-emerald-600 dark:text-emerald-400">{b.returnQty}</td>
                      <td className="py-2 px-3 text-right font-semibold text-rose-600 dark:text-rose-400">{b.shortQty}</td>
                      <td className="py-2 px-3 text-slate-500">{b.remarks || "—"}</td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot>
                <tr className="bg-[#FEFAEE]/60 dark:bg-[#0B101C] border-t border-[#E7E0D2] dark:border-white/[0.08] font-bold text-xs">
                  <td colSpan={4} className="py-2.5 px-3">Total</td>
                  <td className="py-2.5 px-3 text-right">{totalReturn.toFixed(2)} PCS</td>
                  <td className="py-2.5 px-3 text-right">{totalShort.toFixed(2)} PCS</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400 pt-1">
            <div>Prepared By: <span className="font-semibold text-[#0A0E1A] dark:text-white">{record.preparedBy || "—"}</span></div>
            <div>Checked By: <span className="font-semibold text-[#0A0E1A] dark:text-white">{record.checkedBy || "—"}</span></div>
            <div>Remarks: <span className="font-semibold text-[#0A0E1A] dark:text-white">{record.remarks || "—"}</span></div>
          </div>
        </div>
      </div>
    </div>
  );
}
