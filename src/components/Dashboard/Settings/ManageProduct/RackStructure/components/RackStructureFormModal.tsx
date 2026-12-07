"use client";

import React, { useEffect, useState } from "react";
import { ArrowLeft, Loader2, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import Modal from "@/components/ui/Modal";
import { rackStructureService } from "../services/rackStructure.service";
import type { RackStructure } from "../types/rackStructure.types";

interface RackStructureFormModalProps {
  open: boolean;
  onClose: () => void;
  editingItem: RackStructure | null;
  nextCode: number;
  canDelete: boolean;
  onSaved: () => void;
  onRequestDelete: (item: RackStructure) => void;
}

export default function RackStructureFormModal({
  open,
  onClose,
  editingItem,
  nextCode,
  canDelete,
  onSaved,
  onRequestDelete,
}: RackStructureFormModalProps) {
  const [code, setCode] = useState<number>(0);
  const [rackAddress, setRackAddress] = useState("");
  const [capacity, setCapacity] = useState("0");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingItem) {
      setCode(editingItem.code ?? 0);
      setRackAddress(editingItem.rackAddress || "");
      setCapacity(String(editingItem.capacity ?? 0));
    } else {
      setCode(nextCode);
      setRackAddress("");
      setCapacity("0");
    }
  }, [open, editingItem, nextCode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedRack = rackAddress.trim();
    if (!trimmedRack) {
      toast.error("Rack Address is required.");
      return;
    }

    const numericCapacity = Number(capacity);
    if (!Number.isFinite(numericCapacity) || numericCapacity < 0) {
      toast.error("Capacity must be a valid non-negative number.");
      return;
    }

    try {
      setSaving(true);
      if (editingItem) {
        const res = await rackStructureService.update(editingItem.id, {
          rackAddress: trimmedRack,
          capacity: numericCapacity,
        });
        toast.success(res.message || "Rack updated successfully.");
      } else {
        const res = await rackStructureService.create({
          rackAddress: trimmedRack,
          capacity: numericCapacity,
        });
        toast.success(res.message || "Rack created successfully.");
      }
      onSaved();
      onClose();
    } catch (err: any) {
      toast.error(err?.message || "Failed to save rack.");
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    "w-full h-11 px-4 text-xs sm:text-sm rounded-2xl border border-[#E2E5EA] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#E8C16D] transition-colors";
  const labelClass =
    "block text-xs font-bold text-[#0A0E1A] dark:text-slate-200 mb-1.5";

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      title={editingItem ? "Edit Rack Structure" : "Add Rack Structure"}
      description="Create and manage rack / bin address and capacity."
      contentClassName="!w-[calc(100vw-24px)] !max-w-[360px] sm:!max-w-md !max-h-[82dvh] sm:!max-h-[90vh]"
    >
      <form name="rack-structure-form-modal-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="rack-code" className={labelClass}>
            Code
          </label>
          <input
            id="rack-code"
            type="text"
            value={code}
            readOnly
            aria-label="Rack Code"
            className="w-full h-11 px-4 text-xs sm:text-sm rounded-2xl border border-[#E2E5EA] dark:border-white/[0.08] bg-[#F3F4F6] dark:bg-white/[0.04] text-slate-500 dark:text-slate-400 cursor-not-allowed"
          />
        </div>

        <div>
          <label htmlFor="rack-address" className={labelClass}>
            Rack Address <span className="text-red-500">*</span>
          </label>
          <input
            id="rack-address"
            type="text"
            value={rackAddress}
            onChange={(e) => setRackAddress(e.target.value)}
            placeholder="e.g., A1, B-12, Rack-01"
            aria-label="Rack Address"
            className={inputClass}
            required
          />
        </div>

        <div>
          <label htmlFor="rack-capacity" className={labelClass}>
            Capacity
          </label>
          <input
            id="rack-capacity"
            type="number"
            min="0"
            step="any"
            value={capacity}
            onChange={(e) => setCapacity(e.target.value)}
            placeholder="0"
            aria-label="Rack Capacity"
            className={inputClass}
          />
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5 pt-3 border-t border-[#E7E0D2] dark:border-white/[0.08]">
          <div>
            {editingItem && canDelete && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRequestDelete(editingItem);
                }}
                className="inline-flex w-full sm:w-auto h-11 items-center justify-center gap-2 rounded-2xl bg-red-600 hover:bg-red-700 dark:bg-rose-600 dark:hover:bg-rose-500 active:scale-[0.98] px-5 text-xs sm:text-sm font-bold text-white shadow-sm transition-all cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
                <span>Delete</span>
              </button>
            )}
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="inline-flex w-full sm:w-auto h-11 items-center justify-center gap-2 rounded-2xl border border-[#E2E5EA] dark:border-white/[0.1] bg-white dark:bg-white/[0.04] px-5 text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-slate-200 hover:bg-[#F8F8F8] dark:hover:bg-white/[0.08] transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </button>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex w-full sm:w-auto h-11 items-center justify-center gap-2 rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] active:scale-[0.98] px-6 text-xs sm:text-sm font-bold text-[#0A0E1A] shadow-sm transition-all cursor-pointer disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              <span>{saving ? "Saving..." : editingItem ? "Update" : "Save"}</span>
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
