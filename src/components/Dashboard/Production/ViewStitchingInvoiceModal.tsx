"use client";

import React from "react";
import { Printer, X } from "lucide-react";
import { StitchingInvoiceRecord } from "./services/stitchingInvoice.service";

interface ViewStitchingInvoiceModalProps {
  record: StitchingInvoiceRecord | null;
  onClose: () => void;
}

function fmtDate(val?: string | null): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "-";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`;
}

function fmtMoney(val?: number | null): string {
  return `₹ ${Number(val || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function ViewStitchingInvoiceModal({
  record,
  onClose,
}: ViewStitchingInvoiceModalProps) {
  if (!record) return null;

  const items = Array.isArray(record.items) ? record.items : [];

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 print:static print:bg-white print:p-0">
      <div className="w-full max-w-4xl max-h-[90vh] rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0B0E14] shadow-2xl flex flex-col overflow-hidden print:max-h-none print:border-0 print:shadow-none">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E7E0D2] dark:border-white/[0.08] print:hidden">
          <div>
            <h2 className="text-base font-extrabold text-[#0A0E1A] dark:text-white">
              Stitching Invoice — {record.sivNo}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Date: {fmtDate(record.invoiceDate)} • {record.invoiceType}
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
              <div className="text-[10px] text-slate-400">Invoice No.</div>
              <div className="font-bold text-[#0A0E1A] dark:text-white">{record.sivNo}</div>
            </div>
            <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF7F2] dark:bg-[#0F1626] p-3">
              <div className="text-[10px] text-slate-400">Party</div>
              <div className="font-bold text-[#0A0E1A] dark:text-white">{record.partyName || "—"}</div>
            </div>
            <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF7F2] dark:bg-[#0F1626] p-3">
              <div className="text-[10px] text-slate-400">Party Bill No.</div>
              <div className="font-bold text-[#0A0E1A] dark:text-white">{record.partyBillNo || "—"}</div>
            </div>
            <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF7F2] dark:bg-[#0F1626] p-3">
              <div className="text-[10px] text-slate-400">Payment Status</div>
              <div className="font-bold text-[#B88728] dark:text-[#E8C16D]">{record.paymentStatus}</div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                  <th className="py-2.5 px-3">No.</th>
                  <th className="py-2.5 px-3">Lot No. &amp; SKU</th>
                  <th className="py-2.5 px-3">Process</th>
                  <th className="py-2.5 px-3 text-right">Qty</th>
                  <th className="py-2.5 px-3 text-right">Rate</th>
                  <th className="py-2.5 px-3 text-right">Tax %</th>
                  <th className="py-2.5 px-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-slate-400">
                      No line items recorded.
                    </td>
                  </tr>
                ) : (
                  items.map((it, i) => (
                    <tr key={`${it.lotNo}-${i}`}>
                      <td className="py-2 px-3 text-slate-500">{i + 1}</td>
                      <td className="py-2 px-3">
                        <div className="font-semibold text-[#0A0E1A] dark:text-white">{it.lotNo}</div>
                        {it.productSku && <div className="text-[10px] text-slate-400">{it.productSku}</div>}
                      </td>
                      <td className="py-2 px-3">{it.processName || "Stitching"}</td>
                      <td className="py-2 px-3 text-right">{it.qty}</td>
                      <td className="py-2 px-3 text-right">{fmtMoney(it.rate)}</td>
                      <td className="py-2 px-3 text-right">{it.taxPct}%</td>
                      <td className="py-2 px-3 text-right font-semibold">{fmtMoney(it.amount)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-1">
            <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] p-3">
              <div className="text-[10px] text-slate-400">Sub Total</div>
              <div className="font-bold text-[#0A0E1A] dark:text-white">{fmtMoney(record.subTotal)}</div>
            </div>
            <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] p-3">
              <div className="text-[10px] text-slate-400">Tax Amount</div>
              <div className="font-bold text-[#0A0E1A] dark:text-white">{fmtMoney(record.taxAmount)}</div>
            </div>
            <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] p-3">
              <div className="text-[10px] text-slate-400">Net Amount</div>
              <div className="font-bold text-[#B88728] dark:text-[#E8C16D]">{fmtMoney(record.netAmount)}</div>
            </div>
            <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] p-3">
              <div className="text-[10px] text-slate-400">Paid</div>
              <div className="font-bold text-emerald-600 dark:text-emerald-400">{fmtMoney(record.paidAmount)}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
