"use client";

import React from "react";
import { X, Printer } from "lucide-react";
import { StitchingIssueRecord } from "./services/stitchingIssue.service";

interface ViewStitchingIssueModalProps {
  issue: StitchingIssueRecord | null;
  onClose: () => void;
}

function fmtDate(val?: string | null): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "-";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`;
}

export default function ViewStitchingIssueModal({
  issue,
  onClose,
}: ViewStitchingIssueModalProps) {
  if (!issue) return null;

  const lots = Array.isArray(issue.lots) ? issue.lots : [];
  const bundles = Array.isArray(issue.bundles) ? issue.bundles : [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-5">
      <div className="w-full max-w-4xl max-h-[90vh] overflow-hidden rounded-3xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] shadow-2xl flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E7E0D2] dark:border-white/[0.08] flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-black text-[#0A0E1A] dark:text-white">
              Stitching Process Issue — {issue.spiNo}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Issue Date: {fmtDate(issue.issueDate)} · Exp Date:{" "}
              {fmtDate(issue.expDate)} · Worksite: {issue.worksiteType}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] text-xs font-bold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
              <span>Print</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="h-8 w-8 grid place-items-center rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] text-slate-500 hover:text-rose-500 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-5 text-xs">
          {/* Meta */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-2xl border border-[#E7E0D2]/80 dark:border-white/[0.08] bg-[#FEFAEE]/50 dark:bg-[#080B11] p-4">
            <div>
              <div className="text-[10px] uppercase text-slate-400 font-bold">
                Party
              </div>
              <div className="font-bold text-[#0A0E1A] dark:text-white mt-0.5">
                {issue.partyName || "-"}
              </div>
              {issue.partyMobile && (
                <div className="text-slate-500">{issue.partyMobile}</div>
              )}
            </div>
            <div>
              <div className="text-[10px] uppercase text-slate-400 font-bold">
                Process & Mode
              </div>
              <div className="font-bold text-[#0A0E1A] dark:text-white mt-0.5">
                {issue.processName || "Stitching"} ({issue.issueMode || "Manual"})
              </div>
              <div className="text-slate-500">Status: {issue.status}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase text-slate-400 font-bold">
                Summary
              </div>
              <div className="font-bold text-[#0A0E1A] dark:text-white mt-0.5">
                Total Qty: {Number(issue.qty || 0).toFixed(2)} · Bundles:{" "}
                {Number(issue.bundleCount || 0)}
              </div>
              <div className="text-slate-500">
                Prepared By: {issue.preparedBy || "-"}
              </div>
            </div>
          </div>

          {/* Lots */}
          {lots.length > 0 && (
            <div>
              <h3 className="font-bold text-[#0A0E1A] dark:text-white mb-2">
                Lots ({lots.length})
              </h3>
              <div className="overflow-x-auto rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08]">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#FEFAEE] dark:bg-[#080B11] text-[10px] font-bold uppercase text-[#6A4D1D] dark:text-[#E8C16D] border-b border-[#E7E0D2] dark:border-white/[0.08]">
                      <th className="py-2 px-3">Lot No.</th>
                      <th className="py-2 px-3">Product SKU</th>
                      <th className="py-2 px-3 text-right">Bundles</th>
                      <th className="py-2 px-3 text-right">Qty</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7E0D2]/60 dark:divide-white/[0.06]">
                    {lots.map((l, idx) => (
                      <tr key={`${l.lotNo}-${idx}`}>
                        <td className="py-2 px-3 font-mono font-bold">
                          {l.lotNo}
                        </td>
                        <td className="py-2 px-3">{l.productSku || "-"}</td>
                        <td className="py-2 px-3 text-right font-mono">
                          {l.bundleCount ?? "-"}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold">
                          {Number(l.qty || 0).toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Bundles */}
          {bundles.length > 0 && (
            <div>
              <h3 className="font-bold text-[#0A0E1A] dark:text-white mb-2">
                Bundles ({bundles.length})
              </h3>
              <div className="overflow-x-auto rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08]">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#FEFAEE] dark:bg-[#080B11] text-[10px] font-bold uppercase text-[#6A4D1D] dark:text-[#E8C16D] border-b border-[#E7E0D2] dark:border-white/[0.08]">
                      <th className="py-2 px-3">Bundle No.</th>
                      <th className="py-2 px-3">Lot No.</th>
                      <th className="py-2 px-3">Product SKU</th>
                      <th className="py-2 px-3">Size</th>
                      <th className="py-2 px-3 text-right">Qty</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7E0D2]/60 dark:divide-white/[0.06]">
                    {bundles.map((b, idx) => (
                      <tr key={`${b.bundleNo}-${idx}`}>
                        <td className="py-2 px-3 font-mono">{b.bundleNo}</td>
                        <td className="py-2 px-3 font-mono font-bold">
                          {b.lotNo}
                        </td>
                        <td className="py-2 px-3">{b.productSku || "-"}</td>
                        <td className="py-2 px-3">{b.size || "-"}</td>
                        <td className="py-2 px-3 text-right font-mono font-bold">
                          {Number(b.qty || 0).toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {issue.remarks && (
            <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] p-3">
              <span className="font-bold text-slate-400">Remarks: </span>
              <span className="text-[#0A0E1A] dark:text-slate-200">
                {issue.remarks}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
