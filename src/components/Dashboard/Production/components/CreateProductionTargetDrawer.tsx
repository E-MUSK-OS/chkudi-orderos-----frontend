"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ClipboardList, Save, X } from "lucide-react";
import { toast } from "sonner";
import DatePicker from "@/components/ui/DatePicker";
import ThemeSelectDropdown, {
  ThemeSelectOption,
} from "@/components/ui/ThemeSelectDropdown";
import {
  PartyOptionItem,
  ProductionTargetRecord,
  SizeDetailItem,
  SkuOptionItem,
  productionTargetService,
} from "../services/productionTarget.service";

interface CreateProductionTargetDrawerProps {
  open: boolean;
  onClose: () => void;
  nextLotNo: string;
  skuOptions: SkuOptionItem[];
  parties: PartyOptionItem[];
  preparedBy: string;
  onCreated: (created: ProductionTargetRecord) => void;
}

function formatTodayDisplay(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`;
}

function formatTodayIso(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export default function CreateProductionTargetDrawer({
  open,
  onClose,
  nextLotNo,
  skuOptions,
  parties,
  preparedBy,
  onCreated,
}: CreateProductionTargetDrawerProps) {
  const [selectedSku, setSelectedSku] = useState("");
  const [sizeRows, setSizeRows] = useState<SizeDetailItem[]>([]);
  const [isUrgent, setIsUrgent] = useState(false);
  const [expCompletion, setExpCompletion] = useState<string>(formatTodayIso);
  const [partyId, setPartyId] = useState("");
  const [soRefNo, setSoRefNo] = useState("");
  const [refPartySku, setRefPartySku] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setSelectedSku("");
      setSizeRows([]);
      setIsUrgent(false);
      setExpCompletion(formatTodayIso());
      setPartyId("");
      setSoRefNo("");
      setRefPartySku("");
    }
  }, [open]);

  const skuDropdownOptions: ThemeSelectOption[] = useMemo(
    () => skuOptions.map((s) => ({ value: s.sku, label: s.sku })),
    [skuOptions]
  );

  const partyDropdownOptions: ThemeSelectOption[] = useMemo(
    () => parties.map((p) => ({ value: p.id, label: p.partyName })),
    [parties]
  );

  const activeSkuInfo = useMemo(
    () => skuOptions.find((s) => s.sku === selectedSku) || null,
    [skuOptions, selectedSku]
  );

  const handleSelectSku = (skuVal: string) => {
    setSelectedSku(skuVal);
    const info = skuOptions.find((s) => s.sku === skuVal);
    if (!info) {
      setSizeRows([]);
      return;
    }
    const sizes = info.sizes.length > 0 ? info.sizes : ["Free Size"];
    setSizeRows(sizes.map((sz) => ({ size: sz, qty: 0 })));
  };

  const updateSizeQty = (idx: number, raw: string) => {
    const parsed = parseInt(raw, 10);
    const qty = Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
    setSizeRows((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, qty } : row))
    );
  };

  const totalQty = useMemo(
    () => sizeRows.reduce((sum, r) => sum + (Number(r.qty) || 0), 0),
    [sizeRows]
  );

  const handleGenerate = async () => {
    if (!activeSkuInfo) {
      toast.error("Please select a SKU.");
      return;
    }
    if (totalQty <= 0) {
      toast.error("Please enter quantity for at least one size.");
      return;
    }
    const chosenParty = parties.find((p) => p.id === partyId);

    try {
      setSaving(true);
      const created = await productionTargetService.create({
        lotNo: nextLotNo,
        masterSku: activeSkuInfo.masterSku,
        productSku: activeSkuInfo.sku,
        color: activeSkuInfo.color,
        category: activeSkuInfo.category,
        imageUrl: activeSkuInfo.imageUrl || null,
        sizeDetails: sizeRows,
        isUrgent,
        startDate: new Date().toISOString(),
        expCompletionDate: expCompletion
          ? new Date(`${expCompletion}T00:00:00`).toISOString()
          : null,
        partyId: chosenParty?.id || null,
        partyName: chosenParty?.partyName || null,
        soRefNo: soRefNo.trim() || null,
        refPartySku: refPartySku.trim() || null,
        preparedBy,
      });
      toast.success(`Production Target ${created.lotNo} generated.`);
      onCreated(created);
      onClose();
    } catch (err: any) {
      toast.error(err?.message || "Failed to generate Production Target");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      aria-hidden={!open}
      className={`overflow-hidden transition-all duration-300 ease-out shrink-0 ${
        open
          ? "w-full xl:w-[460px] 2xl:w-[500px] opacity-100 border-t xl:border-t-0 xl:border-l border-[#E7E0D2] dark:border-white/[0.08]"
          : "w-0 h-0 xl:h-auto opacity-0 pointer-events-none border-0"
      }`}
    >
      <div className="w-full xl:w-[460px] 2xl:w-[500px] h-full bg-white dark:bg-[#0F1626] flex flex-col">
        {/* Drawer Header */}
        <div className="px-5 py-4 border-b border-[#E7E0D2] dark:border-white/[0.08] flex items-center justify-between bg-[#FEFAEE]/40 dark:bg-[#0B0F1A]">
          <h2 className="text-sm sm:text-base font-bold text-[#0A0E1A] dark:text-white">
            Create New Production Target
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/[0.06] cursor-pointer transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-3.5">
          {/* PRODUCT DETAILS */}
          <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F4]/50 dark:bg-[#0B0F1A]/60 overflow-hidden">
            <div className="px-3.5 py-2 border-b border-[#E7E0D2] dark:border-white/[0.08]">
              <p className="text-[10px] font-bold tracking-wider uppercase text-slate-500 dark:text-slate-400">
                Product Details
              </p>
            </div>

            <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">
                  Lot No.
                </label>
                <p className="text-xs font-mono font-bold text-[#0A0E1A] dark:text-white h-10 sm:h-11 flex items-center">
                  {nextLotNo}
                </p>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">
                  SKU
                </label>
                <ThemeSelectDropdown
                  value={selectedSku}
                  onChange={handleSelectSku}
                  options={skuDropdownOptions}
                  placeholder="Select SKU..."
                  searchable
                  searchPlaceholder="Search SKU..."
                  usePortal
                  className="w-full"
                  buttonClassName="w-full justify-between h-10 sm:h-11 px-3 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11]"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">
                  Category
                </label>
                <p className="text-xs font-semibold text-[#0A0E1A] dark:text-white">
                  {activeSkuInfo?.category || "—"}
                </p>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">
                  Total Qty.
                </label>
                <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#FEFAEE] dark:bg-white text-[11px] font-bold text-[#0A0E1A] border border-[#E7E0D2] dark:border-transparent font-mono">
                  {totalQty} {totalQty > 0 ? "Pcs" : ""}
                </span>
              </div>
            </div>
          </div>

          {/* SIZE DETAILS */}
          <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F4]/50 dark:bg-[#0B0F1A]/60 overflow-hidden">
            <div className="px-3.5 py-2 border-b border-[#E7E0D2] dark:border-white/[0.08]">
              <p className="text-[10px] font-bold tracking-wider uppercase text-slate-500 dark:text-slate-400">
                Size Details
              </p>
            </div>

            <div className="p-3.5 grid grid-cols-1 sm:grid-cols-12 gap-3 items-stretch">
              {/* Image Preview */}
              <div className="sm:col-span-5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#141B2D] flex items-center justify-center min-h-[240px] overflow-hidden">
                {activeSkuInfo?.imageUrl ? (
                  <img
                    src={activeSkuInfo.imageUrl}
                    alt={activeSkuInfo.sku}
                    className="w-full h-full max-h-[280px] object-contain p-2"
                  />
                ) : (
                  <span className="text-sm font-bold text-slate-400 tracking-wider">
                    PT
                  </span>
                )}
              </div>

              {/* Size Table */}
              <div className="sm:col-span-7 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] overflow-hidden flex flex-col justify-between min-h-[240px]">
                <table className="w-full text-left border-collapse text-xs font-sans">
                  <thead>
 <tr className="border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] text-xs sm:text-sm font-bold text-[#6A4D1D] dark:text-slate-200 divide-x divide-[#E7E0D2]/60 dark:divide-white/[0.06]">
 <th className="py-2.5 sm:py-3 px-2.5 text-left w-12">No.</th>
 <th className="py-2.5 sm:py-3 px-2.5 text-left">Size</th>
 <th className="py-2.5 sm:py-3 px-2.5 text-left w-24">Qty</th>
 </tr>
 </thead>
                  <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.05] bg-white dark:bg-[#0F1626] text-xs sm:text-sm">
                    {sizeRows.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="py-16 text-center text-slate-400">
                          <div className="flex flex-col items-center gap-1.5">
                            <ClipboardList className="w-6 h-6 text-[#E8C16D]" />
                            <span className="text-[11px]">No data available</span>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      sizeRows.map((row, idx) => (
                        <tr
                          key={row.size}
                          className="divide-x divide-[#E7E0D2]/40 dark:divide-white/[0.05]"
                        >
                          <td className="py-1.5 px-2.5 text-left font-mono text-slate-500">
                            {idx + 1}
                          </td>
                          <td className="py-1.5 px-2.5 text-left font-semibold text-[#0A0E1A] dark:text-white">
                            {row.size}
                          </td>
                          <td className="py-1 px-2 text-left">
                            <input aria-label="Enter number"
                              type="number"
                              min={0}
                              value={row.qty}
                              onChange={(e) => updateSizeQty(idx, e.target.value)}
                              className="w-full h-7 px-2 text-right font-mono text-xs rounded-lg border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F4] dark:bg-[#0F1626] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                            />
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/60 dark:bg-[#0F1626] text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-white divide-x divide-[#E7E0D2]/60 dark:divide-white/[0.06]">
                      <td className="py-3 sm:py-3.5 px-2.5" colSpan={2}>
                        {sizeRows.length > 0 ? `Total. ${sizeRows.length}` : ""}
                      </td>
                      <td className="py-3 sm:py-3.5 px-2.5 text-left font-mono">
                        {totalQty} Pcs.
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </div>

          {/* CONTROL */}
          <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F4]/50 dark:bg-[#0B0F1A]/60 overflow-hidden">
            <div className="px-3.5 py-2 border-b border-[#E7E0D2] dark:border-white/[0.08]">
              <p className="text-[10px] font-bold tracking-wider uppercase text-slate-500 dark:text-slate-400">
                Control
              </p>
            </div>
            <div className="p-3.5 flex items-center justify-between">
              <span className="text-xs font-bold text-[#0A0E1A] dark:text-white">
                IS URGENT?
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={isUrgent}
                onClick={() => setIsUrgent((v) => !v)}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${
                  isUrgent
                    ? "bg-[#E8C16D]"
                    : "bg-slate-300 dark:bg-white/[0.18]"
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    isUrgent ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </button>
            </div>
          </div>

          {/* TIMELINE */}
          <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F4]/50 dark:bg-[#0B0F1A]/60 overflow-hidden">
            <div className="px-3.5 py-2 border-b border-[#E7E0D2] dark:border-white/[0.08]">
              <p className="text-[10px] font-bold tracking-wider uppercase text-slate-500 dark:text-slate-400">
                Timeline
              </p>
            </div>
            <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">
                  Start Date
                </label>
                <p className="text-xs font-mono font-semibold text-[#0A0E1A] dark:text-slate-200 h-10 sm:h-11 flex items-center">
                  {formatTodayDisplay()}
                </p>
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">
                  Exp. Completion
                </label>
                <DatePicker
                  value={expCompletion}
                  onChange={(_, dateStr) => setExpCompletion(dateStr || "")}
                  placeholder="DD-MM-YYYY"
                  dateFormat="dd-MM-yyyy"
                  allowInput
                  className="w-full"
                  buttonClassName="w-full h-10 sm:h-11 px-3 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11]"
                />
              </div>
            </div>
          </div>

          {/* REFERENCE */}
          <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F4]/50 dark:bg-[#0B0F1A]/60 overflow-hidden">
            <div className="px-3.5 py-2 border-b border-[#E7E0D2] dark:border-white/[0.08]">
              <p className="text-[10px] font-bold tracking-wider uppercase text-slate-500 dark:text-slate-400">
                Reference
              </p>
            </div>
            <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">
                  Party
                </label>
                <ThemeSelectDropdown
                  value={partyId}
                  onChange={setPartyId}
                  options={partyDropdownOptions}
                  placeholder="Select"
                  searchable
                  searchPlaceholder="Search party..."
                  usePortal
                  dropDirection="up"
                  className="w-full"
                  buttonClassName="w-full justify-between h-10 sm:h-11 px-3 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11]"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">
                  SO Ref No.
                </label>
                <input aria-label="SO Ref No."
                  type="text"
                  value={soRefNo}
                  onChange={(e) => setSoRefNo(e.target.value)}
                  placeholder="e.g. SO-2026-001"
                  className="w-full h-10 sm:h-11 px-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">
                  Ref. Party SKU
                </label>
                <input aria-label="Ref. Party SKU"
                  type="text"
                  value={refPartySku}
                  onChange={(e) => setRefPartySku(e.target.value)}
                  placeholder="e.g. SKU-001"
                  className="w-full h-10 sm:h-11 px-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Drawer Footer */}
        <div className="px-5 py-3.5 border-t border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/40 dark:bg-[#0B0F1A] flex items-center justify-between gap-3">
          <div>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">
              Prepared by
            </p>
            <p className="text-xs font-bold uppercase text-[#0A0E1A] dark:text-white">
              {preparedBy}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-10 sm:h-11 px-4 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#0F1626] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.05] cursor-pointer transition"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleGenerate}
              disabled={saving || !activeSkuInfo || totalQty <= 0}
              className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-4 rounded-2xl bg-[#E8C16D] hover:bg-[#d9b25d] disabled:opacity-50 text-xs font-bold text-[#0A0E1A] cursor-pointer transition shadow-xs"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? "Generating..." : "Generate PT"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
