"use client";

import React, { useEffect, useState } from "react";
import { Save, X } from "lucide-react";
import { MinAssessmentDetail } from "../types/min.types";

interface StockAssessmentModalProps {
  isOpen: boolean;
  issueDate: string;
  refNo: string;
  materialName: string;
  partyName: string;
  unit: string;
  availableStock: number;
  initialAssessment?: MinAssessmentDetail;
  onClose: () => void;
  onSave: (assessment: MinAssessmentDetail) => void;
}

function formatDateDisplay(dateStr?: string) {
  if (!dateStr) return "-";
  const parts = dateStr.split("-");
  if (parts.length === 3 && parts[0].length === 4) {
    return `${parts[2]}-${parts[1]}-${parts[0]}`;
  }
  return dateStr;
}

export default function StockAssessmentModal({
  isOpen,
  issueDate,
  refNo,
  materialName,
  partyName,
  unit,
  availableStock,
  initialAssessment,
  onClose,
  onSave,
}: StockAssessmentModalProps) {
  const [partyRealStock, setPartyRealStock] = useState<string>("0");
  const [remark, setRemark] = useState<string>("");

  useEffect(() => {
    if (!isOpen) return;
    setPartyRealStock(
      initialAssessment?.partyRealStock !== undefined
        ? String(initialAssessment.partyRealStock)
        : "0"
    );
    setRemark(initialAssessment?.remark || "");
  }, [isOpen, initialAssessment]);

  if (!isOpen) return null;

  const avail = Number(availableStock) || 0;
  const real = Number(partyRealStock) || 0;
  const surplusShort = Math.round((real - avail) * 100) / 100;

  const handleSave = () => {
    onSave({
      availableStock: avail,
      partyRealStock: real,
      surplusShort,
      remark: remark.trim(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <div className="w-full max-w-2xl rounded-2xl sm:rounded-[28px] border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 bg-[#FEFAEE] dark:bg-[#080B11] px-5 sm:px-6 py-4 border-b border-[#E7E0D2] dark:border-white/[0.08]">
          <div>
            <h3 className="text-base sm:text-xl font-bold text-[#0A0E1A] dark:text-[#F5C451]">
              Stock assessment Detail.
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Manage stock assessment detail.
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

        {/* Body */}
        <div className="p-5 sm:p-6 space-y-4">
          <div className="divide-y divide-[#F0EAE0] dark:divide-white/[0.08] text-xs">
            <div className="pb-3 flex items-center justify-between gap-4">
              <div>
                <div className="text-slate-400">Date.</div>
                <div className="mt-0.5 font-bold text-sm text-[#0A0E1A] dark:text-white">
                  {formatDateDisplay(issueDate)}
                </div>
              </div>
              <div className="text-right">
                <div className="text-slate-400">Ref. No.</div>
                <div className="mt-0.5 font-bold text-sm font-mono text-[#0A0E1A] dark:text-white">
                  {refNo || "-"}
                </div>
              </div>
            </div>

            <div className="py-3 flex items-center justify-between gap-4">
              <span className="text-slate-400">Material SKU.</span>
              <span className="font-bold text-sm text-[#0A0E1A] dark:text-white">
                {materialName || "-"}
              </span>
            </div>

            <div className="py-3 flex items-center justify-between gap-4">
              <span className="text-slate-400">Party Name.</span>
              <span className="font-bold text-sm text-[#0A0E1A] dark:text-white">
                {partyName || "-"}
              </span>
            </div>
          </div>

          {/* Assessment Inputs Card */}
          <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/40 dark:bg-[#080B11] p-4 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5 text-right">
                  Available Stock.
                </label>
                <div className="h-11 px-4 rounded-2xl border border-sky-200 dark:border-sky-500/30 bg-sky-50/70 dark:bg-[#101B2E] flex items-center justify-end font-mono font-bold text-sm text-[#0A0E1A] dark:text-white">
                  {avail} {unit}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0A0E1A] dark:text-slate-200 mb-1.5 text-right">
                  Party Real (Physical) Stock. <span className="text-red-500">*</span>
                </label>
                <input aria-label="Party Real (Physical) Stock."
                  type="number"
                  step="0.01"
                  value={partyRealStock}
                  onChange={(e) => setPartyRealStock(e.target.value)}
                  className="w-full h-11 px-4 text-right font-mono font-bold text-sm rounded-2xl bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.15] text-[#0A0E1A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#E8C16D]/40 focus:border-[#E8C16D]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5 text-right">
                  Surplus / Short.
                </label>
                <div
                  className={`h-11 px-4 rounded-2xl border flex items-center justify-end font-mono font-bold text-sm ${
                    surplusShort < 0
                      ? "border-rose-200 dark:border-rose-500/30 bg-rose-50/70 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400"
                      : surplusShort > 0
                        ? "border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                        : "border-sky-200 dark:border-sky-500/30 bg-sky-50/70 dark:bg-[#101B2E] text-[#0A0E1A] dark:text-white"
                  }`}
                >
                  {surplusShort} {unit}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0A0E1A] dark:text-slate-200 mb-1.5">
                Remark.
              </label>
              <input aria-label="Remark."
                type="text"
                value={remark}
                onChange={(e) => setRemark(e.target.value)}
                placeholder="Enter remark."
                className="w-full h-11 px-4 text-sm rounded-2xl bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.1] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#E8C16D]/40 focus:border-[#E8C16D]"
              />
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 bg-white/95 dark:bg-[#0F1626]/95 px-5 sm:px-6 py-3.5 border-t border-[#E7E0D2] dark:border-white/[0.08]">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 sm:h-11 items-center gap-1.5 rounded-2xl border border-[#E2E5EA] dark:border-white/[0.1] bg-white dark:bg-white/[0.04] px-4 text-xs font-bold text-[#0A0E1A] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.08] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            Close
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex h-10 sm:h-11 items-center gap-1.5 rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] px-5 text-xs font-bold text-[#0A0E1A] shadow-sm cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            Save
          </button>
        </div>
      </div>
    </div>
  );
}
