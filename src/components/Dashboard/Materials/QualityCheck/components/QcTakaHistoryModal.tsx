"use client";

import React from "react";
import { CheckCircle2, Clock, Package, XCircle } from "lucide-react";
import Modal from "@/components/ui/Modal";
import { QcPendingItem } from "../types/qc.types";

interface QcTakaHistoryModalProps {
  isOpen: boolean;
  item: QcPendingItem | null;
  onClose: () => void;
}

export default function QcTakaHistoryModal({
  isOpen,
  item,
  onClose,
}: QcTakaHistoryModalProps) {
  if (!item) return null;

  return (
    <Modal open={isOpen} onClose={onClose} title="Taka History" size="lg">
      <div className="relative space-y-6">
        {/* Vertical timeline line */}
        <div className="absolute left-3.5 top-3 bottom-3 w-px bg-[#E7E0D2] dark:bg-white/[0.12]" />

        {/* Step 1: Original Taka Detail */}
        <div className="relative pl-10 space-y-3">
          <div className="absolute left-0 top-0 flex h-7 w-7 items-center justify-center rounded-full border border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] shadow-2xs">
            <Package className="w-3.5 h-3.5" />
          </div>

          <h3 className="text-sm font-bold text-[#0A0E1A] dark:text-white leading-7">
            Original Taka Detail
          </h3>

          <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/50 dark:bg-[#080B11] p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="font-mono text-base font-black text-[#0A0E1A] dark:text-white">
                  {item.barcode || item.takaNo}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#FFF9EC] dark:bg-[#1A160E] border border-[#E8C16D] text-[#B88728] dark:text-[#E8C16D]">
                  Pending
                </span>
              </div>
              <span className="text-xs font-mono font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                Taka No: {item.takaNo}
              </span>
            </div>

            <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              <div>
                <span className="text-slate-400">SKU: </span>
                <span className="font-semibold text-[#0A0E1A] dark:text-white">
                  {item.sku}
                </span>
              </div>
              <div>
                <span className="text-slate-400">Party: </span>
                <span className="font-semibold text-[#0A0E1A] dark:text-white">
                  {item.partyName || "-"}
                </span>
              </div>
              {item.barcode && (
                <div>
                  <span className="text-slate-400">Parent Barcode: </span>
                  <span className="font-mono">{item.barcode}</span>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-dashed border-[#E8C16D]/60 dark:border-white/[0.12] bg-white dark:bg-[#0F1626] p-3 space-y-0.5">
              <div className="text-xs font-bold text-[#0A0E1A] dark:text-white">
                Generated From: {item.source}
              </div>
              <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                ID: {item.refNo || "-"}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-1">
              <div>
                <div className="text-[11px] text-slate-400">Real Qty</div>
                <div className="text-sm font-mono font-bold text-[#0A0E1A] dark:text-white mt-0.5">
                  {Number(item.qty || 0)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">QC Passed</div>
                <div className="text-sm font-mono font-bold text-emerald-600 dark:text-emerald-400 mt-0.5 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />0
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Consume Qty</div>
                <div className="text-sm font-mono font-bold text-emerald-600 dark:text-emerald-400 mt-0.5 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {item.isIssued ? Number(item.qty || 0) : 0}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">QC Failed</div>
                <div className="text-sm font-mono font-bold text-rose-600 dark:text-rose-400 mt-0.5 flex items-center gap-1">
                  <XCircle className="w-3.5 h-3.5" />0
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Available Qty</div>
                <div className="text-sm font-mono font-bold text-[#0A0E1A] dark:text-white mt-0.5">
                  {item.isIssued ? 0 : Number(item.qty || 0)}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Step 2: Awaiting Further Processing */}
        <div className="relative pl-10 space-y-2.5">
          <div className="absolute left-0 top-0 flex h-7 w-7 items-center justify-center rounded-full border border-[#E7E0D2] dark:border-white/[0.15] bg-white dark:bg-[#0F1626] text-[#B88728] dark:text-[#E8C16D] shadow-2xs">
            <Clock className="w-3.5 h-3.5" />
          </div>

          <h3 className="text-sm font-bold text-[#0A0E1A] dark:text-white leading-7">
            Awaiting Further Processing
          </h3>

          <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/50 dark:bg-[#080B11] p-3.5 text-xs text-slate-600 dark:text-slate-400">
            This taka is currently in inventory and has not been split or issued yet.
          </div>
        </div>
      </div>
    </Modal>
  );
}
