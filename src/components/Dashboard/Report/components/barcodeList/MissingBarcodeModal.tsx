"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, RotateCcw, ScanBarcode, Search, X } from "lucide-react";
import { toast } from "sonner";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import {
  barcodeListService,
  type BarcodeListItem,
} from "../../services/barcodeList.service";

interface MissingBarcodeModalProps {
  open: boolean;
  onClose: () => void;
  items: BarcodeListItem[];
  defaultLotNo?: string;
  onItemUpdated: (lotNo: string, bundleNo: string, scannedBarcodes: string[]) => void;
}

export default function MissingBarcodeModal({
  open,
  onClose,
  items,
  defaultLotNo = "",
  onItemUpdated,
}: MissingBarcodeModalProps) {
  const [selectedId, setSelectedId] = useState<string>("");
  const [scanInput, setScanInput] = useState<string>("");
  const [removeInput, setRemoveInput] = useState<string>("");
  const [submitting, setSubmitting] = useState<boolean>(false);

  const scanRef = useRef<HTMLInputElement>(null);
  const removeRef = useRef<HTMLInputElement>(null);

  // Play crisp scanner beep via Web Audio API (same as BarcodeScanModal)
  const playBeep = (success: boolean = true) => {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      if (success) {
        osc.type = "sine";
        osc.frequency.setValueAtTime(950, ctx.currentTime);
        gain.gain.setValueAtTime(0.2, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.12);
        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + 0.12);
      } else {
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(400, ctx.currentTime);
        gain.gain.setValueAtTime(0.25, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.2);
        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + 0.2);
      }
    } catch {
      // Audio playback silently ignored if blocked
    }
  };

  const scopedItems = useMemo(() => {
    if (!defaultLotNo) return items;
    const filtered = items.filter((i) => i.lotNo === defaultLotNo);
    return filtered.length ? filtered : items;
  }, [items, defaultLotNo]);

  useEffect(() => {
    if (!open) return;
    setSelectedId("");
    setScanInput("");
    setRemoveInput("");
  }, [open]);

  useEffect(() => {
    if (open && selectedId) {
      setTimeout(() => scanRef.current?.focus(), 50);
    }
  }, [open, selectedId]);

  const selectedBundle = useMemo(() => {
    if (!selectedId) return null;
    return scopedItems.find((b) => b.id === selectedId) || null;
  }, [scopedItems, selectedId]);

  const scannedSet = useMemo(
    () => new Set(selectedBundle?.scannedBarcodes || []),
    [selectedBundle]
  );

  const missingList = useMemo(() => {
    if (!selectedBundle) return [];
    return selectedBundle.pieceBarcodes.filter((c) => !scannedSet.has(c));
  }, [selectedBundle, scannedSet]);

  const receivedList = useMemo(() => {
    if (!selectedBundle) return [];
    return selectedBundle.pieceBarcodes.filter((c) => scannedSet.has(c));
  }, [selectedBundle, scannedSet]);

  const totalBarcodes = selectedBundle ? selectedBundle.pieceBarcodes.length : 0;

  const runAction = async (
    action: "scan" | "remove" | "scan_all" | "remove_all",
    barcode?: string
  ) => {
    if (!selectedBundle) {
      toast.error("Please select a bundle first.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await barcodeListService.scanBarcode({
        lotNo: selectedBundle.lotNo,
        bundleNo: selectedBundle.bundleNo,
        barcode,
        action,
      });
      onItemUpdated(
        selectedBundle.lotNo,
        selectedBundle.bundleNo,
        res.scannedBarcodes
      );
      if (action === "scan") {
        playBeep(true);
        setScanInput("");
        toast.success(`Verified ${res.barcode}`);
        setTimeout(() => scanRef.current?.focus(), 0);
      } else if (action === "remove") {
        playBeep(true);
        setRemoveInput("");
        toast.info(`Removed scan for ${res.barcode}`);
        setTimeout(() => removeRef.current?.focus(), 0);
      } else if (action === "scan_all") {
        playBeep(true);
        toast.success("All barcodes marked as received.");
      } else if (action === "remove_all") {
        playBeep(true);
        toast.info("All scanned barcodes removed.");
      }
    } catch (err) {
      playBeep(false);
      toast.error(err instanceof Error ? err.message : "Scan failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleScanSubmit = (
    e: React.FormEvent,
    action: "scan" | "remove"
  ) => {
    e.preventDefault();
    const rawCode = (action === "scan" ? scanInput : removeInput).trim();
    if (!rawCode) return;
    void runAction(action, rawCode);
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-3 sm:p-4 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-[98vw] max-w-[1720px] max-h-[94vh] flex flex-col rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between px-6 py-4 border-b border-[#E7E0D2] dark:border-white/[0.08]">
          <div>
            <h2 className="text-lg font-bold text-[#0A0E1A] dark:text-white">
              Missing Barcode Check
            </h2>
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 mt-0.5">
              Select a bundle, then scan product barcodes to verify
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer transition-colors"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Controls */}
        <div className="px-6 py-3.5 flex flex-wrap items-center gap-3 border-b border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3]/60 dark:bg-[#080B11]/60">
          <div className="w-48">
            <ThemeSelectDropdown
              value={selectedId}
              onChange={setSelectedId}
              options={[
                { value: "", label: "Select Bundle No..." },
                ...scopedItems.map((b) => ({
                  value: b.id,
                  label: b.bundleNo,
                })),
              ]}
              placeholder="Select Bundle No..."
              searchable
              searchPlaceholder="Search Bundle No..."
              usePortal
              className="w-full"
              buttonClassName="h-9 w-full justify-between rounded-xl border-[#E7E0D2] bg-[#FAF8F3] px-3 text-xs font-bold text-[#0A0E1A] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
            />
          </div>

          <div className="w-52">
            <ThemeSelectDropdown
              value={selectedId}
              onChange={setSelectedId}
              options={[
                { value: "", label: "Select Bundle Barcode..." },
                ...scopedItems.map((b) => ({
                  value: b.id,
                  label: b.bundleBarcode,
                })),
              ]}
              placeholder="Select Bundle Barcode..."
              searchable
              searchPlaceholder="Search Bundle Barcode..."
              usePortal
              className="w-full"
              buttonClassName="h-9 w-full justify-between rounded-xl border-[#E7E0D2] bg-[#FAF8F3] px-3 text-xs font-bold text-[#0A0E1A] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
            />
          </div>

          <form
            onSubmit={(e) => handleScanSubmit(e, "scan")}
            className="flex flex-1 min-w-[240px] items-center gap-2"
          >
            <button
              type="button"
              onClick={() => {
                const code = scanInput.trim();
                if (code && selectedBundle && !submitting) {
                  void runAction("scan", code);
                } else {
                  scanRef.current?.focus();
                }
              }}
              className="h-9 px-3 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white inline-flex items-center gap-1.5 shrink-0 cursor-pointer hover:border-[#E8C16D]"
            >
              <ScanBarcode className="w-3.5 h-3.5 text-[#B45309] dark:text-[#E8C16D]" />
              <span>Scan</span>
            </button>
            <input
              ref={scanRef}
              type="text"
              value={scanInput}
              disabled={submitting || !selectedBundle}
              onChange={(e) => {
                const val = e.target.value;
                setScanInput(val);
                const trimmed = val.trim();
                if (
                  trimmed &&
                  selectedBundle &&
                  !submitting &&
                  missingList.some((c) => c.toLowerCase() === trimmed.toLowerCase())
                ) {
                  void runAction("scan", trimmed);
                }
              }}
              placeholder="Scan here..."
              className="h-9 w-full rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] px-3 text-xs font-bold text-[#0A0E1A] dark:text-white placeholder:font-bold placeholder:text-slate-600 dark:placeholder:text-slate-400 outline-none focus:border-[#E8C16D] disabled:opacity-60"
            />
          </form>

          <form
            onSubmit={(e) => handleScanSubmit(e, "remove")}
            className="flex flex-1 min-w-[240px] items-center gap-2"
          >
            <button
              type="button"
              onClick={() => {
                const code = removeInput.trim();
                if (code && selectedBundle && !submitting) {
                  void runAction("remove", code);
                } else {
                  removeRef.current?.focus();
                }
              }}
              className="h-9 px-3 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white inline-flex items-center gap-1.5 shrink-0 cursor-pointer hover:border-rose-400"
            >
              <ScanBarcode className="w-3.5 h-3.5 text-rose-500" />
              <span>Remove Scan</span>
            </button>
            <input
              ref={removeRef}
              type="text"
              value={removeInput}
              disabled={submitting || !selectedBundle}
              onChange={(e) => {
                const val = e.target.value;
                setRemoveInput(val);
                const trimmed = val.trim();
                if (
                  trimmed &&
                  selectedBundle &&
                  !submitting &&
                  receivedList.some((c) => c.toLowerCase() === trimmed.toLowerCase())
                ) {
                  void runAction("remove", trimmed);
                }
              }}
              placeholder="Scan to remove..."
              className="h-9 w-full rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] px-3 text-xs font-bold text-[#0A0E1A] dark:text-white placeholder:font-bold placeholder:text-slate-600 dark:placeholder:text-slate-400 outline-none focus:border-rose-500 disabled:opacity-60"
            />
          </form>
        </div>

        {/* Main Content */}
        <div className="p-6 flex-1 min-h-0 flex flex-col justify-between overflow-y-auto">
          {!selectedBundle ? (
            <div className="h-[54vh] min-h-[440px] rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3]/40 dark:bg-[#080B11] flex flex-col items-center justify-center text-slate-700 dark:text-slate-400 gap-3">
              <Search className="w-7 h-7 opacity-75" />
              <p className="text-xs font-bold">
                Select a bundle above to begin scanning.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Missing Panel */}
              <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3]/40 dark:bg-[#080B11] flex flex-col h-[54vh] min-h-[440px] overflow-hidden">
                <div className="px-4 py-2.5 flex items-center justify-between border-b border-[#E7E0D2] dark:border-white/[0.08]">
                  <span className="text-xs font-bold text-[#0A0E1A] dark:text-white">
                    Missing ({missingList.length})
                  </span>
                  <button
                    type="button"
                    disabled={submitting || missingList.length === 0}
                    onClick={() => runAction("scan_all")}
                    className="h-7 px-2.5 rounded-lg border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#141923] text-[11px] font-bold text-[#0A0E1A] dark:text-white inline-flex items-center gap-1 cursor-pointer hover:border-[#E8C16D] disabled:opacity-40"
                  >
                    <ArrowRight className="w-3 h-3" />
                    <span>Select All</span>
                  </button>
                </div>

                <div className="flex-1 overflow-auto dark:[color-scheme:dark]">
                  {missingList.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-xs text-slate-400 dark:text-slate-500">
                      No missing barcodes
                    </div>
                  ) : (
                    <table className="w-full text-left border-collapse">
                      <thead className="sticky top-0 bg-[#FEFAEE] dark:bg-[#0B101B] border-b border-[#E7E0D2] dark:border-white/[0.08]">
                        <tr className="text-[11px] font-bold text-[#6A4D1D] dark:text-slate-400 uppercase">
                          <th className="py-2 px-4">Lot No.</th>
                          <th className="py-2 px-4">Product SKU</th>
                          <th className="py-2 px-4">Product Barcode</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E7E0D2]/60 dark:divide-white/[0.05] text-xs">
                        {missingList.map((code) => (
                          <tr
                            key={code}
                            className="hover:bg-[#FAF8F3] dark:hover:bg-white/[0.03]"
                          >
                            <td className="py-2.5 px-4 font-bold text-[#0A0E1A] dark:text-white">
                              {selectedBundle.lotNo}
                            </td>
                            <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">
                              {selectedBundle.productSku}
                            </td>
                            <td className="py-2.5 px-4 font-mono font-bold text-[#0A0E1A] dark:text-white">
                              {code}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>

              {/* Received Panel */}
              <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3]/40 dark:bg-[#080B11] flex flex-col h-[54vh] min-h-[440px] overflow-hidden">
                <div className="px-4 py-2.5 flex items-center justify-between border-b border-[#E7E0D2] dark:border-white/[0.08]">
                  <span className="text-xs font-bold text-[#0A0E1A] dark:text-white">
                    Received ({receivedList.length})
                  </span>
                  <button
                    type="button"
                    disabled={submitting || receivedList.length === 0}
                    onClick={() => runAction("remove_all")}
                    className="h-7 px-2.5 rounded-lg border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#141923] text-[11px] font-bold text-[#0A0E1A] dark:text-white inline-flex items-center gap-1 cursor-pointer hover:border-rose-400 disabled:opacity-40"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Remove All</span>
                  </button>
                </div>

                <div className="flex-1 overflow-auto dark:[color-scheme:dark]">
                  {receivedList.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-xs text-slate-400 dark:text-slate-500">
                      No barcodes scanned yet
                    </div>
                  ) : (
                    <table className="w-full text-left border-collapse">
                      <thead className="sticky top-0 bg-[#FEFAEE] dark:bg-[#0B101B] border-b border-[#E7E0D2] dark:border-white/[0.08]">
                        <tr className="text-[11px] font-bold text-[#6A4D1D] dark:text-slate-400 uppercase">
                          <th className="py-2 px-4">Lot No.</th>
                          <th className="py-2 px-4">Product SKU</th>
                          <th className="py-2 px-4">Product Barcode</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E7E0D2]/60 dark:divide-white/[0.05] text-xs">
                        {receivedList.map((code) => (
                          <tr
                            key={code}
                            className="hover:bg-[#FAF8F3] dark:hover:bg-white/[0.03]"
                          >
                            <td className="py-2.5 px-4 font-bold text-[#0A0E1A] dark:text-white">
                              {selectedBundle.lotNo}
                            </td>
                            <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">
                              {selectedBundle.productSku}
                            </td>
                            <td className="py-2.5 px-4 font-mono font-bold text-emerald-600 dark:text-emerald-400">
                              {code}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Summary Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-4">
            <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3]/60 dark:bg-[#080B11] px-4 py-3">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Total Bundles
              </div>
              <div className="text-xl font-bold text-[#0A0E1A] dark:text-white mt-1">
                {scopedItems.length}
              </div>
            </div>

            <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3]/60 dark:bg-[#080B11] px-4 py-3">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Total Barcodes
              </div>
              <div className="text-xl font-bold text-[#0A0E1A] dark:text-white mt-1">
                {totalBarcodes}
              </div>
            </div>

            <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 dark:bg-rose-950/20 px-4 py-3">
              <div className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                Missing
              </div>
              <div className="text-xl font-bold text-rose-600 dark:text-rose-400 mt-1">
                {missingList.length}
              </div>
            </div>

            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 dark:bg-emerald-950/20 px-4 py-3">
              <div className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                Received
              </div>
              <div className="text-xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                {receivedList.length}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
