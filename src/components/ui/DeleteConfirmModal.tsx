"use client";

import React from "react";
import { Loader2, Trash2, X } from "lucide-react";

interface DeleteConfirmModalProps {
  open: boolean;
  title?: string;
  itemLabel?: string;
  description?: string;
  confirmLabel?: string;
  loading?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export default function DeleteConfirmModal({
  open,
  title = "Confirm Delete",
  itemLabel,
  description = "This action cannot be undone. Are you sure you want to permanently delete this record?",
  confirmLabel = "Delete",
  loading = false,
  onCancel,
  onConfirm,
}: DeleteConfirmModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-[2px] p-4"
      onMouseDown={() => {
        if (!loading) onCancel();
      }}
    >
      <div
        className="w-full max-w-md rounded-3xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] shadow-2xl p-6 space-y-5"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 shrink-0 rounded-2xl border border-rose-500/30 bg-rose-500/10 text-rose-500 flex items-center justify-center">
              <Trash2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white leading-tight">
                {title}
              </h3>
              {itemLabel && (
                <p className="text-xs font-bold text-rose-600 dark:text-rose-400 mt-1">
                  {itemLabel}
                </p>
              )}
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                {description}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            aria-label="Close delete dialog"
            className="w-8 h-8 shrink-0 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white transition cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="h-9 px-4 rounded-xl border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F3] dark:bg-white/[0.05] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-white/[0.1] transition cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-sm transition cursor-pointer disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Deleting...
              </>
            ) : (
              <>
                <Trash2 className="w-3.5 h-3.5" />
                {confirmLabel}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
