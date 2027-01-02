"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ArrowRight, Loader2, Tag } from "lucide-react";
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
import type { Order } from "../types";

interface TransitTagLoopModalProps {
  open: boolean;
  selectedOrders: Order[];
  onClose: () => void;
  onConfirmed: (
    processedOrderIds: string[],
    processedOrders?: ProcessedPickingOrderResult[]
  ) => void;
}

export default function TransitTagLoopModal({
  open,
  selectedOrders,
  onClose,
  onConfirmed,
}: TransitTagLoopModalProps) {
  const [tagLoops, setTagLoops] = useState<TagLoop[]>([]);
  const [loadingLoops, setLoadingLoops] = useState(false);
  const [selectedLoopId, setSelectedLoopId] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const tagRequiredCount = useMemo(() => {
    const isTruthyFlag = (val: unknown) => {
      if (val === true || val === 1) return true;
      if (typeof val === "string") {
        const norm = val.trim().toLowerCase();
        return norm === "true" || norm === "1" || norm === "yes";
      }
      return false;
    };

    const hasRealAssignedTag = (val: unknown) => {
      const s = String(val ?? "").trim();
      if (!s) return false;
      const upper = s.toUpperCase();
      return upper !== "-" && upper !== "--" && upper !== "N/A" && upper !== "NA" && upper !== "NULL" && upper !== "UNDEFINED";
    };

    return selectedOrders.reduce((sum, o) => {
      if (hasRealAssignedTag(o.assignedTag)) return sum;
      const rawObj =
        o.rawPayload && typeof o.rawPayload === "object" && !Array.isArray(o.rawPayload)
          ? (o.rawPayload as Record<string, unknown>)
          : undefined;
      const linesToCheck: unknown[] =
        Array.isArray(o.orderLineIds) && o.orderLineIds.length > 0
          ? o.orderLineIds
          : Array.isArray(o.rawPayload)
            ? o.rawPayload
            : Array.isArray(rawObj?.orderLineIds)
              ? (rawObj.orderLineIds as unknown[])
              : Array.isArray(rawObj?.orderLines)
                ? (rawObj.orderLines as unknown[])
                : [];
      const taggedLinesCount = linesToCheck.filter((l) => {
        const line = (l && typeof l === "object" ? l : {}) as Record<string, unknown>;
        return (
          isTruthyFlag(line.tagloopRequired) ||
          isTruthyFlag(line.tagLoopRequired) ||
          isTruthyFlag(line.isTagLoopRequired) ||
          isTruthyFlag(line.tag_loop_required)
        );
      }).length;
      const orderNeedsTag =
        isTruthyFlag(o.tagLoopRequired) ||
        isTruthyFlag(rawObj?.tagLoopRequired) ||
        isTruthyFlag(rawObj?.tagloopRequired) ||
        taggedLinesCount > 0;
      if (!orderNeedsTag) return sum;
      return sum + (taggedLinesCount || o.items || 1);
    }, 0);
  }, [selectedOrders]);

  useEffect(() => {
    if (!open) {
      setIsSubmitting(false);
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

  const handleConfirmTransit = async () => {
    if (selectedOrders.length === 0) return;

    if (tagRequiredCount > 0 && !selectedLoopId) {
      toast.error(
        "No available TagLoop selected. Please add/select an available TagLoop."
      );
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
      setIsSubmitting(true);
      const ids = selectedOrders.map((o) => o.orderId);
      const effectiveLoopId = tagRequiredCount > 0 ? selectedLoopId || null : null;
      const rtdRes = await myntraOrderService.dispatchPackets(
        ids,
        effectiveLoopId
      );
      const completed = (rtdRes.orders || []).map((o) => o.sellerOrderId);
      if (completed.length > 0) {
        toast.success(`Moved ${completed.length} order(s) to In Dispatch.`);
      }
      if (rtdRes.failures?.length) {
        toast.error(rtdRes.failures.map((f) => `${f.sellerOrderId} - ${f.message}`).join("\n"));
      }
      onConfirmed(completed, rtdRes.orders);
      onClose();
    } catch (err: unknown) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Myntra API rejected Move to Dispatch."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Assign TagLoop & Move to Dispatch"
      description={`Select a TagLoop for ${selectedOrders.length} selected order(s) before marking Ready to Dispatch.`}
      icon={<Tag className="h-5 w-5" />}
      size="md"
      footer={
        <div className="flex items-center justify-end gap-2.5">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleConfirmTransit}
            disabled={isSubmitting || loadingLoops}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                Moving to Transit...
              </>
            ) : (
              <>
                <ArrowRight className="h-4 w-4 mr-1.5" />
                Move to Transit
              </>
            )}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F5] dark:bg-white/[0.03] px-3.5 py-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
          <span className="font-semibold text-[#0A0E1A] dark:text-white">
            {selectedOrders.length}
          </span>{" "}
          order(s) selected
          {tagRequiredCount > 0 ? (
            <>
              {" "}
              •{" "}
              <span className="font-semibold text-[#B88728] dark:text-[#E8C16D]">
                {tagRequiredCount}
              </span>{" "}
              TagLoop tag(s) required
            </>
          ) : (
            " • TagLoop optional"
          )}
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            Select TagLoop {tagRequiredCount > 0 ? "*" : "(Not Required)"}
          </label>
          {tagRequiredCount === 0 ? (
            <button
              type="button"
              disabled
              className="flex h-11 w-full items-center gap-2 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-slate-100 dark:bg-white/[0.04] px-3.5 text-left text-xs sm:text-sm font-medium text-slate-400 dark:text-slate-500 opacity-70 cursor-not-allowed"
            >
              <Tag className="h-4 w-4 shrink-0 text-slate-400" />
              <span>TagLoop not required for selected order(s)</span>
            </button>
          ) : loadingLoops ? (
            <div className="flex items-center gap-2 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] px-3.5 py-2.5 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Loading TagLoops...</span>
            </div>
          ) : loopOptions.length > 0 ? (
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
          ) : (
            <p className="rounded-xl border border-dashed border-[#E7E0D2] dark:border-white/[0.08] px-3.5 py-2.5 text-xs text-slate-500 dark:text-slate-400">
              No available TagLoops found.
            </p>
          )}
        </div>
      </div>
    </Modal>
  );
}
