"use client";

import React, { useMemo, useState } from "react";
import { AlertTriangle, Box, Download, Plus, Printer, Save, Share2, Trash2, X } from "lucide-react";
import { jsPDF } from "jspdf";
import { toast } from "sonner";
import Modal from "@/components/ui/Modal";
import ThemeSelectDropdown, { ThemeSelectOption } from "@/components/ui/ThemeSelectDropdown";
import { OpeningStockStaffUser } from "../../StockManagement/types/openingStock.types";
import {
  RemnantBasket,
  RemnantInwardRecord,
  RemnantMaterialOption,
} from "../types/remnantManagement.types";

/* =========================================================
 * 1. Update Inward Qty Modal (Image 6)
 * ======================================================= */
interface UpdateInwardQtyModalProps {
  row: RemnantInwardRecord;
  title?: string;
  saving: boolean;
  onClose: () => void;
  onSave: (id: string, qty: number) => void;
}

export function UpdateInwardQtyModal({
  row,
  title = "Update Inward Qty",
  saving,
  onClose,
  onSave,
}: UpdateInwardQtyModalProps) {
  const [qty, setQty] = useState<number>(Number(row.qty) || 0);
  const isDirty = qty !== (Number(row.qty) || 0);

  return (
    <Modal
      open={true}
      onClose={onClose}
      title={title}
      description={`${row.basketName} · ${row.basketGroup}`}
      icon={<Box className="h-4 w-4" />}
      size="md"
    >
      <div className="space-y-4">
        <div className="space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-500 dark:text-slate-400">Material SKU</span>
            <span className="font-bold text-[#0A0E1A] dark:text-white text-left">
              {row.sku}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-500 dark:text-slate-400">Source</span>
            <span className="font-bold text-[#0A0E1A] dark:text-white text-left">
              {row.source}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-500 dark:text-slate-400">Ref. no.</span>
            <span className="font-bold text-[#0A0E1A] dark:text-white text-left">
              {row.refNo || "—"}
            </span>
          </div>
        </div>

        <div className="pt-3 border-t border-[#E7E0D2] dark:border-white/[0.08] flex items-center gap-3">
          <label className="text-xs font-bold text-slate-600 dark:text-slate-300 shrink-0">
            Quantity
          </label>
          <input aria-label="Quantity"
            type="number"
            min={0}
            step="any"
            value={qty}
            onChange={(e) => setQty(Math.max(0, parseFloat(e.target.value) || 0))}
            className="flex-1 h-10 sm:h-11 px-3.5 text-left font-mono text-xs font-bold rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#E8C16D]/30 focus:border-[#E8C16D]"
          />
          <span className="text-xs font-bold text-[#0A0E1A] dark:text-slate-200 shrink-0">
            {row.unit || "Mtr"}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="h-10 sm:h-11 px-4 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.05] inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
            Close
          </button>
          <button
            type="button"
            disabled={saving || !isDirty}
            onClick={() => onSave(row.id, qty)}
            className="h-10 sm:h-11 px-5 rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] text-xs font-bold text-[#0A0E1A] shadow-2xs inline-flex items-center justify-center gap-1.5 cursor-pointer transition-opacity disabled:opacity-45 disabled:hover:bg-[#E8C16D] disabled:cursor-not-allowed"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? "Updating..." : "Update"}
          </button>
        </div>
      </div>
    </Modal>
  );
}

/* =========================================================
 * 2. Delete Confirmation Modal
 * ======================================================= */
interface DeleteInwardModalProps {
  row: RemnantInwardRecord;
  title?: string;
  description?: string;
  deleting: boolean;
  onClose: () => void;
  onConfirm: (row: RemnantInwardRecord) => void;
}

