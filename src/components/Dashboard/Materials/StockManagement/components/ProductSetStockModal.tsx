"use client";

import React, { useMemo, useState } from "react";
import { CheckCircle2, Database, Download, IndianRupee, Printer, Share2, X } from "lucide-react";
import { jsPDF } from "jspdf";
import { toast } from "sonner";
import Modal from "@/components/ui/Modal";
import ThemeSelectDropdown, { ThemeSelectOption } from "@/components/ui/ThemeSelectDropdown";
import {
  ProductOpeningSizeDetail,
  ProductOpeningStockItem,
} from "../types/productOpeningStock.types";

interface ProductSetStockModalProps {
  isOpen: boolean;
  item: ProductOpeningStockItem;
  marketplaces: string[];
  labels: string[];
  companies: string[];
  brands: string[];
  saving?: boolean;
  onClose: () => void;
  onSave: (payload: {
    marketplace: string;
    label: string;
    companyName: string;
    brandName: string;
    sizeDetails: ProductOpeningSizeDetail[];
  }) => void;
}

function buildProductBarcodeBars(code: string) {
  const digits = String(code || "PRODUCT").split("");
  const bars: Array<{ x: number; w: number }> = [];
  let cursor = 4;
  digits.forEach((ch, idx) => {
    const val = ch.charCodeAt(0);
    const w1 = (val % 3) + 1;
    const g1 = ((val + idx) % 2) + 1;
    const w2 = ((val >> 1) % 2) + 1;
    bars.push({ x: cursor, w: w1 });
    cursor += w1 + g1;
    bars.push({ x: cursor, w: w2 });
    cursor += w2 + 2;
  });
  return { bars, totalWidth: cursor + 4 };
}

