"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Briefcase,
  ClipboardCheck,
  Edit3,
  FileText,
  Hammer,
  Lock,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import DatePicker from "@/components/ui/DatePicker";
import DeleteConfirmModal from "@/components/ui/DeleteConfirmModal";
import ThemeSelectDropdown, {
  ThemeSelectOption,
} from "@/components/ui/ThemeSelectDropdown";
import {
  PartyOptionItem,
  ProductionTargetRecord,
  SizeDetailItem,
  productionTargetService,
} from "../services/productionTarget.service";

interface ViewProductionTargetDrawerProps {
  target: ProductionTargetRecord | null;
  parties: PartyOptionItem[];
  preparedByFallback: string;
  onClose: () => void;
  onUpdated: (updated: ProductionTargetRecord) => void;
  onDeleted: (id: string) => void;
}

function fmtDate(val?: string | null): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "-";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`;
}

function toIsoDateInput(val?: string | null): string {
  if (!val) return "";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function formatPtNo(lotNo: string, startDate?: string | null): string {
  const d = startDate ? new Date(startDate) : new Date();
  const yr = Number.isNaN(d.getTime()) ? new Date().getFullYear() : d.getFullYear();
  const month = Number.isNaN(d.getTime()) ? new Date().getMonth() + 1 : d.getMonth() + 1;
  const fyStart = month >= 4 ? yr : yr - 1;
  const numMatch = String(lotNo || "").match(/(\d+)$/);
  const num = numMatch ? String(parseInt(numMatch[1], 10)) : "1";
  return `PT/${fyStart}-${fyStart + 1}/${num}`;
}

function computeProgress(target: ProductionTargetRecord) {
  const start = new Date(target.startDate || target.createdAt || Date.now());
  const exp = target.expCompletionDate ? new Date(target.expCompletionDate) : start;
  const now = new Date();
  const msDay = 86400000;
  const totalDays = Math.max(0, Math.round((exp.getTime() - start.getTime()) / msDay));
  const elapsedDays = Math.max(0, Math.round((now.getTime() - start.getTime()) / msDay));
  const isCompleted = target.status === "Completed";
  const isOverdue = !isCompleted && now.getTime() > exp.getTime() + msDay;
  const pct = isCompleted
    ? 100
    : totalDays > 0
    ? Math.min(100, Math.round((elapsedDays / totalDays) * 100))
    : elapsedDays > 0
    ? 100
    : 10;
  return { elapsedDays, totalDays, pct, isCompleted, isOverdue };
}

export default function ViewProductionTargetDrawer({
  target,
  parties,
  preparedByFallback,
  onClose,
  onUpdated,
  onDeleted,
}: ViewProductionTargetDrawerProps) {
  const open = Boolean(target);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  const [sizeRows, setSizeRows] = useState<SizeDetailItem[]>([]);
  const [expCompletion, setExpCompletion] = useState("");
  const [partyId, setPartyId] = useState("");
  const [soRefNo, setSoRefNo] = useState("");
  const [refPartySku, setRefPartySku] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    if (target) {
      setEditing(false);
      setSizeRows(Array.isArray(target.sizeDetails) ? target.sizeDetails : []);
      setExpCompletion(toIsoDateInput(target.expCompletionDate));
      setPartyId(target.partyId || "");
      setSoRefNo(target.soRefNo || "");
      setRefPartySku(target.refPartySku || "");
    }
  }, [target]);

  const partyOptions: ThemeSelectOption[] = useMemo(
    () => parties.map((p) => ({ value: p.id, label: p.partyName })),
    [parties]
  );

  const editTotalQty = useMemo(
    () => sizeRows.reduce((s, r) => s + (Number(r.qty) || 0), 0),
    [sizeRows]
  );

  const handleToggleUrgent = async () => {
    if (!target) return;
    try {
      setSaving(true);
      const updated = await productionTargetService.update(target.id, {
        isUrgent: !target.isUrgent,
      });
      onUpdated(updated);
      toast.success(
        `${target.lotNo} marked as ${updated.isUrgent ? "Urgent" : "Normal"}.`
      );
    } catch (err: any) {
      toast.error(err?.message || "Failed to update urgency");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleCloseTarget = async () => {
    if (!target) return;
    const nextStatus = target.status === "Completed" ? "In Progress" : "Completed";
    try {
      setSaving(true);
      const updated = await productionTargetService.update(target.id, {
        status: nextStatus,
      });
      onUpdated(updated);
      toast.success(`${target.lotNo} marked as ${nextStatus}.`);
    } catch (err: any) {
      toast.error(err?.message || "Failed to update target status");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!target) return;
    if (editTotalQty <= 0) {
      toast.error("Total quantity must be greater than 0.");
      return;
    }
    const chosenParty = parties.find((p) => p.id === partyId);
    try {
      setSaving(true);
      const updated = await productionTargetService.update(target.id, {
        sizeDetails: sizeRows,
        expCompletionDate: expCompletion
          ? new Date(`${expCompletion}T00:00:00`).toISOString()
          : null,
        partyId: chosenParty?.id || null,
        partyName: chosenParty?.partyName || target.partyName || null,
        soRefNo: soRefNo.trim() || null,
        refPartySku: refPartySku.trim() || null,
      });
      onUpdated(updated);
      setEditing(false);
      toast.success(`Updated ${target.lotNo}.`);
    } catch (err: any) {
      toast.error(err?.message || "Failed to update production target");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!target) return;
    try {
      setSaving(true);
      await productionTargetService.remove(target.id);
      toast.success(`Deleted ${target.lotNo}.`);
      setConfirmOpen(false);
      onDeleted(target.id);
      onClose();
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete production target");
    } finally {
      setSaving(false);
    }
  };

  const displayRows = editing
    ? sizeRows
    : Array.isArray(target?.sizeDetails)
    ? target.sizeDetails
    : [];
  const displayQty = editing ? editTotalQty : Number(target?.totalQty || 0);
  const prog = target ? computeProgress(target) : null;

  return (
    <div
      aria-hidden={!open}
      className={`overflow-hidden transition-all duration-300 ease-out shrink-0 ${
        open
          ? "w-full xl:w-[460px] 2xl:w-[500px] opacity-100 border-t xl:border-t-0 xl:border-l border-[#E7E0D2] dark:border-white/[0.08]"
          : "w-0 h-0 xl:h-auto opacity-0 pointer-events-none border-0"
      }`}
    >
      {target && (
        <div className="w-full xl:w-[460px] 2xl:w-[500px] h-full bg-white dark:bg-[#0F1626] flex flex-col">
          {/* Header */}
          <div className="px-5 py-3.5 border-b border-[#E7E0D2] dark:border-white/[0.08] flex items-center justify-between gap-2 bg-[#FEFAEE]/40 dark:bg-[#0B0F1A]">
            <h2 className="text-sm sm:text-base font-bold text-[#0A0E1A] dark:text-white truncate">
              View Production Target
            </h2>
            <div className="flex items-center gap-2.5 shrink-0">
              <span className="text-xs font-mono font-bold text-[#0A0E1A] dark:text-white">
                {formatPtNo(target.lotNo, target.startDate)}
              </span>
              <span
                className={`text-xs font-semibold ${
                  target.status === "Completed"
                    ? "text-emerald-500"
                    : "text-amber-500"
                }`}
              >
                {target.status}
              </span>
              <button
                type="button"
                onClick={onClose}
                className="p-1 rounded-lg text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/[0.06] cursor-pointer transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-3.5">
            {/* PRODUCT DETAILS */}
            <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F4]/50 dark:bg-[#0B0F1A]/60 overflow-hidden">
              <div className="px-3.5 py-2 border-b border-[#E7E0D2] dark:border-white/[0.08]">
                <p className="text-[10px] font-bold tracking-wider uppercase text-slate-500 dark:text-slate-400">
                  Product Details
                </p>
              </div>
              <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-0.5">
                    Lot No
                  </p>
                  <p className="font-mono font-bold text-[#0A0E1A] dark:text-white">
                    {target.lotNo}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-0.5">
                    SKU
                  </p>
                  <p className="font-bold text-[#0A0E1A] dark:text-white">
                    {target.productSku}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-0.5">
                    Category
                  </p>
                  <p className="font-semibold text-[#0A0E1A] dark:text-white">
                    {target.category || "—"}
                  </p>
                </div>
              </div>
            </div>

            {/* SIZE DETAILS */}
            <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F4]/50 dark:bg-[#0B0F1A]/60 overflow-hidden">
              <div className="px-3.5 py-2 border-b border-[#E7E0D2] dark:border-white/[0.08]">
                <p className="text-[10px] font-bold tracking-wider uppercase text-slate-500 dark:text-slate-400">
                  Size Details
                </p>
              </div>
              <div className="p-3.5 grid grid-cols-1 sm:grid-cols-12 gap-3 items-stretch">
                <div className="sm:col-span-5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#141B2D] flex items-center justify-center min-h-[210px] overflow-hidden">
                  {target.imageUrl ? (
                    <img
                      src={target.imageUrl}
                      alt={target.productSku}
                      className="w-full h-full max-h-[240px] object-contain p-2"
                    />
                  ) : (
                    <span className="text-sm font-bold text-slate-400 tracking-wider">
                      PT
                    </span>
                  )}
                </div>

                <div className="sm:col-span-7 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] overflow-hidden flex flex-col justify-between min-h-[210px]">
                  <table className="w-full text-left border-collapse text-xs font-sans">
                    <thead>
 <tr className="border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] text-xs sm:text-sm font-bold text-[#6A4D1D] dark:text-slate-200 divide-x divide-[#E7E0D2]/60 dark:divide-white/[0.06]">
 <th className="py-2.5 sm:py-3 px-2.5 text-left w-12">No.</th>
 <th className="py-2.5 sm:py-3 px-2.5 text-left">Size</th>
 <th className="py-2.5 sm:py-3 px-2.5 text-left w-24">Qty</th>
 </tr>
 </thead>
                    <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.05] bg-white dark:bg-[#0F1626] text-xs sm:text-sm">
                      {displayRows.length === 0 ? (
                        <tr>
                          <td colSpan={3} className="py-12 text-center text-slate-400 text-[11px]">
                            No size details
                          </td>
                        </tr>
                      ) : (
                        displayRows.map((row, idx) => (
                          <tr
                            key={`${row.size}-${idx}`}
                            className="divide-x divide-[#E7E0D2]/40 dark:divide-white/[0.05]"
                          >
                            <td className="py-1.5 px-2.5 text-left font-mono text-slate-500">
                              {idx + 1}
                            </td>
                            <td className="py-1.5 px-2.5 text-left font-semibold text-[#0A0E1A] dark:text-white">
                              {row.size}
                            </td>
                            <td className="py-1.5 px-2.5 text-left font-mono font-bold text-[#0A0E1A] dark:text-white">
                              {editing ? (
                                <input aria-label="Enter number"
                                  type="number"
                                  min={0}
                                  value={row.qty}
                                  onChange={(e) => {
                                    const v = parseInt(e.target.value, 10);
                                    setSizeRows((prev) =>
                                      prev.map((r, i) =>
                                        i === idx
                                          ? {
                                              ...r,
                                              qty:
                                                Number.isFinite(v) && v >= 0
                                                  ? v
                                                  : 0,
                                            }
                                          : r
                                      )
                                    );
                                  }}
                                  className="w-full h-7 px-2 text-right font-mono text-xs rounded-lg border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F4] dark:bg-[#0F1626] outline-none focus:border-[#E8C16D]"
                                />
                              ) : (
                                row.qty
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                    <tfoot>
                      <tr className="border-t border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/60 dark:bg-[#0F1626] text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-white divide-x divide-[#E7E0D2]/60 dark:divide-white/[0.06]">
                        <td className="py-3 sm:py-3.5 px-2.5" colSpan={2}>
                          {displayRows.length > 0 ? `Total. ${displayRows.length}` : ""}
                        </td>
                        <td className="py-3 sm:py-3.5 px-2.5 text-left font-mono">
                          {displayQty} Pcs.
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            </div>

            {/* CONTROL */}
            <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F4]/50 dark:bg-[#0B0F1A]/60 overflow-hidden">
              <div className="px-3.5 py-2 border-b border-[#E7E0D2] dark:border-white/[0.08]">
                <p className="text-[10px] font-bold tracking-wider uppercase text-slate-500 dark:text-slate-400">
                  Control
                </p>
              </div>
              <div className="p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#0A0E1A] dark:text-white">
                    IS URGENT?
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={target.isUrgent}
                    disabled={saving}
                    onClick={handleToggleUrgent}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${
                      target.isUrgent
                        ? "bg-[#E8C16D]"
                        : "bg-slate-300 dark:bg-white/[0.18]"
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        target.isUrgent ? "translate-x-6" : "translate-x-1"
                      }`}
                    />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toast.info(`Job Card for ${target.lotNo}`)}
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#080B11] text-xs font-semibold text-[#0A0E1A] dark:text-white cursor-pointer hover:border-[#E8C16D] transition"
                  >
                    <Briefcase className="w-3.5 h-3.5" />
                    <span>Job Card</span>
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleToggleCloseTarget}
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#0A0E1A] dark:bg-white text-white dark:text-[#0A0E1A] text-xs font-bold cursor-pointer hover:opacity-90 transition"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>
                      {target.status === "Completed"
                        ? "Reopen Target"
                        : "Target Close"}
                    </span>
                  </button>
                </div>
              </div>
            </div>

            {/* ACTION PANEL */}
            <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F4]/50 dark:bg-[#0B0F1A]/60 overflow-hidden">
              <div className="px-3.5 py-2 border-b border-[#E7E0D2] dark:border-white/[0.08]">
                <p className="text-[10px] font-bold tracking-wider uppercase text-slate-500 dark:text-slate-400">
                  Action Panel
                </p>
              </div>
              <div className="p-3.5 space-y-2.5 text-xs">
                {[
                  { label: "PRODUCT PLANNING", icon: ClipboardCheck },
                  { label: "JOB WORK", icon: Hammer },
                  { label: "PURCHASE ORDER", icon: FileText },
                ].map((row) => {
                  const Icon = row.icon;
                  return (
                    <div
                      key={row.label}
                      className="flex items-center justify-between gap-2"
                    >
                      <span className="font-bold text-slate-500 dark:text-slate-400">
                        {row.label}
                      </span>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#080B11] text-[11px] font-semibold text-[#0A0E1A] dark:text-white">
                        <Icon className="w-3.5 h-3.5 text-slate-400" />
                        <span>
                          {target.status === "Completed" ? "Completed" : "Pending"}
                        </span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* TIMELINE */}
            {prog && (
              <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F4]/50 dark:bg-[#0B0F1A]/60 overflow-hidden">
                <div className="px-3.5 py-2 border-b border-[#E7E0D2] dark:border-white/[0.08]">
                  <p className="text-[10px] font-bold tracking-wider uppercase text-slate-500 dark:text-slate-400">
                    Timeline
                  </p>
                </div>
                <div className="p-3.5 space-y-2.5 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                    <div>
                      <p className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-0.5">
                        Start Date
                      </p>
                      <p className="font-mono font-semibold text-[#0A0E1A] dark:text-slate-200">
                        {fmtDate(target.startDate)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-0.5">
                        Exp. Completion
                      </p>
                      {editing ? (
                        <DatePicker
                          value={expCompletion}
                          onChange={(_, dateStr) => setExpCompletion(dateStr || "")}
                          placeholder="DD-MM-YYYY"
                          dateFormat="dd-MM-yyyy"
                          allowInput
                          className="w-full"
                          buttonClassName="w-full h-8 px-2.5 text-xs rounded-xl border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11]"
                        />
                      ) : (
                        <p className="font-mono font-semibold text-[#0A0E1A] dark:text-slate-200">
                          {fmtDate(target.expCompletionDate)}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <p className="font-mono text-[11px] font-semibold text-[#0A0E1A] dark:text-slate-200">
                      {prog.elapsedDays}/{prog.totalDays} days
                    </p>
                    <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-white/[0.08] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          prog.isCompleted
                            ? "bg-emerald-500"
                            : prog.isOverdue
                            ? "bg-rose-500"
                            : "bg-[#E8C16D]"
                        }`}
                        style={{ width: `${prog.pct}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* REFERENCE */}
            <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F4]/50 dark:bg-[#0B0F1A]/60 overflow-hidden">
              <div className="px-3.5 py-2 border-b border-[#E7E0D2] dark:border-white/[0.08]">
                <p className="text-[10px] font-bold tracking-wider uppercase text-slate-500 dark:text-slate-400">
                  Reference
                </p>
              </div>
              <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-0.5">
                    Party
                  </p>
                  {editing ? (
                    <ThemeSelectDropdown
                      value={partyId}
                      onChange={setPartyId}
                      options={partyOptions}
                      placeholder="Select"
                      searchable
                      searchPlaceholder="Search party..."
                      usePortal
                      dropDirection="up"
                      className="w-full"
                      buttonClassName="w-full justify-between h-8 px-2.5 text-xs rounded-xl border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11]"
                    />
                  ) : (
                    <p className="font-bold text-[#0A0E1A] dark:text-white">
                      {target.partyName || "—"}
                    </p>
                  )}
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-0.5">
                    SO Ref No.
                  </p>
                  {editing ? (
                    <input aria-label="Input field"
                      type="text"
                      value={soRefNo}
                      onChange={(e) => setSoRefNo(e.target.value)}
                      className="w-full h-8 px-2.5 text-xs rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                    />
                  ) : (
                    <p className="font-mono font-bold text-[#0A0E1A] dark:text-white">
                      {target.soRefNo || "—"}
                    </p>
                  )}
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-0.5">
                    Ref. Party SKU
                  </p>
                  {editing ? (
                    <input aria-label="Input field"
                      type="text"
                      value={refPartySku}
                      onChange={(e) => setRefPartySku(e.target.value)}
                      className="w-full h-8 px-2.5 text-xs rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                    />
                  ) : (
                    <p className="font-bold text-[#0A0E1A] dark:text-white">
                      {target.refPartySku || "—"}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="px-5 py-3 border-t border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/40 dark:bg-[#0B0F1A] flex items-center justify-between gap-3">
            <div>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                Prepared by
              </p>
              <p className="text-xs font-bold uppercase text-[#0A0E1A] dark:text-white">
                {target.preparedBy || preparedByFallback}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {editing ? (
                <>
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="h-10 sm:h-11 px-3.5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#0F1626] text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSaveEdit}
                    className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-4 rounded-2xl bg-[#E8C16D] hover:bg-[#d9b25d] text-xs font-bold text-[#0A0E1A] cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{saving ? "Saving..." : "Save"}</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setConfirmOpen(true)}
                    className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-3.5 rounded-2xl bg-rose-500/80 hover:bg-rose-500 text-xs font-bold text-white cursor-pointer transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditing(true)}
                    className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-4 rounded-2xl bg-[#0A0E1A] dark:bg-white text-white dark:text-[#0A0E1A] text-xs font-bold cursor-pointer hover:opacity-90 transition"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      <DeleteConfirmModal
        open={confirmOpen}
        title="Delete Production Target"
        itemLabel={target?.lotNo}
        loading={saving}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
