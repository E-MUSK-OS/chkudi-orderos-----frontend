"use client";

import React from "react";
import { Layers } from "lucide-react";
import Modal from "@/components/ui/Modal";
import Button from "@/components/ui/Button";
import CopyButton from "@/components/ui/CopyButton";
import type { Order } from "../types";

export interface PicklistSelection {
  picklistId: string;
  orders: Order[];
}

interface PicklistOrdersModalProps {
  picklist: PicklistSelection | null;
  onClose: () => void;
}

const PicklistOrdersModal = ({ picklist, onClose }: PicklistOrdersModalProps) => {
  const orders = picklist?.orders ?? [];
  const totalQty = orders.reduce(
    (sum, order) => sum + (Number(order.quantity) || 1),
    0
  );

  return (
    <Modal
      open={Boolean(picklist)}
      onClose={onClose}
      title={picklist ? `Picklist — ${picklist.picklistId}` : "Picklist"}
      description={
        picklist
          ? `${orders.length} order(s) • Total Qty: ${totalQty}`
          : undefined
      }
      icon={<Layers className="h-5 w-5" />}
      size="lg"
      footer={
        <div className="flex items-center justify-end">
          <Button type="button" variant="outline" onClick={onClose}>
            Close
          </Button>
        </div>
      }
    >
      {picklist && (
        <div className="overflow-x-auto rounded-xl border border-[#E7E0D2] dark:border-white/[0.08]">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#E7E0D2] dark:border-white/[0.08]">
              <tr>
                <th className="px-3.5 py-2.5 font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                  Order ID
                </th>
                <th className="px-3.5 py-2.5 font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                  SKU
                </th>
                <th className="px-3.5 py-2.5 text-right font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                  Qty
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E0D2]/70 dark:divide-white/[0.06]">
              {orders.length === 0 ? (
                <tr>
                  <td
                    colSpan={3}
                    className="px-3.5 py-6 text-center text-xs text-slate-500 dark:text-slate-400"
                  >
                    No orders found in this picklist.
                  </td>
                </tr>
              ) : (
                orders.map((order) => (
                  <tr
                    key={`${order.id}-${order.orderId}`}
                    className="bg-white dark:bg-[#0F1626] hover:bg-[#FAF8F5] dark:hover:bg-white/[0.04]"
                  >
                    <td className="px-3.5 py-2.5 font-mono font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <span>{order.orderId || "—"}</span>
                        {order.orderId && order.orderId !== "—" && (
                          <CopyButton text={order.orderId} />
                        )}
                      </div>
                    </td>
                    <td className="px-3.5 py-2.5 font-mono font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <span>{order.sku || "—"}</span>
                        {order.sku && order.sku !== "—" && (
                          <CopyButton text={order.sku} />
                        )}
                      </div>
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-bold text-slate-900 dark:text-white whitespace-nowrap">
                      {Number(order.quantity) || 1}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </Modal>
  );
};

export default PicklistOrdersModal;
