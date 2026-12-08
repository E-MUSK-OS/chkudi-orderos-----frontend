"use client";

import React, { useRef, useState } from "react";
import { AlertTriangle, Lock, Save, Trash2, X } from "lucide-react";
import Modal from "@/components/ui/Modal";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import { StockAssessmentRecord } from "../types/stockAssessment.types";

function formatDateDMY(iso?: string) {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

/* =========================================================
 * 1. Edit Stock Assessment Detail Modal
 * ======================================================= */
interface EditAssessmentModalProps {
  row: StockAssessmentRecord;
  saving: boolean;
  onClose: () => void;
  onSave: (id: string, payload: { realStock: number; remarks: string }) => void;
}

export function StockAssessmentEditModal({
  row,
  saving,
  onClose,
  onSave,
}: EditAssessmentModalProps) {
  const [realStock, setRealStock] = useState<number>(Number(row.realStock) || 0);
  const [remarks, setRemarks] = useState<string>(row.remarks || "");

  const isDirty =
    realStock !== (Number(row.realStock) || 0) ||
    remarks.trim() !== String(row.remarks || "").trim();

  const available = Number(row.availableStock) || 0;
  const diff = Math.round((available - realStock) * 100) / 100;
  const unitLabel = row.unit || "Mtr";

  return (
    <Modal
      open={true}
      onClose={onClose}
      title="Stock assessment Detail."
      description="Manage stock assessment detail."
      size="lg"
    >
      <div className="space-y-4">
        <div className="space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-slate-500 dark:text-slate-400">Date.</div>
              <div className="font-bold text-[#0A0E1A] dark:text-white mt-0.5">
                {formatDateDMY(row.assessmentDate)}
              </div>
            </div>
            <div className="text-right">
              <div className="text-slate-500 dark:text-slate-400">Ref. No.</div>
              <div className="font-bold text-[#0A0E1A] dark:text-white mt-0.5">
                {row.refNo || "—"}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 pt-1 border-t border-[#F0EAE0] dark:border-white/[0.06]">
            <span className="text-slate-500 dark:text-slate-400">Material SKU.</span>
            <span className="font-bold text-[#0A0E1A] dark:text-white text-right">
              {row.sku}
            </span>
          </div>

          <div className="flex items-center justify-between gap-4 pt-1 border-t border-[#F0EAE0] dark:border-white/[0.06]">
            <span className="text-slate-500 dark:text-slate-400">Party Name.</span>
            <span className="font-bold text-[#0A0E1A] dark:text-white text-right">
              {row.partyName}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/50 dark:bg-[#080B11]/60 p-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 sm:text-right">
                Available Stock.
              </label>
              <div className="h-10 sm:h-11 px-3 rounded-2xl border border-sky-200 dark:border-sky-500/25 bg-sky-50 dark:bg-sky-500/10 flex items-center justify-end font-mono text-xs font-bold text-sky-900 dark:text-sky-200">
                {available} {unitLabel}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 sm:text-right">
                Party Real (Physical) Stock. <span className="text-rose-500">*</span>
              </label>
              <input aria-label="Party Real (Physical) Stock."
                type="number"
                step="any"
                value={realStock}
                onChange={(e) => setRealStock(parseFloat(e.target.value) || 0)}
                className="w-full h-10 sm:h-11 px-3 text-right font-mono text-xs font-bold rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#0F1626] text-[#0A0E1A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#E8C16D]/30 focus:border-[#E8C16D]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 sm:text-right">
                Surplus / Short.
              </label>
              <div
                className={`h-10 sm:h-11 px-3 rounded-2xl border flex items-center justify-end font-mono text-xs font-bold ${
                  diff > 0
                    ? "border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                    : diff < 0
                      ? "border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400"
                      : "border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] text-[#0A0E1A] dark:text-white"
                }`}
              >
                {diff} {unitLabel}
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#0A0E1A] dark:text-slate-200">
              Remark.
            </label>
            <input aria-label="Remark."
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Enter remark."
              className="w-full h-10 sm:h-11 px-3.5 text-xs font-medium rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#E8C16D]"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="h-10 sm:h-11 px-4 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.05] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
            Close
          </button>
          <button
            type="button"
            disabled={saving || !isDirty}
            onClick={() => onSave(row.id, { realStock, remarks })}
            className="h-10 sm:h-11 px-5 rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] text-xs font-bold text-[#0A0E1A] shadow-2xs inline-flex items-center gap-1.5 cursor-pointer transition-opacity disabled:opacity-45 disabled:hover:bg-[#E8C16D] disabled:cursor-not-allowed"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </div>
    </Modal>
  );
}

/* =========================================================
 * 2. Update Assessment Status Modal
 * ======================================================= */
interface UpdateStatusModalProps {
  row: StockAssessmentRecord;
  saving: boolean;
  onClose: () => void;
  onSave: (
    id: string,
    status: "Pending" | "Accepted" | "Rejected",
    pin: string
  ) => void;
}

export function StockAssessmentStatusModal({
  row,
  saving,
  onClose,
  onSave,
}: UpdateStatusModalProps) {
  const [status, setStatus] = useState<"Pending" | "Accepted" | "Rejected">(
    (row.status as "Pending" | "Accepted" | "Rejected") || "Accepted"
  );
  const [pinDigits, setPinDigits] = useState<string[]>(["", "", "", ""]);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  const pinValue = pinDigits.join("");
  const isPinComplete = /^\d{4}$/.test(pinValue);
  const isDirty = status !== row.status;

  const handlePinChange = (index: number, raw: string) => {
    const digit = raw.replace(/\D/g, "").slice(-1);
    setPinDigits((prev) => {
      const next = [...prev];
      next[index] = digit;
      return next;
    });
    if (digit && index < 3) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePinKeyDown = (
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (e.key === "Backspace" && !pinDigits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
      return;
    }
    if (e.key === "Enter" && !saving && isDirty && isPinComplete) {
      e.preventDefault();
      onSave(row.id, status, pinValue);
    }
  };

  const handlePinPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 4);
    if (!pasted) return;
    e.preventDefault();
    const next = ["", "", "", ""];
    for (let i = 0; i < pasted.length; i++) next[i] = pasted[i];
    setPinDigits(next);
    const focusIdx = Math.min(pasted.length, 3);
    inputRefs.current[focusIdx]?.focus();
  };

  return (
    <Modal
      open={true}
      onClose={onClose}
      title="Update Assessment Status"
      description="Authorize the status change for the following record."
      size="md"
    >
      <div className="space-y-4">
        <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/60 dark:bg-[#080B11]/60 p-4 space-y-3 text-xs">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Party Name
            </div>
            <div className="font-bold text-[#0A0E1A] dark:text-white mt-0.5">
              {row.partyName}
            </div>
          </div>
          <div className="pt-2 border-t border-[#E7E0D2] dark:border-white/[0.08]">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Material SKU
            </div>
            <div className="font-bold text-[#0A0E1A] dark:text-white mt-0.5">
              {row.sku}
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-[#0A0E1A] dark:text-slate-200">
            New Status
          </label>
          <ThemeSelectDropdown
            value={status}
            onChange={(v) => setStatus(v as "Pending" | "Accepted" | "Rejected")}
            options={[
              { value: "Pending", label: "Pending" },
              { value: "Accepted", label: "Accepted" },
              { value: "Rejected", label: "Rejected" },
            ]}
            className="w-full"
            buttonClassName="w-full h-10 sm:h-11 px-3.5 text-xs font-bold rounded-2xl border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11]"
            usePortal
          />
        </div>

        <div className="rounded-2xl border border-dashed border-[#E8C16D]/60 dark:border-[#E8C16D]/30 bg-[#FEFAEE]/40 dark:bg-[#080B11]/60 p-4 space-y-2.5">
          <div className="flex items-center justify-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#B88728] dark:text-[#E8C16D]">
            <Lock className="h-3.5 w-3.5" />
            <span>Authorization PIN</span>
          </div>
          <div className="flex items-center justify-center gap-2.5">
            {pinDigits.map((digit, idx) => (
              <input
                key={idx}
                ref={(el) => {
                  inputRefs.current[idx] = el;
                }}
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={1}
                value={digit}
                onChange={(e) => handlePinChange(idx, e.target.value)}
                onKeyDown={(e) => handlePinKeyDown(idx, e)}
                onPaste={handlePinPaste}
                aria-label={`PIN digit ${idx + 1}`}
                style={{ WebkitTextSecurity: "disc" } as React.CSSProperties}
                className="h-11 w-11 text-center font-mono text-base font-black rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#0F1626] text-[#0A0E1A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#E8C16D]/40 focus:border-[#E8C16D]"
              />
            ))}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="h-10 sm:h-11 px-4 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.05] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving || !isDirty || !isPinComplete}
            onClick={() => onSave(row.id, status, pinValue)}
            className="h-10 sm:h-11 px-5 rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] text-xs font-bold text-[#0A0E1A] shadow-2xs inline-flex items-center gap-1.5 cursor-pointer transition-opacity disabled:opacity-45 disabled:hover:bg-[#E8C16D] disabled:cursor-not-allowed"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </div>
    </Modal>
  );
}

/* =========================================================
 * 3. Delete Confirmation Modal
 * ======================================================= */
interface DeleteAssessmentModalProps {
  row: StockAssessmentRecord;
  deleting: boolean;
  onClose: () => void;
  onConfirm: (row: StockAssessmentRecord) => void;
}

export function StockAssessmentDeleteModal({
  row,
  deleting,
  onClose,
  onConfirm,
}: DeleteAssessmentModalProps) {
  return (
    <Modal
      open={true}
      onClose={onClose}
      title="Delete Stock Assessment"
      description="Are you sure you want to delete this assessment record?"
      icon={<AlertTriangle className="h-4 w-4 text-rose-500" />}
      size="sm"
    >
      <div className="space-y-4">
        <div className="rounded-2xl border border-rose-200 dark:border-rose-500/20 bg-rose-50/70 dark:bg-rose-500/10 p-3.5 text-xs space-y-1">
          <div className="font-bold text-[#0A0E1A] dark:text-white">{row.sku}</div>
          <div className="text-slate-600 dark:text-slate-300">
            Party: <span className="font-semibold">{row.partyName}</span>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="h-10 sm:h-11 px-4 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.05] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={() => onConfirm(row)}
            className="h-10 sm:h-11 px-5 rounded-2xl bg-rose-600 hover:bg-rose-700 text-xs font-bold text-white shadow-2xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {deleting ? "Deleting..." : "Delete"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
