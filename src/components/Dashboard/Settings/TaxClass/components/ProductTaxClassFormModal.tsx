"use client";

import React, { useEffect, useState } from "react";
import { ArrowLeft, Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import Modal from "@/components/ui/Modal";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import { INDIAN_STATE_OPTIONS } from "../constants/indianStates";
import { taxClassService } from "../services/taxClass.service";
import type {
  ProductTaxClass,
  ProductTaxClassPayload,
} from "../types/taxClass.types";

interface ProductTaxClassFormModalProps {
  open: boolean;
  onClose: () => void;
  editingItem: ProductTaxClass | null;
  nextCode: number;
  onSaved: () => void;
}

export default function ProductTaxClassFormModal({
  open,
  onClose,
  editingItem,
  nextCode,
  onSaved,
}: ProductTaxClassFormModalProps) {
  const [code, setCode] = useState<number>(0);
  const [name, setName] = useState("");
  const [vat, setVat] = useState("0");
  const [cst, setCst] = useState("0");
  const [cstFormC, setCstFormC] = useState("0");
  const [additionalTax, setAdditionalTax] = useState("0");
  const [gst, setGst] = useState("0");
  const [state, setState] = useState("Gujarat");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingItem) {
      setCode(editingItem.code ?? 0);
      setName(editingItem.name || "");
      setVat(String(editingItem.vat ?? 0));
      setCst(String(editingItem.cst ?? 0));
      setCstFormC(String(editingItem.cstFormC ?? 0));
      setAdditionalTax(String(editingItem.additionalTax ?? 0));
      setGst(String(editingItem.gst ?? 0));
      setState(editingItem.state || "Gujarat");
    } else {
      setCode(nextCode);
      setName("");
      setVat("");
      setCst("");
      setCstFormC("");
      setAdditionalTax("");
      setGst("0");
      setState("Gujarat");
    }
  }, [open, editingItem, nextCode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      toast.error("Tax-Class Name is required.");
      return;
    }

    const payload: ProductTaxClassPayload = {
      ...(editingItem ? {} : { code }),
      name: trimmedName,
      vat: Number(vat) || 0,
      cst: Number(cst) || 0,
      cstFormC: Number(cstFormC) || 0,
      additionalTax: Number(additionalTax) || 0,
      gst: Number(gst) || 0,
      state: state || "Gujarat",
    };

    try {
      setSaving(true);
      if (editingItem) {
        const res = await taxClassService.updateProductTaxClass(editingItem.id, payload);
        toast.success(res.message || "Product tax class updated.");
      } else {
        const res = await taxClassService.createProductTaxClass(payload);
        toast.success(res.message || "Product tax class created.");
      }
      onSaved();
      onClose();
    } catch (err: any) {
      toast.error(err?.message || "Failed to save product tax class.");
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
      size="lg"
      contentClassName="!w-[calc(100vw-24px)] !max-w-[360px] sm:!max-w-2xl !max-h-[82dvh] sm:!max-h-[90vh]"
      title={editingItem ? "Edit Product Tax Class" : "Add Product Tax Class"}
      description="Configure VAT, CST, Additional Tax, GST percentages, and applicable state."
    >
      <form name="product-tax-class-form-modal-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Code */}
          <div>
            <label
              htmlFor="ptc-code"
              className="block text-xs font-bold text-[#0A0E1A] dark:text-slate-200 mb-1.5"
            >
              Code
            </label>
            <input
              id="ptc-code"
              type="text"
              value={code}
              readOnly
              disabled
              className="w-full h-11 px-4 text-sm font-semibold rounded-2xl bg-slate-100 dark:bg-[#080B11]/70 border border-slate-200 dark:border-white/[0.08] text-slate-600 dark:text-slate-400 cursor-not-allowed"
            />
          </div>

          {/* Tax-Class Name */}
          <div>
            <label
              htmlFor="ptc-name"
              className="block text-xs font-bold text-[#0A0E1A] dark:text-slate-200 mb-1.5"
            >
              Tax-Class Name <span className="text-red-500">*</span>
            </label>
            <input
              id="ptc-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. GST-5, GST-18, VAT4"
              className={inputClass}
              autoFocus
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* VAT (%) */}
          <div>
            <label
              htmlFor="ptc-vat"
              className="block text-xs font-bold text-[#0A0E1A] dark:text-slate-200 mb-1.5"
            >
              VAT (%)
            </label>
            <input
              id="ptc-vat"
              type="number"
              step="0.01"
              value={vat}
              onChange={(e) => setVat(e.target.value)}
              placeholder="0.00"
              className={inputClass}
            />
          </div>

          {/* CST (%) */}
          <div>
            <label
              htmlFor="ptc-cst"
              className="block text-xs font-bold text-[#0A0E1A] dark:text-slate-200 mb-1.5"
            >
              CST (%)
            </label>
            <input
              id="ptc-cst"
              type="number"
              step="0.01"
              value={cst}
              onChange={(e) => setCst(e.target.value)}
              placeholder="0.00"
              className={inputClass}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* CST Form C (%) */}
          <div>
            <label
              htmlFor="ptc-cst-form-c"
              className="block text-xs font-bold text-[#0A0E1A] dark:text-slate-200 mb-1.5"
            >
              CST Form C (%)
            </label>
            <input
              id="ptc-cst-form-c"
              type="number"
              step="0.01"
              value={cstFormC}
              onChange={(e) => setCstFormC(e.target.value)}
              placeholder="0.00"
              className={inputClass}
            />
          </div>

          {/* Additional Tax (%) */}
          <div>
            <label
              htmlFor="ptc-additional-tax"
              className="block text-xs font-bold text-[#0A0E1A] dark:text-slate-200 mb-1.5"
            >
              Additional Tax (%)
            </label>
            <input
              id="ptc-additional-tax"
              type="number"
              step="0.01"
              value={additionalTax}
              onChange={(e) => setAdditionalTax(e.target.value)}
              placeholder="0.00"
              className={inputClass}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* GST (%) */}
          <div>
            <label
              htmlFor="ptc-gst"
              className="block text-xs font-bold text-[#0A0E1A] dark:text-slate-200 mb-1.5"
            >
              GST (%)
            </label>
            <input
              id="ptc-gst"
              type="number"
              step="0.01"
              value={gst}
              onChange={(e) => setGst(e.target.value)}
              placeholder="0"
              className={inputClass}
            />
          </div>

          {/* State */}
          <div>
            <label className="block text-xs font-bold text-[#0A0E1A] dark:text-slate-200 mb-1.5">
              State
            </label>
            <ThemeSelectDropdown
              value={state}
              onChange={setState}
              options={INDIAN_STATE_OPTIONS}
              placeholder="Select State"
              searchable
              usePortal
              className="w-full"
              buttonClassName="w-full h-11"
              menuClassName="w-full"
            />
          </div>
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
