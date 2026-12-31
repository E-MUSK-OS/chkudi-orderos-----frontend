"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Loader2,
  Package,
  AlertCircle,
  Layers,
  RefreshCw,
} from "lucide-react";
import Modal from "@/components/ui/Modal";
import Button from "@/components/ui/Button";
import type { Order } from "../types";
import {
  myntraOrderService,
  type MyntraOrderApiRecord,
} from "../services/myntraOrder.service";

interface OrderDetailsModalProps {
  order: Order | null;
  onClose: () => void;
}

const OrderDetailsModal = ({ order, onClose }: OrderDetailsModalProps) => {
  const [liveRecord, setLiveRecord] = useState<MyntraOrderApiRecord | null>(
    null
  );
  const [isLoading, setIsLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const loadOrderFromApi = useCallback(async (orderId: string) => {
    setLiveRecord(null);
    setFetchError(null);
    setIsLoading(true);
    try {
      const res = await myntraOrderService.fetchOrderById(orderId);
      if (!res) {
        setFetchError("No order data returned from Myntra API.");
        return;
      }
      setLiveRecord(res);
    } catch (err: unknown) {
      setFetchError(
        err instanceof Error
          ? err.message
          : "Failed to retrieve order details from Myntra API."
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!order?.orderId) {
      setLiveRecord(null);
      setFetchError(null);
      setIsLoading(false);
      return;
    }

    loadOrderFromApi(order.orderId);
  }, [order?.orderId, loadOrderFromApi]);

  const orderLines = Array.isArray(liveRecord?.orderLineIds)
    ? liveRecord.orderLineIds
    : [];

  const formattedOrderedOn = liveRecord?.orderedOn
    ? (() => {
        const d = new Date(liveRecord.orderedOn);
        return Number.isNaN(d.getTime())
          ? liveRecord.orderedOn
          : d.toLocaleString("en-IN", {
              day: "2-digit",
              month: "short",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
              hour12: true,
            });
      })()
    : "—";

  const resolvedState = (() => {
    if (!liveRecord) return "—";
    const codes = orderLines.map((l) =>
      String(l.status_code || "").trim().toUpperCase()
    );
    const raw = (liveRecord.rawPayload || {}) as Record<string, unknown>;
    const lastEvt = String(raw.lastPacketEvent || "").trim().toLowerCase();

    if (codes.includes("DL") || codes.includes("DELIVERED") || lastEvt === "delivered") {
      return "DELIVERED";
    }
    if (codes.includes("SH") || codes.includes("SHIPPED") || lastEvt === "shipped") {
      return "SHIPPED";
    }
    if (codes.includes("CN") || codes.includes("CA") || codes.includes("CANCELLED") || codes.includes("CANCELED")) {
      return "CANCELLED";
    }
    if (codes.includes("RTS") || codes.includes("READY_TO_SHIP")) {
      return "READY_TO_SHIP";
    }
    if (codes.includes("RTD") || codes.includes("READY_TO_DISPATCH")) {
      return "READY_TO_DISPATCH";
    }
    if (codes.includes("PK") || codes.includes("PACKED")) {
      return "PACKED";
    }
    if (codes.includes("WP") || codes.includes("ACCEPTED")) {
      return liveRecord.status || "OPEN";
    }
    if (codes.includes("AP")) {
      return liveRecord.status || "OPEN";
    }
    return liveRecord.status || "—";
  })();

  const summaryItems = liveRecord
    ? [
        { label: "Order ID", value: liveRecord.sellerOrderId || "—" },
        { label: "State", value: resolvedState },
        { label: "Store / Warehouse", value: liveRecord.warehouse || "—" },
        { label: "SKU", value: liveRecord.sku || "—" },
        { label: "Quantity", value: String(liveRecord.quantity ?? 1) },
        { label: "Items Count", value: String(liveRecord.itemsCount ?? 1) },
        { label: "Ordered On", value: formattedOrderedOn },
        { label: "On Hold", value: liveRecord.onHold ? "Yes" : "No" },
        { label: "Packet ID", value: liveRecord.packetId || "—" },
        { label: "Tracking Number", value: liveRecord.trackingNumber || "—" },
        { label: "Assigned Tag", value: liveRecord.assignedTag || "—" },
        {
          label: "Tag Loop Required",
          value: liveRecord.tagLoopRequired ? "Yes" : "No",
        },
      ]
    : [];

  return (
    <Modal
      open={Boolean(order)}
      onClose={onClose}
      title={order ? `Order Details — ${order.orderId}` : "Order Details"}
      description="Live order data retrieved from Myntra API"
      icon={<Package className="h-5 w-5" />}
      size="xl"
      footer={
        <div className="flex items-center justify-end gap-2">
          {order && (
            <Button
              type="button"
              variant="outline"
              onClick={() => loadOrderFromApi(order.orderId)}
              disabled={isLoading}
            >
              <RefreshCw
                className={`h-4 w-4 mr-1.5 ${isLoading ? "animate-spin" : ""}`}
              />
              Refresh
            </Button>
          )}
          <Button type="button" variant="outline" onClick={onClose}>
            Close
          </Button>
        </div>
      }
    >
      {order && (
        <div className="space-y-5">
          {isLoading && (
            <div className="flex items-center justify-center gap-2.5 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] px-4 py-8 text-sm font-semibold text-[#8A6212] dark:text-[#E8C16D]">
              <Loader2 className="h-5 w-5 animate-spin shrink-0" />
              <span>Fetching order details from Myntra API...</span>
            </div>
          )}

          {fetchError && !isLoading && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 px-4 py-4 text-xs sm:text-sm font-medium text-red-700 dark:text-red-300">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{fetchError}</span>
            </div>
          )}

          {!isLoading && !fetchError && liveRecord && (
            <>
              {/* Core Order Metadata Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {summaryItems.map((item) => (
                  <div
                    key={item.label}
                    className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F5] dark:bg-white/[0.03] px-3 py-2.5"
                  >
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {item.label}
                    </p>
                    <p className="mt-0.5 text-xs sm:text-sm font-semibold text-[#0A0E1A] dark:text-white break-all">
                      {item.value}
                    </p>
                  </div>
                ))}
              </div>

              {/* Order Line Items */}
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  <Layers className="h-4 w-4 text-[#B88728] dark:text-[#E8C16D]" />
                  <span>Order Line Items ({orderLines.length})</span>
                </div>

                {orderLines.length > 0 ? (
                  <div className="overflow-x-auto rounded-xl border border-[#E7E0D2] dark:border-white/[0.08]">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#E7E0D2] dark:border-white/[0.08]">
                        <tr>
                          <th className="px-3 py-2 font-bold text-slate-700 dark:text-slate-300">
                            Order Line ID
                          </th>
                          <th className="px-3 py-2 font-bold text-slate-700 dark:text-slate-300">
                            SKU
                          </th>
                          <th className="px-3 py-2 font-bold text-slate-700 dark:text-slate-300">
                            Status
                          </th>
                          <th className="px-3 py-2 font-bold text-slate-700 dark:text-slate-300">
                            Warehouse
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E7E0D2]/70 dark:divide-white/[0.06]">
                        {orderLines.map((line, idx) => (
                          <tr
                            key={`${line.orderLineId ?? line.id ?? idx}`}
                            className="bg-white dark:bg-[#0F1626]"
                          >
                            <td className="px-3 py-2 font-mono font-semibold text-slate-900 dark:text-white">
                              {String(line.orderLineId ?? line.id ?? "—")}
                            </td>
                            <td className="px-3 py-2 font-medium text-slate-700 dark:text-slate-300">
                              {line.skuCode || line.sku || "—"}
                            </td>
                            <td className="px-3 py-2 font-medium text-slate-700 dark:text-slate-300">
                              {line.status_code || "—"}
                            </td>
                            <td className="px-3 py-2 font-medium text-slate-700 dark:text-slate-300">
                              {line.warehouse || "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="rounded-xl border border-dashed border-[#E7E0D2] dark:border-white/[0.08] px-3 py-3 text-xs text-slate-500 dark:text-slate-400">
                    No line-item breakdown returned by Myntra API.
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </Modal>
  );
};

export default OrderDetailsModal;
