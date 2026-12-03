"use client";

import React, { useMemo, useState } from "react";
import { X } from "lucide-react";
import Pagination from "@/components/ui/Pagination";
import { MaterialIssueNote } from "../types/min.types";

interface MinViewModalProps {
  note: MaterialIssueNote | null;
  onClose: () => void;
}

function formatDate(dateStr?: string | null) {
  if (!dateStr) return "-";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return "-";
  return `${String(d.getDate()).padStart(2, "0")}-${String(d.getMonth() + 1).padStart(
    2,
    "0"
  )}-${d.getFullYear()}`;
}

export default function MinViewModal({ note, onClose }: MinViewModalProps) {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const items = note?.items || [];
  const pagedItems = useMemo(() => {
    const start = (page - 1) * limit;
    return items.slice(start, start + limit);
  }, [items, page, limit]);

  if (!note) return null;

  const thClass =
    "py-2.5 px-3 border-r border-[#F5E6BE] dark:border-white/[0.08] last:border-r-0 whitespace-nowrap";
  const tdClass =
    "py-2 px-3 border-r border-[#F0EAE0] dark:border-white/[0.06] last:border-r-0";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <div className="w-full max-w-5xl max-h-[90dvh] flex flex-col rounded-2xl sm:rounded-[28px] border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] shadow-2xl overflow-hidden">
        <div className="flex items-start justify-between gap-3 bg-[#FEFAEE] dark:bg-[#080B11] px-5 sm:px-6 py-4 border-b border-[#E7E0D2] dark:border-white/[0.08]">
          <div>
            <h3 className="text-base sm:text-xl font-bold text-[#0A0E1A] dark:text-[#F5C451]">
              {note.minNo}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Material Issue Note Details • {formatDate(note.issueDate)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar p-5 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/40 dark:bg-[#080B11] p-3">
              <div className="text-slate-400">Department</div>
              <div className="mt-0.5 font-bold text-[#0A0E1A] dark:text-white">
                {note.department || "-"}
              </div>
            </div>
            <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/40 dark:bg-[#080B11] p-3">
              <div className="text-slate-400">Party Name</div>
              <div className="mt-0.5 font-bold text-[#0A0E1A] dark:text-white">
                {note.party?.partyName || note.partyName || "-"}
              </div>
            </div>
            <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/40 dark:bg-[#080B11] p-3">
              <div className="text-slate-400">Ref. No.</div>
              <div className="mt-0.5 font-bold font-mono text-[#0A0E1A] dark:text-white">
                {note.refNo || "-"}
              </div>
            </div>
            <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/40 dark:bg-[#080B11] p-3">
              <div className="text-slate-400">Prepared / Issued / Checked</div>
              <div className="mt-0.5 font-semibold text-[#0A0E1A] dark:text-white truncate">
                {[note.preparedBy, note.issuedBy, note.checkedBy]
                  .filter(Boolean)
                  .join(" • ") || "-"}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] overflow-hidden">
            <div className="overflow-x-auto custom-scrollbar">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                    <th className={`${thClass} w-12 text-center`}>No.</th>
                    <th className={thClass}>Material SKU</th>
                    <th className={`${thClass} text-right`}>Order Qty</th>
                    <th className={`${thClass} text-right`}>Issue Qty</th>
                    <th className={`${thClass} text-center`}>Takas</th>
                    <th className={`${thClass} text-right`}>Rate</th>
                    <th className={`${thClass} text-right`}>Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0EAE0] dark:divide-white/[0.06]">
                  {pagedItems.map((it, i) => (
                    <tr key={it.id || i}>
                      <td className={`${tdClass} text-center font-mono text-slate-500`}>
                        {(page - 1) * limit + i + 1}
                      </td>
                      <td className={`${tdClass} font-semibold text-[#0A0E1A] dark:text-white`}>
                        {it.materialName || it.sku}
                      </td>
                      <td className={`${tdClass} text-right font-mono`}>
                        {Number(it.orderQty || 0).toFixed(2)}
                      </td>
                      <td className={`${tdClass} text-right font-mono font-bold`}>
                        {Number(it.issueQty || 0).toFixed(2)} {it.unit}
                      </td>
                      <td className={`${tdClass} text-center font-mono`}>
                        {Array.isArray(it.takaDetails) ? it.takaDetails.length : 0}
                      </td>
                      <td className={`${tdClass} text-right font-mono`}>
                        {Number(it.rate || 0).toFixed(2)}
                      </td>
                      <td className={`${tdClass} text-right font-mono font-bold`}>
                        {Number(it.amount || 0).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              page={page}
              totalPages={Math.max(1, Math.ceil(items.length / limit))}
              total={items.length}
              limit={limit}
              options={[10, 20, 50]}
              itemName="items"
              variant="dark"
              className="border-t border-[#F1E8D0] bg-[#FEFAEE] dark:bg-[#080B11] px-4 py-2.5 dark:border-white/[0.08]"
              onPageChange={setPage}
              onLimitChange={(l) => {
                setLimit(l);
                setPage(1);
              }}
            />
          </div>
        </div>

        <div className="flex justify-end bg-white/95 dark:bg-[#0F1626]/95 px-5 sm:px-6 py-3.5 border-t border-[#E7E0D2] dark:border-white/[0.08]">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 items-center rounded-2xl border border-[#E2E5EA] dark:border-white/[0.1] bg-white dark:bg-white/[0.04] px-5 text-xs font-bold text-[#0A0E1A] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.08] cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
