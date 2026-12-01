"use client";

import React from "react";
import { Download, FileSpreadsheet, FileText, X } from "lucide-react";
import Modal from "@/components/ui/Modal";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import { PurchaseReportPartyGroup } from "../../services/report.service";
import { fmtDate, fmtMoney } from "../shared/reportFormatters";
import {
  exportSinglePartyExcel,
  exportSinglePartyPdf,
} from "./purchaseExportHelpers";

interface PartyDetailModalProps {
  party: PurchaseReportPartyGroup | null;
  filteredItems: Record<string, any>[];
  statusFilter: string;
  onStatusFilterChange: (val: string) => void;
  exportOpen: boolean;
  onToggleExport: () => void;
  onCloseExport: () => void;
  onClose: () => void;
}

export default function PartyDetailModal({
  party,
  filteredItems,
  statusFilter,
  onStatusFilterChange,
  exportOpen,
  onToggleExport,
  onCloseExport,
  onClose,
}: PartyDetailModalProps) {
  return (
    <>
      <Modal
        open={!!party}
        onClose={onClose}
        size="full"
        showHeader={false}
        bodyClassName="p-0"
      >
        {party && (
          <div className="flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 pr-12 py-4 border-b border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626]">
              <div>
                <h3 className="text-base font-bold text-[#0A0E1A] dark:text-white uppercase">
                  {party.partyName}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {filteredItems.length} outstanding invoice(s)
                </p>
              </div>

              <div className="flex items-center gap-2">
                <ThemeSelectDropdown
                  value={statusFilter}
                  onChange={onStatusFilterChange}
                  options={[
                    { value: "All", label: "All" },
                    { value: "Paid", label: "Paid" },
                    { value: "Overdue", label: "Overdue" },
                    { value: "In-Grace", label: "In-Grace" },
                    { value: "Due", label: "Due" },
                  ]}
                  showAllLabel
                  className="w-48"
                  buttonClassName="w-full justify-between h-9 px-3.5 text-xs rounded-xl border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11]"
                />
                <button
                  type="button"
                  onClick={onToggleExport}
                  className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border text-xs font-bold cursor-pointer transition ${
                    exportOpen
                      ? "border-[#E8C16D] bg-[#FEFAEE] dark:bg-[#E8C16D]/10 text-[#6A4D1D] dark:text-[#E8C16D]"
                      : "border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white hover:border-[#E8C16D]"
                  }`}
                >
                  <Download className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                  <span>Export</span>
                </button>
              </div>
            </div>

            <div className="p-4 sm:p-5 bg-[#FEFAEE]/25 dark:bg-[#0B0F1A]">
              <div className="overflow-x-auto custom-scrollbar rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626]">
                <table className="w-full text-left border-collapse min-w-[1280px]">
                  <thead>
                    <tr className="border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap">
                      <th className="py-2.5 px-3 text-center w-14">Sr No</th>
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Party Bill No.</th>
                      <th className="py-2.5 px-3">Invoice No</th>
                      <th className="py-2.5 px-3">Source Type</th>
                      <th className="py-2.5 px-3 text-right">Qty</th>
                      <th className="py-2.5 px-3 text-right">Taxable Amount</th>
                      <th className="py-2.5 px-3 text-right">GST Amount</th>
                      <th className="py-2.5 px-3 text-right">Debit Note</th>
                      <th className="py-2.5 px-3 text-right">Discount Debit Note</th>
                      <th className="py-2.5 px-3 text-right">TDS Amount</th>
                      <th className="py-2.5 px-3 text-right">Net Amount</th>
                      <th className="py-2.5 px-3 text-right">Paid Amount</th>
                      <th className="py-2.5 px-3 text-right">Pending Amount</th>
                      <th className="py-2.5 px-3 text-center">Payment Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05] text-xs">
                    {filteredItems.length === 0 ? (
                      <tr>
                        <td colSpan={15} className="py-12 text-center text-slate-400">
                          No invoices match the selected filter.
                        </td>
                      </tr>
                    ) : (
                      filteredItems.map((it, idx) => {
                        const pStatus = String(it.paymentStatus || "Due");
                        const isPaid = pStatus === "Paid";
                        const isOverdue = pStatus.startsWith("Overdue");
                        return (
                          <tr
                            key={it.id}
                            className="hover:bg-[#FFFDF7] dark:hover:bg-white/[0.02]"
                          >
                            <td className="py-2.5 px-3 text-center font-mono text-slate-500">
                              {idx + 1}
                            </td>
                            <td className="py-2.5 px-3 font-mono whitespace-nowrap text-slate-600 dark:text-slate-300">
                              {fmtDate(it.date, "—")}
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                              {it.partyBillNo || "-"}
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <div className="font-mono font-bold text-[#0A0E1A] dark:text-white">
                                {it.invoiceNo}
                              </div>
                              <div className="text-[10px] uppercase text-slate-400">
                                {it.invoiceType}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                              {it.invoiceFor}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-semibold">
                              {it.qty}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                              {fmtMoney(it.taxableAmount)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                              {fmtMoney(it.gstAmount ?? it.sgst + it.cgst + it.igst)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                              {fmtMoney(it.debitNoteAmount || 0)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                              {fmtMoney(it.discountDebitNoteAmount || 0)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap text-amber-600 dark:text-amber-400">
                              {fmtMoney(it.tds || 0)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold whitespace-nowrap text-[#B88728] dark:text-[#E8C16D]">
                              {fmtMoney(it.netAmount)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap text-emerald-600 dark:text-emerald-400">
                              {fmtMoney(it.paidAmount)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold whitespace-nowrap">
                              {fmtMoney(it.balanceAmount)}
                            </td>
                            <td className="py-2.5 px-3 text-center whitespace-nowrap">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                  isPaid
                                    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                                    : isOverdue
                                    ? "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/30"
                                    : "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30"
                                }`}
                              >
                                {pStatus}
                              </span>
                              {it.dueDate && (
                                <div className="text-[10px] text-slate-400 mt-0.5">
                                  Due Date: {fmtDate(it.dueDate, "—")}
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                  {filteredItems.length > 0 && (
                    <tfoot>
                      <tr className="border-t border-[#E8C16D]/40 bg-[#FEFAEE] dark:bg-[#080B11] text-xs font-bold">
                        <td colSpan={5} />
                        <td className="py-2.5 px-3 text-right font-mono">
                          {filteredItems.reduce((s, i) => s + Number(i.qty || 0), 0)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                          {fmtMoney(
                            filteredItems.reduce(
                              (s, i) => s + Number(i.taxableAmount || 0),
                              0
                            )
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                          {fmtMoney(
                            filteredItems.reduce(
                              (s, i) =>
                                s + Number(i.gstAmount ?? i.sgst + i.cgst + i.igst),
                              0
                            )
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                          {fmtMoney(
                            filteredItems.reduce(
                              (s, i) => s + Number(i.debitNoteAmount || 0),
                              0
                            )
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                          {fmtMoney(
                            filteredItems.reduce(
                              (s, i) => s + Number(i.discountDebitNoteAmount || 0),
                              0
                            )
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                          {fmtMoney(
                            filteredItems.reduce((s, i) => s + Number(i.tds || 0), 0)
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap text-[#B88728] dark:text-[#E8C16D]">
                          {fmtMoney(
                            filteredItems.reduce(
                              (s, i) => s + Number(i.netAmount || 0),
                              0
                            )
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap text-emerald-600 dark:text-emerald-400">
                          {fmtMoney(
                            filteredItems.reduce(
                              (s, i) => s + Number(i.paidAmount || 0),
                              0
                            )
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                          {fmtMoney(
                            filteredItems.reduce(
                              (s, i) => s + Number(i.balanceAmount || 0),
                              0
                            )
                          )}
                        </td>
                        <td />
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {party && exportOpen && filteredItems.length > 0 && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[60] flex items-center gap-1.5 px-2.5 py-2 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white/95 dark:bg-[#0F1626]/95 backdrop-blur-md shadow-xl">
          <button
            type="button"
            onClick={onCloseExport}
            className="inline-flex items-center gap-2 h-8 px-3 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FEFAEE]/60 dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer transition"
            title="Close export bar"
          >
            <span>{filteredItems.length} invoice(s)</span>
            <X className="w-3.5 h-3.5 text-slate-400" />
          </button>

          <button
            type="button"
            onClick={() => exportSinglePartyExcel(party, filteredItems)}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer transition"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Export Excel</span>
          </button>

          <button
            type="button"
            onClick={() => exportSinglePartyPdf(party, filteredItems)}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl bg-[#E8C16D] hover:bg-[#d9b25d] text-xs font-bold text-[#0A0E1A] shadow-xs cursor-pointer transition"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Export PDF</span>
          </button>
        </div>
      )}
    </>
  );
}
