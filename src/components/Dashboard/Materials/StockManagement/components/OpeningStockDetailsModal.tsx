"use client";

import React, { useMemo, useState } from "react";
import { Plus, Printer, Save, Trash2, X } from "lucide-react";
import Modal from "@/components/ui/Modal";
import {
  MaterialOpeningStockItem,
  OpeningStockDetailEntry,
} from "../types/openingStock.types";

interface OpeningStockDetailsModalProps {
  isOpen: boolean;
  item: MaterialOpeningStockItem;
  onClose: () => void;
  onPrint?: () => void;
  onSave: (data: {
    details: OpeningStockDetailEntry[];
    totalQty: number;
    rate: number;
  }) => void;
}

export default function OpeningStockDetailsModal({
  isOpen,
  item,
  onClose,
  onPrint,
  onSave,
}: OpeningStockDetailsModalProps) {
  const unitLower = String(item.unit || "").trim().toLowerCase();
  const isPcsMode = unitLower === "pc" || unitLower === "pcs";

  const [rows, setRows] = useState<OpeningStockDetailEntry[]>(() =>
    Array.isArray(item.details) && item.details.length > 0
      ? item.details.map((d) => ({ ...d }))
      : [
          {
            id: `det-${Date.now()}`,
            packets: 1,
            qty: isPcsMode ? Number(item.openingStock) || 0 : Number(item.openingStock) || 0,
            rate: Number(item.rate) || 0,
            totalQty: Number(item.openingStock) || 0,
            realQty: Number(item.openingStock) || 0,
            refName: isPcsMode ? "" : "OS",
            takaNo: "",
            width: 0,
            gsm: 0,
          },
        ]
  );

  const handleAddRow = () => {
    setRows((prev) => [
      ...prev,
      {
        id: `det-${Date.now()}-${prev.length}`,
        packets: 1,
        qty: 0,
        rate: Number(item.rate) || 0,
        totalQty: 0,
        realQty: 0,
        refName: isPcsMode ? "" : "OS",
        takaNo: "",
        width: 0,
        gsm: 0,
      },
    ]);
  };

  const updateRow = (idx: number, patch: Partial<OpeningStockDetailEntry>) => {
    setRows((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const next = { ...row, ...patch };
        if (isPcsMode) {
          const calcTotal =
            Math.round(
              (Number(next.packets) || 0) * (Number(next.qty) || 0) * 100
            ) / 100;
          next.totalQty = calcTotal;
          if (patch.realQty === undefined) {
            next.realQty = calcTotal;
          }
        } else {
          const q = Number(next.qty) || 0;
          next.totalQty = q;
          next.realQty = q;
        }
        return next;
      })
    );
  };

  const totals = useMemo(() => {
    return rows.reduce(
      (acc, r) => {
        acc.packets += Number(r.packets) || 0;
        acc.totalQty += isPcsMode ? Number(r.totalQty) || 0 : Number(r.qty) || 0;
        acc.realQty += Number(r.realQty) || 0;
        return acc;
      },
      { packets: 0, totalQty: 0, realQty: 0 }
    );
  }, [rows, isPcsMode]);

  const handleSave = () => {
    const firstRate = rows.find((r) => Number(r.rate) > 0)?.rate ?? item.rate;
    onSave({
      details: rows,
      totalQty: Math.round(totals.totalQty * 100) / 100,
      rate: Number(firstRate) || 0,
    });
  };

  const thCls =
    "py-2.5 sm:py-3 px-2.5 text-xs sm:text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] border-r border-[#F5E6BE] dark:border-white/[0.08] last:border-r-0 whitespace-nowrap";
  const tdCls =
    "py-2 px-2 border-r border-[#F0EAE0] dark:border-white/[0.06] last:border-r-0 align-middle";

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title={`${isPcsMode ? "Pcs" : "Taka"} Details — ${item.sku}`}
      description={
        isPcsMode
          ? "Manage packet entries for this item. Press Enter in Qty field to add new row."
          : "Add taka entries. Press Enter in Qty field to add next taka."
      }
      size="4xl"
    >
      <div className="space-y-4">
        <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] overflow-x-auto custom-scrollbar">
          {isPcsMode ? (
            <table className="w-full text-left border-collapse text-xs font-sans">
              <thead>
 <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-xs sm:text-sm font-bold tracking-wider text-[#6A4D1D] dark:text-[#E8C16D]">
 <th className={`${thCls} w-12 text-left`}>No.</th>
 <th className={`${thCls} text-left min-w-[110px]`}>No. of Pcs</th>
 <th className={`${thCls} text-left min-w-[95px]`}>Qty.</th>
 <th className={`${thCls} text-left min-w-[95px]`}>Rate.</th>
 <th className={`${thCls} text-left min-w-[105px]`}>Total Qty.</th>
 <th className={`${thCls} text-left min-w-[105px]`}>Real Qty.</th>
 <th className={`${thCls} min-w-[120px]`}>Ref Name.</th>
 <th className={`${thCls} w-12 text-left`} />
 </tr>
 </thead>
              <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06] bg-white dark:bg-[#0F1626] text-xs sm:text-sm">
                {rows.map((row, idx) => (
                  <tr key={row.id || idx}>
                    <td className={`${tdCls} text-left font-mono text-slate-500`}>
                      {idx + 1}
                    </td>
                    <td className={tdCls}>
                      <input aria-label="Enter number"
                        type="number"
                        min={0}
                        step="any"
                        value={row.packets || 0}
                        onChange={(e) =>
                          updateRow(idx, {
                            packets: parseFloat(e.target.value) || 0,
                          })
                        }
                        className="w-full h-10 sm:h-11 px-2.5 text-left font-mono font-bold rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white focus:outline-none focus:border-[#E8C16D]"
                      />
                    </td>
                    <td className={tdCls}>
                      <input aria-label="Qty"
                        type="number"
                        min={0}
                        step="any"
                        value={row.qty || ""}
                        placeholder="Qty"
                        onChange={(e) =>
                          updateRow(idx, {
                            qty: parseFloat(e.target.value) || 0,
                          })
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddRow();
                          }
                        }}
                        className="w-full h-10 sm:h-11 px-2.5 text-left font-mono font-bold rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#E8C16D]"
                      />
                    </td>
                    <td className={tdCls}>
                      <input aria-label="Enter number"
                        type="number"
                        min={0}
                        step="any"
                        value={row.rate || 0}
                        onChange={(e) =>
                          updateRow(idx, {
                            rate: parseFloat(e.target.value) || 0,
                          })
                        }
                        className="w-full h-10 sm:h-11 px-2.5 text-left font-mono font-bold rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white focus:outline-none focus:border-[#E8C16D]"
                      />
                    </td>
                    <td className={`${tdCls} text-left font-mono font-bold text-[#0A0E1A] dark:text-white`}>
                      {(Number(row.totalQty) || 0).toFixed(2)}
                    </td>
                    <td className={tdCls}>
                      <input aria-label="Enter number"
                        type="number"
                        min={0}
                        step="any"
                        value={row.realQty || 0}
                        onChange={(e) =>
                          updateRow(idx, {
                            realQty: parseFloat(e.target.value) || 0,
                          })
                        }
                        className="w-full h-10 sm:h-11 px-2.5 text-left font-mono font-bold rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white focus:outline-none focus:border-[#E8C16D]"
                      />
                    </td>
                    <td className={tdCls}>
                      <input aria-label="Ref Name"
                        type="text"
                        value={row.refName || ""}
                        onChange={(e) =>
                          updateRow(idx, { refName: e.target.value })
                        }
                        placeholder="Ref Name"
                        className="w-full h-10 sm:h-11 px-2.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white focus:outline-none focus:border-[#E8C16D]"
                      />
                    </td>
                    <td className={`${tdCls} text-left`}>
                      <button
                        type="button"
                        onClick={() =>
                          setRows((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
                        title="Remove row"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
                <tr className="bg-[#FEFAEE]/80 dark:bg-[#080B11] border-t border-[#F5E6BE] dark:border-white/[0.08] font-bold">
                  <td className={`${tdCls} text-left text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap`}>
                    Total. {rows.length}
                  </td>
                  <td className={`${tdCls} text-left font-mono whitespace-nowrap`}>
                    Total: {totals.packets} Pcs
                  </td>
                  <td className={tdCls} />
                  <td className={tdCls} />
                  <td className={`${tdCls} text-left font-mono whitespace-nowrap`}>
                    Total: {totals.totalQty} Pcs
                  </td>
                  <td className={`${tdCls} text-left font-mono whitespace-nowrap`}>
                    Total: {totals.realQty} Pcs
                  </td>
                  <td colSpan={2} className={tdCls} />
                </tr>
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left border-collapse text-xs font-sans">
              <thead>
 <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-xs sm:text-sm font-bold tracking-wider text-[#6A4D1D] dark:text-[#E8C16D]">
 <th className={`${thCls} w-12 text-left`}>No.</th>
 <th className={`${thCls} min-w-[110px]`}>Taka No.</th>
 <th className={`${thCls} text-left min-w-[110px]`}>Qty.</th>
 <th className={`${thCls} text-left min-w-[100px]`}>Width.</th>
 <th className={`${thCls} text-left min-w-[100px]`}>GSM.</th>
 <th className={`${thCls} min-w-[120px]`}>Ref Name.</th>
 <th className={`${thCls} w-12 text-left`} />
 </tr>
 </thead>
              <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06] bg-white dark:bg-[#0F1626] text-xs sm:text-sm">
                {rows.map((row, idx) => (
                  <tr key={row.id || idx}>
                    <td className={`${tdCls} text-left font-mono text-slate-500`}>
                      {idx + 1}
                    </td>
                    <td className={tdCls}>
                      <input aria-label="Taka No"
                        type="text"
                        value={row.takaNo || ""}
                        onChange={(e) =>
                          updateRow(idx, { takaNo: e.target.value })
                        }
                        placeholder="Taka No"
                        className="w-full h-10 sm:h-11 px-2.5 font-mono font-bold rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white focus:outline-none focus:border-[#E8C16D]"
                      />
                    </td>
                    <td className={tdCls}>
                      <input aria-label="Qty"
                        type="number"
                        min={0}
                        step="any"
                        value={row.qty || ""}
                        placeholder="Qty"
                        onChange={(e) =>
                          updateRow(idx, {
                            qty: parseFloat(e.target.value) || 0,
                          })
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddRow();
                          }
                        }}
                        className="w-full h-10 sm:h-11 px-2.5 text-left font-mono font-bold rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#E8C16D]"
                      />
                    </td>
                    <td className={tdCls}>
                      <input aria-label="Enter number"
                        type="number"
                        min={0}
                        step="any"
                        value={row.width || 0}
                        onChange={(e) =>
                          updateRow(idx, {
                            width: parseFloat(e.target.value) || 0,
                          })
                        }
                        className="w-full h-10 sm:h-11 px-2.5 text-left font-mono font-bold rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white focus:outline-none focus:border-[#E8C16D]"
                      />
                    </td>
                    <td className={tdCls}>
                      <input aria-label="Enter number"
                        type="number"
                        min={0}
                        step="any"
                        value={row.gsm || 0}
                        onChange={(e) =>
                          updateRow(idx, {
                            gsm: parseFloat(e.target.value) || 0,
                          })
                        }
                        className="w-full h-10 sm:h-11 px-2.5 text-left font-mono font-bold rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white focus:outline-none focus:border-[#E8C16D]"
                      />
                    </td>
                    <td className={tdCls}>
                      <input aria-label="OS"
                        type="text"
                        value={row.refName ?? "OS"}
                        onChange={(e) =>
                          updateRow(idx, { refName: e.target.value })
                        }
                        placeholder="OS"
                        className="w-full h-10 sm:h-11 px-2.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white focus:outline-none focus:border-[#E8C16D]"
                      />
                    </td>
                    <td className={`${tdCls} text-left`}>
                      <button
                        type="button"
                        onClick={() =>
                          setRows((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
                        title="Remove taka"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
                <tr className="bg-[#FEFAEE]/80 dark:bg-[#080B11] border-t border-[#F5E6BE] dark:border-white/[0.08] font-bold">
                  <td colSpan={2} className={`${tdCls} text-left text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap`}>
                    Taka Count: {rows.length}
                  </td>
                  <td colSpan={5} className={`${tdCls} text-left font-mono whitespace-nowrap`}>
                    Total Qty: {totals.totalQty.toFixed(2)}
                  </td>
                </tr>
              </tbody>
            </table>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-[#E7E0D2] dark:border-white/[0.08]">
          <button
            type="button"
            onClick={handleAddRow}
            className="inline-flex h-10 sm:h-11 items-center gap-1.5 px-4 rounded-2xl border border-[#E8C16D]/60 bg-[#FFF9EC] dark:bg-[#1A160E] text-[#6A4D1D] dark:text-[#E8C16D] hover:bg-[#FDF2D1] dark:hover:bg-[#262014] text-xs font-bold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {isPcsMode ? "Add Row" : "Add Taka"}
          </button>

          <div className="flex items-center gap-2">
            {onPrint && (
              <button
                type="button"
                onClick={onPrint}
                className="inline-flex h-10 sm:h-11 items-center gap-1.5 px-4 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-slate-200 hover:bg-[#FFF9EC] dark:hover:bg-white/[0.04] cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                Print
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-10 sm:h-11 items-center gap-1.5 px-4 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#080B11] text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Close
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex h-10 sm:h-11 items-center gap-1.5 px-5 rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] text-xs font-bold text-[#0A0E1A] shadow-sm cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              Save
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
