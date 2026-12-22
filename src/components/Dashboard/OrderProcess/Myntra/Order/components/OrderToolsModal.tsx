"use client";

import React, { useEffect, useState } from "react";
import { Loader2, Search, PackagePlus, FileText, Zap } from "lucide-react";
import { toast } from "sonner";
import Modal from "@/components/ui/Modal";
import Button from "@/components/ui/Button";
import { myntraOrderService } from "../services/myntraOrder.service";

export type OrderToolsMode =
  | "fetchById"
  | "fetchByPacket"
  | "createMock"
  | "mockEvent"
  | "packetDetails"
  | null;

type MockLifecycleAction =
  | "packet:shipped"
  | "packet:delivered"
  | "packet:lost"
  | "order:itemCancellation"
  | "order:onhold"
  | "order:unhold"
  | "order:assignmentUpdate"
  | "partner:assignmentUpdate";

interface OrderToolsModalProps {
  mode: OrderToolsMode;
  packetId?: string | null;
  onClose: () => void;
  onSuccess: () => void;
}

const OrderToolsModal = ({
  mode,
  packetId,
  onClose,
  onSuccess,
}: OrderToolsModalProps) => {
  const [inputValue, setInputValue] = useState("");
  const [skusInput, setSkusInput] = useState("SKU1");
  const [warehouseInput, setWarehouseInput] = useState("WH1");
  const [mockAction, setMockAction] =
    useState<MockLifecycleAction>("packet:shipped");
  const [orderLineIdsInput, setOrderLineIdsInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [packetData, setPacketData] = useState<{
    invoice: unknown;
    creditNote: unknown;
  } | null>(null);

  useEffect(() => {
    setInputValue("");
    setOrderLineIdsInput("");
    setPacketData(null);
    if (mode === "packetDetails" && packetId) {
      setIsLoading(true);
      Promise.allSettled([
        myntraOrderService.getPacketInvoiceDetails(packetId),
        myntraOrderService.getPacketCreditNoteDetails(packetId),
      ])
        .then(([invRes, cnRes]) => {
          setPacketData({
            invoice:
              invRes.status === "fulfilled"
                ? invRes.value
                : {
                    error:
                      invRes.reason instanceof Error
                        ? invRes.reason.message
                        : "Failed",
                  },
            creditNote:
              cnRes.status === "fulfilled"
                ? cnRes.value
                : {
                    error:
                      cnRes.reason instanceof Error
                        ? cnRes.reason.message
                        : "Failed",
                  },
          });
        })
        .finally(() => setIsLoading(false));
    }
  }, [mode, packetId]);

  const titleMap: Record<Exclude<OrderToolsMode, null>, string> = {
    fetchById: "Fetch Myntra Order by Order ID",
    fetchByPacket: "Fetch Myntra Order by Packet ID",
    createMock: "Create Mock Myntra Order",
    mockEvent: "Trigger Myntra Lifecycle Event",
    packetDetails: `Packet Details (${packetId || "—"})`,
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsLoading(true);
      if (mode === "fetchById") {
        const clean = inputValue.trim();
        if (!clean) {
          toast.error("Please enter a Seller Order ID.");
          return;
        }
        await myntraOrderService.fetchOrderById(clean);
        toast.success(`Fetched order ${clean} from Myntra.`);
      } else if (mode === "fetchByPacket") {
        const clean = inputValue.trim();
        if (!clean) {
          toast.error("Please enter a Packet ID.");
          return;
        }
        await myntraOrderService.fetchOrderByPacketId(clean);
        toast.success(`Fetched packet ${clean} from Myntra.`);
      } else if (mode === "createMock") {
        const skus = skusInput
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        await myntraOrderService.createMockOrder({
          skus: skus.length ? skus : ["SKU1"],
          warehouse: warehouseInput.trim() || "WH1",
        });
        toast.success("Mock Myntra order created.");
      } else if (mode === "mockEvent") {
        const cleanTarget = inputValue.trim();
        if (!cleanTarget) {
          toast.error(
            mockAction.startsWith("packet:")
              ? "Please enter a Packet ID."
              : "Please enter a Seller Order ID."
          );
          return;
        }
        const [scope, action] = mockAction.split(":");
        if (scope === "packet") {
          await myntraOrderService.triggerMockPacketEvent(
            cleanTarget,
            action as "shipped" | "delivered" | "lost"
          );
          toast.success(`Triggered mock packet ${action} for ${cleanTarget}.`);
        } else if (scope === "partner") {
          await myntraOrderService.updateOrderAssignment(cleanTarget, {});
          toast.success(`Updated partner assignment for ${cleanTarget}.`);
        } else {
          const lineIds = orderLineIdsInput
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean);
          await myntraOrderService.triggerMockOrderEvent(
            cleanTarget,
            action as
              | "itemCancellation"
              | "onhold"
              | "unhold"
              | "assignmentUpdate",
            lineIds
          );
          toast.success(`Triggered mock order ${action} for ${cleanTarget}.`);
        }
      }
      onSuccess();
      onClose();
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Myntra API request failed."
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal
      open={Boolean(mode)}
      onClose={onClose}
      title={mode ? titleMap[mode] : ""}
    >
      {!mode ? null : mode === "packetDetails" ? (
        <div className="space-y-4">
          {isLoading ? (
            <div className="flex items-center justify-center py-8 text-slate-500 dark:text-slate-400">
              <Loader2 className="h-5 w-5 animate-spin mr-2" />
              <span>Fetching packet invoice &amp; credit note details...</span>
            </div>
          ) : (
            <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
              <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F5] dark:bg-[#080B11] p-3">
                <p className="text-xs font-bold uppercase tracking-wider text-[#6A4D1D] dark:text-[#E8C16D] mb-1.5 flex items-center gap-1.5">
                  <FileText className="h-3.5 w-3.5" /> Invoice Details
                </p>
                <pre className="text-xs text-slate-700 dark:text-slate-300 overflow-x-auto whitespace-pre-wrap">
                  {JSON.stringify(packetData?.invoice ?? {}, null, 2)}
                </pre>
              </div>
              <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F5] dark:bg-[#080B11] p-3">
                <p className="text-xs font-bold uppercase tracking-wider text-[#6A4D1D] dark:text-[#E8C16D] mb-1.5 flex items-center gap-1.5">
                  <FileText className="h-3.5 w-3.5" /> Credit Note Details
                </p>
                <pre className="text-xs text-slate-700 dark:text-slate-300 overflow-x-auto whitespace-pre-wrap">
                  {JSON.stringify(packetData?.creditNote ?? {}, null, 2)}
                </pre>
              </div>
            </div>
          )}
          <div className="flex justify-end pt-2">
            <Button variant="outline" fullWidth={false} onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "createMock" ? (
            <>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  SKUs (comma separated)
                </label>
                <input
                  type="text"
                  value={skusInput}
                  onChange={(e) => setSkusInput(e.target.value)}
                  placeholder="SKU1, SKU2"
                  className="w-full h-11 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] px-4 text-sm text-[#0A0E1A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#E8C16D]/50"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Warehouse
                </label>
                <input
                  type="text"
                  value={warehouseInput}
                  onChange={(e) => setWarehouseInput(e.target.value)}
                  placeholder="WH1"
                  className="w-full h-11 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] px-4 text-sm text-[#0A0E1A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#E8C16D]/50"
                />
              </div>
            </>
          ) : mode === "mockEvent" ? (
            <>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Lifecycle Event
                </label>
                <select
                  value={mockAction}
                  onChange={(e) =>
                    setMockAction(e.target.value as MockLifecycleAction)
                  }
                  className="w-full h-11 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] px-4 text-sm text-[#0A0E1A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#E8C16D]/50"
                >
                  <option value="packet:shipped">Mock Packet: Shipped</option>
                  <option value="packet:delivered">Mock Packet: Delivered</option>
                  <option value="packet:lost">Mock Packet: Lost</option>
                  <option value="order:itemCancellation">
                    Mock Order: Customer Item Cancellation
                  </option>
                  <option value="order:onhold">Mock Order: On Hold</option>
                  <option value="order:unhold">Mock Order: Unhold</option>
                  <option value="partner:assignmentUpdate">
                    Partner: Assignment Update
                  </option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  {mockAction.startsWith("packet:")
                    ? "Packet ID"
                    : "Seller Order ID"}
                </label>
                <input
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder={
                    mockAction.startsWith("packet:")
                      ? "Enter Packet ID..."
                      : "Enter Seller Order ID..."
                  }
                  className="w-full h-11 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] px-4 text-sm text-[#0A0E1A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#E8C16D]/50"
                />
              </div>
              {mockAction === "order:itemCancellation" && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    Order Line IDs (comma separated)
                  </label>
                  <input
                    type="text"
                    value={orderLineIdsInput}
                    onChange={(e) => setOrderLineIdsInput(e.target.value)}
                    placeholder="e.g. 123456"
                    className="w-full h-11 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] px-4 text-sm text-[#0A0E1A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#E8C16D]/50"
                  />
                </div>
              )}
            </>
          ) : (
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                {mode === "fetchById" ? "Seller Order ID" : "Packet ID"}
              </label>
              <input
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder={
                  mode === "fetchById"
                    ? "Enter Seller Order ID..."
                    : "Enter Packet ID..."
                }
                className="w-full h-11 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] px-4 text-sm text-[#0A0E1A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#E8C16D]/50"
              />
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <Button
              type="button"
              variant="outline"
              fullWidth={false}
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button type="submit" fullWidth={false} disabled={isLoading}>
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
              ) : mode === "createMock" ? (
                <PackagePlus className="h-4 w-4 mr-1.5" />
              ) : mode === "mockEvent" ? (
                <Zap className="h-4 w-4 mr-1.5" />
              ) : (
                <Search className="h-4 w-4 mr-1.5" />
              )}
              <span>
                {mode === "createMock"
                  ? "Create Mock Order"
                  : mode === "mockEvent"
                    ? "Trigger Event"
                    : "Fetch Order"}
              </span>
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
};

export default OrderToolsModal;
