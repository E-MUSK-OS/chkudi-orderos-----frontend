"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ClipboardList, Plus, Save, Search, X } from "lucide-react";
import { toast } from "sonner";
import Modal from "@/components/ui/Modal";
import ThemeSelectDropdown, { ThemeSelectOption } from "@/components/ui/ThemeSelectDropdown";
import { getCurrentUserName } from "@/utils/auth";
import { QcPendingItem } from "../types/qc.types";
import { qcService } from "../services/qc.service";

interface BatchQualityCheckModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
}

interface BatchRow extends QcPendingItem {
  passedQty: number;
  failedQty: number;
  shortQty: number;
  remark: string;
  rejected: boolean;
}

export default function BatchQualityCheckModal({
  isOpen,
  onClose,
  onSaved,
}: BatchQualityCheckModalProps) {
  const [allPending, setAllPending] = useState<QcPendingItem[]>([]);
  const [source, setSource] = useState("");
  const [refNo, setRefNo] = useState("");
  const [materialSku, setMaterialSku] = useState("");
  const [rows, setRows] = useState<BatchRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    qcService
      .getPending({ limit: 200 })
      .then((res) => {
        if (active) setAllPending(res.data?.items || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isOpen]);

  const sourceOptions: ThemeSelectOption[] = useMemo(() => {
    const base = new Set(["Cutting Layer Return", "Pre Job Return", "Purchase"]);
    for (const it of allPending) {
      if (it.source && it.source !== "MRN") base.add(it.source);
    }
    return Array.from(base).map((s) => ({ value: s, label: s }));
  }, [allPending]);

  const refOptions: ThemeSelectOption[] = useMemo(() => {
    const filtered = source
      ? allPending.filter((p) => p.source === source)
      : allPending;
    const unique = Array.from(new Set(filtered.map((p) => p.refNo).filter(Boolean)));
    return unique.map((r) => ({ value: r, label: r }));
  }, [allPending, source]);

  const materialOptions: ThemeSelectOption[] = useMemo(() => {
    const filtered = allPending.filter((p) => {
      if (source && p.source !== source) return false;
      if (refNo && p.refNo !== refNo) return false;
      return true;
    });
    const unique = Array.from(new Set(filtered.map((p) => p.sku).filter(Boolean)));
    return unique.map((m) => ({ value: m, label: m }));
  }, [allPending, source, refNo]);

  const handleSearch = async () => {
    try {
      setLoading(true);
      const res = await qcService.getPending({
        source,
        refNo,
        materialSku,
        limit: 200,
      });
      const list = res.data?.items || [];
      setRows(
        list.map((it) => ({
          ...it,
          passedQty: 0,
          failedQty: 0,
          shortQty: 0,
          remark: "",
          rejected: false,
        }))
      );
    } catch (err: any) {
      toast.error(err?.message || "Failed to search pending takas");
    } finally {
      setLoading(false);
    }
  };

  const updateRow = (idx: number, patch: Partial<BatchRow>) => {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const handleDuplicateRow = (idx: number) => {
    setRows((prev) => {
      const copy = { ...prev[idx], id: `${prev[idx].id}-split-${Date.now()}` };
      const next = [...prev];
      next.splice(idx + 1, 0, copy);
      return next;
    });
  };

  const totals = useMemo(() => {
    return rows.reduce(
      (acc, r) => {
        acc.qty += Number(r.qty) || 0;
        acc.passed += Number(r.passedQty) || 0;
        acc.failed += Number(r.failedQty) || 0;
        acc.short += Number(r.shortQty) || 0;
        return acc;
      },
      { qty: 0, passed: 0, failed: 0, short: 0 }
    );
  }, [rows]);

  const handleSave = async () => {
    if (rows.length === 0) {
      toast.error("Please search and load at least one taka.");
      return;
    }
    try {
      setSaving(true);
      const preparedBy = getCurrentUserName();
      await qcService.createBatchQc(
        rows.map((r) => ({
          source: r.source,
          sourceId: r.sourceId,
          takaNo: r.takaNo,
          barcode: r.barcode,
          materialId: r.materialId,
          sku: r.sku,
          color: r.color,
          category: r.category,
          unit: r.unit,
          partyName: r.partyName,
          refNo: r.refNo,
          refDate: r.refDate,
          originalQty: r.qty,
          originalRate: r.rate,
          passedQty: r.rejected ? 0 : r.passedQty,
          failedQty: r.rejected ? r.qty : r.failedQty,
          shortQty: r.shortQty,
          finalRate: r.rate,
          width: r.width,
          gsm: r.gsm,
          remarks: r.remark,
          rejected: r.rejected,
          preparedBy,
          isIssued: r.isIssued,
        }))
      );
      toast.success(`Saved ${rows.length} Quality Check record(s)`);
      onSaved();
    } catch (err: any) {
      toast.error(err?.message || "Failed to save batch quality checks");
    } finally {
      setSaving(false);
    }
  };

  const thCls =
    "py-2 px-2 text-xs font-bold text-[#6A4D1D] dark:text-[#E8C16D] border-r border-[#F5E6BE] dark:border-white/[0.08] last:border-r-0 whitespace-nowrap";
  const tdCls =
    "py-1.5 px-2 border-r border-[#F0EAE0] dark:border-white/[0.06] last:border-r-0 align-middle";

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title="Batch Quality Check"
      size="4xl"
    >
      <div className="space-y-4">
        {/* Top Filter Row */}
        <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/50 dark:bg-[#080B11] p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto] gap-3 items-end">
          <div className="space-y-1">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              SOURCE.
            </label>
            <ThemeSelectDropdown
              value={source}
              onChange={(v) => {
                setSource(v);
                setRefNo("");
                setMaterialSku("");
              }}
              options={sourceOptions}
              placeholder="Select"
              className="w-full"
              buttonClassName="w-full h-10 px-3 text-xs rounded-xl"
              usePortal
            />
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              REFERENCE NO.
            </label>
            <ThemeSelectDropdown
              value={refNo}
              onChange={(v) => {
                setRefNo(v);
                setMaterialSku("");
              }}
              options={refOptions}
              placeholder="Select"
              className="w-full"
              buttonClassName="w-full h-10 px-3 text-xs rounded-xl"
              usePortal
            />
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              MATERIAL.
            </label>
            <ThemeSelectDropdown
              value={materialSku}
              onChange={setMaterialSku}
              options={materialOptions}
              placeholder="Select"
              className="w-full"
              buttonClassName="w-full h-10 px-3 text-xs rounded-xl"
              usePortal
            />
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={handleSearch}
            className="w-full lg:w-28 h-10 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#E8C16D] hover:bg-[#d8b05c] text-xs font-bold text-[#0A0E1A] shadow-xs cursor-pointer disabled:opacity-50"
          >
            <Search className="w-3.5 h-3.5" />
            {loading ? "..." : "Search"}
          </button>
        </div>

        {/* Two-Group Table */}
        <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] overflow-x-auto custom-scrollbar">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08]">
                <th
                  colSpan={5}
                  className="py-2 px-3 text-center text-xs font-bold uppercase tracking-wider text-[#6A4D1D] dark:text-[#E8C16D] border-r border-[#F5E6BE] dark:border-white/[0.08]"
                >
                  ORIGINAL TAKA
                </th>
                <th
                  colSpan={5}
                  className="py-2 px-3 text-center text-xs font-bold uppercase tracking-wider text-[#6A4D1D] dark:text-[#E8C16D]"
                >
                  QUALITY CHECK TAKA DETAILS
                </th>
              </tr>
              <tr className="bg-[#FEFAEE]/80 dark:bg-[#080B11]/90 border-b border-[#F5E6BE] dark:border-white/[0.08]">
                <th className={`${thCls} min-w-[75px]`}>Taka No.</th>
                <th className={`${thCls} text-right min-w-[65px]`}>Qty.</th>
                <th className={`${thCls} text-right min-w-[80px]`}>Base Rate.</th>
                <th className={`${thCls} text-right min-w-[90px]`}>Passed Qty.</th>
                <th className={`${thCls} text-right min-w-[90px]`}>Failed Qty.</th>
                <th className={`${thCls} text-right min-w-[90px]`}>Short Qty.</th>
                <th className={`${thCls} text-right min-w-[70px]`}>Width.</th>
                <th className={`${thCls} text-right min-w-[70px]`}>GSM.</th>
                <th className={`${thCls} min-w-[110px]`}>Remark</th>
                <th className={`${thCls} text-center min-w-[100px]`} />
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EAE0] dark:divide-white/[0.06]">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400">
                    <div className="flex flex-col items-center gap-1.5">
                      <ClipboardList className="w-7 h-7 text-[#E8C16D]/60" />
                      <span>No data available.</span>
                    </div>
                  </td>
                </tr>
              ) : (
                rows.map((row, idx) => (
                  <tr key={row.id}>
                    <td className={`${tdCls} font-mono font-bold text-[#0A0E1A] dark:text-white`}>
                      {row.takaNo}
                    </td>
                    <td className={`${tdCls} text-right font-mono`}>
                      {(Number(row.qty) || 0).toFixed(2)}
                    </td>
                    <td className={`${tdCls} text-right font-mono`}>
                      {(Number(row.rate) || 0).toFixed(2)}
                    </td>
                    <td className={tdCls}>
                      <input aria-label="Enter number"
                        type="number"
                        min={0}
                        step="any"
                        disabled={row.rejected}
                        value={row.passedQty || 0}
                        onChange={(e) =>
                          updateRow(idx, {
                            passedQty: parseFloat(e.target.value) || 0,
                          })
                        }
                        className="w-full h-8 px-2 text-right font-mono rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white focus:outline-none focus:border-[#E8C16D] disabled:opacity-40"
                      />
                    </td>
                    <td className={tdCls}>
                      <input aria-label="Enter number"
                        type="number"
                        min={0}
                        step="any"
                        disabled={row.rejected}
                        value={row.failedQty || 0}
                        onChange={(e) =>
                          updateRow(idx, {
                            failedQty: parseFloat(e.target.value) || 0,
                          })
                        }
                        className="w-full h-8 px-2 text-right font-mono rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white focus:outline-none focus:border-[#E8C16D] disabled:opacity-40"
                      />
                    </td>
                    <td className={tdCls}>
                      <input aria-label="Enter number"
                        type="number"
                        min={0}
                        step="any"
                        value={row.shortQty || 0}
                        onChange={(e) =>
                          updateRow(idx, {
                            shortQty: parseFloat(e.target.value) || 0,
                          })
                        }
                        className="w-full h-8 px-2 text-right font-mono rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white focus:outline-none focus:border-[#E8C16D]"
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
                        className="w-full h-8 px-2 text-right font-mono rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white focus:outline-none focus:border-[#E8C16D]"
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
                        className="w-full h-8 px-2 text-right font-mono rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white focus:outline-none focus:border-[#E8C16D]"
                      />
                    </td>
                    <td className={tdCls}>
                      <input aria-label="Remark"
                        type="text"
                        value={row.remark}
                        onChange={(e) => updateRow(idx, { remark: e.target.value })}
                        placeholder="Remark"
                        className="w-full h-8 px-2 rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white focus:outline-none focus:border-[#E8C16D]"
                      />
                    </td>
                    <td className={`${tdCls} text-center whitespace-nowrap`}>
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleDuplicateRow(idx)}
                          title="Add split row"
                          className="p-1.5 rounded-lg border border-[#E7E0D2] dark:border-white/[0.12] text-[#B88728] dark:text-[#E8C16D] hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateRow(idx, { rejected: !row.rejected })
                          }
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer transition-colors ${
                            row.rejected
                              ? "bg-rose-600 text-white border-rose-600"
                              : "border-[#E7E0D2] dark:border-white/[0.12] text-slate-600 dark:text-slate-300 hover:bg-rose-50 dark:hover:bg-rose-500/10 hover:text-rose-600"
                          }`}
                        >
                          Reject
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}

              {rows.length > 0 && (
                <tr className="bg-[#FEFAEE]/80 dark:bg-[#080B11] font-bold border-t border-[#F5E6BE] dark:border-white/[0.08]">
                  <td className={`${tdCls} text-[#6A4D1D] dark:text-[#E8C16D]`}>
                    TOTAL
                  </td>
                  <td className={`${tdCls} text-right font-mono`}>
                    {totals.qty.toFixed(2)}
                  </td>
                  <td className={tdCls} />
                  <td className={`${tdCls} text-right font-mono text-emerald-600 dark:text-emerald-400`}>
                    {totals.passed.toFixed(2)}
                  </td>
                  <td className={`${tdCls} text-right font-mono text-rose-600 dark:text-rose-400`}>
                    {totals.failed.toFixed(2)}
                  </td>
                  <td className={`${tdCls} text-right font-mono`}>
                    {totals.short.toFixed(2)}
                  </td>
                  <td colSpan={4} className={tdCls} />
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Footer */}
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
            disabled={saving}
            onClick={handleSave}
            className="w-full sm:w-auto inline-flex h-10 items-center justify-center gap-1.5 px-6 rounded-xl sm:rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] text-xs font-bold text-[#0A0E1A] shadow-sm cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
