"use client";

import React, { useMemo, useState } from "react";
import { ClipboardList, Plus, Save, Trash2, X } from "lucide-react";
import Modal from "@/components/ui/Modal";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import { MrnBasketEntry, MrnTakaEntry } from "../types/mrn.types";

interface MrnTakaBasketModalProps {
  isOpen: boolean;
  materialName: string;
  basketOptions: string[];
  initialTakas: MrnTakaEntry[];
  initialBaskets: MrnBasketEntry[];
  initialBasketEnabled: boolean;
  onClose: () => void;
  onSave: (data: {
    takaDetails: MrnTakaEntry[];
    basketDetails: MrnBasketEntry[];
    basketEnabled: boolean;
    totalQty: number;
    avgWidth: number;
    avgGsm: number;
  }) => void;
}

export default function MrnTakaBasketModal({
  isOpen,
  materialName,
  basketOptions,
  initialTakas,
  initialBaskets,
  initialBasketEnabled,
  onClose,
  onSave,
}: MrnTakaBasketModalProps) {
  const [takas, setTakas] = useState<MrnTakaEntry[]>(() =>
    initialTakas.length > 0 ? initialTakas.map((t) => ({ ...t })) : []
  );
  const [baskets, setBaskets] = useState<MrnBasketEntry[]>(() =>
    initialBaskets.length > 0 ? initialBaskets.map((b) => ({ ...b })) : []
  );
  const [basketEnabled, setBasketEnabled] = useState<boolean>(initialBasketEnabled);

  const takaSum = useMemo(
    () => takas.reduce((s, t) => s + (Number(t.qty) || 0), 0),
    [takas]
  );

  const basketSum = useMemo(
    () => (basketEnabled ? baskets.reduce((s, b) => s + (Number(b.qty) || 0), 0) : 0),
    [baskets, basketEnabled]
  );

  const basketDropdownOptions = useMemo(
    () =>
      basketOptions.map((b) => ({
        value: b,
        label: b,
      })),
    [basketOptions]
  );

  const handleAddTaka = () => {
    setTakas((prev) => [
      ...prev,
      {
        takaId: `taka-${Date.now()}-${prev.length}`,
        takaNo: "",
        qty: 0,
        width: "",
        gsm: "",
      },
    ]);
  };

  const handleUpdateTaka = (idx: number, patch: Partial<MrnTakaEntry>) => {
    setTakas((prev) => prev.map((row, i) => (i === idx ? { ...row, ...patch } : row)));
  };

  const handleRemoveTaka = (idx: number) => {
    setTakas((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleAddBasket = () => {
    if (!basketEnabled) return;
    setBaskets((prev) => [
      ...prev,
      {
        basketId: `basket-${Date.now()}-${prev.length}`,
        basket: basketOptions[0] || "",
        rackAddress: "",
        qty: 0,
      },
    ]);
  };

  const handleUpdateBasket = (idx: number, patch: Partial<MrnBasketEntry>) => {
    setBaskets((prev) => prev.map((row, i) => (i === idx ? { ...row, ...patch } : row)));
  };

  const handleRemoveBasket = (idx: number) => {
    setBaskets((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = () => {
    const firstWithWidth = takas.find((t) => Number(t.width) > 0);
    const firstWithGsm = takas.find((t) => Number(t.gsm) > 0);
    onSave({
      takaDetails: takas,
      basketDetails: basketEnabled ? baskets : [],
      basketEnabled,
      totalQty: Math.round((takaSum + basketSum) * 100) / 100,
      avgWidth: firstWithWidth ? Number(firstWithWidth.width) || 0 : 0,
      avgGsm: firstWithGsm ? Number(firstWithGsm.gsm) || 0 : 0,
    });
  };

  const thCls =
    "py-2 px-2 text-xs font-bold text-[#6A4D1D] dark:text-[#E8C16D] border-r border-[#F5E6BE] dark:border-white/[0.08] last:border-r-0 whitespace-nowrap";
  const tdCls =
    "py-1.5 px-2 border-r border-[#F0EAE0] dark:border-white/[0.06] last:border-r-0 align-middle";

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title="Taka & Basket Details"
      size="4xl"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Left: Taka Details */}
          <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/40 dark:bg-[#080B11] p-3.5 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#0A0E1A] dark:text-white">
                  Taka Details
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {materialName}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] overflow-x-auto custom-scrollbar">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08]">
                    <th className={`${thCls} w-10 text-center`}>No.</th>
                    <th className={`${thCls} min-w-[95px]`}>Taka No.</th>
                    <th className={`${thCls} text-right min-w-[85px]`}>Qty.</th>
                    <th className={`${thCls} text-right min-w-[70px]`}>Width.</th>
                    <th className={`${thCls} text-right min-w-[70px]`}>GSM.</th>
                    <th className={`${thCls} w-10 text-center`} />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0EAE0] dark:divide-white/[0.06]">
                  {takas.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-slate-400">
                        <div className="flex flex-col items-center gap-1.5">
                          <ClipboardList className="w-7 h-7 text-[#E8C16D]/60" />
                          <span>No data available</span>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    takas.map((row, idx) => (
                      <tr key={row.takaId || idx}>
                        <td className={`${tdCls} text-center font-mono text-slate-500`}>
                          {idx + 1}
                        </td>
                        <td className={tdCls}>
                          <input aria-label="Taka No"
                            type="text"
                            value={row.takaNo}
                            onChange={(e) =>
                              handleUpdateTaka(idx, { takaNo: e.target.value })
                            }
                            placeholder="Taka No"
                            className="w-full h-8 px-2 rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-xs font-semibold text-[#0A0E1A] dark:text-white focus:outline-none focus:border-[#E8C16D]"
                          />
                        </td>
                        <td className={tdCls}>
                          <input aria-label="0"
                            type="number"
                            min={0}
                            step="any"
                            value={row.qty || ""}
                            onChange={(e) =>
                              handleUpdateTaka(idx, {
                                qty: parseFloat(e.target.value) || 0,
                              })
                            }
                            placeholder="0"
                            className="w-full h-8 px-2 text-right font-mono rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-xs font-semibold text-[#0A0E1A] dark:text-white focus:outline-none focus:border-[#E8C16D]"
                          />
                        </td>
                        <td className={tdCls}>
                          <input aria-label="0"
                            type="text"
                            value={row.width || ""}
                            onChange={(e) =>
                              handleUpdateTaka(idx, { width: e.target.value })
                            }
                            placeholder="0"
                            className="w-full h-8 px-2 text-right font-mono rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-xs font-semibold text-[#0A0E1A] dark:text-white focus:outline-none focus:border-[#E8C16D]"
                          />
                        </td>
                        <td className={tdCls}>
                          <input aria-label="0"
                            type="text"
                            value={row.gsm || ""}
                            onChange={(e) =>
                              handleUpdateTaka(idx, { gsm: e.target.value })
                            }
                            placeholder="0"
                            className="w-full h-8 px-2 text-right font-mono rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-xs font-semibold text-[#0A0E1A] dark:text-white focus:outline-none focus:border-[#E8C16D]"
                          />
                        </td>
                        <td className={`${tdCls} text-center`}>
                          <button
                            type="button"
                            onClick={() => handleRemoveTaka(idx)}
                            className="p-1 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
                            title="Remove row"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                  <tr className="bg-[#FEFAEE]/80 dark:bg-[#080B11] border-t border-[#F5E6BE] dark:border-white/[0.08] font-bold">
                    <td className={tdCls} />
                    <td className={`${tdCls} text-right text-[#6A4D1D] dark:text-[#E8C16D]`}>
                      Sum.
                    </td>
                    <td className={`${tdCls} text-right font-mono text-[#0A0E1A] dark:text-white`}>
                      {takaSum.toFixed(2)}
                    </td>
                    <td className={tdCls} />
                    <td className={tdCls} />
                    <td className={tdCls} />
                  </tr>
                </tbody>
              </table>
            </div>

            <div>
              <button
                type="button"
                onClick={handleAddTaka}
                className="inline-flex h-9 items-center gap-1.5 px-3.5 rounded-xl border border-[#E8C16D]/60 bg-[#FFF9EC] dark:bg-[#1A160E] text-[#6A4D1D] dark:text-[#E8C16D] hover:bg-[#FDF2D1] dark:hover:bg-[#262014] text-xs font-bold cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Taka
              </button>
            </div>
          </div>

          {/* Right: Basket Detail */}
          <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/40 dark:bg-[#080B11] p-3.5 flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#0A0E1A] dark:text-white">
                  Basket Detail
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {materialName}
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={basketEnabled}
                  onChange={(e) => setBasketEnabled(e.target.checked)}
                  className="rounded accent-[#B88728] dark:accent-[#E8C16D] h-4 w-4 cursor-pointer"
                />
                <span>Enable basket entries</span>
              </label>
            </div>

            <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] overflow-x-auto custom-scrollbar">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08]">
                    <th className={`${thCls} w-10 text-center`}>No.</th>
                    <th className={`${thCls} min-w-[115px]`}>Basket.</th>
                    <th className={`${thCls} min-w-[110px]`}>Rack Address.</th>
                    <th className={`${thCls} text-right min-w-[80px]`}>Qty.</th>
                    <th className={`${thCls} w-10 text-center`} />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0EAE0] dark:divide-white/[0.06]">
                  {!basketEnabled || baskets.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-12 text-center text-slate-400">
                        <div className="flex flex-col items-center gap-1.5">
                          <ClipboardList className="w-7 h-7 text-[#E8C16D]/60" />
                          <span>No data available</span>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    baskets.map((row, idx) => (
                      <tr key={row.basketId || idx}>
                        <td className={`${tdCls} text-center font-mono text-slate-500`}>
                          {idx + 1}
                        </td>
                        <td className={tdCls}>
                          <ThemeSelectDropdown
                            value={row.basket}
                            onChange={(v) => handleUpdateBasket(idx, { basket: v })}
                            options={basketDropdownOptions}
                            placeholder="Select Basket"
                            className="w-full"
                            buttonClassName="w-full h-8 px-2.5 text-xs rounded-lg"
                            usePortal
                          />
                        </td>
                        <td className={tdCls}>
                          <input aria-label="Rack Address"
                            type="text"
                            value={row.rackAddress}
                            onChange={(e) =>
                              handleUpdateBasket(idx, { rackAddress: e.target.value })
                            }
                            placeholder="Rack Address"
                            className="w-full h-8 px-2 rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-xs font-semibold text-[#0A0E1A] dark:text-white focus:outline-none focus:border-[#E8C16D]"
                          />
                        </td>
                        <td className={tdCls}>
                          <input aria-label="0"
                            type="number"
                            min={0}
                            step="any"
                            value={row.qty || ""}
                            onChange={(e) =>
                              handleUpdateBasket(idx, {
                                qty: parseFloat(e.target.value) || 0,
                              })
                            }
                            placeholder="0"
                            className="w-full h-8 px-2 text-right font-mono rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-xs font-semibold text-[#0A0E1A] dark:text-white focus:outline-none focus:border-[#E8C16D]"
                          />
                        </td>
                        <td className={`${tdCls} text-center`}>
                          <button
                            type="button"
                            onClick={() => handleRemoveBasket(idx)}
                            className="p-1 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
                            title="Remove row"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div>
              <button
                type="button"
                disabled={!basketEnabled}
                onClick={handleAddBasket}
                className="inline-flex h-9 items-center gap-1.5 px-3.5 rounded-xl border border-[#E8C16D]/60 bg-[#FFF9EC] dark:bg-[#1A160E] text-[#6A4D1D] dark:text-[#E8C16D] hover:bg-[#FDF2D1] dark:hover:bg-[#262014] disabled:opacity-40 disabled:cursor-not-allowed text-xs font-bold cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Basket
              </button>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-col sm:flex-row items-center justify-end gap-2.5 pt-2 border-t border-[#E7E0D2] dark:border-white/[0.08]">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto inline-flex h-10 items-center justify-center gap-1.5 px-5 rounded-xl sm:rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#080B11] text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.04] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            Close
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="w-full sm:w-auto inline-flex h-10 items-center justify-center gap-1.5 px-6 rounded-xl sm:rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] text-xs font-bold text-[#0A0E1A] shadow-sm cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            Save
          </button>
        </div>
      </div>
    </Modal>
  );
}
