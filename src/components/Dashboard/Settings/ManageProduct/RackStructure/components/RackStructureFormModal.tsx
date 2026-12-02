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
    "w-full px-3 py-2 text-xs rounded-lg border border-[#C4B89B]/45 dark:border-[#3A404F] bg-white dark:bg-[#080B11] text-[#111827] dark:text-[#F3F4F6] placeholder-[#9CA3AF] focus:outline-none focus:border-[#D4A843] dark:focus:border-[#E8C16D] transition-colors";
  const labelClass =
    "block text-[11px] font-bold text-[#374151] dark:text-[#D1D5DB] mb-1";

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingItem ? "Edit Rack Structure" : "Add Rack Structure"}
      description="Create and manage rack / bin address and capacity."
      contentClassName="!w-[calc(100vw-24px)] !max-w-[360px] sm:!w-full sm:!max-w-md max-sm:!max-h-[82dvh] bg-[#FEFAEE] dark:bg-[#0F1626]"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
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
            className="w-full px-3 py-2 text-xs rounded-lg border border-[#C4B89B]/35 dark:border-[#2C3344] bg-[#F3EFE2] dark:bg-[#1E2430]/70 text-[#6B7280] dark:text-[#9CA3AF] cursor-not-allowed"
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

        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#C4B89B]/25 dark:border-[#1E2430]">
          <div>
            {editingItem && canDelete && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRequestDelete(editingItem);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-red-600 dark:text-red-400 border border-red-200 dark:border-red-900/50 bg-red-50/70 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-950/50 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold border border-[#C4B89B]/45 dark:border-[#3A404F] bg-white dark:bg-[#1E2430] text-[#374151] dark:text-[#E5E7EB] hover:bg-[#F7F5F0] dark:hover:bg-[#273042] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back
            </button>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-bold bg-[#E8C16D] hover:bg-[#dcb35c] text-[#0F1626] shadow-sm transition-colors disabled:opacity-60 cursor-pointer"
            >
              {saving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              {editingItem ? "Update" : "Save"}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
