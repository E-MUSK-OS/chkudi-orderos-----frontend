"use client";

import React, { useEffect, useState } from "react";
import {
  Loader2,
  Search,
  PackagePlus,
  FileText,
  Zap,
  CheckCircle2,
  PackageCheck,
  Truck,
  Home,
} from "lucide-react";
import { toast } from "sonner";
import Modal from "@/components/ui/Modal";
import Button from "@/components/ui/Button";
import {
  myntraOrderService,
  type MyntraOrderApiRecord,
} from "../services/myntraOrder.service";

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
  const [tagLoopRequired, setTagLoopRequired] = useState(false);
  const [mockAction, setMockAction] =
    useState<MockLifecycleAction>("packet:shipped");
  const [orderLineIdsInput, setOrderLineIdsInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [packetData, setPacketData] = useState<{
    packet: MyntraOrderApiRecord | null;
    packetError?: string;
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
        myntraOrderService.fetchOrderByPacketId(packetId),
        myntraOrderService.getPacketInvoiceDetails(packetId),
        myntraOrderService.getPacketCreditNoteDetails(packetId),
      ])
        .then(([pktRes, invRes, cnRes]) => {
          setPacketData({
            packet: pktRes.status === "fulfilled" ? pktRes.value : null,
            packetError:
              pktRes.status === "rejected"
                ? pktRes.reason instanceof Error
                  ? pktRes.reason.message
                  : "Failed"
                : undefined,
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
          tagLoopRequired,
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
        const lineIds = orderLineIdsInput
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        if (scope === "packet") {
          await myntraOrderService.triggerMockPacketEvent(
            cleanTarget,
            action as "shipped" | "delivered" | "lost",
            lineIds
          );
          toast.success(`Triggered mock packet ${action} for ${cleanTarget}.`);
        } else if (scope === "partner") {
          await myntraOrderService.updateOrderAssignment(cleanTarget, {});
          toast.success(`Updated partner assignment for ${cleanTarget}.`);
        } else {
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
              {(() => {
                const pkt = packetData?.packet;
                const raw = (pkt?.rawPayload || {}) as Record<string, unknown>;
                const rawLines = Array.isArray(pkt?.orderLineIds)
                  ? pkt.orderLineIds
                  : Array.isArray(raw.orderLineEntries)
                    ? (raw.orderLineEntries as Array<Record<string, unknown>>)
                    : [];
                const lineCodes = rawLines.map((l) => {
                  const rec = l as Record<string, unknown>;
                  return String(rec?.status_code || rec?.status || "").toUpperCase();
                });
                const lastEvent = String(
                  raw.lastPacketEvent ||
                    (pkt as unknown as Record<string, unknown>)?.lastWebhookEvent ||
                    ""
                ).toLowerCase();
                const pktStatus = String(pkt?.status || raw.status || "").toUpperCase();

                const isDelivered =
                  lineCodes.some((c) => ["DL", "DELIVERED"].includes(c)) ||
                  lastEvent === "delivered" ||
                  pktStatus === "DELIVERED";
                const isShipped =
                  isDelivered ||
                  lineCodes.some((c) => ["SH", "SHIPPED"].includes(c)) ||
                  lastEvent === "shipped" ||
                  pktStatus === "SHIPPED";
                const isPicked =
                  isShipped ||
                  Boolean(packetId) ||
                  lineCodes.some((c) =>
                    ["PK", "PACKED", "RTD", "RTS"].includes(c)
                  ) ||
                  pktStatus === "TRANSIT" ||
                  pktStatus === "PICKING";

                const currentStep = isDelivered ? 3 : isShipped ? 2 : isPicked ? 1 : 0;
                const steps = [
                  {
                    key: "picked",
                    label: "Picked",
                    done: currentStep >= 1,
                    active: currentStep === 1,
                    icon: PackageCheck,
                  },
                  {
                    key: "shipped",
                    label: "Shipped",
                    done: currentStep >= 2,
                    active: currentStep === 2,
                    icon: Truck,
                  },
                  {
                    key: "delivered",
                    label: "Delivered",
                    done: currentStep >= 3,
                    active: currentStep === 3,
                    icon: Home,
                  },
                ];

                return (
                  <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F5] dark:bg-[#080B11] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                      <p className="text-xs font-bold uppercase tracking-wider text-[#6A4D1D] dark:text-[#E8C16D] flex items-center gap-1.5">
                        <Truck className="h-3.5 w-3.5" /> Packet Tracking
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                        {pkt?.trackingNumber && (
                          <span className="rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-white/[0.04] px-2 py-0.5 text-slate-700 dark:text-slate-200">
                            AWB: {pkt.trackingNumber}
                          </span>
                        )}
                        <span className="rounded-lg border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 text-emerald-700 dark:text-emerald-300">
                          {isDelivered
                            ? "Delivered"
                            : isShipped
                              ? "Shipped"
                              : "Picked"}
                        </span>
                      </div>
                    </div>

                    <div className="relative flex items-center justify-between">
                      <div className="absolute left-6 right-6 top-5 h-1 rounded-full bg-slate-200 dark:bg-white/[0.08]" />
                      <div
                        className="absolute left-6 top-5 h-1 rounded-full bg-emerald-500 transition-all duration-300"
                        style={{
                          width:
                            currentStep >= 3
                              ? "calc(100% - 3rem)"
                              : currentStep === 2
                                ? "calc(50% - 1.5rem)"
                                : "0%",
                        }}
                      />

                      {steps.map((step) => {
                        const StepIcon = step.icon;
                        return (
                          <div
                            key={step.key}
                            className="relative z-10 flex flex-col items-center gap-1.5"
                          >
                            <div
                              className={`flex h-10 w-10 items-center justify-center rounded-full border-2 transition-colors ${
                                step.done
                                  ? "border-emerald-500 bg-emerald-500 text-white shadow-sm"
                                  : "border-slate-300 dark:border-white/[0.15] bg-white dark:bg-[#0F1626] text-slate-400"
                              }`}
                            >
                              {step.done ? (
                                <CheckCircle2 className="h-5 w-5" />
                              ) : (
                                <StepIcon className="h-4 w-4" />
                              )}
                            </div>
                            <span
                              className={`text-xs font-bold ${
                                step.done
                                  ? "text-emerald-700 dark:text-emerald-300"
                                  : "text-slate-400 dark:text-slate-500"
                              }`}
                            >
                              {step.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {packetData?.packetError && (
                      <p className="mt-3 text-[11px] text-amber-600 dark:text-amber-400">
                        Live packet refresh note: {packetData.packetError}
                      </p>
                    )}
                  </div>
                );
              })()}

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
              <label className="flex items-center gap-2.5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F5] dark:bg-white/[0.03] px-4 py-3 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={tagLoopRequired}
                  onChange={(e) => setTagLoopRequired(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#B88728] focus:ring-[#E8C16D]"
                />
                <span className="text-xs sm:text-sm font-semibold text-[#0A0E1A] dark:text-white">
                  TagLoop Required
                </span>
              </label>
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
              {(mockAction === "order:itemCancellation" ||
                mockAction.startsWith("packet:")) && (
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
