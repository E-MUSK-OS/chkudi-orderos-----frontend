"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ClipboardList,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import Pagination from "@/components/ui/Pagination";
import { MinTakaEntry } from "../types/min.types";

interface PacketIssueRow {
  id: string;
  packets: number;
  qtyPerPacket: number;
  rate: number;
  totalQty: number;
  unit: string;
}

interface AvailablePacketSummary {
  packetSize: string;
  qtyPerPacket: number;
  totalPackets: number;
}

interface PacketsDetailsModalProps {
  isOpen: boolean;
  materialName: string;
  unit: string;
  defaultRate: number;
  availableTakas: MinTakaEntry[];
  basketOptions?: string[];
  initialSelectedEntries: MinTakaEntry[];
  onClose: () => void;
  onSave: (entries: MinTakaEntry[], totalIssueQty: number) => void;
}

export default function PacketsDetailsModal({
  isOpen,
  materialName,
  unit,
  defaultRate,
  availableTakas,
  basketOptions = [],
  initialSelectedEntries,
  onClose,
  onSave,
}: PacketsDetailsModalProps) {
  const [activeTab, setActiveTab] = useState<"inventory" | "basket">("inventory");
  const [packetRows, setPacketRows] = useState<PacketIssueRow[]>([]);
  const [selectedBaskets, setSelectedBaskets] = useState<MinTakaEntry[]>([]);
  const [scanBasketInput, setScanBasketInput] = useState("");
  const [removeBasketInput, setRemoveBasketInput] = useState("");

  const [availBskPage, setAvailBskPage] = useState(1);
  const [availBskLimit, setAvailBskLimit] = useState(10);
  const [issueBskPage, setIssueBskPage] = useState(1);
  const [issueBskLimit, setIssueBskLimit] = useState(10);

  useEffect(() => {
    if (!isOpen) return;
    const invEntries = (initialSelectedEntries || []).filter((e) => e.source !== "basket");
    const bskEntries = (initialSelectedEntries || []).filter((e) => e.source === "basket");

    if (invEntries.length > 0) {
      setPacketRows(
        invEntries.map((e, idx) => {
          const qtyPerPkt = Number(e.width) || Number(e.qty) || 0;
          const pkts =
            qtyPerPkt > 0 ? Math.round((Number(e.qty) / qtyPerPkt) * 100) / 100 : 1;
          return {
            id: e.takaId || `pkt-${idx}-${Date.now()}`,
            packets: pkts,
            qtyPerPacket: qtyPerPkt,
            rate: Number(e.gsm) || defaultRate || 0,
            totalQty: Number(e.qty) || 0,
            unit: unit || "Pcs",
          };
        })
      );
    } else {
      setPacketRows([
        {
          id: `pkt-init-${Date.now()}`,
          packets: 0,
          qtyPerPacket: 0,
          rate: defaultRate || 0,
          totalQty: 0,
          unit: unit || "Pcs",
        },
      ]);
    }
    setSelectedBaskets(bskEntries);
    setScanBasketInput("");
    setRemoveBasketInput("");
    setAvailBskPage(1);
    setIssueBskPage(1);
  }, [isOpen, initialSelectedEntries, defaultRate, unit]);

  const availablePacketGroups = useMemo<AvailablePacketSummary[]>(() => {
    const map = new Map<string, AvailablePacketSummary>();
    for (const t of availableTakas) {
      const q = Number(t.qty) || 0;
      if (q <= 0) continue;
      const key = `${q} ${unit || "Pcs"}`;
      const existing = map.get(key) || {
        packetSize: key,
        qtyPerPacket: q,
        totalPackets: 0,
      };
      existing.totalPackets += 1;
      map.set(key, existing);
    }
    return Array.from(map.values());
  }, [availableTakas, unit]);

  const basketPool = useMemo<MinTakaEntry[]>(() => {
    return basketOptions.map((b, i) => ({
      takaId: `basket-${b}-${i}`,
      takaNo: b,
      qty: 0,
      width: "-",
      gsm: "-",
      barcode: `BSK-${i + 1}`,
      source: "basket" as const,
    }));
  }, [basketOptions]);

  const selectedBasketIds = useMemo(
    () => new Set(selectedBaskets.map((b) => b.takaId)),
    [selectedBaskets]
  );

  const availableBaskets = useMemo(
    () => basketPool.filter((b) => !selectedBasketIds.has(b.takaId)),
    [basketPool, selectedBasketIds]
  );

  const pagedAvailableBaskets = useMemo(() => {
    const start = (availBskPage - 1) * availBskLimit;
    return availableBaskets.slice(start, start + availBskLimit);
  }, [availableBaskets, availBskPage, availBskLimit]);

  const pagedSelectedBaskets = useMemo(() => {
    const start = (issueBskPage - 1) * issueBskLimit;
    return selectedBaskets.slice(start, start + issueBskLimit);
  }, [selectedBaskets, issueBskPage, issueBskLimit]);

  const totalPacketQty = useMemo(
    () =>
      Math.round(packetRows.reduce((s, r) => s + (Number(r.totalQty) || 0), 0) * 100) /
      100,
    [packetRows]
  );

  const totalPacketAmount = useMemo(
    () =>
      Math.round(
        packetRows.reduce(
          (s, r) => s + (Number(r.totalQty) || 0) * (Number(r.rate) || 0),
          0
        ) * 100
      ) / 100,
    [packetRows]
  );

  const availBasketQty = useMemo(
    () =>
      Math.round(availableBaskets.reduce((s, b) => s + (Number(b.qty) || 0), 0) * 100) /
      100,
    [availableBaskets]
  );

  const issueBasketQty = useMemo(
    () =>
      Math.round(selectedBaskets.reduce((s, b) => s + (Number(b.qty) || 0), 0) * 100) /
      100,
    [selectedBaskets]
  );

  if (!isOpen) return null;

  const updatePacketRow = (idx: number, patch: Partial<PacketIssueRow>) => {
    setPacketRows((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const next = { ...row, ...patch };
        next.totalQty =
          Math.round((Number(next.packets) || 0) * (Number(next.qtyPerPacket) || 0) * 100) /
          100;
        return next;
      })
    );
  };

  const addPacketRow = (qtyPerPacket = 0) => {
    setPacketRows((prev) => [
      ...prev,
      {
        id: `pkt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        packets: qtyPerPacket > 0 ? 1 : 0,
        qtyPerPacket,
        rate: defaultRate || 0,
        totalQty: qtyPerPacket > 0 ? qtyPerPacket : 0,
        unit: unit || "Pcs",
      },
    ]);
  };

  const removePacketRow = (idx: number) => {
    setPacketRows((prev) => {
      if (prev.length <= 1) {
        return [
          {
            id: `pkt-${Date.now()}`,
            packets: 0,
            qtyPerPacket: 0,
            rate: defaultRate || 0,
            totalQty: 0,
            unit: unit || "Pcs",
          },
        ];
      }
      return prev.filter((_, i) => i !== idx);
    });
  };

  const handleScanBasketEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const q = scanBasketInput.trim().toLowerCase();
    if (!q) return;
    const match = availableBaskets.find(
      (b) =>
        String(b.barcode || "").toLowerCase() === q ||
        String(b.takaNo || "").toLowerCase() === q
    );
    if (match) {
      setSelectedBaskets((prev) => [...prev, match]);
      setScanBasketInput("");
      toast.success(`Added basket ${match.takaNo}`);
    } else {
      toast.error(`No basket found for "${scanBasketInput.trim()}"`);
    }
  };

  const handleRemoveBasketEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const q = removeBasketInput.trim().toLowerCase();
    if (!q) return;
    const match = selectedBaskets.find(
      (b) =>
        String(b.barcode || "").toLowerCase() === q ||
        String(b.takaNo || "").toLowerCase() === q
    );
    if (match) {
      setSelectedBaskets((prev) => prev.filter((b) => b.takaId !== match.takaId));
      setRemoveBasketInput("");
      toast.success(`Removed basket ${match.takaNo}`);
    } else {
      toast.error(`No issued basket found for "${removeBasketInput.trim()}"`);
    }
  };

  const handleSave = () => {
    const pktEntries: MinTakaEntry[] = packetRows
      .filter((r) => (Number(r.totalQty) || 0) > 0)
      .map((r, i) => ({
        takaId: r.id,
        takaNo: `PKT-${i + 1} (${r.packets} × ${r.qtyPerPacket})`,
        qty: r.totalQty,
        width: String(r.qtyPerPacket),
        gsm: String(r.rate),
        barcode: `PKT-${i + 1}`,
        source: "inventory",
      }));

    const combined = [...pktEntries, ...selectedBaskets];
    const grandTotal =
      Math.round((totalPacketQty + issueBasketQty) * 100) / 100;
    onSave(combined, grandTotal);
  };

  const thClass =
    "py-2.5 px-2.5 border-r border-[#F5E6BE] dark:border-white/[0.08] last:border-r-0 whitespace-nowrap";
  const tdClass =
    "py-2 px-2.5 border-r border-[#F0EAE0] dark:border-white/[0.06] last:border-r-0";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-5">
      <div className="w-full max-w-6xl max-h-[92dvh] flex flex-col rounded-2xl sm:rounded-[28px] border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 bg-[#FEFAEE] dark:bg-[#080B11] px-5 sm:px-6 py-4 border-b border-[#E7E0D2] dark:border-white/[0.08]">
          <div>
            <h3 className="text-base sm:text-xl font-bold text-[#0A0E1A] dark:text-[#F5C451]">
              Packets Details
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Manage Packets entries for this item. ({materialName || "Material"})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-4 sm:p-6 space-y-4">
          {/* Tabs */}
          <div className="inline-flex rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#F7F5F0] dark:bg-[#080B11] p-1">
            <button
              type="button"
              onClick={() => setActiveTab("inventory")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeTab === "inventory"
                  ? "bg-white dark:bg-[#131B2E] text-[#0A0E1A] dark:text-[#F5C451] shadow-xs"
                  : "text-slate-500 dark:text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white"
              }`}
            >
              From inventory (Packets) ({availablePacketGroups.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("basket")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeTab === "basket"
                  ? "bg-white dark:bg-[#131B2E] text-[#0A0E1A] dark:text-[#F5C451] shadow-xs"
                  : "text-slate-500 dark:text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white"
              }`}
            >
              From Basket
            </button>
          </div>

          {activeTab === "inventory" ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                {/* Available Packets Details */}
                <div className="lg:col-span-4 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] overflow-hidden flex flex-col">
                  <div className="px-4 py-2.5 bg-[#FEFAEE] dark:bg-[#131B2E] border-b border-[#E7E0D2] dark:border-white/[0.08] text-xs font-bold text-[#0A0E1A] dark:text-white shrink-0">
                    Available Packets Details.
                  </div>
                  <div className="max-h-[320px] overflow-auto custom-scrollbar">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="sticky top-0 z-10 bg-[#FEFAEE] dark:bg-[#0F1626] border-b border-[#F5E6BE] dark:border-white/[0.08] text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                          <th className={thClass}>Packets Size</th>
                          <th className={`${thClass} text-right`}>Total Packets</th>
                          <th className={`${thClass} w-12 text-center`} />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F0EAE0] dark:divide-white/[0.06]">
                        {availablePacketGroups.length === 0 ? (
                          <tr>
                            <td colSpan={3} className="py-10 text-center text-slate-400">
                              No inventory packets found
                            </td>
                          </tr>
                        ) : (
                          availablePacketGroups.map((g) => (
                            <tr
                              key={g.packetSize}
                              className="hover:bg-[#FEFAEE]/60 dark:hover:bg-white/[0.03]"
                            >
                              <td className={`${tdClass} font-semibold text-[#0A0E1A] dark:text-white`}>
                                {g.packetSize}
                              </td>
                              <td className={`${tdClass} text-right font-mono font-bold`}>
                                {g.totalPackets}
                              </td>
                              <td className={`${tdClass} text-center`}>
                                <button
                                  type="button"
                                  onClick={() => addPacketRow(g.qtyPerPacket)}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#E8C16D] hover:bg-[#d8b05c] text-[#0A0E1A] cursor-pointer"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Issue Packets Details */}
                <div className="lg:col-span-8 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] overflow-hidden flex flex-col">
                  <div className="px-4 py-2.5 bg-[#FEFAEE] dark:bg-[#131B2E] border-b border-[#E7E0D2] dark:border-white/[0.08] text-xs font-bold text-[#0A0E1A] dark:text-white shrink-0">
                    Issue Packets Details.
                  </div>
                  <div className="max-h-[320px] overflow-auto custom-scrollbar">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="sticky top-0 z-10 bg-[#FEFAEE] dark:bg-[#0F1626] border-b border-[#F5E6BE] dark:border-white/[0.08] text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                          <th className={`${thClass} w-10 text-center`}>No.</th>
                          <th className={`${thClass} text-right`}>Number of Packets.</th>
                          <th className={`${thClass} text-right`}>Qty per Packets.</th>
                          <th className={`${thClass} text-right`}>Rate.</th>
                          <th className={`${thClass} text-right`}>Total Qty.</th>
                          <th className={thClass}>Unit.</th>
                          <th className={`${thClass} w-12 text-center`} />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F0EAE0] dark:divide-white/[0.06]">
                        {packetRows.map((row, idx) => (
                          <tr key={row.id}>
                            <td className={`${tdClass} text-center font-mono text-slate-500`}>
                              {idx + 1}
                            </td>
                            <td className={tdClass}>
                              <input aria-label="0"
                                type="number"
                                step="1"
                                value={row.packets || ""}
                                onChange={(e) =>
                                  updatePacketRow(idx, {
                                    packets: Number(e.target.value) || 0,
                                  })
                                }
                                placeholder="0"
                                className="w-full h-9 px-2.5 text-right font-mono text-xs rounded-xl bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.08] text-[#0A0E1A] dark:text-white"
                              />
                            </td>
                            <td className={tdClass}>
                              <input aria-label="0"
                                type="number"
                                step="0.01"
                                value={row.qtyPerPacket || ""}
                                onChange={(e) =>
                                  updatePacketRow(idx, {
                                    qtyPerPacket: Number(e.target.value) || 0,
                                  })
                                }
                                placeholder="0"
                                className="w-full h-9 px-2.5 text-right font-mono text-xs rounded-xl bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.08] text-[#0A0E1A] dark:text-white"
                              />
                            </td>
                            <td className={tdClass}>
                              <input aria-label="0"
                                type="number"
                                step="0.01"
                                value={row.rate || ""}
                                onChange={(e) =>
                                  updatePacketRow(idx, {
                                    rate: Number(e.target.value) || 0,
                                  })
                                }
                                placeholder="0"
                                className="w-full h-9 px-2.5 text-right font-mono text-xs rounded-xl bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.08] text-[#0A0E1A] dark:text-white"
                              />
                            </td>
                            <td className={tdClass}>
                              <div className="h-9 px-2.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#F7F5F0] dark:bg-[#131B2E] flex items-center justify-end font-mono font-bold text-[#0A0E1A] dark:text-white">
                                {row.totalQty}
                              </div>
                            </td>
                            <td className={tdClass}>
                              <input aria-label="Input field"
                                type="text"
                                value={row.unit}
                                onChange={(e) =>
                                  updatePacketRow(idx, { unit: e.target.value })
                                }
                                className="w-20 h-9 px-2.5 text-xs rounded-xl bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.08] text-[#0A0E1A] dark:text-white"
                              />
                            </td>
                            <td className={`${tdClass} text-center`}>
                              <button
                                type="button"
                                onClick={() => removePacketRow(idx)}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50/50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 border-t border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/70 dark:bg-[#0F1626] text-xs font-bold">
                    <button
                      type="button"
                      onClick={() => addPacketRow(0)}
                      className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-[#E8C16D]/60 dark:border-white/[0.15] bg-white dark:bg-[#080B11] px-3.5 text-xs font-bold text-[#6A4D1D] dark:text-[#E8C16D] hover:bg-[#FDF2D1] dark:hover:bg-[#131B2E] cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Row
                    </button>

                    <div className="flex flex-wrap items-center gap-6">
                      <span>
                        Total Quantity:{" "}
                        <span className="font-mono text-[#B88728] dark:text-[#E8C16D]">
                          {totalPacketQty.toFixed(2)}
                        </span>
                      </span>
                      <span>
                        Total Amount:{" "}
                        <span className="font-mono text-[#B88728] dark:text-[#E8C16D]">
                          ₹ {totalPacketAmount.toFixed(2)}
                        </span>
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* From Basket Tab */
            <div className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Available Basket(s) */}
                <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] overflow-hidden flex flex-col">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-[#FEFAEE] dark:bg-[#101B2E] border-b border-[#E7E0D2] dark:border-white/[0.08]">
                    <span className="text-xs font-bold text-[#0A0E1A] dark:text-white">
                      Available Basket(s)
                    </span>
                    <div className="flex items-center gap-2">
                      <input aria-label="Scan Basket Barcode"
                        type="text"
                        value={scanBasketInput}
                        onChange={(e) => setScanBasketInput(e.target.value)}
                        onKeyDown={handleScanBasketEnter}
                        placeholder="Scan Basket Barcode..."
                        className="h-8 w-44 px-3 text-xs rounded-xl bg-white dark:bg-[#080B11] border border-[#E7E0D2] dark:border-white/[0.12] text-[#0A0E1A] dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => setSelectedBaskets((prev) => [...prev, ...availableBaskets])}
                        className="inline-flex h-8 items-center gap-1 rounded-xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#0F1626] px-2.5 text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D] cursor-pointer"
                      >
                        <ArrowRight className="w-3 h-3" />
                        Select All
                      </button>
                    </div>
                  </div>
                  <div className="overflow-x-auto custom-scrollbar min-h-[180px]">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#FEFAEE]/70 dark:bg-[#0F1626] border-b border-[#F5E6BE] dark:border-white/[0.08] text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                          <th className={`${thClass} w-10 text-center`}>No.</th>
                          <th className={thClass}>Basket.</th>
                          <th className={`${thClass} text-right`}>Qty.</th>
                          <th className={thClass}>Basket Barcode.</th>
                          <th className={`${thClass} w-12 text-center`} />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F0EAE0] dark:divide-white/[0.06]">
                        {pagedAvailableBaskets.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="py-12 text-center text-slate-400">
                              <div className="flex flex-col items-center gap-1.5">
                                <ClipboardList className="w-6 h-6 text-[#B88728]/70 dark:text-[#E8C16D]/70" />
                                <span>No data available</span>
                              </div>
                            </td>
                          </tr>
                        ) : (
                          pagedAvailableBaskets.map((b, i) => (
                            <tr key={b.takaId}>
                              <td className={`${tdClass} text-center font-mono`}>
                                {(availBskPage - 1) * availBskLimit + i + 1}
                              </td>
                              <td className={`${tdClass} font-semibold`}>{b.takaNo}</td>
                              <td className={`${tdClass} text-right font-mono`}>{b.qty}</td>
                              <td className={`${tdClass} font-mono`}>{b.barcode}</td>
                              <td className={`${tdClass} text-center`}>
                                <button
                                  type="button"
                                  onClick={() => setSelectedBaskets((prev) => [...prev, b])}
                                  className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#E8C16D] text-[#0A0E1A] cursor-pointer"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                  <Pagination
                    page={availBskPage}
                    totalPages={Math.max(1, Math.ceil(availableBaskets.length / availBskLimit))}
                    total={availableBaskets.length}
                    limit={availBskLimit}
                    options={[10, 20, 50]}
                    itemName="baskets"
                    variant="dark"
                    className="border-t border-[#F1E8D0] bg-[#FEFAEE] dark:bg-[#080B11] px-3 py-2 dark:border-white/[0.08]"
                    onPageChange={setAvailBskPage}
                    onLimitChange={(l) => {
                      setAvailBskLimit(l);
                      setAvailBskPage(1);
                    }}
                  />
                </div>

                {/* Issue Basket(s) */}
                <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] overflow-hidden flex flex-col">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-[#FEFAEE] dark:bg-[#131B2E] border-b border-[#E7E0D2] dark:border-white/[0.08]">
                    <span className="text-xs font-bold text-[#0A0E1A] dark:text-white">
                      Issue Basket(s)
                    </span>
                    <div className="flex items-center gap-2">
                      <input aria-label="Scan Basket Barcode"
                        type="text"
                        value={removeBasketInput}
                        onChange={(e) => setRemoveBasketInput(e.target.value)}
                        onKeyDown={handleRemoveBasketEnter}
                        placeholder="Scan Basket Barcode..."
                        className="h-8 w-44 px-3 text-xs rounded-xl bg-white dark:bg-[#080B11] border border-[#E8C16D] text-[#0A0E1A] dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => setSelectedBaskets([])}
                        className="inline-flex h-8 items-center gap-1 rounded-xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#0F1626] px-2.5 text-[11px] font-bold text-rose-600 dark:text-rose-400 cursor-pointer"
                      >
                        <ArrowLeft className="w-3 h-3" />
                        Remove All
                      </button>
                    </div>
                  </div>
                  <div className="overflow-x-auto custom-scrollbar min-h-[180px]">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#FEFAEE]/70 dark:bg-[#0F1626] border-b border-[#F5E6BE] dark:border-white/[0.08] text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                          <th className={`${thClass} w-10 text-center`}>No.</th>
                          <th className={thClass}>Basket.</th>
                          <th className={`${thClass} text-right`}>Qty.</th>
                          <th className={thClass}>Basket Barcode.</th>
                          <th className={`${thClass} w-12 text-center`} />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F0EAE0] dark:divide-white/[0.06]">
                        {pagedSelectedBaskets.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="py-12 text-center text-slate-400">
                              <div className="flex flex-col items-center gap-1.5">
                                <ClipboardList className="w-6 h-6 text-[#B88728]/70 dark:text-[#E8C16D]/70" />
                                <span>No data available</span>
                              </div>
                            </td>
                          </tr>
                        ) : (
                          pagedSelectedBaskets.map((b, i) => (
                            <tr key={b.takaId}>
                              <td className={`${tdClass} text-center font-mono`}>
                                {(issueBskPage - 1) * issueBskLimit + i + 1}
                              </td>
                              <td className={`${tdClass} font-semibold`}>{b.takaNo}</td>
                              <td className={`${tdClass} text-right font-mono`}>{b.qty}</td>
                              <td className={`${tdClass} font-mono`}>{b.barcode}</td>
                              <td className={`${tdClass} text-center`}>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSelectedBaskets((prev) =>
                                      prev.filter((item) => item.takaId !== b.takaId)
                                    )
                                  }
                                  className="inline-flex h-6 w-6 items-center justify-center rounded-md text-rose-600 dark:text-rose-400 cursor-pointer"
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
                  <Pagination
                    page={issueBskPage}
                    totalPages={Math.max(1, Math.ceil(selectedBaskets.length / issueBskLimit))}
                    total={selectedBaskets.length}
                    limit={issueBskLimit}
                    options={[10, 20, 50]}
                    itemName="baskets"
                    variant="dark"
                    className="border-t border-[#F1E8D0] bg-[#FEFAEE] dark:bg-[#080B11] px-3 py-2 dark:border-white/[0.08]"
                    onPageChange={setIssueBskPage}
                    onLimitChange={(l) => {
                      setIssueBskLimit(l);
                      setIssueBskPage(1);
                    }}
                  />
                </div>
              </div>

              {/* 4 Basket Summary Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-2xl border border-slate-200 dark:border-sky-500/25 bg-slate-50 dark:bg-[#101B2E] p-3.5">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-sky-300">
                    Available Basket(s)
                  </div>
                  <div className="mt-1 text-lg font-black font-mono text-[#0A0E1A] dark:text-white">
                    {availableBaskets.length}
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-200 dark:border-sky-500/25 bg-slate-50 dark:bg-[#101B2E] p-3.5">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-sky-300">
                    Available Quantity
                  </div>
                  <div className="mt-1 text-lg font-black font-mono text-[#0A0E1A] dark:text-white">
                    {availBasketQty.toFixed(2)}
                  </div>
                </div>
                <div className="rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-[#0C1D1B] p-3.5">
                  <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                    Issue Basket(s)
                  </div>
                  <div className="mt-1 text-lg font-black font-mono text-emerald-700 dark:text-emerald-400">
                    {selectedBaskets.length}
                  </div>
                </div>
                <div className="rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-[#0C1D1B] p-3.5">
                  <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                    Issue Quantity
                  </div>
                  <div className="mt-1 text-lg font-black font-mono text-emerald-700 dark:text-emerald-400">
                    {issueBasketQty.toFixed(2)}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 bg-white/95 dark:bg-[#0F1626]/95 px-5 sm:px-6 py-3.5 border-t border-[#E7E0D2] dark:border-white/[0.08]">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 items-center gap-1.5 rounded-2xl border border-[#E2E5EA] dark:border-white/[0.1] bg-white dark:bg-white/[0.04] px-4 text-xs font-bold text-[#0A0E1A] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.08] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            Close
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex h-10 items-center gap-1.5 rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] px-5 text-xs font-bold text-[#0A0E1A] shadow-sm cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            Save
          </button>
        </div>
      </div>
    </div>
  );
}
