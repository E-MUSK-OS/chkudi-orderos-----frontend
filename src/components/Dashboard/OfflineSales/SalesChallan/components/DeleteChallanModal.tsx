"use client";

import React from "react";
import { Trash2, AlertTriangle } from "lucide-react";
import Modal from "@/components/ui/Modal";
import Button from "@/components/ui/Button";

interface DeleteChallanModalProps {
  open: boolean;
  challanNo?: string;
  partyName?: string;
  type?: "Sales" | "Purchase";
  loading: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export default function DeleteChallanModal({
  open,
  challanNo,
  partyName,
  type = "Sales",
  loading,
  onClose,
  onConfirm,
}: DeleteChallanModalProps) {
  const footer = (
    <div className="flex items-center justify-end gap-3">
      <Button
        variant="secondary"
        fullWidth={false}
        onClick={onClose}
        disabled={loading}
        className="rounded-2xl active:scale-[0.98] h-10 sm:h-11 px-4 text-xs font-semibold"
      >
        Cancel
      </Button>

      <Button
        variant="danger"
        fullWidth={false}
        onClick={onConfirm}
        disabled={loading}
        className="rounded-2xl active:scale-[0.98] h-10 sm:h-11 px-5 text-xs font-bold"
      >
        {loading ? "Deleting..." : `Delete ${type} Challan`}
      </Button>
    </div>
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      showHeader={false}
      footer={footer}
    >
      <div className="p-6 sm:p-7">
        <div className="flex flex-col items-center text-center">
          {/* Icon */}
          <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
            <Trash2 className="h-7 w-7" />
          </div>

          {/* Title */}
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
            Delete {type} Challan
          </h2>

          {/* Description */}
          <p className="mt-2 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Are you sure you want to permanently delete this {type.toLowerCase()} challan?
          </p>

          <div className="mt-3 flex items-center gap-2 rounded-2xl bg-[#FFF9EC] px-4 py-2 font-mono text-sm font-bold text-[#B88728] border border-[#E8C16D]/30 dark:bg-[#1A160E] dark:text-[#E8C16D]">
            <span>{challanNo || "-"}</span>
            {partyName && (
              <span className="text-slate-500 dark:text-slate-400 font-sans font-normal text-xs">
                • {partyName}
              </span>
            )}
          </div>

          {/* Warning */}
          <div className="mt-5 flex w-full items-start gap-3 rounded-2xl border border-amber-200/80 bg-amber-50/70 p-3.5 text-left dark:border-amber-500/20 dark:bg-amber-500/10">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <div>
              <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                This action cannot be undone.
              </p>
              <p className="mt-0.5 text-[11px] text-amber-700 dark:text-amber-400/90 leading-relaxed">
                This {type.toLowerCase()} challan and all of its items will be permanently removed from the database.
              </p>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}
