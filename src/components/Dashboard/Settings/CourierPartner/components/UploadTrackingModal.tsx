"use client";

import React, { useEffect, useRef, useState } from "react";
import { FileSpreadsheet, Loader2, Upload, X } from "lucide-react";
import { toast } from "sonner";
import Modal from "@/components/ui/Modal";
import { courierPartnerService } from "../services/courierPartner.service";
import type {
  CourierPartner,
  CourierTrackingNumberItem,
} from "../types/courierPartner.types";

interface UploadTrackingModalProps {
  open: boolean;
  onClose: () => void;
  partner: CourierPartner | null;
  onUploaded: () => void;
}

export default function UploadTrackingModal({
  open,
  onClose,
  partner,
  onUploaded,
}: UploadTrackingModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [manualText, setManualText] = useState("");
  const [uploading, setUploading] = useState(false);

  const [loadingList, setLoadingList] = useState(false);
  const [recentItems, setRecentItems] = useState<CourierTrackingNumberItem[]>([]);
  const [totalFree, setTotalFree] = useState(0);

  useEffect(() => {
    if (!open || !partner) return;
    setSelectedFile(null);
    setManualText("");
    setTotalFree(partner.freeTrackingNo ?? 0);

    setLoadingList(true);
    courierPartnerService
      .listTrackingNumbers(partner.id, { status: "free", page: 1, limit: 25 })
      .then((res) => {
        setRecentItems(res.items || []);
        setTotalFree(res.total ?? partner.freeTrackingNo ?? 0);
      })
      .catch(() => {
        setRecentItems([]);
      })
      .finally(() => setLoadingList(false));
  }, [open, partner]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!partner) return;

    if (!selectedFile && !manualText.trim()) {
      toast.error("Please choose an Excel/CSV/TXT file or enter tracking numbers.");
      return;
    }

    try {
      setUploading(true);
      let res;
      if (selectedFile) {
        res = await courierPartnerService.uploadTrackingFile(partner.id, selectedFile);
      } else {
        const list = manualText
          .split(/[\r\n,;]+/)
          .map((s) => s.trim())
          .filter(Boolean);
        res = await courierPartnerService.uploadTrackingList(partner.id, list);
      }

      toast.success(res.message || "Tracking numbers uploaded.");
      onUploaded();
      onClose();
    } catch (err: any) {
      toast.error(err?.message || "Failed to upload tracking numbers.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      contentClassName="!w-[calc(100vw-24px)] !max-w-[360px] sm:!max-w-2xl !max-h-[82dvh] sm:!max-h-[90vh]"
      title={`Upload Tracking Numbers — ${partner?.name || ""}`}
      description={`Current available (free) tracking numbers: ${totalFree}`}
      icon={<FileSpreadsheet className="h-5 w-5" />}
    >
      <form name="upload-tracking-modal-form" onSubmit={handleUpload} className="space-y-4">
        {/* File Upload Dropzone */}
        <div>
          <label
            htmlFor="cp-tracking-file"
            className="block text-xs font-bold text-[#0A0E1A] dark:text-slate-200 mb-1.5"
          >
            Upload Excel / CSV / TXT File (First Column = Tracking No)
          </label>
          <input
            id="cp-tracking-file"
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv,.txt"
            aria-label="Upload tracking numbers file"
            onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
            className="hidden"
          />

          <div
            onClick={() => fileInputRef.current?.click()}
            className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#E8C16D]/60 dark:border-white/[0.15] bg-[#FEFAEE]/60 dark:bg-[#080B11] p-5 text-center cursor-pointer hover:border-[#E8C16D] transition-colors"
          >
            <Upload className="h-6 w-6 text-[#B88728] dark:text-[#E8C16D]" />
            {selectedFile ? (
              <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-white">
                <span>{selectedFile.name}</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedFile(null);
                    if (fileInputRef.current) fileInputRef.current.value = "";
                  }}
                  className="p-0.5 rounded-full hover:bg-red-100 text-red-600 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <p className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-400">
                Click to browse <span className="font-bold text-[#6A4D1D] dark:text-[#E8C16D]">.xlsx, .xls, .csv, or .txt</span>
              </p>
            )}
          </div>
        </div>

        {/* Or Paste Tracking Numbers */}
        <div>
          <label
            htmlFor="cp-tracking-textarea"
            className="block text-xs font-bold text-[#0A0E1A] dark:text-slate-200 mb-1.5"
          >
            Or Paste Tracking Numbers (one per line or comma-separated)
          </label>
          <textarea
            id="cp-tracking-textarea"
            rows={4}
            value={manualText}
            onChange={(e) => setManualText(e.target.value)}
            placeholder={"TRK100001\nTRK100002\nTRK100003"}
            disabled={Boolean(selectedFile)}
            className="w-full px-4 py-2.5 text-sm font-medium rounded-2xl bg-white dark:bg-[#080B11] border border-slate-200 dark:border-white/[0.08] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#E8C16D]/40 focus:border-[#E8C16D] disabled:opacity-50 transition-colors"
          />
        </div>

        {/* Recent Free Tracking Numbers Preview */}
        <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/40 dark:bg-[#080B11] p-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#B88728] dark:text-[#E8C16D]">
              Recent Free Tracking Numbers ({totalFree})
            </span>
            {loadingList && <Loader2 className="h-3.5 w-3.5 animate-spin text-[#B88728]" />}
          </div>
          {recentItems.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No unused tracking numbers uploaded yet.
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto custom-scrollbar">
              {recentItems.map((item) => (
                <span
                  key={item.id}
                  className="inline-flex items-center rounded-lg border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] px-2 py-0.5 text-[11px] font-mono font-semibold text-[#0A0E1A] dark:text-slate-200"
                >
                  {item.trackingNo}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-2 border-t border-[#E7E0D2] dark:border-white/[0.08]">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-11 items-center justify-center rounded-2xl border border-[#E2E5EA] dark:border-white/[0.1] bg-white dark:bg-white/[0.04] px-5 text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-slate-200 hover:bg-[#F8F8F8] dark:hover:bg-white/[0.08] transition-colors cursor-pointer"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={uploading}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] active:scale-[0.98] px-6 text-xs sm:text-sm font-bold text-[#0A0E1A] shadow-sm transition-all cursor-pointer disabled:opacity-60"
          >
            {uploading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Upload className="h-4 w-4" />
            )}
            <span>{uploading ? "Uploading..." : "Upload Tracking"}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
