"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import DeleteConfirmModal from "@/components/ui/DeleteConfirmModal";
import { requestedPoService } from "../services/requestedPo.service";
import type { RequestedPO } from "../types/requestedPo.types";

interface DeletePOModalProps {
  po: RequestedPO;
  onClose: () => void;
  onDeleted: () => void;
}

export default function DeletePOModal({ po, onClose, onDeleted }: DeletePOModalProps) {
  const pending = useRef(false);
  const [loading, setLoading] = useState(false);
  const label = po.poNumber || po.fileName;

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape" && !pending.current) onClose();
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [onClose]);

  async function remove() {
    if (pending.current) return;
    pending.current = true;
    setLoading(true);
    try {
      await requestedPoService.delete(po.id);
    } catch (err) {
      pending.current = false;
      setLoading(false);
      toast.error(err instanceof Error ? err.message : "Failed to delete purchase order.");
      return;
    }
    onClose();
    toast.success(`PO #${label} deleted from OrderOS.`);
    onDeleted();
  }

  if (typeof document === "undefined") return null;
  return createPortal(
    <DeleteConfirmModal
      open
      title="Delete Purchase Order"
      itemLabel={`PO #${label} · ${po.storeName}`}
      description={
        po.vendorAccountId
          ? "This permanently deletes the PO and scans from OrderOS. The Amazon order stays unchanged and may sync again."
          : "This permanently deletes the purchase order and its scanning progress. This action cannot be undone."
      }
      loading={loading}
      onCancel={onClose}
      onConfirm={remove}
    />,
    document.body
  );
}
