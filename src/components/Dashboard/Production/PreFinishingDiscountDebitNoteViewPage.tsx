"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, BadgePercent, Pencil, Printer } from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import {
  PreFinishingDiscountDebitNoteRecord,
  preFinishingDiscountDebitNoteService,
} from "./services/preFinishingDiscountDebitNote.service";

const LIST_PATH =
  "/dashboard/production/in-house/pre-finishing/discount-debit-note";

function fmtDate(val?: string | null): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val).slice(0, 10);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${dd}-${mm}-${d.getFullYear()}`;
}

function fmtMoney(n: number | undefined): string {
  return `₹ ${Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function PreFinishingDiscountDebitNoteViewPage({
  id,
}: {
  id: string;
}) {
  const router = useRouter();
  const [record, setRecord] =
    useState<PreFinishingDiscountDebitNoteRecord | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const data = await preFinishingDiscountDebitNoteService.getAll();
      const found = (data.debitNotes || []).find((r) => r.id === id) || null;
      if (!found) toast.error("Discount Debit Note not found.");
      setRecord(found);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <DashboardLayout title="View Discount Debit Note [ Pre Finishing ]">
      <div className="space-y-4 font-sans min-w-0 w-full">
        <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-5 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/40 shrink-0">
              <BadgePercent className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-xl font-black text-[#0A0E1A] dark:text-white">
                Discount Debit Note [ Pre Finishing ]
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {record?.ddnNo || "—"} • {fmtDate(record?.ddnDate)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => router.push(LIST_PATH)}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-[#E8C16D]/50 bg-[#FFF9EC] dark:bg-[#1A160E] text-xs font-bold text-[#B88728] dark:text-[#E8C16D] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to List</span>
            </button>
            {record && (
              <>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print</span>
                </button>
                <button
                  type="button"
                  onClick={() => router.push(`${LIST_PATH}/create?edit=${record.id}`)}
                  className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-[#E8C16D] hover:bg-[#d4af5a] text-[#0A0E1A] text-xs font-bold cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>
              </>
            )}
          </div>
        </section>

        {loading ? (
          <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-12 text-center text-xs text-slate-400">
            Loading...
          </div>
        ) : !record ? (
          <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-12 text-center text-xs text-slate-400">
            Record not found.
          </div>
        ) : (
          <>
            <section className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <div className="text-[10px] text-slate-400">Party</div>
                <div className="font-bold text-[#0A0E1A] dark:text-white">
                  {record.partyName || "-"}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">Invoice No</div>
                <div className="font-mono font-bold text-[#0A0E1A] dark:text-white">
                  {record.invoiceNo || "-"}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">Party Bill No</div>
                <div className="font-mono font-bold text-[#0A0E1A] dark:text-white">
                  {record.partyBillNo || "-"}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">Invoice Type</div>
                <div className="font-bold text-[#0A0E1A] dark:text-white">
                  {record.invoiceType || "-"}
                </div>
              </div>
            </section>

            <section className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[900px] text-xs">
                <thead>
                  <tr className="bg-[#FAF7F0] dark:bg-[#080B11] border-b border-[#E7E0D2] dark:border-white/[0.08] text-[11px] font-bold text-[#B88728] dark:text-[#E8C16D]">
                    <th className="py-2.5 px-3">No.</th>
                    <th className="py-2.5 px-3">Product SKU &amp; Lot.</th>
                    <th className="py-2.5 px-3">Return No &amp; Process.</th>
                    <th className="py-2.5 px-3">HSN Code.</th>
                    <th className="py-2.5 px-3 text-right">Inv Qty.</th>
                    <th className="py-2.5 px-3 text-right">DN Qty.</th>
                    <th className="py-2.5 px-3 text-right">Per. %</th>
                    <th className="py-2.5 px-3 text-right">DN Rate.</th>
                    <th className="py-2.5 px-3 text-right">DN Amount.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                  {(record.items || []).map((it, i) => (
                    <tr key={i}>
                      <td className="py-2.5 px-3">{i + 1}</td>
                      <td className="py-2.5 px-3">
                        <div className="font-bold">{it.productSku}</div>
                        <div className="text-[11px] font-mono text-slate-500">
                          {it.lotNo}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-mono">{it.returnNo}</div>
                        <div className="text-[11px] text-slate-500">
                          {it.processName}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono">{it.hsnCode || "-"}</td>
                      <td className="py-2.5 px-3 text-right tabular-nums">
                        {Number(it.invQty || 0).toFixed(2)}
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums">
                        {Number(it.dnQty || 0).toFixed(2)}
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums">
                        {Number(it.dnPerPct || 0).toFixed(2)}%
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums">
                        {fmtMoney(it.dnRate)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold tabular-nums">
                        {fmtMoney(it.dnAmount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="p-4 border-t border-[#E7E0D2] dark:border-white/[0.08] flex flex-wrap justify-between gap-4 text-xs">
                <div>
                  <span className="text-slate-400 mr-2">Remarks:</span>
                  <span>{record.remarks || "—"}</span>
                </div>
                <div className="space-y-1 text-right">
                  <div>
                    <span className="text-slate-400 mr-3">Gross Amount:</span>
                    <span className="font-mono font-bold">
                      {fmtMoney(record.grossAmount)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 mr-3">Tax Amount:</span>
                    <span className="font-mono font-bold">
                      {fmtMoney(record.taxAmount)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 mr-3">Round Off:</span>
                    <span className="font-mono font-bold">
                      {fmtMoney(record.roundOff)}
                    </span>
                  </div>
                  <div className="text-sm font-black text-[#B88728] dark:text-[#E8C16D]">
                    <span className="mr-3">Net Amount:</span>
                    <span className="font-mono">{fmtMoney(record.netAmount)}</span>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
