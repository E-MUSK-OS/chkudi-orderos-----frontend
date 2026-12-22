"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Download,
  FileText,
  Layers,
  Loader2,
  Printer,
  Tag,
} from "lucide-react";
import { toast } from "sonner";
import Modal from "@/components/ui/Modal";
import Button from "@/components/ui/Button";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import { getTagLoops } from "../../ManageTagLoop/services/tagLoop.service";
import type { TagLoop } from "../../ManageTagLoop/types";
import {
  myntraOrderService,
  type ProcessedPickingOrderResult,
} from "../services/myntraOrder.service";
import {
  downloadCombinedDocsPdf,
  downloadMergedInvoicesPdf,
  downloadMergedLabelsPdf,
} from "../utils/myntraDocumentPdf";
import type { Order } from "../types";

interface ProcessPickingModalProps {
  open: boolean;
  selectedOrders: Order[];
  onClose: () => void;
  onProcessed: (
    processedOrderIds: string[],
    processedOrders?: ProcessedPickingOrderResult[]
  ) => void;
}

export default function ProcessPickingModal({
  open,
  selectedOrders,
  onClose,
  onProcessed,
}: ProcessPickingModalProps) {
  const [tagLoops, setTagLoops] = useState<TagLoop[]>([]);
  const [loadingLoops, setLoadingLoops] = useState(false);
  const [selectedLoopId, setSelectedLoopId] = useState<string>("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [isDownloading, setIsDownloading] = useState<string | null>(null);
  const [processedResults, setProcessedResults] = useState<
    ProcessedPickingOrderResult[] | null
  >(null);

  const tagRequiredCount = useMemo(
    () =>
      selectedOrders.reduce(
        (sum, o) =>
          sum +
          (o.tagLoopRequired === true
            ? Math.max(1, Math.floor(Number(o.quantity) || 1))
            : 0),
        0
      ),
    [selectedOrders]
  );

  useEffect(() => {
    if (!open) {
      setProcessedResults(null);
      setIsDownloading(null);
      return;
    }

    if (tagRequiredCount === 0) {
      setTagLoops([]);
      setSelectedLoopId("");
      setLoadingLoops(false);
      return;
    }

    let active = true;
    const loadLoops = async () => {
      try {
        setLoadingLoops(true);
        const res = await getTagLoops();
        const loops = Array.isArray(res?.data) ? res.data : [];
        if (!active) return;
        const availableLoops = loops.filter((l: TagLoop) => l.available > 0);
        setTagLoops(availableLoops);
        const suitable = availableLoops.find(
          (l: TagLoop) => l.available >= tagRequiredCount
        );
        setSelectedLoopId(suitable?.id || availableLoops[0]?.id || "");
      } catch {
        if (active) setTagLoops([]);
      } finally {
        if (active) setLoadingLoops(false);
      }
    };

    loadLoops();
    return () => {
      active = false;
    };
  }, [open, tagRequiredCount]);

  const loopOptions = useMemo(() => {
    return tagLoops
      .filter((l) => l.available > 0)
      .map((l) => ({
        value: l.id,
        label: `${l.prefix} (${l.available} avail • Next: ${l.nextAvailableTag || "None"})`,
      }));
  }, [tagLoops]);

  const selectedLoop = useMemo(
    () => tagLoops.find((l) => l.id === selectedLoopId) || null,
    [tagLoops, selectedLoopId]
  );

  const invoiceCount = useMemo(
    () =>
      (processedResults || []).filter((r) => Boolean(r.invoiceDocument?.base64))
        .length,
    [processedResults]
  );

  const labelCount = useMemo(
    () =>
      (processedResults || []).filter((r) =>
        Boolean(r.shippingLabelDocument?.base64)
      ).length,
    [processedResults]
  );

  const handleConfirmProcess = async () => {
    if (selectedOrders.length === 0) return;

    if (tagRequiredCount > 0 && !selectedLoopId) {
      toast.error("No available TagLoop selected. Please add/select an available TagLoop.");
      return;
    }

    if (
      tagRequiredCount > 0 &&
      selectedLoopId &&
      selectedLoop &&
      selectedLoop.available < tagRequiredCount
    ) {
      toast.error(
        `Selected TagLoop only has ${selectedLoop.available} tag(s) available (${tagRequiredCount} required).`
      );
      return;
    }

    try {
      setIsProcessing(true);
      const ids = selectedOrders.map((o) => o.orderId);
      const effectiveLoopId = tagRequiredCount > 0 ? selectedLoopId || null : null;
      await myntraOrderService.updateOrdersStatus(ids, "PICKING");
      const res = await myntraOrderService.processPicking(ids, effectiveLoopId);
      setProcessedResults(res.processedOrders || []);
      onProcessed(ids, res.processedOrders || []);
      toast.success(
        `Accepted & moved ${res.processedCount} order(s) to In Picking${
          effectiveLoopId ? " with TagLoop assigned" : ""
        }.`
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to process picking orders.";
      toast.error(msg);
    } finally {
      setIsProcessing(false);
    }
  };

  const singleResults = useMemo(
    () => (processedResults || []).filter((r) => (Number(r.quantity) || 1) <= 1),
    [processedResults]
  );

  const comboResults = useMemo(
    () => (processedResults || []).filter((r) => (Number(r.quantity) || 1) > 1),
    [processedResults]
  );

  const handleBulkDownload = async (
    kind:
      | "invoices"
      | "labels"
      | "combined"
      | "combo-invoices"
      | "combo-labels"
      | "combo-combined"
  ) => {
    if (!processedResults || processedResults.length === 0) return;
    try {
      setIsDownloading(kind);
      if (kind === "invoices") {
        await downloadMergedInvoicesPdf(singleResults);
      } else if (kind === "labels") {
        await downloadMergedLabelsPdf(singleResults);
      } else if (kind === "combined") {
        await downloadCombinedDocsPdf(singleResults);
      } else if (kind === "combo-invoices") {
        await downloadMergedInvoicesPdf(comboResults, {
          filenamePrefix: "Myntra_Combo_Invoices",
          label: "combo invoices",
        });
      } else if (kind === "combo-labels") {
        await downloadMergedLabelsPdf(comboResults, {
          filenamePrefix: "Myntra_Combo_Labels",
          label: "combo labels",
        });
      } else {
        await downloadCombinedDocsPdf(comboResults, {
          filenamePrefix: "Myntra_Combo_Invoice_Label",
          label: "4x6 combo Invoice + Label PDF",
        });
      }
    } finally {
      setIsDownloading(null);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        processedResults
          ? "Dispatch Complete — Download Docs & TagLoop"
          : "Move to Dispatch & Assign TagLoop"
      }
      description={
        processedResults
          ? `Dispatched ${processedResults.length} order(s). Packet ID, Tracking Number & TagLoop saved — download invoices, TagLoop-stamped labels, or combined PDFs.`
          : `Call Myntra Ready to Dispatch (RTD) for ${selectedOrders.length} selected order(s), assign TagLoop, and fetch Invoice & Shipping Label.`
      }
      footer={
        processedResults ? (
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 sm:gap-3 w-full">
            <Button
              fullWidth={false}
              onClick={onClose}
              className="w-full sm:w-auto"
            >
              Done
            </Button>
          </div>
        ) : (
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 sm:gap-3 w-full">
            <Button
              variant="outline"
              fullWidth={false}
              onClick={onClose}
              disabled={isProcessing}
              className="w-full sm:w-auto"
            >
              Cancel
            </Button>
            <Button
              fullWidth={false}
              onClick={handleConfirmProcess}
              disabled={isProcessing || loadingLoops}
              className="w-full sm:w-auto flex items-center justify-center gap-2"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Processing...</span>
                </>
              ) : (
                <>
                  <Printer className="h-4 w-4" />
                  <span>Process &amp; Fetch Docs ({selectedOrders.length})</span>
                </>
              )}
            </Button>
          </div>
        )
      }
    >
      {!processedResults ? (
        <div className="space-y-4">
          {/* TagLoop Selection */}
          {tagRequiredCount > 0 ? (
            <div>
              <label className="mb-1.5 flex items-center justify-between gap-1.5 text-xs font-bold text-[#0A0E1A] dark:text-white">
                <span className="flex items-center gap-1.5">
                  <Tag className="h-3.5 w-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                  <span>Select Available TagLoop</span>
                </span>
                <span className="text-[11px] font-semibold text-[#B88728] dark:text-[#E8C16D]">
                  {tagRequiredCount} tag(s) required across selected order(s)
                </span>
              </label>
              {loadingLoops ? (
                <div className="flex h-11 items-center gap-2 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] px-3.5 text-xs text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin text-[#B88728]" />
                  <span>Loading available TagLoops...</span>
                </div>
              ) : (
                <ThemeSelectDropdown
                  value={selectedLoopId}
                  onChange={setSelectedLoopId}
                  options={loopOptions}
                  icon={
                    <Tag className="h-4 w-4 shrink-0 text-[#B88728] dark:text-[#E8C16D]" />
                  }
                  placeholder="Choose TagLoop"
                  className="w-full"
                  buttonClassName="w-full h-11 rounded-2xl text-xs sm:text-sm"
                  usePortal
                />
              )}
            </div>
          ) : (
            <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F5] dark:bg-[#080B11] px-4 py-3 text-xs font-semibold text-slate-600 dark:text-slate-300">
              TagLoop is not required for the selected order(s). No TagLoop will be assigned.
            </div>
          )}

          {selectedLoop && (
            <div className="rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] px-4 py-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                  Next Tag: {selectedLoop.nextAvailableTag || "—"}
                </span>
                <span className="font-semibold text-slate-600 dark:text-slate-300">
                  {selectedLoop.available} of {selectedLoop.total} available
                </span>
              </div>
            </div>
          )}

          {/* Selected Orders Preview */}
          <div className="max-h-48 overflow-y-auto rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] divide-y divide-[#E7E0D2] dark:divide-white/[0.06]">
            {selectedOrders.map((ord) => (
              <div
                key={ord.id}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-mono font-bold text-[#0A0E1A] dark:text-white truncate">
                    {ord.orderId}
                  </p>
                  <p className="text-slate-500 dark:text-slate-400 truncate">
                    SKU: {ord.sku} • Qty: {ord.quantity}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {ord.tagLoopRequired && (
                    <span className="rounded-lg border border-[#E8C16D]/50 bg-[#FFF9EC] dark:bg-[#1A160E] px-2 py-0.5 text-[10px] font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                      Tag Required
                    </span>
                  )}
                  <span className="rounded-lg bg-slate-100 dark:bg-white/[0.06] px-2 py-0.5 font-semibold text-slate-700 dark:text-slate-300">
                    {ord.store}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Processed Summary & Assigned Tags */}
          <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F5] dark:bg-[#080B11] p-3.5 space-y-2 max-h-44 overflow-y-auto">
            {processedResults.map((item) => (
              <div
                key={item.sellerOrderId}
                className="flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                  <div className="flex items-center gap-2 min-w-0">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <div className="min-w-0">
                      <span className="font-mono font-bold text-[#0A0E1A] dark:text-white truncate block">
                        {item.sellerOrderId}
                      </span>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                        Packet: {item.packetId || "—"} • Tracking: {item.trackingNumber || "—"}
                      </span>
                    </div>
                  </div>
                {item.assignedTag && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#E8C16D]/50 bg-[#FFF9EC] dark:bg-[#1A160E] px-2.5 py-0.5 text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                    <Tag className="h-3 w-3" />
                    <span>{item.assignedTag}</span>
                  </span>
                )}
              </div>
            ))}
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            Myntra Docs Available: <strong className="text-[#0A0E1A] dark:text-white">{invoiceCount}</strong> Invoice(s) •{" "}
            <strong className="text-[#0A0E1A] dark:text-white">{labelCount}</strong> Label(s)
          </p>

          {/* Single-Click Bulk Download Options */}
          <div className="grid grid-cols-1 gap-2.5">
            {singleResults.length > 0 && (
              <>
                <button
                  type="button"
                  disabled={isDownloading !== null}
                  onClick={() => handleBulkDownload("invoices")}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-[#E8C16D]/60 dark:border-white/[0.15] bg-white dark:bg-[#0F1626] px-4 text-xs sm:text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] hover:bg-[#FFF9EC] dark:hover:bg-[#1A160E] transition cursor-pointer disabled:opacity-50"
                >
                  {isDownloading === "invoices" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <FileText className="h-4 w-4" />
                  )}
                  <span>Invoice ({singleResults.length})</span>
                </button>

                <button
                  type="button"
                  disabled={isDownloading !== null}
                  onClick={() => handleBulkDownload("labels")}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-[#E8C16D]/60 dark:border-white/[0.15] bg-[#FFF9EC] dark:bg-[#1A160E] px-4 text-xs sm:text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] hover:bg-[#FDF2D1] dark:hover:bg-[#251E11] transition cursor-pointer disabled:opacity-50"
                >
                  {isDownloading === "labels" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Download className="h-4 w-4" />
                  )}
                  <span>Labels ({singleResults.length})</span>
                </button>

                <button
                  type="button"
                  disabled={isDownloading !== null}
                  onClick={() => handleBulkDownload("combined")}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-[#E8C16D] dark:bg-[#F5C451] hover:bg-[#d4af5a] dark:hover:bg-[#e0b040] px-4 text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-[#080B11] shadow-xs transition cursor-pointer disabled:opacity-50"
                >
                  {isDownloading === "combined" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Layers className="h-4 w-4" />
                  )}
                  <span>Combined Invoice and Label ({singleResults.length})</span>
                </button>
              </>
            )}

            {comboResults.length > 0 && (
              <>
                <p className="pt-1 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Combo Orders • {comboResults.length} Order(s)
                </p>
                <button
                  type="button"
                  disabled={isDownloading !== null}
                  onClick={() => handleBulkDownload("combo-invoices")}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-[#E8C16D]/60 dark:border-white/[0.15] bg-white dark:bg-[#0F1626] px-4 text-xs sm:text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] hover:bg-[#FFF9EC] dark:hover:bg-[#1A160E] transition cursor-pointer disabled:opacity-50"
                >
                  {isDownloading === "combo-invoices" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <FileText className="h-4 w-4" />
                  )}
                  <span>Combo Invoice ({comboResults.length})</span>
                </button>

                <button
                  type="button"
                  disabled={isDownloading !== null}
                  onClick={() => handleBulkDownload("combo-labels")}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-[#E8C16D]/60 dark:border-white/[0.15] bg-[#FFF9EC] dark:bg-[#1A160E] px-4 text-xs sm:text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] hover:bg-[#FDF2D1] dark:hover:bg-[#251E11] transition cursor-pointer disabled:opacity-50"
                >
                  {isDownloading === "combo-labels" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Download className="h-4 w-4" />
                  )}
                  <span>Combo Labels ({comboResults.length})</span>
                </button>

                <button
                  type="button"
                  disabled={isDownloading !== null}
                  onClick={() => handleBulkDownload("combo-combined")}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-[#E8C16D] dark:bg-[#F5C451] hover:bg-[#d4af5a] dark:hover:bg-[#e0b040] px-4 text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-[#080B11] shadow-xs transition cursor-pointer disabled:opacity-50"
                >
                  {isDownloading === "combo-combined" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Layers className="h-4 w-4" />
                  )}
                  <span>Combo Invoice + Label ({comboResults.length})</span>
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
