"use client";

import React, { useEffect, useState } from "react";
import { ArrowLeft, Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import Modal from "@/components/ui/Modal";
import { taxClassService } from "../services/taxClass.service";
import type { ServiceTds, ServiceTdsPayload } from "../types/taxClass.types";

interface ServiceTdsFormModalProps {
  open: boolean;
  onClose: () => void;
  editingItem: ServiceTds | null;
  nextCode: number;
  onSaved: () => void;
}

export default function ServiceTdsFormModal({
  open,
  onClose,
  editingItem,
  nextCode,
  onSaved,
}: ServiceTdsFormModalProps) {
  const [code, setCode] = useState<number>(0);
  const [nameOfService, setNameOfService] = useState("");
  const [tdsRate, setTdsRate] = useState("");
  const [tdsSection, setTdsSection] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingItem) {
      setCode(editingItem.code ?? 0);
      setNameOfService(editingItem.nameOfService || "");
      setTdsRate(String(editingItem.tdsRate ?? 0));
      setTdsSection(editingItem.tdsSection || "");
    } else {
      setCode(nextCode);
      setNameOfService("");
      setTdsRate("");
      setTdsSection("");
    }
  }, [open, editingItem, nextCode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = nameOfService.trim();
    if (!trimmedName) {
      toast.error("Service Name is required.");
      return;
    }

    const payload: ServiceTdsPayload = {
      ...(editingItem ? {} : { code }),
      nameOfService: trimmedName,
      tdsRate: Number(tdsRate) || 0,
      tdsSection: tdsSection.trim() || null,
    };

    try {
      setSaving(true);
      if (editingItem) {
        const res = await taxClassService.updateServiceTds(editingItem.id, payload);
        toast.success(res.message || "Service & TDS updated.");
      } else {
        const res = await taxClassService.createServiceTds(payload);
        toast.success(res.message || "Service & TDS created.");
      }
      onSaved();
      onClose();
    } catch (err: any) {
      toast.error(err?.message || "Failed to save Service & TDS.");
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    "w-full h-11 px-4 text-sm font-medium rounded-2xl bg-white dark:bg-[#080B11] border border-slate-200 dark:border-white/[0.08] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#E8C16D]/40 focus:border-[#E8C16D] transition-colors";

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      contentClassName="!w-[calc(100vw-24px)] !max-w-[360px] sm:!max-w-lg !max-h-[82dvh] sm:!max-h-[90vh]"
      title={editingItem ? "Edit Services & TDS" : "Add Services & TDS"}
      description="Configure service name, TDS rate (%), and TDS section."
    >
      <form name="service-tds-form-modal-form" onSubmit={handleSubmit} className="space-y-4">
        {/* Code */}
        <div>
          <label
            htmlFor="st-code"
            className="block text-xs font-bold text-[#0A0E1A] dark:text-slate-200 mb-1.5"
          >
            Code
          </label>
          <input
            id="st-code"
            type="text"
            value={code}
            readOnly
            disabled
            className="w-full h-11 px-4 text-sm font-semibold rounded-2xl bg-slate-100 dark:bg-[#080B11]/70 border border-slate-200 dark:border-white/[0.08] text-slate-600 dark:text-slate-400 cursor-not-allowed"
          />
        </div>

        {/* Service Name */}
        <div>
          <label
            htmlFor="st-name"
            className="block text-xs font-bold text-[#0A0E1A] dark:text-slate-200 mb-1.5"
          >
            Service Name <span className="text-red-500">*</span>
          </label>
          <input
            id="st-name"
            type="text"
            value={nameOfService}
            onChange={(e) => setNameOfService(e.target.value)}
            placeholder="e.g. Ad Services, Account-Management"
            className={inputClass}
            autoFocus
          />
        </div>

        {/* TDS Rate */}
        <div>
          <label
            htmlFor="st-tds-rate"
            className="block text-xs font-bold text-[#0A0E1A] dark:text-slate-200 mb-1.5"
          >
            TDS Rate
          </label>
          <input
            id="st-tds-rate"
            type="number"
            step="0.01"
            value={tdsRate}
            onChange={(e) => setTdsRate(e.target.value)}
            placeholder="0.00"
            className={inputClass}
          />
        </div>

        {/* TDS Section */}
        <div>
          <label
            htmlFor="st-tds-section"
            className="block text-xs font-bold text-[#0A0E1A] dark:text-slate-200 mb-1.5"
          >
            TDS Section
          </label>
          <input
            id="st-tds-section"
            type="text"
            value={tdsSection}
            onChange={(e) => setTdsSection(e.target.value)}
            placeholder="e.g. 194C, 194J, 194H"
            className={inputClass}
          />
        </div>

        {/* Footer */}
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-2 border-t border-[#E7E0D2] dark:border-white/[0.08]">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-[#E2E5EA] dark:border-white/[0.1] bg-white dark:bg-white/[0.04] px-5 text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-slate-200 hover:bg-[#F8F8F8] dark:hover:bg-white/[0.08] transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </button>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] active:scale-[0.98] px-6 text-xs sm:text-sm font-bold text-[#0A0E1A] shadow-sm transition-all cursor-pointer disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            <span>{saving ? "Saving..." : editingItem ? "Update" : "Save"}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
