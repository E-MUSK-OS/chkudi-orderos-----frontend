"use client";

import React from "react";
import { Checkbox } from "@/components/ui/checkbox";
import CopyButton from "@/components/ui/CopyButton";
import { Order } from "../types";
import PicklistOrdersModal, {
  type PicklistSelection,
} from "./PicklistOrdersModal";

interface Props {
  orders: Order[];
  status?: Order["status"];
  selectedRows: number[];
  onSelectionChange: (rows: number[]) => void;
  onOrderClick?: (order: Order) => void;
  onDownloadPicklistPdf?: (orders: Order[]) => void;
  onDownloadPicklistCsv?: (orders: Order[]) => void;
  tableScrollRef?: React.RefObject<HTMLDivElement | null>;
  pagination?: React.ReactNode;
}

const OrderTable = ({
  orders,
  status,
  selectedRows,
  onSelectionChange,
  onOrderClick,
  onDownloadPicklistPdf,
  onDownloadPicklistCsv,
  tableScrollRef,
  pagination,
}: Props) => {
  const isPicking = status === "PICKING";
  const isDispatch = status === "DISPATCH";
  const isTransit = status === "TRANSIT";
  const isPacketView = isDispatch || isTransit;
  const showDispatchCols = false;
  const [selectedPicklist, setSelectedPicklist] =
    React.useState<PicklistSelection | null>(null);

  const pickingGroups = React.useMemo(() => {
    if (!isPicking) return [];
    const map = new Map<string, Order[]>();
    for (const o of orders) {
      const key = o.picklistId || o.packetId || o.orderId;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(o);
    }
    return Array.from(map.entries()).map(([picklistId, group]) => {
      const totalQty = group.reduce(
        (sum, item) => sum + (Number(item.quantity) || 1),
        0
      );
      const hasSingle = group.some((item) => (Number(item.quantity) || 1) <= 1);
      const hasMulti = group.some((item) => (Number(item.quantity) || 1) > 1);
      const typeLabel =
        hasSingle && hasMulti
          ? "Single+Multi"
          : group.length > 1
            ? "Single+Multi"
            : hasMulti
              ? "Multi"
              : "Single";

      return {
        picklistId,
        orders: group,
        rowIds: group.map((item) => item.id),
        createdOn: group[0]?.orderedOn || "—",
        typeLabel,
        quantitiesToBePacked: totalQty,
        quantity: totalQty,
      };
    });
  }, [isPicking, orders]);

  const toggleGroup = (rowIds: number[]) => {
    const allGroupSelected = rowIds.every((id) => selectedRows.includes(id));
    if (allGroupSelected) {
      const removeSet = new Set(rowIds);
      onSelectionChange(selectedRows.filter((id) => !removeSet.has(id)));
    } else {
      onSelectionChange(Array.from(new Set([...selectedRows, ...rowIds])));
    }
  };
  const allSelected =
    orders.length > 0 && orders.every((order) => selectedRows.includes(order.id));

  const toggleAll = () => {
    if (allSelected) {
      const currentPageIds = new Set(orders.map((o) => o.id));
      onSelectionChange(selectedRows.filter((id) => !currentPageIds.has(id)));
    } else {
      const combined = Array.from(
        new Set([...selectedRows, ...orders.map((order) => order.id)])
      );
      onSelectionChange(combined);
    }
  };

  const toggleRow = (id: number) => {
    if (selectedRows.includes(id)) {
      onSelectionChange(selectedRows.filter((item) => item !== id));
    } else {
      onSelectionChange([...selectedRows, id]);
    }
  };

  return (
    <div className="w-full flex-1 min-h-[380px] lg:min-h-0 overflow-hidden rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm flex flex-col">
      <div
        ref={tableScrollRef}
        className="w-full flex-1 min-h-[320px] lg:min-h-0 overflow-y-auto overflow-x-auto custom-scrollbar"
        style={{ WebkitOverflowScrolling: "touch" }}
      >
        <table className="w-full min-w-[800px] border-collapse text-left font-sans">
          <thead className="lg:sticky lg:top-0 z-10 bg-[#FEFAEE] dark:bg-[#080B11] text-xs sm:text-sm font-bold tracking-wider text-[#6A4D1D] dark:text-[#E8C16D] border-b border-[#F5E6BE] dark:border-white/[0.08] select-none shadow-xs">
            {isPicking ? (
              <tr>
                <th className="w-12 min-w-[44px] px-2.5 sm:px-4 py-2.5 sm:py-3 text-left whitespace-nowrap">
                  <div className="flex items-center justify-start">
                    <Checkbox
                      checked={allSelected}
                      onCheckedChange={toggleAll}
                    />
                  </div>
                </th>
                <th className="px-2.5 sm:px-4 py-2.5 sm:py-3 text-left font-bold whitespace-nowrap">
                  Picklist ID
                </th>
                <th className="px-2.5 sm:px-4 py-2.5 sm:py-3 text-left font-bold whitespace-nowrap">
                  Status
                </th>
                <th className="px-2.5 sm:px-4 py-2.5 sm:py-3 text-left font-bold whitespace-nowrap">
                  Created On
                </th>
                <th className="px-2.5 sm:px-4 py-2.5 sm:py-3 text-left font-bold whitespace-nowrap">
                  Type
                </th>
                <th className="px-2.5 sm:px-4 py-2.5 sm:py-3 text-right font-bold whitespace-nowrap">
                  Quantities To Be Packed
                </th>
                <th className="px-2.5 sm:px-4 py-2.5 sm:py-3 text-right font-bold whitespace-nowrap">
                  Quantity
                </th>
                <th className="px-2.5 sm:px-4 py-2.5 sm:py-3 text-left font-bold whitespace-nowrap">
                  Download Picklist
                </th>
              </tr>
            ) : isPacketView ? (
              <tr>
                <th className="w-12 min-w-[44px] px-2.5 sm:px-4 py-2.5 sm:py-3 text-left whitespace-nowrap">
                  <div className="flex items-center justify-start">
                    <Checkbox
                      checked={allSelected}
                      onCheckedChange={toggleAll}
                    />
                  </div>
                </th>
                <th className="px-2.5 sm:px-4 py-2.5 sm:py-3 text-left font-bold whitespace-nowrap">
                  Packet Id
                </th>
                <th className="px-2.5 sm:px-4 py-2.5 sm:py-3 text-left font-bold whitespace-nowrap">
                  Packed On
                </th>
                <th className="px-2.5 sm:px-4 py-2.5 sm:py-3 text-left font-bold whitespace-nowrap">
                  Type (Quantity)
                </th>
                <th className="px-2.5 sm:px-4 py-2.5 sm:py-3 text-left font-bold whitespace-nowrap">
                  Status
                </th>
                <th className="px-2.5 sm:px-4 py-2.5 sm:py-3 text-left font-bold whitespace-nowrap">
                  Tracking ID
                </th>
              </tr>
            ) : (
 <tr>
 <th className="w-12 min-w-[44px] px-2.5 sm:px-4 py-2.5 sm:py-3 text-left whitespace-nowrap">
 <div className="flex items-center justify-start">
 <Checkbox
 checked={allSelected}
 onCheckedChange={toggleAll}
 />
 </div>
 </th>

 <th className="px-2.5 sm:px-4 py-2.5 sm:py-3 text-left font-bold whitespace-nowrap">
 Order ID
 </th>

 <th className="px-2.5 sm:px-4 py-2.5 sm:py-3 text-left font-bold whitespace-nowrap">
 Ordered On
 </th>

 <th className="px-2.5 sm:px-4 py-2.5 sm:py-3 text-left font-bold whitespace-nowrap">
 On Hold Items
 </th>

 <th className="px-2.5 sm:px-4 py-2.5 sm:py-3 text-left font-bold whitespace-nowrap">
 Quantity
 </th>

 <th className="px-2.5 sm:px-4 py-2.5 sm:py-3 text-left font-bold whitespace-nowrap">
 Process Start Time
 </th>

 <th className="px-2.5 sm:px-4 py-2.5 sm:py-3 text-left font-bold whitespace-nowrap">
 Store
 </th>

 {showDispatchCols && (
   <>
     <th className="px-2.5 sm:px-4 py-2.5 sm:py-3 text-left font-bold whitespace-nowrap">
       Packet ID
     </th>
     <th className="px-2.5 sm:px-4 py-2.5 sm:py-3 text-left font-bold whitespace-nowrap">
       Tracking No.
     </th>
     <th className="px-2.5 sm:px-4 py-2.5 sm:py-3 text-left font-bold whitespace-nowrap">
       TagLoop
     </th>
   </>
 )}
 </tr>
            )}
 </thead>

          <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06] bg-white dark:bg-[#0F1626] text-xs sm:text-sm font-sans">
            {isPicking ? (
              pickingGroups.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-500 dark:text-slate-400 font-medium">
                    No picking orders match your current search or filter.
                  </td>
                </tr>
              ) : (
                pickingGroups.map((group) => {
                  const isSelected = group.rowIds.every((id) =>
                    selectedRows.includes(id)
                  );
                  return (
                    <tr
                      key={group.picklistId}
                      className={`transition ${
                        isSelected
                          ? "bg-[#FFF9EC]/70 dark:bg-[#1A160E]/70 hover:bg-[#FFF9EC]/90 dark:hover:bg-[#1A160E]/90"
                          : "hover:bg-[#FAF8F5] dark:hover:bg-white/[0.06]"
                      }`}
                    >
                      <td className="w-12 min-w-[44px] px-2.5 sm:px-4 py-2.5 sm:py-3.5 text-left whitespace-nowrap">
                        <div className="flex items-center justify-start">
                          <Checkbox
                            checked={isSelected}
                            onCheckedChange={() => toggleGroup(group.rowIds)}
                          />
                        </div>
                      </td>

                      <td className="px-2.5 sm:px-4 py-2.5 sm:py-3.5 text-left font-semibold whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedPicklist({
                                picklistId: group.picklistId,
                                orders: group.orders,
                              })
                            }
                            className="text-left font-bold text-[#B88728] dark:text-[#E8C16D] hover:underline cursor-pointer"
                            title={`View orders in ${group.picklistId} (${group.orders.length} order(s))`}
                          >
                            {group.picklistId}
                          </button>
                          {group.picklistId && group.picklistId !== "—" && (
                            <CopyButton text={group.picklistId} />
                          )}
                        </div>
                      </td>

                      <td className="px-2.5 sm:px-4 py-2.5 sm:py-3.5 text-left font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        <span>Pick Initiated</span>
                      </td>

                      <td className="px-2.5 sm:px-4 py-2.5 sm:py-3.5 text-left font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        <span>{group.createdOn}</span>
                      </td>

                      <td className="px-2.5 sm:px-4 py-2.5 sm:py-3.5 text-left font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        <span>{group.typeLabel}</span>
                      </td>

                      <td className="px-2.5 sm:px-4 py-2.5 sm:py-3.5 text-right font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        <span>{group.quantitiesToBePacked}</span>
                      </td>

                      <td className="px-2.5 sm:px-4 py-2.5 sm:py-3.5 text-right font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        <span>{group.quantity}</span>
                      </td>

                      <td className="px-2.5 sm:px-4 py-2.5 sm:py-3.5 text-left font-semibold whitespace-nowrap">
                        <div className="inline-flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => onDownloadPicklistPdf?.(group.orders)}
                            className="text-xs font-bold text-[#B88728] dark:text-[#E8C16D] hover:underline cursor-pointer"
                          >
                            PDF
                          </button>
                          <button
                            type="button"
                            onClick={() => onDownloadPicklistCsv?.(group.orders)}
                            className="text-xs font-bold text-[#B88728] dark:text-[#E8C16D] hover:underline cursor-pointer"
                          >
                            CSV
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )
            ) : isPacketView ? (
              orders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500 dark:text-slate-400 font-medium">
                    {isDispatch
                      ? "No ready-to-ship packets match your current search or filter."
                      : "No transit packets match your current search or filter."}
                  </td>
                </tr>
              ) : (
                orders.map((order) => {
                  const isSelected = selectedRows.includes(order.id);
                  const qty = Number(order.quantity) || 1;
                  const typeQtyLabel = `${qty > 1 ? "MULTI" : "SINGLE"} (${qty})`;
                  const lineCodes = (order.orderLineIds || [])
                    .map((l) => String(l.status_code || "").toUpperCase())
                    .filter(Boolean);
                  const packetStatus = lineCodes.includes("DL")
                    ? "DELIVERED"
                    : lineCodes.includes("SH")
                      ? "SHIPPED"
                      : "PICKED";
                  return (
                    <tr
                      key={order.id}
                      className={`transition ${
                        isSelected
                          ? "bg-[#FFF9EC] dark:bg-white/[0.08]"
                          : "hover:bg-[#FAF8F5] dark:hover:bg-white/[0.06]"
                      }`}
                    >
                      <td className="px-2.5 sm:px-4 py-2.5 sm:py-3.5 text-left whitespace-nowrap">
                        <div className="flex items-center justify-start">
                          <Checkbox
                            checked={isSelected}
                            onCheckedChange={() => toggleRow(order.id)}
                          />
                        </div>
                      </td>
                      <td className="px-2.5 sm:px-4 py-2.5 sm:py-3.5 text-left font-semibold whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {onOrderClick ? (
                            <button
                              type="button"
                              onClick={() => onOrderClick(order)}
                              className="text-left font-bold text-[#B88728] dark:text-[#E8C16D] hover:underline cursor-pointer"
                              title={`View details for ${order.packetId || order.orderId}`}
                            >
                              {order.packetId || "—"}
                            </button>
                          ) : (
                            <span className="text-slate-900 dark:text-white">
                              {order.packetId || "—"}
                            </span>
                          )}
                          {order.packetId && order.packetId !== "—" && (
                            <CopyButton text={order.packetId} />
                          )}
                        </div>
                      </td>

                      <td className="px-2.5 sm:px-4 py-2.5 sm:py-3.5 text-left font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        <span>{order.orderedOn}</span>
                      </td>

                      <td className="px-2.5 sm:px-4 py-2.5 sm:py-3.5 text-left font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        <span>{typeQtyLabel}</span>
                      </td>

                      <td className="px-2.5 sm:px-4 py-2.5 sm:py-3.5 text-left font-semibold whitespace-nowrap">
                        <span className="inline-flex items-center rounded-md border border-emerald-200 dark:border-emerald-900/40 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                          {packetStatus}
                        </span>
                      </td>

                      <td className="px-2.5 sm:px-4 py-2.5 sm:py-3.5 text-left font-mono text-xs font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <span>{order.trackingNumber || "—"}</span>
                          {order.trackingNumber && order.trackingNumber !== "—" && (
                            <CopyButton text={order.trackingNumber} />
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )
            ) : orders.length === 0 ? (
              <tr>
                <td colSpan={showDispatchCols ? 10 : 7} className="py-12 text-center text-slate-500 dark:text-slate-400 font-medium">
                  No orders match your current search or filter.
                </td>
              </tr>
            ) : (
              orders.map((order) => {
                const isSelected = selectedRows.includes(order.id);
                return (
                  <tr
                    key={order.id}
                    className={`transition ${
                      isSelected
                        ? "bg-[#FFF9EC]/70 dark:bg-[#1A160E]/70 hover:bg-[#FFF9EC]/90 dark:hover:bg-[#1A160E]/90"
                        : "hover:bg-[#FAF8F5] dark:hover:bg-white/[0.06]"
                    }`}
                  >
                    {/* Checkbox */}
                    <td className="w-12 min-w-[44px] px-2.5 sm:px-4 py-2.5 sm:py-3.5 text-left whitespace-nowrap">
                      <div className="flex items-center justify-start">
                        <Checkbox
                          checked={isSelected}
                          onCheckedChange={() => toggleRow(order.id)}
                        />
                      </div>
                    </td>

                    {/* Order ID */}
                    <td className="px-2.5 sm:px-4 py-2.5 sm:py-3.5 text-left font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {onOrderClick ? (
                          <button
                            type="button"
                            onClick={() => onOrderClick(order)}
                            className="text-left font-bold text-[#B88728] dark:text-[#E8C16D] hover:underline cursor-pointer"
                            title={`View details for ${order.orderId}`}
                          >
                            {order.orderId}
                          </button>
                        ) : (
                          <span>{order.orderId}</span>
                        )}
                        {order.orderId && order.orderId !== "—" && (
                          <CopyButton text={order.orderId} />
                        )}
                      </div>
                    </td>

                    {/* Ordered On */}
                    <td className="px-2.5 sm:px-4 py-2.5 sm:py-3.5 text-left font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      <span>{order.orderedOn}</span>
                    </td>

                    {/* On Hold Items */}
                    <td className="px-2.5 sm:px-4 py-2.5 sm:py-3.5 text-left font-medium whitespace-nowrap">
                      {order.onHold ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] sm:text-[11px] font-bold bg-red-100 dark:bg-red-950/40 text-red-700 dark:text-red-400">
                          Yes
                        </span>
                      ) : (
                        <span className="text-slate-400 dark:text-slate-500 font-medium">
                          --
                        </span>
                      )}
                    </td>

                    {/* Quantity */}
                    <td className="px-2.5 sm:px-4 py-2.5 sm:py-3.5 text-left font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                      <span>{order.quantity}</span>
                    </td>

                    {/* Process Start Time */}
                    <td className="px-2.5 sm:px-4 py-2.5 sm:py-3.5 text-left font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      <span>{order.processStartTime}</span>
                    </td>

                    {/* Store */}
                    <td className="px-2.5 sm:px-4 py-2.5 sm:py-3.5 text-left font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                      <span className="inline-flex items-center rounded-md bg-[#FFF9EC] dark:bg-[#1A160E] border border-[#E8C16D]/40 px-2 py-0.5 text-[11px] sm:text-xs font-semibold text-[#0A0E1A] dark:text-[#E8C16D]">
                        {order.store}
                      </span>
                    </td>

                    {showDispatchCols && (
                      <>
                        <td className="px-2.5 sm:px-4 py-2.5 sm:py-3.5 text-left font-mono text-xs font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <span>{order.packetId || "—"}</span>
                            {order.packetId && order.packetId !== "—" && (
                              <CopyButton text={order.packetId} />
                            )}
                          </div>
                        </td>
                        <td className="px-2.5 sm:px-4 py-2.5 sm:py-3.5 text-left font-mono text-xs font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <span>{order.trackingNumber || "—"}</span>
                            {order.trackingNumber && order.trackingNumber !== "—" && (
                              <CopyButton text={order.trackingNumber} />
                            )}
                          </div>
                        </td>
                        <td className="px-2.5 sm:px-4 py-2.5 sm:py-3.5 text-left whitespace-nowrap">
                          {order.assignedTag ? (
                            <span className="inline-flex items-center rounded-full border border-[#E8C16D]/50 bg-[#FFF9EC] dark:bg-[#1A160E] px-2.5 py-0.5 text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                              {order.assignedTag}
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                      </>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {pagination && (
        <div className="shrink-0 border-t border-[#F1E8D0] dark:border-white/[0.08]">
          {pagination}
        </div>
      )}

      <PicklistOrdersModal
        picklist={selectedPicklist}
        onClose={() => setSelectedPicklist(null)}
      />
    </div>
  );
};

export default OrderTable;
