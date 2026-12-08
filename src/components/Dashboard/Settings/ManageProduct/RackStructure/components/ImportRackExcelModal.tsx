"use client";

import React, { useRef, useState } from "react";
import {
  Download,
  FileSpreadsheet,
  Loader2,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import Modal from "@/components/ui/Modal";
import { rackStructureService } from "../services/rackStructure.service";

interface ImportRackExcelModalProps {
  open: boolean;
  onClose: () => void;
  onImported: () => void;
}

const VALID_EXTENSIONS = [".xlsx", ".xls", ".csv"];

const formatFileSize = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

export default function ImportRackExcelModal({
  open,
  onClose,
  onImported,
}: ImportRackExcelModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleClose = () => {
    if (uploading) return;
    setFile(null);
    setIsDragging(false);
    onClose();
  };

  const handleSelectFile = (incoming?: File | null) => {
    if (!incoming) return;
    const lowerName = incoming.name.toLowerCase();
    const isValid = VALID_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
    if (!isValid) {
      toast.error("Please select a valid Excel or CSV file (.xlsx, .xls, .csv).");
      return;
    }
    setFile(incoming);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!uploading) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (uploading) return;
    const droppedFile = e.dataTransfer.files?.[0];
    handleSelectFile(droppedFile);
  };

  const handleDownloadTemplate = async () => {
    try {
      await rackStructureService.downloadBlankTemplate();
      toast.success("Blank template downloaded.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to download template.");
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      toast.error("Please select or drop an Excel file (.xlsx, .xls, or .csv).");
      return;
    }

    try {
      setUploading(true);
      const res = await rackStructureService.importExcel(file);
      toast.success(res.message || "Racks imported successfully.");
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      onImported();
      onClose();
    } catch (err: any) {
      toast.error(err?.message || "Failed to import Excel file.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      size="md"
      title="Import Rack Structure from Excel"
      description="Upload an Excel sheet with Rack and Capacity columns."
      icon={<FileSpreadsheet className="h-5 w-5 text-[#B88728] dark:text-[#E8C16D]" />}
      contentClassName="!w-[calc(100vw-24px)] !max-w-[360px] sm:!max-w-md !max-h-[82dvh] sm:!max-h-[90vh]"
      footer={
        <div className="flex items-center justify-end gap-2.5 w-full">
          <button
            type="button"
            onClick={handleClose}
            disabled={uploading}
            className="h-10 sm:h-11 px-4 rounded-2xl text-xs sm:text-sm font-bold border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-white/[0.04] text-[#0A0E1A] dark:text-slate-200 hover:bg-[#F7F5F0] dark:hover:bg-white/[0.08] transition-colors cursor-pointer disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="import-rack-excel-form"
            disabled={uploading || !file}
            className="inline-flex items-center gap-2 h-10 sm:h-11 px-5 rounded-2xl text-xs sm:text-sm font-bold bg-[#E8C16D] hover:bg-[#d8b05c] text-[#0A0E1A] disabled:opacity-50 transition-all shadow-xs cursor-pointer"
          >
            {uploading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Upload className="h-4 w-4" />
            )}
            <span>Import Excel</span>
          </button>
        </div>
      }
    >
      <form name="import-rack-excel-modal-form" id="import-rack-excel-form" onSubmit={handleUpload} className="space-y-4">
        <div
          role="button"
          tabIndex={0}
          onClick={() => !uploading && fileInputRef.current?.click()}
          onKeyDown={(e) => {
            if ((e.key === "Enter" || e.key === " ") && !uploading) {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          aria-label="Drag and drop or click to upload Excel file"
          className={`group relative rounded-2xl border-2 border-dashed p-6 text-center transition-all cursor-pointer ${
            isDragging
              ? "border-[#E8C16D] bg-[#FEFAEE] dark:bg-[#E8C16D]/10 scale-[1.01]"
              : "border-[#E7E0D2] dark:border-white/[0.14] bg-[#FEFAEE]/60 dark:bg-[#080B11] hover:border-[#E8C16D]/80 dark:hover:border-[#E8C16D]/60"
          }`}
        >
          <input
            ref={fileInputRef}
            id="rack-excel-upload"
            type="file"
            accept=".xlsx,.xls,.csv"
            aria-label="Upload Rack Excel File"
            onChange={(e) => handleSelectFile(e.target.files?.[0])}
            className="hidden"
          />

          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#E8C16D]/40 dark:border-[#E8C16D]/25 bg-[#FEFAEE] dark:bg-[#0F1626] text-[#B88728] dark:text-[#E8C16D] shadow-xs">
            <Upload className="h-5 w-5" />
          </div>

          <p className="text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-white">
            {isDragging ? "Drop your Excel file here" : "Drag & drop your Excel file here"}
          </p>
          <p className="mt-1 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
            or{" "}
            <span className="font-bold text-[#B88728] dark:text-[#E8C16D] underline underline-offset-2">
              browse from device
            </span>{" "}
            (.xlsx, .xls, .csv)
          </p>
        </div>

        {file && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E8C16D]/50 dark:border-[#E8C16D]/30 bg-[#FEFAEE] dark:bg-[#080B11] px-3.5 py-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <FileSpreadsheet className="h-4 w-4 shrink-0 text-[#B88728] dark:text-[#E8C16D]" />
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#0A0E1A] dark:text-white truncate">
                  {file.name}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {formatFileSize(file.size)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setFile(null);
                if (fileInputRef.current) fileInputRef.current.value = "";
              }}
              aria-label="Remove selected file"
              className="rounded-lg p-1 text-slate-400 hover:bg-black/5 dark:hover:bg-white/10 hover:text-[#0A0E1A] dark:hover:text-white transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 pt-1">
          <span>
            Required columns: <strong className="text-[#0A0E1A] dark:text-slate-200">Rack</strong>,{" "}
            <strong className="text-[#0A0E1A] dark:text-slate-200">Capacity</strong>
          </span>
          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="inline-flex items-center gap-1.5 font-bold text-[#B88728] dark:text-[#E8C16D] hover:underline cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download Blank Template</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
