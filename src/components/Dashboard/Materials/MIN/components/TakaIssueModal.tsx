"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Barcode,
  ClipboardList,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import Pagination from "@/components/ui/Pagination";
import { MinTakaEntry } from "../types/min.types";

interface TakaIssueModalProps {
  isOpen: boolean;
  minNo?: string;
  materialName: string;
  unit: string;
  issueDate: string;
  orderQty: number;
  availableTakas: MinTakaEntry[];
  basketOptions?: string[];
  initialSelectedTakas: MinTakaEntry[];
  onClose: () => void;
  onSave: (selectedTakas: MinTakaEntry[], totalIssueQty: number) => void;
}

function formatDateDisplay(dateStr?: string) {
  if (!dateStr) return "-";
  const parts = dateStr.split("-");
  if (parts.length === 3 && parts[0].length === 4) {
    return `${parts[2]}-${parts[1]}-${parts[0]}`;
  }
  return dateStr;
}

export default function TakaIssueModal({
  isOpen,
  minNo,
  materialName,
  unit,
  issueDate,
  orderQty,
  availableTakas,
  basketOptions = [],
  initialSelectedTakas,
  onClose,
  onSave,
}: TakaIssueModalProps) {
  const [activeTab, setActiveTab] = useState<"inventory" | "basket">("inventory");
  const [selectedTakas, setSelectedTakas] = useState<MinTakaEntry[]>([]);
  const [scanInput, setScanInput] = useState("");
  const [removeScanInput, setRemoveScanInput] = useState("");

  // Pagination for Available & Issue tables
  const [availPage, setAvailPage] = useState(1);
  const [availLimit, setAvailLimit] = useState(10);
  const [issuePage, setIssuePage] = useState(1);
  const [issueLimit, setIssueLimit] = useState(10);

  // Manual / Basket quick-add state
  const [manualTakaNo, setManualTakaNo] = useState("");
  const [manualQty, setManualQty] = useState("");
  const [manualWidth, setManualWidth] = useState("");
  const [manualGsm, setManualGsm] = useState("");
  const [manualBarcode, setManualBarcode] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    setSelectedTakas(Array.isArray(initialSelectedTakas) ? [...initialSelectedTakas] : []);
    setScanInput("");
    setRemoveScanInput("");
    setAvailPage(1);
    setIssuePage(1);
  }, [isOpen, initialSelectedTakas]);

  const selectedIds = useMemo(
    () => new Set(selectedTakas.map((t) => t.takaId)),
    [selectedTakas]
  );

  // Available pool filtered by active tab and excluding already-selected takas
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

  const currentAvailableList = useMemo(() => {
    const pool = activeTab === "inventory" ? availableTakas : basketPool;
    return pool.filter((t) => !selectedIds.has(t.takaId));
  }, [activeTab, availableTakas, basketPool, selectedIds]);

  // Also include any removed initial inventory takas so they appear in Available Taka(s)
  const availableInventoryList = useMemo(() => {
    const baseIds = new Set(availableTakas.map((t) => t.takaId));
    const removedInitial = (initialSelectedTakas || []).filter(
      (t) => t.source !== "basket" && !baseIds.has(t.takaId) && !selectedIds.has(t.takaId)
    );
    return [
      ...availableTakas.filter((t) => !selectedIds.has(t.takaId)),
      ...removedInitial,
    ];
  }, [availableTakas, initialSelectedTakas, selectedIds]);

  const availableBasketList = useMemo(
    () => basketPool.filter((t) => !selectedIds.has(t.takaId)),
    [basketPool, selectedIds]
  );

  const selectedInventoryTakas = useMemo(
    () => selectedTakas.filter((t) => t.source !== "basket"),
    [selectedTakas]
  );

  const selectedBasketTakas = useMemo(
    () => selectedTakas.filter((t) => t.source === "basket"),
    [selectedTakas]
  );

  const activeAvailableList =
    activeTab === "inventory" ? availableInventoryList : availableBasketList;
  const activeSelectedList =
    activeTab === "inventory" ? selectedInventoryTakas : selectedBasketTakas;

  const pagedAvailable = useMemo(() => {
    const start = (availPage - 1) * availLimit;
    return activeAvailableList.slice(start, start + availLimit);
  }, [activeAvailableList, availPage, availLimit]);

  const pagedSelected = useMemo(() => {
    const start = (issuePage - 1) * issueLimit;
    return activeSelectedList.slice(start, start + issueLimit);
  }, [activeSelectedList, issuePage, issueLimit]);

  const availableQtySum = useMemo(
    () =>
      Math.round(
        activeAvailableList.reduce((s, t) => s + (Number(t.qty) || 0), 0) * 100
      ) / 100,
    [activeAvailableList]
  );

  const activeIssueQtySum = useMemo(
    () =>
      Math.round(
        activeSelectedList.reduce((s, t) => s + (Number(t.qty) || 0), 0) * 100
      ) / 100,
    [activeSelectedList]
  );

  const issueQtySum = useMemo(
    () =>
      Math.round(selectedTakas.reduce((s, t) => s + (Number(t.qty) || 0), 0) * 100) / 100,
    [selectedTakas]
  );

  const inventoryCount = useMemo(
    () => selectedTakas.filter((t) => t.source !== "basket").length,
    [selectedTakas]
  );
  const basketCount = useMemo(
    () => selectedTakas.filter((t) => t.source === "basket").length,
    [selectedTakas]
  );

  const pendingQty = Math.round(Math.max(0, (Number(orderQty) || 0) - issueQtySum) * 100) / 100;

  if (!isOpen) return null;

  const moveToIssue = (taka: MinTakaEntry) => {
    setSelectedTakas((prev) => [...prev, { ...taka, source: activeTab }]);
  };

  const removeFromIssue = (takaId: string) => {
    setSelectedTakas((prev) => prev.filter((t) => t.takaId !== takaId));
  };

  const handleSelectAll = () => {
    if (activeAvailableList.length === 0) return;
    setSelectedTakas((prev) => [
      ...prev,
      ...activeAvailableList.map((t) => ({ ...t, source: activeTab })),
    ]);
  };

  const handleRemoveAll = () => {
    setSelectedTakas((prev) =>
      activeTab === "inventory"
        ? prev.filter((t) => t.source === "basket")
        : prev.filter((t) => t.source !== "basket")
    );
    setIssuePage(1);
  };

  const updateSelectedQty = (takaId: string, qtyVal: number) => {
    setSelectedTakas((prev) =>
      prev.map((t) => (t.takaId === takaId ? { ...t, qty: qtyVal } : t))
    );
  };

  const handleScanEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const q = scanInput.trim().toLowerCase();
    if (!q) return;
    const match = activeAvailableList.find(
      (t) =>
        String(t.barcode || "").toLowerCase() === q ||
        String(t.takaNo || "").toLowerCase() === q
    );
    if (match) {
      moveToIssue(match);
      setScanInput("");
      toast.success(`Added ${match.takaNo}`);
    } else {
      toast.error(`No available item found for "${scanInput.trim()}"`);
    }
  };

  const handleRemoveScanEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const q = removeScanInput.trim().toLowerCase();
    if (!q) return;
    const match = activeSelectedList.find(
      (t) =>
        String(t.barcode || "").toLowerCase() === q ||
        String(t.takaNo || "").toLowerCase() === q
    );
    if (match) {
      removeFromIssue(match.takaId);
      setRemoveScanInput("");
      toast.success(`Removed ${match.takaNo}`);
    } else {
      toast.error(`No issued item found for "${removeScanInput.trim()}"`);
    }
  };

  const handleAddManualTaka = () => {
    const qtyNum = Number(manualQty);
    if (!manualTakaNo.trim() || isNaN(qtyNum) || qtyNum <= 0) {
      toast.error("Enter valid Taka No and Qty > 0");
      return;
    }
    const newEntry: MinTakaEntry = {
      takaId: `manual-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      takaNo: manualTakaNo.trim(),
      qty: Math.round(qtyNum * 100) / 100,
      width: manualWidth.trim() || "-",
      gsm: manualGsm.trim() || "-",
      barcode: manualBarcode.trim() || manualTakaNo.trim(),
      source: activeTab,
    };
    setSelectedTakas((prev) => [...prev, newEntry]);
    setManualTakaNo("");
    setManualQty("");
    setManualWidth("");
    setManualGsm("");
    setManualBarcode("");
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
              Taka Issue
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Transfer takas from available to selected for material
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Date : {formatDateDisplay(issueDate)}
              </div>
              {minNo && (
                <div className="text-[11px] font-mono font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                  {minNo}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-4 sm:p-6 space-y-4">
          {/* Tabs + Material Name */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#F7F5F0] dark:bg-[#080B11] p-1">
              <button
                type="button"
                onClick={() => {
                  setActiveTab("inventory");
                  setAvailPage(1);
                }}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  activeTab === "inventory"
                    ? "bg-white dark:bg-[#131B2E] text-[#0A0E1A] dark:text-[#F5C451] shadow-xs"
                    : "text-slate-500 dark:text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white"
                }`}
              >
                From inventory ({selectedInventoryTakas.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab("basket");
                  setAvailPage(1);
                }}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  activeTab === "basket"
                    ? "bg-white dark:bg-[#131B2E] text-[#0A0E1A] dark:text-[#F5C451] shadow-xs"
                    : "text-slate-500 dark:text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white"
                }`}
              >
                From Basket{selectedBasketTakas.length > 0 ? ` (${selectedBasketTakas.length})` : ""}
              </button>
            </div>

            <div className="text-sm font-bold text-[#0A0E1A] dark:text-white">
              {materialName || "Material"}
            </div>
          </div>

          {/* Scan Inputs Row (shown on inventory tab) */}
          {activeTab === "inventory" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] px-3 text-xs font-bold text-[#6A4D1D] dark:text-[#E8C16D] shrink-0">
                  <Barcode className="w-4 h-4" />
                  Scan
                </span>
                <input aria-label="Scan here"
                  type="text"
                  value={scanInput}
                  onChange={(e) => setScanInput(e.target.value)}
                  onKeyDown={handleScanEnter}
                  placeholder="Scan here..."
                  className="w-full h-10 px-3.5 text-xs rounded-xl bg-white dark:bg-[#080B11] border border-[#E7E0D2] dark:border-white/[0.08] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#E8C16D]/40 focus:border-[#E8C16D]"
                />
              </div>

              <div className="flex items-center gap-2">
                <span className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] px-3 text-xs font-bold text-[#6A4D1D] dark:text-[#E8C16D] shrink-0">
                  <Barcode className="w-4 h-4" />
                  Remove Scan
                </span>
                <input aria-label="Scan to remove"
                  type="text"
                  value={removeScanInput}
                  onChange={(e) => setRemoveScanInput(e.target.value)}
                  onKeyDown={handleRemoveScanEnter}
                  placeholder="Scan to remove..."
                  className="w-full h-10 px-3.5 text-xs rounded-xl bg-white dark:bg-[#080B11] border border-[#E7E0D2] dark:border-white/[0.08] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#E8C16D]/40 focus:border-[#E8C16D]"
                />
              </div>
            </div>
          )}

          {/* Dual Tables */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Available Taka(s) / Basket(s) */}
            <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] overflow-hidden flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-[#FEFAEE] dark:bg-[#131B2E] border-b border-[#E7E0D2] dark:border-white/[0.08]">
                <span className="text-xs font-bold text-[#0A0E1A] dark:text-white">
                  {activeTab === "inventory" ? "Available Taka(s)" : "Available Basket(s)"}
                </span>
                <div className="flex items-center gap-2">
                  {activeTab === "basket" && (
                    <input aria-label="Scan Basket Barcode"
                      type="text"
                      value={scanInput}
                      onChange={(e) => setScanInput(e.target.value)}
                      onKeyDown={handleScanEnter}
                      placeholder="Scan Basket Barcode..."
                      className="h-8 w-44 px-3 text-xs rounded-xl bg-white dark:bg-[#080B11] border border-[#E7E0D2] dark:border-white/[0.12] text-[#0A0E1A] dark:text-white"
                    />
                  )}
                  <button
                    type="button"
                    onClick={handleSelectAll}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#0F1626] px-2.5 py-1 text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D] hover:bg-[#FDF2D1] dark:hover:bg-white/[0.06] cursor-pointer"
                  >
                    <ArrowRight className="w-3 h-3" />
                    Select All
                  </button>
                </div>
              </div>
              <div className="overflow-auto custom-scrollbar flex-1 min-h-[200px] max-h-[300px]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="sticky top-0 z-10 bg-[#FEFAEE] dark:bg-[#0F1626] border-b border-[#F5E6BE] dark:border-white/[0.08] text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                      <th className={`${thClass} w-10 text-center`}>No.</th>
                      <th className={thClass}>
                        {activeTab === "inventory" ? "Taka No." : "Basket."}
                      </th>
                      <th className={`${thClass} text-right`}>Qty.</th>
                      {activeTab === "inventory" && <th className={thClass}>Width.</th>}
                      {activeTab === "inventory" && <th className={thClass}>GSM.</th>}
                      <th className={thClass}>
                        {activeTab === "inventory" ? "Barcode." : "Basket Barcode."}
                      </th>
                      <th className={`${thClass} text-center w-14`}>Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0EAE0] dark:divide-white/[0.06]">
                    {pagedAvailable.length === 0 ? (
                      <tr>
                        <td
                          colSpan={activeTab === "inventory" ? 7 : 5}
                          className="py-12 text-center text-slate-400"
                        >
                          <div className="flex flex-col items-center gap-1.5">
                            <ClipboardList className="w-6 h-6 text-[#B88728]/70 dark:text-[#E8C16D]/70" />
                            <span>No data available</span>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      pagedAvailable.map((t, i) => (
                        <tr
                          key={t.takaId}
                          className="hover:bg-[#FEFAEE]/60 dark:hover:bg-white/[0.03]"
                        >
                          <td className={`${tdClass} text-center font-mono text-slate-500`}>
                            {(availPage - 1) * availLimit + i + 1}
                          </td>
                          <td className={`${tdClass} font-semibold text-[#0A0E1A] dark:text-white`}>
                            {t.takaNo}
                          </td>
                          <td className={`${tdClass} text-right font-mono`}>
                            {Number(t.qty || 0).toFixed(2)}
                          </td>
                          {activeTab === "inventory" && (
                            <td className={tdClass}>{t.width || "-"}</td>
                          )}
                          {activeTab === "inventory" && (
                            <td className={tdClass}>{t.gsm || "-"}</td>
                          )}
                          <td className={`${tdClass} font-mono text-[11px]`}>
                            {t.barcode || "-"}
                          </td>
                          <td className={`${tdClass} text-center`}>
                            <button
                              type="button"
                              onClick={() => moveToIssue(t)}
                              title="Add to Issue"
                              className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#E8C16D] text-[#0A0E1A] hover:bg-[#d8b05c] cursor-pointer"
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
                page={availPage}
                totalPages={Math.max(1, Math.ceil(activeAvailableList.length / availLimit))}
                total={activeAvailableList.length}
                limit={availLimit}
                options={[10, 20, 50]}
                itemName={activeTab === "inventory" ? "takas" : "baskets"}
                variant="dark"
                className="border-t border-[#F1E8D0] bg-[#FEFAEE] dark:bg-[#080B11] px-3 py-2 dark:border-white/[0.08]"
                onPageChange={setAvailPage}
                onLimitChange={(l) => {
                  setAvailLimit(l);
                  setAvailPage(1);
                }}
              />
            </div>

            {/* Issue Taka(s) / Basket(s) */}
            <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] overflow-hidden flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-[#FEFAEE] dark:bg-[#131B2E] border-b border-[#E7E0D2] dark:border-white/[0.08]">
                <span className="text-xs font-bold text-[#0A0E1A] dark:text-white">
                  {activeTab === "inventory" ? "Issue Taka(s)" : "Issue Basket(s)"}
                </span>
                <div className="flex items-center gap-2">
                  {activeTab === "basket" && (
                    <input aria-label="Scan Basket Barcode"
                      type="text"
                      value={removeScanInput}
                      onChange={(e) => setRemoveScanInput(e.target.value)}
                      onKeyDown={handleRemoveScanEnter}
                      placeholder="Scan Basket Barcode..."
                      className="h-8 w-44 px-3 text-xs rounded-xl bg-white dark:bg-[#080B11] border border-[#E8C16D] text-[#0A0E1A] dark:text-white"
                    />
                  )}
                  <button
                    type="button"
                    onClick={handleRemoveAll}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#0F1626] px-2.5 py-1 text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
                  >
                    <ArrowLeft className="w-3 h-3" />
                    Remove All
                  </button>
                </div>
              </div>
              <div className="overflow-auto custom-scrollbar flex-1 min-h-[200px] max-h-[300px]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="sticky top-0 z-10 bg-[#FEFAEE] dark:bg-[#0F1626] border-b border-[#F5E6BE] dark:border-white/[0.08] text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                      <th className={`${thClass} w-10 text-center`}>No.</th>
                      <th className={thClass}>
                        {activeTab === "inventory" ? "Taka No." : "Basket."}
                      </th>
                      <th className={`${thClass} text-right`}>Qty.</th>
                      {activeTab === "inventory" && <th className={thClass}>Width.</th>}
                      {activeTab === "inventory" && <th className={thClass}>GSM.</th>}
                      <th className={thClass}>
                        {activeTab === "inventory" ? "Barcode." : "Basket Barcode."}
                      </th>
                      <th className={`${thClass} text-center w-20`}>Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0EAE0] dark:divide-white/[0.06]">
                    {pagedSelected.length === 0 ? (
                      <tr>
                        <td
                          colSpan={activeTab === "inventory" ? 7 : 5}
                          className="py-12 text-center text-slate-400"
                        >
                          <div className="flex flex-col items-center gap-1.5">
                            <ClipboardList className="w-6 h-6 text-[#B88728]/70 dark:text-[#E8C16D]/70" />
                            <span>No data available</span>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      pagedSelected.map((t, i) => (
                        <tr
                          key={t.takaId}
                          className="hover:bg-[#FEFAEE]/60 dark:hover:bg-white/[0.03]"
                        >
                          <td className={`${tdClass} text-center font-mono text-slate-500`}>
                            {(issuePage - 1) * issueLimit + i + 1}
                          </td>
                          <td className={`${tdClass} font-semibold text-emerald-700 dark:text-emerald-400`}>
                            {t.takaNo}
                          </td>
                          <td className={tdClass}>
                            <input aria-label="Enter number"
                              type="number"
                              step="0.01"
                              value={t.qty ?? ""}
                              onChange={(e) =>
                                updateSelectedQty(t.takaId, Number(e.target.value) || 0)
                              }
                              className="w-20 h-8 px-2 text-right font-mono font-bold text-xs rounded-xl bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.12] text-emerald-700 dark:text-emerald-400"
                            />
                          </td>
                          {activeTab === "inventory" && (
                            <td className={tdClass}>{t.width || "-"}</td>
                          )}
                          {activeTab === "inventory" && (
                            <td className={tdClass}>{t.gsm || "-"}</td>
                          )}
                          <td className={`${tdClass} font-mono text-[11px]`}>
                            {t.barcode || "-"}
                          </td>
                          <td className={`${tdClass} text-center`}>
                            <button
                              type="button"
                              onClick={() => removeFromIssue(t.takaId)}
                              title="Remove"
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#0F1626] px-2 py-1 text-[11px] font-semibold text-[#0A0E1A] dark:text-slate-200 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-400 cursor-pointer"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>Remove</span>
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              <Pagination
                page={issuePage}
                totalPages={Math.max(1, Math.ceil(activeSelectedList.length / issueLimit))}
                total={activeSelectedList.length}
                limit={issueLimit}
                options={[10, 20, 50]}
                itemName={activeTab === "inventory" ? "takas" : "baskets"}
                variant="dark"
                className="border-t border-[#F1E8D0] bg-[#FEFAEE] dark:bg-[#080B11] px-3 py-2 dark:border-white/[0.08]"
                onPageChange={setIssuePage}
                onLimitChange={(l) => {
                  setIssueLimit(l);
                  setIssuePage(1);
                }}
              />
            </div>
          </div>

          {/* Quick Manual Taka Entry */}
          <div className="rounded-2xl border border-dashed border-[#E7E0D2] dark:border-white/[0.12] bg-[#FEFAEE]/40 dark:bg-[#080B11]/60 p-3">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#B88728] dark:text-[#E8C16D] mb-2">
              Quick Add Taka / Piece
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
              <input aria-label="Taka No."
                type="text"
                value={manualTakaNo}
                onChange={(e) => setManualTakaNo(e.target.value)}
                placeholder="Taka No."
                className="h-9 px-3 text-xs rounded-xl bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.08] text-[#0A0E1A] dark:text-white"
              />
              <input aria-label="Enter number"
                type="number"
                step="0.01"
                value={manualQty}
                onChange={(e) => setManualQty(e.target.value)}
                placeholder={`Qty (${unit})`}
                className="h-9 px-3 text-xs rounded-xl bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.08] text-[#0A0E1A] dark:text-white"
              />
              <input aria-label="Width"
                type="text"
                value={manualWidth}
                onChange={(e) => setManualWidth(e.target.value)}
                placeholder="Width"
                className="h-9 px-3 text-xs rounded-xl bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.08] text-[#0A0E1A] dark:text-white"
              />
              <input aria-label="GSM"
                type="text"
                value={manualGsm}
                onChange={(e) => setManualGsm(e.target.value)}
                placeholder="GSM"
                className="h-9 px-3 text-xs rounded-xl bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.08] text-[#0A0E1A] dark:text-white"
              />
              <input aria-label="Barcode"
                type="text"
                value={manualBarcode}
                onChange={(e) => setManualBarcode(e.target.value)}
                placeholder="Barcode"
                className="h-9 px-3 text-xs rounded-xl bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.08] text-[#0A0E1A] dark:text-white"
              />
              <button
                type="button"
                onClick={handleAddManualTaka}
                className="h-9 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#E8C16D] hover:bg-[#d8b05c] text-xs font-bold text-[#0A0E1A] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Taka
              </button>
            </div>
          </div>

          {/* Summary Cards */}
          {activeTab === "inventory" ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              <div className="rounded-2xl border border-slate-200 dark:border-sky-500/25 bg-slate-50 dark:bg-[#101B2E] p-3.5">
                <div className="text-[11px] font-semibold text-slate-500 dark:text-sky-300">
                  Available Taka(s)
                </div>
                <div className="mt-1 text-lg font-black font-mono text-[#0A0E1A] dark:text-white">
                  {activeAvailableList.length}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 dark:border-sky-500/25 bg-slate-50 dark:bg-[#101B2E] p-3.5">
                <div className="text-[11px] font-semibold text-slate-500 dark:text-sky-300">
                  Available Quantity
                </div>
                <div className="mt-1 text-lg font-black font-mono text-[#0A0E1A] dark:text-white">
                  {availableQtySum.toFixed(2)}{" "}
                  <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                    {unit}
                  </span>
                </div>
              </div>

              <div className="rounded-2xl border border-amber-200 dark:border-amber-500/30 bg-[#FFF9EC] dark:bg-[#1C160C] p-3.5">
                <div className="text-[11px] font-semibold text-[#B88728] dark:text-[#F5C451]">
                  Order Qty / Pending
                </div>
                <div className="mt-1 text-lg font-black font-mono text-[#B88728] dark:text-[#F5C451]">
                  {Number(orderQty || 0)} &rarr; {pendingQty.toFixed(2)}
                </div>
              </div>

              <div className="rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-[#0C1D1B] p-3.5">
                <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                  Issue Taka(s)
                </div>
                <div className="mt-1 text-lg font-black font-mono text-emerald-700 dark:text-emerald-400">
                  {activeSelectedList.length}
                </div>
              </div>

              <div className="rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-[#0C1D1B] p-3.5">
                <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                  Issue Quantity
                </div>
                <div className="mt-1 text-lg font-black font-mono text-emerald-700 dark:text-emerald-400">
                  {activeIssueQtySum.toFixed(2)}{" "}
                  <span className="text-xs font-normal">{unit}</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-2xl border border-slate-200 dark:border-sky-500/25 bg-slate-50 dark:bg-[#101B2E] p-3.5">
                <div className="text-[11px] font-semibold text-slate-500 dark:text-sky-300">
                  Available Basket(s)
                </div>
                <div className="mt-1 text-lg font-black font-mono text-[#0A0E1A] dark:text-white">
                  {activeAvailableList.length}
                </div>
              </div>
              <div className="rounded-2xl border border-slate-200 dark:border-sky-500/25 bg-slate-50 dark:bg-[#101B2E] p-3.5">
                <div className="text-[11px] font-semibold text-slate-500 dark:text-sky-300">
                  Available Quantity
                </div>
                <div className="mt-1 text-lg font-black font-mono text-[#0A0E1A] dark:text-white">
                  {availableQtySum.toFixed(2)}
                </div>
              </div>
              <div className="rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-[#0C1D1B] p-3.5">
                <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                  Issue Basket(s)
                </div>
                <div className="mt-1 text-lg font-black font-mono text-emerald-700 dark:text-emerald-400">
                  {activeSelectedList.length}
                </div>
              </div>
              <div className="rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-[#0C1D1B] p-3.5">
                <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                  Issue Quantity
                </div>
                <div className="mt-1 text-lg font-black font-mono text-emerald-700 dark:text-emerald-400">
                  {activeIssueQtySum.toFixed(2)}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white/95 dark:bg-[#0F1626]/95 px-5 sm:px-6 py-3.5 border-t border-[#E7E0D2] dark:border-white/[0.08]">
          <div className="text-xs text-slate-600 dark:text-slate-300">
            Total Issue Quantity:{" "}
            <span className="font-bold text-[#0A0E1A] dark:text-white">
              {issueQtySum.toFixed(2)} {unit}
            </span>{" "}
            ({inventoryCount} taka, {basketCount} basket pieces)
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-10 items-center gap-1.5 rounded-2xl border border-[#E2E5EA] dark:border-white/[0.1] bg-white dark:bg-white/[0.04] px-4 text-xs font-bold text-[#0A0E1A] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.08] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Cancel
            </button>
            <button
              type="button"
              onClick={() => onSave(selectedTakas, issueQtySum)}
              className="inline-flex h-10 items-center gap-1.5 rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] px-5 text-xs font-bold text-[#0A0E1A] shadow-sm cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              Save ({selectedTakas.length} items)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