export default function ProductSetStockModal({
  isOpen,
  item,
  marketplaces,
  labels,
  companies,
  brands,
  saving = false,
  onClose,
  onSave,
}: ProductSetStockModalProps) {
  const [marketplace, setMarketplace] = useState(item.marketplace || "");
  const [label, setLabel] = useState(item.label || "");
  const [companyName, setCompanyName] = useState(item.companyName || "");
  const [brandName, setBrandName] = useState(item.brandName || "");
  const [isDirty, setIsDirty] = useState(false);
  const [previewEntries, setPreviewEntries] = useState<ProductOpeningSizeDetail[] | null>(null);

  const [sizeRows, setSizeRows] = useState<ProductOpeningSizeDetail[]>(() => {
    if (Array.isArray(item.sizeDetails) && item.sizeDetails.length > 0) {
      return item.sizeDetails.map((d) => ({
        size: d.size,
        receivedQty: Number(d.receivedQty) || 0,
        rate: Number(d.rate) || 0,
      }));
    }
    const parsedSizes = String(item.sizeList || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const list = parsedSizes.length > 0 ? parsedSizes : ["Free Size"];
    return list.map((s) => ({
      size: s,
      receivedQty: 0,
      rate: Number(item.openingRate) || 0,
    }));
  });

  const toOptions = (list: string[], current?: string): ThemeSelectOption[] => {
    const set = new Set(list.filter(Boolean));
    if (current) set.add(current);
    return Array.from(set).map((v) => ({ value: v, label: v }));
  };

  const mpOptions = useMemo(() => toOptions(marketplaces, marketplace), [marketplaces, marketplace]);
  const labelOptions = useMemo(() => toOptions(labels, label), [labels, label]);
  const companyOptions = useMemo(() => toOptions(companies, companyName), [companies, companyName]);
  const brandOptions = useMemo(() => toOptions(brands, brandName), [brands, brandName]);

  const updateSizeRow = (idx: number, patch: Partial<ProductOpeningSizeDetail>) => {
    setIsDirty(true);
    setSizeRows((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, ...patch } : row))
    );
  };

  const totalQty = useMemo(
    () => sizeRows.reduce((acc, r) => acc + (Number(r.receivedQty) || 0), 0),
    [sizeRows]
  );

  const openLabelPreview = (entries: ProductOpeningSizeDetail[]) => {
    const nonZero = entries.filter((e) => (Number(e.receivedQty) || 0) > 0);
    setPreviewEntries(nonZero.length > 0 ? nonZero : entries.slice(0, 1));
  };

  const { bars: barcodeBars, totalWidth: barcodeWidth } = useMemo(
    () => buildProductBarcodeBars(item.sku),
    [item.sku]
  );

  const handleDownloadLabelsPdf = () => {
    if (!previewEntries || previewEntries.length === 0) return;
    try {
      const doc = new jsPDF({
        orientation: "landscape",
        unit: "mm",
        format: [90, 60],
      });
      previewEntries.forEach((entry, idx) => {
        if (idx > 0) doc.addPage([90, 60], "landscape");
        doc.setFillColor(255, 255, 255);
        doc.rect(0, 0, 90, 60, "F");

        const scale = 56 / barcodeWidth;
        const startX = (90 - barcodeWidth * scale) / 2;
        doc.setFillColor(10, 14, 26);
        for (const b of barcodeBars) {
          doc.rect(startX + b.x * scale, 6, b.w * scale, 12, "F");
        }

        doc.setFont("helvetica", "bold");
        doc.setFontSize(9);
        doc.text(brandName || companyName || "CHIKUDI", 45, 24, { align: "center" });

        doc.setFont("courier", "bold");
        doc.setFontSize(8);
        doc.text(item.sku || "", 45, 30, { align: "center" });

        doc.setDrawColor(220, 220, 220);
        doc.line(8, 33, 82, 33);

        doc.setFont("helvetica", "bold");
        doc.setFontSize(9);
        doc.text(`Size: ${entry.size}`, 10, 41);
        doc.text(`Qty: ${entry.receivedQty}`, 80, 41, { align: "right" });

        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        doc.text(
          [item.category, marketplace].filter(Boolean).join(" • ") || "-",
          10,
          49
        );
      });
      doc.save(`${item.sku || "product"}-labels.pdf`);
      toast.success("Downloaded product label PDF");
    } catch {
      toast.error("Failed to generate PDF");
    }
  };

  const handleShareLabels = async () => {
    if (!previewEntries) return;
    const summary = previewEntries
      .map((e) => `Size ${e.size}: ${e.receivedQty}`)
      .join(", ");
    const text = `Product Label\nSKU: ${item.sku}\nBrand: ${
      brandName || companyName || "-"
    }\n${summary}`;
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title: `Product Label - ${item.sku}`, text });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      await navigator.clipboard.writeText(text);
      toast.success("Label details copied to clipboard");
    }
  };

  const thCls =
    "py-2.5 px-3 text-xs font-bold text-[#6A4D1D] dark:text-[#E8C16D] border-r border-[#F5E6BE] dark:border-white/[0.08] last:border-r-0 whitespace-nowrap";
  const tdCls =
    "py-2 px-3 border-r border-[#F0EAE0] dark:border-white/[0.06] last:border-r-0 align-middle";

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title="Set Stock"
      description={`Configure stock for ${item.sku}`}
      icon={<IndianRupee className="h-5 w-5" />}
      size="lg"
    >
      <div className="space-y-4">
        {/* Product Details */}
        <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/60 dark:bg-[#080B11]/60 p-4 space-y-2.5">
          <h3 className="text-sm font-black font-heading text-[#0A0E1A] dark:text-white">
            Product Details
          </h3>
          <div className="grid grid-cols-1 gap-2 text-xs">
            <div className="flex items-center justify-between gap-4">
              <span className="text-slate-500 dark:text-slate-400">SKU</span>
              <span className="font-bold text-[#0A0E1A] dark:text-white text-right break-all">
                {item.sku}
              </span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-slate-500 dark:text-slate-400">Name</span>
              <span className="font-bold text-[#0A0E1A] dark:text-white text-right break-all">
                {item.productName || item.sku}
              </span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-slate-500 dark:text-slate-400">Sizes</span>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/30">
                {sizeRows.length} {sizeRows.length === 1 ? "size" : "sizes"}
              </span>
            </div>
          </div>
        </div>

        {/* Info Banner */}
        <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] px-4 py-3 flex items-start gap-3">
          <div className="h-8 w-8 rounded-xl bg-[#FFF9EC] dark:bg-[#1A160E] border border-[#E8C16D]/30 flex items-center justify-center shrink-0 text-[#B88728] dark:text-[#E8C16D]">
            <Database className="h-4 w-4" />
          </div>
          <ul className="text-xs font-medium text-[#6A4D1D] dark:text-slate-300 space-y-1 list-disc pl-4">
            <li>Set individual stock for each product size</li>
            <li>Changes will be applied immediately upon saving</li>
          </ul>
        </div>

        {/* Label Print Details */}
        <div className="space-y-2.5">
          <h3 className="text-sm font-black font-heading text-[#0A0E1A] dark:text-white">
            Label Print Details
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-bold text-[#0A0E1A] dark:text-slate-200 block">
                Marketplace
              </label>
              <ThemeSelectDropdown
                value={marketplace}
                onChange={(v) => {
                  setMarketplace(v);
                  setIsDirty(true);
                }}
                options={mpOptions}
                placeholder="Select..."
                className="w-full"
                buttonClassName="w-full h-10 px-3 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11]"
                usePortal
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-[#0A0E1A] dark:text-slate-200 block">
                Label
              </label>
              <ThemeSelectDropdown
                value={label}
                onChange={(v) => {
                  setLabel(v);
                  setIsDirty(true);
                }}
                options={labelOptions}
                placeholder="Select..."
                className="w-full"
                buttonClassName="w-full h-10 px-3 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11]"
                usePortal
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-[#0A0E1A] dark:text-slate-200 block">
                Company Name
              </label>
              <ThemeSelectDropdown
                value={companyName}
                onChange={(v) => {
                  setCompanyName(v);
                  setIsDirty(true);
                }}
                options={companyOptions}
                placeholder="Select..."
                className="w-full"
                buttonClassName="w-full h-10 px-3 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11]"
                usePortal
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-[#0A0E1A] dark:text-slate-200 block">
                Brand Name
              </label>
              <ThemeSelectDropdown
                value={brandName}
                onChange={(v) => {
                  setBrandName(v);
                  setIsDirty(true);
                }}
                options={brandOptions}
                placeholder="Select..."
                className="w-full"
                buttonClassName="w-full h-10 px-3 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11]"
                usePortal
              />
            </div>
          </div>
        </div>

        {/* Size Table */}
        <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] overflow-x-auto custom-scrollbar">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08]">
                <th className={`${thCls} w-14 text-center`}>No.</th>
                <th className={`${thCls} text-center min-w-[90px]`}>Size</th>
                <th className={`${thCls} text-right min-w-[140px]`}>Received Qty.</th>
                <th className={`${thCls} text-right min-w-[130px]`}>Rate</th>
                <th className={`${thCls} w-16 text-center`}>
                  <button
                    type="button"
                    onClick={() => openLabelPreview(sizeRows)}
                    title="Print all labels"
                    className="inline-flex items-center justify-center h-7 w-7 rounded-lg hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] text-[#B88728] dark:text-[#E8C16D] cursor-pointer"
                  >
                    <Printer className="h-4 w-4" />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EAE0] dark:divide-white/[0.06]">
              {sizeRows.map((row, idx) => (
                <tr
                  key={`${row.size}-${idx}`}
                  className="hover:bg-[#FEFAEE]/60 dark:hover:bg-white/[0.02]"
                >
                  <td className={`${tdCls} text-center font-mono text-slate-500`}>
                    {idx + 1}
                  </td>
                  <td className={`${tdCls} text-center font-bold text-[#0A0E1A] dark:text-white`}>
                    {row.size}
                  </td>
                  <td className={tdCls}>
                    <input aria-label="Enter number"
                      type="number"
                      min={0}
                      step={1}
                      value={row.receivedQty}
                      onChange={(e) =>
                        updateSizeRow(idx, {
                          receivedQty: Math.max(0, parseFloat(e.target.value) || 0),
                        })
                      }
                      className="w-full h-9 px-3 text-right font-mono font-bold rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white focus:outline-none focus:border-[#E8C16D]"
                    />
                  </td>
                  <td className={tdCls}>
                    <input aria-label="Enter number"
                      type="number"
                      min={0}
                      step="any"
                      value={row.rate}
                      onChange={(e) =>
                        updateSizeRow(idx, {
                          rate: Math.max(0, parseFloat(e.target.value) || 0),
                        })
                      }
                      className="w-full h-9 px-3 text-right font-mono font-bold rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white focus:outline-none focus:border-[#E8C16D]"
                    />
                  </td>
                  <td className={`${tdCls} text-center`}>
                    <button
                      type="button"
                      onClick={() => openLabelPreview([row])}
                      title={`Print label for size ${row.size}`}
                      className="inline-flex items-center justify-center h-8 w-8 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] text-slate-600 dark:text-slate-300 hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] hover:text-[#B88728] dark:hover:text-[#E8C16D] cursor-pointer"
                    >
                      <Printer className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-[#FEFAEE]/80 dark:bg-[#080B11]/80 border-t border-[#E7E0D2] dark:border-white/[0.08] font-bold">
                <td className={`${tdCls} text-center text-[#0A0E1A] dark:text-white`}>
                  Total
                </td>
                <td className={`${tdCls} text-center text-slate-500`}>
                  {sizeRows.length} sizes
                </td>
                <td className={`${tdCls} text-right font-mono text-[#0A0E1A] dark:text-white`}>
                  {totalQty}
                </td>
                <td className={tdCls} colSpan={2} />
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-4 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.05] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
            Cancel
          </button>
          <button
            type="button"
            disabled={saving || !isDirty}
            onClick={() =>
              onSave({
                marketplace,
                label,
                companyName,
                brandName,
                sizeDetails: sizeRows,
              })
            }
            className="h-10 px-5 rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] text-xs font-bold text-[#0A0E1A] shadow-2xs inline-flex items-center gap-1.5 cursor-pointer transition-opacity disabled:opacity-45 disabled:hover:bg-[#E8C16D] disabled:cursor-not-allowed"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {saving ? "Saving..." : "Save Stock"}
          </button>
        </div>
      </div>

      {previewEntries && (
        <div className="fixed inset-0 z-[80] bg-[#FEFAEE]/95 dark:bg-[#080B11]/95 backdrop-blur-sm flex flex-col">
          <style>{`
            @media print {
              body * {
                visibility: hidden !important;
              }
              #product-label-print-area,
              #product-label-print-area * {
                visibility: visible !important;
              }
              #product-label-print-area {
                position: fixed !important;
                left: 50% !important;
                top: 24px !important;
                transform: translateX(-50%) !important;
                display: flex !important;
                flex-wrap: wrap !important;
                gap: 12px !important;
              }
            }
          `}</style>

          <div className="shrink-0 flex items-center justify-end gap-2 p-4 sm:p-5 print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="h-9 px-4 rounded-xl bg-[#E8C16D] hover:bg-[#d8b05c] text-xs font-bold text-[#0A0E1A] shadow-2xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              Print
            </button>
            <button
              type="button"
              onClick={handleDownloadLabelsPdf}
              title="Download PDF"
              className="h-9 w-9 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] text-[#0A0E1A] dark:text-slate-200 hover:border-[#E8C16D] hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] inline-flex items-center justify-center shadow-2xs cursor-pointer"
            >
              <Download className="h-4 w-4 text-[#B88728] dark:text-[#E8C16D]" />
            </button>
            <button
              type="button"
              onClick={handleShareLabels}
              title="Share"
              className="h-9 w-9 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] text-[#0A0E1A] dark:text-slate-200 hover:border-[#E8C16D] hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] inline-flex items-center justify-center shadow-2xs cursor-pointer"
            >
              <Share2 className="h-4 w-4 text-[#B88728] dark:text-[#E8C16D]" />
            </button>
            <button
              type="button"
              onClick={() => setPreviewEntries(null)}
              title="Close"
              className="h-9 w-9 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] text-[#0A0E1A] dark:text-slate-200 hover:border-rose-300 hover:bg-rose-50 dark:hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400 inline-flex items-center justify-center shadow-2xs cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto flex flex-col items-center justify-center p-4">
            <div className="mb-3 px-4 py-1.5 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] text-xs font-bold text-[#6A4D1D] dark:text-[#E8C16D] shadow-2xs print:hidden">
              Product Label{previewEntries.length > 1 ? `s (${previewEntries.length})` : ""}
            </div>

            <div
              id="product-label-print-area"
              className="flex flex-wrap items-center justify-center gap-3"
            >
              {previewEntries.map((entry, idx) => (
                <div
                  key={`${entry.size}-${idx}`}
                  className="w-[280px] rounded-2xl border border-[#E7E0D2] bg-white p-5 text-[#0A0E1A] shadow-2xl"
                >
                  <div className="flex flex-col items-center mb-3">
                    <svg
                      viewBox={`0 0 ${barcodeWidth} 42`}
                      className="w-48 h-11"
                      aria-label="Product Barcode"
                    >
                      {barcodeBars.map((b, i) => (
                        <rect
                          key={i}
                          x={b.x}
                          y={0}
                          width={b.w}
                          height={42}
                          fill="#0A0E1A"
                        />
                      ))}
                    </svg>
                    <div className="text-xs font-black uppercase tracking-wider mt-1.5">
                      {brandName || companyName || "CHIKUDI"}
                    </div>
                    <div className="font-mono text-[11px] font-bold text-slate-600 text-center break-all">
                      {item.sku}
                    </div>
                  </div>

                  <div className="space-y-1 text-xs border-t border-slate-200 pt-2.5">
                    <div className="flex justify-between gap-2">
                      <span className="font-bold">Size:</span>
                      <span className="font-semibold">{entry.size}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="font-bold">Qty:</span>
                      <span className="font-mono font-bold">{entry.receivedQty}</span>
                    </div>
                    {item.category && (
                      <div className="flex justify-between gap-2">
                        <span className="font-bold">Category:</span>
                        <span>{item.category}</span>
                      </div>
                    )}
                    {marketplace && (
                      <div className="flex justify-between gap-2">
                        <span className="font-bold">Marketplace:</span>
                        <span>{marketplace}</span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