export function DeleteInwardModal({
  row,
  title = "Delete Inward Entry",
  description = "Are you sure you want to delete this remnant inward record?",
  deleting,
  onClose,
  onConfirm,
}: DeleteInwardModalProps) {
  return (
    <Modal
      open={true}
      onClose={onClose}
      title={title}
      description={description}
      icon={<AlertTriangle className="h-4 w-4 text-rose-500" />}
      size="sm"
    >
      <div className="space-y-4">
        <div className="rounded-2xl border border-rose-200 dark:border-rose-500/20 bg-rose-50/70 dark:bg-rose-500/10 p-3.5 text-xs space-y-1">
          <div className="font-bold text-[#0A0E1A] dark:text-white">{row.sku}</div>
          <div className="text-slate-600 dark:text-slate-300">
            Basket: <span className="font-semibold">{row.basketName}</span> · Qty:{" "}
            <span className="font-mono font-bold">
              {row.qty} {row.unit}
            </span>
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

/* =========================================================
 * 3. Basket Label Print Modal (Image 4)
 * ======================================================= */
interface BasketLabelModalProps {
  basket: RemnantBasket;
  onClose: () => void;
}

function buildBarcodeBars(code: string) {
  const digits = String(code || "0000000000").split("");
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

export function BasketLabelModal({ basket, onClose }: BasketLabelModalProps) {
  const { bars, totalWidth } = useMemo(
    () => buildBarcodeBars(basket.barcode),
    [basket.barcode]
  );

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = () => {
    try {
      const doc = new jsPDF({
        orientation: "landscape",
        unit: "mm",
        format: [90, 60],
      });
      doc.setFillColor(255, 255, 255);
      doc.rect(0, 0, 90, 60, "F");

      // Draw barcode bars centered
      const scale = 54 / totalWidth;
      const startX = (90 - totalWidth * scale) / 2;
      doc.setFillColor(10, 14, 26);
      for (const b of bars) {
        doc.rect(startX + b.x * scale, 7, b.w * scale, 14, "F");
      }

      doc.setFont("courier", "bold");
      doc.setFontSize(8);
      doc.text(basket.barcode || "", 45, 25, { align: "left" });

      doc.setDrawColor(220, 220, 220);
      doc.line(8, 29, 82, 29);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.text("Name:", 10, 36);
      doc.text("Group:", 10, 43);
      doc.text("Rack No:", 10, 50);

      doc.setFont("helvetica", "normal");
      doc.text(String(basket.basketName || "-"), 80, 36, { align: "left" });
      doc.text(String(basket.basketGroup || "-"), 80, 43, { align: "left" });
      doc.text(String(basket.rackNo || "R-01"), 80, 50, { align: "left" });

      doc.save(`${basket.basketName || "basket"}-label.pdf`);
      toast.success("Downloaded basket label PDF");
    } catch {
      toast.error("Failed to generate PDF");
    }
  };

  const handleShare = async () => {
    const shareText = `Basket Label\nName: ${basket.basketName}\nGroup: ${basket.basketGroup}\nRack No: ${basket.rackNo || "R-01"}\nBarcode: ${basket.barcode}`;
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: `Basket Label - ${basket.basketName}`,
          text: shareText,
        });
        return;
      } catch {
        // User cancelled or share unsupported; fall back to clipboard
      }
    }
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      await navigator.clipboard.writeText(shareText);
      toast.success("Basket label details copied to clipboard");
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#FEFAEE]/95 dark:bg-[#080B11]/95 backdrop-blur-sm flex flex-col">
      <style>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          #basket-label-print-area,
          #basket-label-print-area * {
            visibility: visible !important;
          }
          #basket-label-print-area {
            position: fixed !important;
            left: 50% !important;
            top: 24px !important;
            transform: translateX(-50%) !important;
            box-shadow: none !important;
            border: 1px solid #d1d5db !important;
          }
        }
      `}</style>

      {/* Top Action Bar */}
      <div className="shrink-0 flex items-center justify-end gap-2 p-4 sm:p-5 print:hidden">
        <button
          type="button"
          onClick={handlePrint}
          className="h-10 sm:h-11 px-4 rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] text-xs font-bold text-[#0A0E1A] shadow-2xs inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Printer className="h-3.5 w-3.5" />
          Print
        </button>
        <button
          type="button"
          onClick={handleDownloadPdf}
          title="Download PDF"
          aria-label="Download PDF"
          className="h-10 w-10 sm:h-11 sm:w-11 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] text-[#0A0E1A] dark:text-slate-200 hover:border-[#E8C16D] hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] inline-flex items-center justify-center shadow-2xs cursor-pointer"
        >
          <Download className="h-4 w-4 text-[#B88728] dark:text-[#E8C16D]" />
        </button>
        <button
          type="button"
          onClick={handleShare}
          title="Share"
          aria-label="Share label"
          className="h-10 w-10 sm:h-11 sm:w-11 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] text-[#0A0E1A] dark:text-slate-200 hover:border-[#E8C16D] hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] inline-flex items-center justify-center shadow-2xs cursor-pointer"
        >
          <Share2 className="h-4 w-4 text-[#B88728] dark:text-[#E8C16D]" />
        </button>
        <button
          type="button"
          onClick={onClose}
          title="Close"
          aria-label="Close label preview"
          className="h-10 w-10 sm:h-11 sm:w-11 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] text-[#0A0E1A] dark:text-slate-200 hover:border-rose-300 hover:bg-rose-50 dark:hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400 inline-flex items-center justify-center shadow-2xs cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Centered Label View */}
      <div className="flex-1 flex flex-col items-center justify-center p-4">
        <div className="mb-3 px-4 py-1.5 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] text-xs font-bold text-[#6A4D1D] dark:text-[#E8C16D] shadow-2xs print:hidden">
          Basket Label
        </div>

        <div
          id="basket-label-print-area"
          className="w-full max-w-[280px] rounded-2xl border border-[#E7E0D2] bg-white p-5 text-[#0A0E1A] shadow-2xl"
        >
          <div className="flex flex-col items-center mb-3">
            <svg
              viewBox={`0 0 ${totalWidth} 42`}
              className="w-48 h-12"
              aria-label="Basket Barcode"
            >
              {bars.map((b, i) => (
                <rect key={i} x={b.x} y={0} width={b.w} height={42} fill="#0A0E1A" />
              ))}
            </svg>
            <div className="font-mono text-[11px] font-bold tracking-wider mt-1">
              {basket.barcode}
            </div>
          </div>

          <div className="space-y-1 text-xs border-t border-slate-200 pt-2.5">
            <div className="flex justify-between gap-2">
              <span className="font-bold">Name:</span>
              <span className="font-semibold text-left">{basket.basketName}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="font-bold">Group:</span>
              <span className="text-left">{basket.basketGroup}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="font-bold">Rack No:</span>
              <span className="text-left">{basket.rackNo || "R-01"}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* =========================================================
 * 4. Add Remnant Inward Modal (Matches Basket Click Modal)
 * ======================================================= */
interface AddInwardModalProps {
  basket: RemnantBasket;
  selectedSku: string;
  materials: RemnantMaterialOption[];
  racks: string[];
  staffUsers: OpeningStockStaffUser[];
  saving: boolean;
  onClose: () => void;
  onSave: (payload: {
    basketId: string;
    materialId?: string;
    sku: string;
    unit: string;
    source: string;
    rackNo: string;
    checkedBy: string;
    entries: Array<{ qty: number; pcs: number }>;
  }) => void;
}

export function AddInwardModal({
  basket,
  selectedSku,
  materials,
  racks,
  staffUsers,
  saving,
  onClose,
  onSave,
}: AddInwardModalProps) {
  const [entries, setEntries] = useState<Array<{ qty: number; pcs: number }>>([
    { qty: 0, pcs: 1 },
  ]);
  const [rackNo, setRackNo] = useState<string>(basket.rackNo || "");
  const [checkedBy, setCheckedBy] = useState<string>("");

  const selectedMat = useMemo(
    () => materials.find((m) => m.sku === selectedSku),
    [materials, selectedSku]
  );

  const unitLabel = String(selectedMat?.unit || basket.unit || "KG").toUpperCase();

  const rackOptions: ThemeSelectOption[] = useMemo(() => {
    const set = new Set(racks.filter(Boolean));
    if (basket.rackNo) set.add(basket.rackNo);
    return Array.from(set).map((r) => ({ value: r, label: r }));
  }, [racks, basket.rackNo]);

  const staffOptions: ThemeSelectOption[] = useMemo(
    () =>
      staffUsers.map((u) => ({
        value: u.fullName || u.username,
        label: u.fullName || u.username,
      })),
    [staffUsers]
  );

  const hasValidRow = entries.some((e) => (Number(e.qty) || 0) > 0);

  return (
    <Modal
      open={true}
      onClose={onClose}
      title={`Basket Name. ${basket.basketName} (${basket.basketGroup})`}
      description={`Fabric SKU. ${selectedSku}`}
      size="lg"
    >
      <div className="space-y-4">
        <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] overflow-hidden">
          <table className="w-full text-left border-collapse text-xs font-sans">
            <thead>
 <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-xs sm:text-sm font-bold tracking-wider text-[#6A4D1D] dark:text-[#E8C16D]">
 <th className="py-2.5 sm:py-3 px-3 text-left font-bold text-[#6A4D1D] dark:text-[#E8C16D] border-r border-[#F5E6BE] dark:border-white/[0.08]">
 Qty.
 </th>
 <th className="py-2.5 sm:py-3 px-3 w-16 text-left font-bold text-[#6A4D1D] dark:text-[#E8C16D] border-r border-[#F5E6BE] dark:border-white/[0.08]" />
 <th className="py-2.5 sm:py-3 px-3 text-left font-bold text-[#6A4D1D] dark:text-[#E8C16D] border-r border-[#F5E6BE] dark:border-white/[0.08]">
 Pcs.
 </th>
 <th className="py-2.5 sm:py-3 px-2 w-12 text-left" />
 </tr>
 </thead>
            <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06] bg-white dark:bg-[#0F1626] text-xs sm:text-sm">
              {entries.map((entry, idx) => (
                <tr key={idx}>
                  <td className="p-2 border-r border-[#F0EAE0] dark:border-white/[0.06] text-left">
                    <input aria-label="Enter number"
                      type="number"
                      min={0}
                      step="any"
                      value={entry.qty}
                      onChange={(e) => {
                        const val = Math.max(0, parseFloat(e.target.value) || 0);
                        setEntries((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, qty: val } : row
                          )
                        );
                      }}
                      className="w-full h-10 sm:h-11 px-3 text-left font-mono text-xs font-bold rounded-xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#E8C16D]/30 focus:border-[#E8C16D]"
                    />
                  </td>
                  <td className="p-2 text-left font-bold text-slate-500 dark:text-slate-300 border-r border-[#F0EAE0] dark:border-white/[0.06]">
                    {unitLabel}
                  </td>
                  <td className="p-2 border-r border-[#F0EAE0] dark:border-white/[0.06] text-left">
                    <input aria-label="Enter number"
                      type="number"
                      min={1}
                      step={1}
                      value={entry.pcs}
                      onChange={(e) => {
                        const val = Math.max(1, parseInt(e.target.value, 10) || 1);
                        setEntries((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, pcs: val } : row
                          )
                        );
                      }}
                      className="w-full h-10 sm:h-11 px-3 text-left font-mono text-xs font-bold rounded-xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#E8C16D]/30 focus:border-[#E8C16D]"
                    />
                  </td>
                  <td className="p-2 text-left">
                    <button
                      type="button"
                      disabled={entries.length <= 1}
                      onClick={() =>
                        setEntries((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="inline-flex items-center justify-center h-8 w-8 rounded-xl border border-rose-200 dark:border-rose-500/20 bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:bg-rose-100 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="p-2.5 border-t border-[#F0EAE0] dark:border-white/[0.08] bg-[#FEFAEE]/50 dark:bg-[#080B11]/60">
            <button
              type="button"
              onClick={() => setEntries((prev) => [...prev, { qty: 0, pcs: 1 }])}
              className="h-8 px-3.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] text-xs font-bold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          </div>
        </div>

        {/* Bottom Controls + Save */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pt-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#0A0E1A] dark:text-slate-200">
                Rack Address.
              </label>
              <ThemeSelectDropdown
                value={rackNo}
                onChange={setRackNo}
                options={rackOptions}
                placeholder="Select rack"
                className="w-full"
                buttonClassName="w-full h-10 sm:h-11 px-3 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11]"
                usePortal
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#0A0E1A] dark:text-slate-200">
                Checked By.
              </label>
              <ThemeSelectDropdown
                value={checkedBy}
                onChange={setCheckedBy}
                options={staffOptions}
                placeholder="Select ..."
                className="w-full"
                buttonClassName="w-full h-10 sm:h-11 px-3 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11]"
                usePortal
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="h-10 sm:h-11 px-4 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.05] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving || !hasValidRow}
              onClick={() =>
                onSave({
                  basketId: basket.id,
                  materialId: selectedMat?.materialId,
                  sku: selectedSku,
                  unit: selectedMat?.unit || basket.unit || "MTR",
                  source: "Direct",
                  rackNo,
                  checkedBy,
                  entries,
                })
              }
              className="h-10 sm:h-11 px-5 rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] text-xs font-bold text-[#0A0E1A] shadow-2xs inline-flex items-center gap-1.5 cursor-pointer transition-opacity disabled:opacity-45 disabled:hover:bg-[#E8C16D] disabled:cursor-not-allowed"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? "Saving..." : "Save"}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

/* =========================================================
 * 5. Outward Basket Modal (Image 4)
 * ======================================================= */
interface OutwardBasketModalProps {
  basket: RemnantBasket;
  selectedSku: string;
  racks: string[];
  staffUsers: OpeningStockStaffUser[];
  saving: boolean;
  onClose: () => void;
  onSave: (payload: {
    basketId: string;
    rackNo: string;
    checkedBy: string;
    entries: Array<{ inwardItemId: string; qty: number }>;
  }) => void;
}

export function OutwardBasketModal({
  basket,
  selectedSku,
  racks,
  staffUsers,
  saving,
  onClose,
  onSave,
}: OutwardBasketModalProps) {
  const matchingItems = useMemo(() => {
    const q = selectedSku.trim().toLowerCase();
    return basket.items.filter(
      (it) => it.qty > 0 && (!q || it.sku.toLowerCase() === q)
    );
  }, [basket.items, selectedSku]);

  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [outwardQtys, setOutwardQtys] = useState<Record<string, number>>(() => {
    const map: Record<string, number> = {};
    for (const it of matchingItems) map[it.id] = it.qty;
    return map;
  });
  const [rackNo, setRackNo] = useState(basket.rackNo || "");
  const [checkedBy, setCheckedBy] = useState("");

  const rackOptions: ThemeSelectOption[] = useMemo(() => {
    const set = new Set(racks.filter(Boolean));
    if (basket.rackNo) set.add(basket.rackNo);
    return Array.from(set).map((r) => ({ value: r, label: r }));
  }, [racks, basket.rackNo]);

  const staffOptions: ThemeSelectOption[] = useMemo(
    () =>
      staffUsers.map((u) => ({
        value: u.fullName || u.username,
        label: u.fullName || u.username,
      })),
    [staffUsers]
  );

  const allChecked =
    matchingItems.length > 0 && matchingItems.every((it) => selectedIds[it.id]);

  const toggleAll = () => {
    if (allChecked) {
      setSelectedIds({});
    } else {
      const next: Record<string, boolean> = {};
      for (const it of matchingItems) next[it.id] = true;
      setSelectedIds(next);
    }
  };

  const checkedEntries = matchingItems
    .filter((it) => selectedIds[it.id])
    .map((it) => ({
      inwardItemId: it.id,
      qty: Math.min(it.qty, Math.max(0, Number(outwardQtys[it.id]) || 0)),
    }))
    .filter((e) => e.qty > 0);

  return (
    <Modal
      open={true}
      onClose={onClose}
      title={`Basket Name. ${basket.basketName} (${basket.basketGroup})`}
      description={`Fabric SKU. ${selectedSku || matchingItems[0]?.sku || "-"}`}
      size="lg"
    >
      <div className="space-y-4">
        <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] overflow-hidden">
          <table className="w-full text-left border-collapse text-xs font-sans">
            <thead>
 <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-xs sm:text-sm font-bold tracking-wider text-[#6A4D1D] dark:text-[#E8C16D]">
 <th className="py-2.5 sm:py-3 px-3 w-12 text-left border-r border-[#F5E6BE] dark:border-white/[0.08]">
 <input
 type="checkbox"
 checked={allChecked}
 onChange={toggleAll}
 aria-label="Select all items"
 className="h-4 w-4 rounded accent-[#B88728] cursor-pointer"
 />
 </th>
 <th className="py-2.5 sm:py-3 px-3 text-left font-bold text-[#6A4D1D] dark:text-[#E8C16D] border-r border-[#F5E6BE] dark:border-white/[0.08]">
 Available Qty.
 </th>
 <th className="py-2.5 sm:py-3 px-3 text-left font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
 Outward Qty.
 </th>
 </tr>
 </thead>
            <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06] bg-white dark:bg-[#0F1626] text-xs sm:text-sm">
              {matchingItems.map((it) => (
                <tr key={it.id}>
                  <td className="p-2.5 text-left border-r border-[#F0EAE0] dark:border-white/[0.06]">
                    <input
                      type="checkbox"
                      checked={Boolean(selectedIds[it.id])}
                      onChange={(e) =>
                        setSelectedIds((prev) => ({
                          ...prev,
                          [it.id]: e.target.checked,
                        }))
                      }
                      aria-label={`Select ${it.sku}`}
                      className="h-4 w-4 rounded accent-[#B88728] cursor-pointer"
                    />
                  </td>
                  <td className="p-2.5 text-left border-r border-[#F0EAE0] dark:border-white/[0.06]">
                    <div className="font-mono font-bold text-[#0A0E1A] dark:text-white">
                      {it.qty}
                    </div>
                    <div className="text-[10px] font-semibold uppercase text-slate-400">
                      {it.unit}
                    </div>
                  </td>
                  <td className="p-2.5 text-left">
                    <input aria-label="Enter number"
                      type="number"
                      min={0}
                      max={it.qty}
                      step="any"
                      value={outwardQtys[it.id] ?? it.qty}
                      onChange={(e) => {
                        const val = Math.min(
                          it.qty,
                          Math.max(0, parseFloat(e.target.value) || 0)
                        );
                        setOutwardQtys((prev) => ({ ...prev, [it.id]: val }));
                        setSelectedIds((prev) => ({ ...prev, [it.id]: true }));
                      }}
                      className="w-full h-10 sm:h-11 px-3 text-left font-mono text-xs font-bold rounded-xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#E8C16D]/30 focus:border-[#E8C16D]"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pt-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#0A0E1A] dark:text-slate-200">
                Rack Address.
              </label>
              <ThemeSelectDropdown
                value={rackNo}
                onChange={setRackNo}
                options={rackOptions}
                placeholder="Select rack"
                className="w-full"
                buttonClassName="w-full h-10 sm:h-11 px-3 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11]"
                usePortal
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#0A0E1A] dark:text-slate-200">
                Checked By.
              </label>
              <ThemeSelectDropdown
                value={checkedBy}
                onChange={setCheckedBy}
                options={staffOptions}
                placeholder="Select ..."
                className="w-full"
                buttonClassName="w-full h-10 sm:h-11 px-3 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11]"
                usePortal
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="h-10 sm:h-11 px-4 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.05] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving || checkedEntries.length === 0}
              onClick={() =>
                onSave({
                  basketId: basket.id,
                  rackNo,
                  checkedBy,
                  entries: checkedEntries,
                })
              }
              className="h-10 sm:h-11 px-5 rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] text-xs font-bold text-[#0A0E1A] shadow-2xs inline-flex items-center gap-1.5 cursor-pointer transition-opacity disabled:opacity-45 disabled:hover:bg-[#E8C16D] disabled:cursor-not-allowed"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? "Saving..." : "Save"}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
