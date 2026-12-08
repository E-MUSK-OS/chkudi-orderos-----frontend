"use client";

import React, { useMemo, useState } from "react";
import { Download, Printer, Share2, X } from "lucide-react";
import { QRCodeCanvas } from "qrcode.react";
import jsPDF from "jspdf";
import { toast } from "sonner";
import Modal from "@/components/ui/Modal";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import { QualityCheckRecord } from "../types/qc.types";

interface QcPrintLabelsModalProps {
  isOpen: boolean;
  items: QualityCheckRecord[];
  onClose: () => void;
}

function getPartyShort(partyName?: string | null) {
  const raw = String(partyName || "-").trim();
  if (!raw || raw === "-") return "-";
  return raw.split(/\s+/)[0].toUpperCase();
}

export default function QcPrintLabelsModal({
  isOpen,
  items,
  onClose,
}: QcPrintLabelsModalProps) {
  const [labelTemplate, setLabelTemplate] = useState("Material Label-v2");
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [previewOpen, setPreviewOpen] = useState(false);

  const labelRows = useMemo(
    () =>
      items.map((it) => ({
        item: it,
        count: Math.max(1, counts[it.id] ?? 1),
      })),
    [items, counts]
  );

  const expandedLabels = useMemo(() => {
    const out: QualityCheckRecord[] = [];
    for (const row of labelRows) {
      for (let i = 0; i < row.count; i++) {
        out.push(row.item);
      }
    }
    return out;
  }, [labelRows]);

  const handlePrintLabels = () => {
    if (expandedLabels.length === 0) return;
    const labelsHtml = expandedLabels
      .map((row) => {
        const canvas = document.getElementById(
          `qc-label-qr-${row.id}`
        ) as HTMLCanvasElement | null;
        const qrSrc = canvas ? canvas.toDataURL("image/png") : "";
        const partyShort = getPartyShort(row.partyName);
        const widthVal = row.width || 0;
        const qtyVal = Number(row.passedQty || 0);
        const skuVal = String(row.sku || "");
        return `
          <div class="label-card">
            <div class="top-row">
              ${qrSrc ? `<img class="qr" src="${qrSrc}" alt="QR" />` : `<div class="qr"></div>`}
              <div class="info">
                <div class="party">${partyShort}</div>
                <div class="metrics">
                  <span class="width">${widthVal}</span>
                  <span class="qty">${qtyVal}</span>
                </div>
              </div>
            </div>
            <div class="sku">${skuVal}</div>
          </div>
        `;
      })
      .join("");

    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) return;
    doc.open();
    doc.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Material Labels</title>
          <style>
            @page { size: 60mm 40mm; margin: 0; }
            * { box-sizing: border-box; margin: 0; padding: 0; }
            body { font-family: Arial, Helvetica, sans-serif; background: #fff; color: #000; }
            .label-card {
              width: 60mm;
              height: 40mm;
              padding: 4mm 5mm;
              display: flex;
              flex-direction: column;
              justify-content: space-between;
              page-break-after: always;
            }
            .label-card:last-child { page-break-after: auto; }
            .top-row { display: flex; align-items: flex-start; gap: 3.5mm; }
            .qr { width: 18mm; height: 18mm; flex-shrink: 0; }
            .info { flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: space-between; min-height: 18mm; }
            .party { font-size: 13pt; font-weight: 400; letter-spacing: 0.3px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
            .metrics { display: flex; align-items: baseline; justify-content: space-between; padding-left: 4mm; padding-top: 2mm; }
            .width { font-family: Georgia, "Times New Roman", serif; font-size: 10.5pt; font-weight: 700; }
            .qty { font-size: 16pt; font-weight: 900; line-height: 1; }
            .sku { font-size: 9.5pt; font-weight: 400; word-break: break-word; }
          </style>
        </head>
        <body>${labelsHtml}</body>
      </html>
    `);
    doc.close();
    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => {
        document.body.removeChild(iframe);
      }, 1000);
    }, 200);
  };

  const handleDownloadPdf = () => {
    if (expandedLabels.length === 0) return;
    try {
      const doc = new jsPDF({
        orientation: "landscape",
        unit: "mm",
        format: [60, 40],
      });

      expandedLabels.forEach((row, idx) => {
        if (idx > 0) doc.addPage([60, 40], "landscape");

        const canvas = document.getElementById(
          `qc-label-qr-${row.id}`
        ) as HTMLCanvasElement | null;
        if (canvas) {
          const imgData = canvas.toDataURL("image/png");
          doc.addImage(imgData, "PNG", 5, 4, 18, 18);
        }

        const partyShort = getPartyShort(row.partyName);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(13);
        doc.setTextColor(15, 23, 42);
        doc.text(partyShort, 26, 9.5, { maxWidth: 30 });

        doc.setFont("times", "bold");
        doc.setFontSize(10.5);
        doc.text(String(row.width || 0), 33, 21.5);

        doc.setFont("helvetica", "bold");
        doc.setFontSize(15);
        doc.text(String(Number(row.passedQty || 0)), 53, 23.5, { align: "left" });

        doc.setFont("helvetica", "normal");
        doc.setFontSize(9.5);
        doc.text(String(row.sku || ""), 5, 30, { maxWidth: 50 });
      });

      doc.save("QC-Material-Labels.pdf");
      toast.success("Downloaded label PDF");
    } catch (err: any) {
      toast.error(err?.message || "Failed to generate label PDF");
    }
  };

  return (
    <>
      {/* Hidden QR Canvases for PDF export */}
      <div className="hidden" aria-hidden="true">
        {items.map((row) => (
          <QRCodeCanvas
            key={row.id}
            id={`qc-label-qr-${row.id}`}
            value={row.barcode || row.takaNo}
            size={180}
            level="M"
          />
        ))}
      </div>

      <Modal open={isOpen && !previewOpen} onClose={onClose} title="Print Labels" size="lg">
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#0A0E1A] dark:text-slate-200">
              Label
            </label>
            <ThemeSelectDropdown
              value={labelTemplate}
              onChange={setLabelTemplate}
              options={[
                { value: "Material Label-v2", label: "Material Label-v2" },
                { value: "Material Label-v1", label: "Material Label-v1" },
              ]}
              placeholder="Select Label"
              className="w-full"
              buttonClassName="w-full h-10 sm:h-11 px-3.5 text-xs rounded-2xl"
              usePortal
            />
          </div>

          <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] overflow-x-auto custom-scrollbar">
            <table className="w-full text-left border-collapse text-xs font-sans">
              <thead>
 <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-[#6A4D1D] dark:text-[#E8C16D] text-xs sm:text-sm">
 <th className="py-2.5 sm:py-3 px-3 text-left">SKU.</th>
 <th className="py-2.5 sm:py-3 px-3 text-left">Type.</th>
 <th className="py-2.5 sm:py-3 px-3 text-left w-32">No. of Label.</th>
 </tr>
 </thead>
              <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06] bg-white dark:bg-[#0F1626] text-xs sm:text-sm">
                {labelRows.map(({ item: row, count }) => (
                  <tr key={row.id}>
                    <td className="py-2.5 px-3 font-semibold text-[#0A0E1A] dark:text-white text-left">
                      {row.sku}
                    </td>
                    <td className="py-2.5 px-3 text-left text-slate-600 dark:text-slate-300">
                      {row.category === "Fabric"
                        ? "Process Fabric"
                        : row.category || "Fabric"}
                    </td>
                    <td className="py-2 px-3 text-left">
                      <input aria-label="Enter number"
                        type="number"
                        value={1}
                        disabled
                        readOnly
                        className="w-24 h-8 px-2.5 text-left font-mono font-bold rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#F7F5F0] dark:bg-[#131B2E] text-[#0A0E1A]/75 dark:text-slate-200/80 cursor-not-allowed select-text"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-[#E7E0D2] dark:border-white/[0.08]">
            <button
              type="button"
              onClick={() => setPreviewOpen(true)}
              className="inline-flex h-10 sm:h-11 items-center gap-1.5 px-4 rounded-2xl border border-[#E8C16D]/60 bg-[#FFF9EC] dark:bg-[#1A160E] text-[#6A4D1D] dark:text-[#E8C16D] hover:bg-[#FDF2D1] dark:hover:bg-[#262014] text-xs font-bold cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Preview
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="h-10 sm:h-11 px-4 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#080B11] text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handlePrintLabels}
                className="inline-flex h-10 sm:h-11 items-center gap-1.5 px-5 rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] text-xs font-bold text-[#0A0E1A] shadow-sm cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                Print
              </button>
            </div>
          </div>
        </div>
      </Modal>

      {/* Preview Overlay */}
      {isOpen && previewOpen && (
        <div className="fixed inset-0 z-[10001] bg-[#22252A]/95 flex flex-col overflow-hidden print:static print:bg-white">
          <div className="shrink-0 flex items-center justify-end gap-2 p-4 print:hidden">
            <button
              type="button"
              onClick={handlePrintLabels}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-white text-[#0A0E1A] border border-slate-200 shadow-md cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              title="Download PDF"
              className="h-8 w-8 rounded-lg bg-[#0F1626] text-white border border-white/[0.15] flex items-center justify-center shadow-md cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(window.location.href);
                toast.success("Link copied");
              }}
              title="Share"
              className="h-8 w-8 rounded-lg bg-[#0F1626] text-white border border-white/[0.15] flex items-center justify-center shadow-md cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setPreviewOpen(false)}
              title="Close Preview"
              className="h-8 w-8 rounded-full bg-[#0F1626] text-white border border-white/[0.15] flex items-center justify-center shadow-md cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto flex flex-wrap items-center justify-center gap-4 p-6 print:p-0">
            {expandedLabels.map((row, idx) => (
              <div
                key={`${row.id}-${idx}`}
                className="w-[240px] min-h-[160px] bg-white text-black rounded-2xl p-4 shadow-2xl flex flex-col justify-between gap-3 print:shadow-none print:border print:border-slate-300"
              >
                <div className="flex items-start gap-3.5">
                  <QRCodeCanvas
                    value={row.barcode || row.takaNo}
                    size={72}
                    level="M"
                  />
                  <div className="flex-1 min-w-0 flex flex-col justify-between min-h-[72px]">
                    <div className="text-lg font-normal tracking-wide truncate text-left text-slate-900 leading-tight">
                      {getPartyShort(row.partyName)}
                    </div>
                    <div className="flex items-baseline justify-between gap-2 pl-4 pt-3">
                      <span className="text-sm font-serif font-bold text-slate-900">
                        {row.width || 0}
                      </span>
                      <span className="text-2xl font-black text-slate-950 leading-none">
                        {Number(row.passedQty || 0)}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="text-xs font-normal leading-tight text-slate-900 break-words">
                  {row.sku}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
