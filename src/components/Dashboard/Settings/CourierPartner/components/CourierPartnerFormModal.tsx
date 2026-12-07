"use client";

import React, { useEffect, useRef, useState } from "react";
import { format } from "date-fns";
import { ImagePlus, Loader2, Save, Trash2, Truck, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import Modal from "@/components/ui/Modal";
import DatePicker from "@/components/ui/DatePicker";
import { getMediaUrl } from "@/lib/utils";
import { courierPartnerService } from "../services/courierPartner.service";
import type {
  CourierPartner,
  CourierPartnerPayload,
} from "../types/courierPartner.types";

interface CourierPartnerFormModalProps {
  open: boolean;
  onClose: () => void;
  editingPartner: CourierPartner | null;
  nextCode: number;
  onSaved: () => void;
}

export default function CourierPartnerFormModal({
  open,
  onClose,
  editingPartner,
  nextCode,
  onSaved,
}: CourierPartnerFormModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [code, setCode] = useState<number>(0);
  const [name, setName] = useState("");
  const [logo, setLogo] = useState<string>("");
  const [servicePriority, setServicePriority] = useState<string>("0");
  const [isTrackingNoRequired, setIsTrackingNoRequired] = useState(false);
  const [dor, setDor] = useState<Date | undefined>(new Date());

  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingPartner) {
      setCode(editingPartner.code ?? 0);
      setName(editingPartner.name || "");
      setLogo(editingPartner.logo || "");
      setServicePriority(String(editingPartner.servicePriority ?? 0));
      setIsTrackingNoRequired(Boolean(editingPartner.isTrackingNoRequired));
      setDor(editingPartner.dor ? new Date(editingPartner.dor) : new Date());
    } else {
      setCode(nextCode);
      setName("");
      setLogo("");
      setServicePriority("0");
      setIsTrackingNoRequired(false);
      setDor(new Date());
    }
  }, [open, editingPartner, nextCode]);

  const handleLogoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Please select a valid image file.");
      return;
    }

    try {
      setUploadingLogo(true);
      const uploadedUrl = await courierPartnerService.uploadLogo(file);
      setLogo(uploadedUrl);
      toast.success("Logo uploaded.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to upload logo.");
    } finally {
      setUploadingLogo(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      toast.error("Courier Partner Name is required.");
      return;
    }

    const payload: CourierPartnerPayload = {
      ...(editingPartner ? {} : { code }),
      name: trimmedName,
      logo: logo || null,
      dor: dor ? format(dor, "yyyy-MM-dd") : format(new Date(), "yyyy-MM-dd"),
      servicePriority: Number(servicePriority) || 0,
      isTrackingNoRequired,
    };

    try {
      setSaving(true);
      if (editingPartner) {
        const res = await courierPartnerService.update(editingPartner.id, payload);
        toast.success(res.message || "Courier partner updated.");
      } else {
        const res = await courierPartnerService.create(payload);
        toast.success(res.message || "Courier partner created.");
      }
      onSaved();
      onClose();
    } catch (err: any) {
      toast.error(err?.message || "Failed to save courier partner.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      contentClassName="!w-[calc(100vw-24px)] !max-w-[360px] sm:!max-w-2xl !max-h-[82dvh] sm:!max-h-[90vh]"
      title={editingPartner ? "Edit Courier Partner" : "Add Courier Partner"}
      description="Configure courier partner details, service priority, logo, and tracking requirements."
      icon={<Truck className="h-5 w-5" />}
    >
      <form name="courier-partner-form-modal-form" onSubmit={handleSubmit} className="space-y-4 sm:space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Code */}
          <div>
            <label
              htmlFor="cp-code"
              className="block text-xs font-bold text-[#0A0E1A] dark:text-slate-200 mb-1.5"
            >
              Code
            </label>
            <input
              id="cp-code"
              type="text"
              value={code}
              readOnly
              disabled
              className="w-full h-11 px-4 text-sm font-semibold rounded-2xl bg-slate-100 dark:bg-[#080B11]/70 border border-slate-200 dark:border-white/[0.08] text-slate-600 dark:text-slate-400 cursor-not-allowed"
            />
          </div>

          {/* D.O.R */}
          <div>
            <label className="block text-xs font-bold text-[#0A0E1A] dark:text-slate-200 mb-1.5">
              D.O.R. <span className="text-red-500">*</span>
            </label>
            <DatePicker
              value={dor}
              onChange={(date) => setDor(date)}
              dateFormat="dd-MM-yyyy"
              placeholder="Select D.O.R."
              buttonClassName="w-full h-11 rounded-2xl border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-sm"
            />
          </div>
        </div>

        {/* Courier Partner Name */}
        <div>
          <label
            htmlFor="cp-name"
            className="block text-xs font-bold text-[#0A0E1A] dark:text-slate-200 mb-1.5"
          >
            Courier Partner Name <span className="text-red-500">*</span>
          </label>
          <input
            id="cp-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Delhivery, Xpress Bees, Shadowfax..."
            className="w-full h-11 px-4 text-sm font-medium rounded-2xl bg-white dark:bg-[#080B11] border border-slate-200 dark:border-white/[0.08] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#E8C16D]/40 focus:border-[#E8C16D] transition-colors"
            autoFocus
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
          {/* Service Priority */}
          <div>
            <label
              htmlFor="cp-priority"
              className="block text-xs font-bold text-[#0A0E1A] dark:text-slate-200 mb-1.5"
            >
              Service Priority
            </label>
            <input
              id="cp-priority"
              type="number"
              value={servicePriority}
              onChange={(e) => setServicePriority(e.target.value)}
              placeholder="0"
              className="w-full h-11 px-4 text-sm font-medium rounded-2xl bg-white dark:bg-[#080B11] border border-slate-200 dark:border-white/[0.08] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#E8C16D]/40 focus:border-[#E8C16D] transition-colors"
            />
          </div>

          {/* Logo Upload */}
          <div>
            <label
              htmlFor="cp-logo-file"
              className="block text-xs font-bold text-[#0A0E1A] dark:text-slate-200 mb-1.5"
            >
              Logo
            </label>
            <input
              id="cp-logo-file"
              ref={fileInputRef}
              type="file"
              accept="image/*"
              aria-label="Upload courier logo"
              onChange={handleLogoFileChange}
              className="hidden"
            />
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FEFAEE] dark:bg-[#080B11] flex items-center justify-center overflow-hidden shrink-0">
                {logo ? (
                  <img
                    src={getMediaUrl(logo)}
                    alt={name || "Courier Logo"}
                    className="h-full w-full object-contain p-1"
                  />
                ) : (
                  <Truck className="h-5 w-5 text-[#B88728] dark:text-[#E8C16D]" />
                )}
              </div>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingLogo}
                className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-2xl border border-[#E8C16D]/60 dark:border-white/[0.15] bg-[#FEFAEE] dark:bg-[#080B11] px-4 text-xs sm:text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] hover:bg-[#FDF2D1] dark:hover:bg-[#E8C16D] dark:hover:text-[#0A0E1A] transition-all cursor-pointer disabled:opacity-60"
              >
                {uploadingLogo ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ImagePlus className="h-4 w-4" />
                )}
                <span>{uploadingLogo ? "Uploading..." : "Browse"}</span>
              </button>

              {logo && (
                <button
                  type="button"
                  onClick={() => setLogo("")}
                  title="Remove logo"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-red-200 dark:border-red-500/20 bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-500/20 transition-colors cursor-pointer shrink-0"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Is Tracking No Required */}
        <label className="flex items-center gap-3 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/60 dark:bg-[#080B11] px-4 py-3 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={isTrackingNoRequired}
            onChange={(e) => setIsTrackingNoRequired(e.target.checked)}
            className="h-4 w-4 rounded cursor-pointer accent-[#0A0E1A] dark:accent-[#F5C451]"
          />
          <div>
            <span className="block text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-white">
              Is Tracking No Required
            </span>
            <span className="block text-[11px] text-slate-500 dark:text-slate-400">
              Enable if tracking numbers must be assigned/uploaded for this courier partner.
            </span>
          </div>
        </label>

        {/* Footer Actions */}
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
            disabled={saving || uploadingLogo}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] active:scale-[0.98] px-6 text-xs sm:text-sm font-bold text-[#0A0E1A] shadow-sm transition-all cursor-pointer disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            <span>{saving ? "Saving..." : editingPartner ? "Update" : "Save"}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
