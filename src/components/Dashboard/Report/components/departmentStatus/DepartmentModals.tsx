"use client";

import React from "react";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import {
  AlertTriangle,
  Bell,
  Box,
  Building2,
  Calendar,
  Check,
  Clock,
  Home,
  Loader2,
  Megaphone,
  PlusCircle,
  RotateCcw,
  Star,
  X,
} from "lucide-react";
import type {
  LotCuttingDetailResponse,
  LotPlanningResponse,
  LotStageDetailResponse,
} from "../../services/departmentStatus.service";
import { LotThumb } from "./departmentStatusUtils";

export function PlanningModal({
  open,
  loading,
  data,
  selectedFabrics,
  setSelectedFabrics,
  selectedTrims,
  setSelectedTrims,
  fabricUserId,
  setFabricUserId,
  trimUserId,
  setTrimUserId,
  sendingSection,
  togglingComplete,
  onClose,
  onRePlanning,
  onToggleComplete,
  onSendNotify,
}: {
  open: boolean;
  loading: boolean;
  data: LotPlanningResponse | null;
  selectedFabrics: string[];
  setSelectedFabrics: React.Dispatch<React.SetStateAction<string[]>>;
  selectedTrims: string[];
  setSelectedTrims: React.Dispatch<React.SetStateAction<string[]>>;
  fabricUserId: string;
  setFabricUserId: (v: string) => void;
  trimUserId: string;
  setTrimUserId: (v: string) => void;
  sendingSection: "Fabric" | "Trim" | null;
  togglingComplete: boolean;
  onClose: () => void;
  onRePlanning: () => void;
  onToggleComplete: () => void;
  onSendNotify: (section: "Fabric" | "Trim") => void;
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[1350px] rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#0F1626] shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-5 py-3.5 border-b border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3] dark:bg-[#080B11] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-5">
            <div className="flex items-center gap-2 text-[20px] font-black text-[#0A0E1A] dark:text-white">
              <Building2 className="w-5 h-5 text-[#B88728] dark:text-[#E8C16D]" />
              <span>Planning</span>
            </div>
            <div className="h-5 w-px bg-[#E7E0D2] dark:bg-white/[0.12]" />
            <div className="text-xs">
              <div className="text-slate-600 dark:text-slate-300 font-bold">Lot No.</div>
              <div className="font-black text-[#0A0E1A] dark:text-white">{data?.lotNo || "-"}</div>
            </div>
            <div className="h-5 w-px bg-[#E7E0D2] dark:bg-white/[0.12]" />
            <div className="text-xs">
              <div className="text-slate-600 dark:text-slate-300 font-bold">SKU.</div>
              <div className="font-black text-[#0A0E1A] dark:text-white">
                {data?.productSku || "-"}
              </div>
            </div>
            <div className="h-5 w-px bg-[#E7E0D2] dark:bg-white/[0.12]" />
            <div className="text-xs">
              <div className="text-slate-600 dark:text-slate-300 font-bold">Unit.</div>
              <div className="font-black text-[#0A0E1A] dark:text-white">
                {data?.targetQty ?? 0} Pcs
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-600 dark:text-slate-300 font-bold">Status:</span>
              <span className="px-2.5 py-0.5 rounded-full border border-[#E7E0D2] dark:border-white/[0.14] bg-white dark:bg-[#14171F] font-bold text-[#0A0E1A] dark:text-white">
                {data?.isPlanningComplete ? "Completed" : data?.status || "In Progress"}
              </span>
            </div>
            <button
              type="button"
              onClick={onRePlanning}
              disabled={loading}
              className="h-8 px-3 rounded-lg bg-[#E8C16D] text-[#0A0E1A] text-xs font-black hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              Re-Planning
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-lg text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 custom-scrollbar">
          {loading && !data ? (
            <div className="py-20 flex items-center justify-center gap-2 text-xs text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Loading planning details...</span>
            </div>
          ) : (
            <>
              {/* Fabric Cost */}
              <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] overflow-hidden">
                <div className="px-4 py-2.5 border-b border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3]/70 dark:bg-[#14171F] flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs sm:text-sm font-black text-[#0A0E1A] dark:text-white">
                    Fabric Cost.
                  </h3>
                  <div className="flex items-center gap-2">
                    <div className="w-[180px]">
                      <ThemeSelectDropdown
                        value={fabricUserId}
                        onChange={setFabricUserId}
                        options={[
                          { value: "", label: "Select user" },
                          ...(data?.users || []).map((u) => ({ value: u.id, label: u.name })),
                        ]}
                        searchable
                        searchPlaceholder="Search user..."
                        usePortal
                        className="w-full"
                        buttonClassName="h-8 w-full justify-between rounded-lg border-[#E7E0D2] bg-white px-2.5 text-xs font-semibold text-[#0A0E1A] dark:border-white/[0.12] dark:bg-[#080B11] dark:text-white"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => onSendNotify("Fabric")}
                      disabled={sendingSection === "Fabric"}
                      className="h-11 px-3.5 rounded-lg border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <span>Send</span>
                      <Bell className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-[#6A4D1D] dark:text-[#E8C16D] font-bold">
                      <tr>
                        <th className="py-2.5 px-3 w-10">No.</th>
                        <th className="py-2.5 px-2 w-9">
                          <button
                            type="button"
                            onClick={() => {
                              const all = (data?.fabrics || []).map((f) => f.sku);
                              setSelectedFabrics((prev) =>
                                all.length > 0 && all.every((s) => prev.includes(s)) ? [] : all
                              );
                            }}
                            className={`w-4 h-4 rounded flex items-center justify-center border cursor-pointer ${
                              (data?.fabrics || []).length > 0 &&
                              (data?.fabrics || []).every((f) => selectedFabrics.includes(f.sku))
                                ? "bg-[#E8C16D] border-[#E8C16D] text-[#0A0E1A]"
                                : "border-slate-300 dark:border-white/25"
                            }`}
                          >
                            {(data?.fabrics || []).length > 0 &&
                              (data?.fabrics || []).every((f) => selectedFabrics.includes(f.sku)) && (
                                <Check className="w-3 h-3 stroke-[3]" />
                              )}
                          </button>
                        </th>
                        <th className="py-2.5 px-3">Fabrics SKU.</th>
                        <th className="py-2.5 px-3">Color.</th>
                        <th className="py-2.5 px-3 text-right">Per Unit Qty.</th>
                        <th className="py-2.5 px-3 text-right">Required Qty.</th>
                        <th className="py-2.5 px-3 text-right">Real Stock.</th>
                        <th className="py-2.5 px-3 text-right">Available Stock.</th>
                        <th className="py-2.5 px-3 text-right">Short/Surplus Stock.</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E7E0D2]/60 dark:divide-white/[0.06]">
                      {(data?.fabrics || []).length === 0 ? (
                        <tr>
                          <td colSpan={9} className="py-6 text-center text-slate-400">
                            No fabric requirements found for this lot.
                          </td>
                        </tr>
                      ) : (
                        (data?.fabrics || []).map((f, idx) => {
                          const checked = selectedFabrics.includes(f.sku);
                          return (
                            <tr
                              key={f.id}
                              onClick={() =>
                                setSelectedFabrics((prev) =>
                                  prev.includes(f.sku)
                                    ? prev.filter((x) => x !== f.sku)
                                    : [...prev, f.sku]
                                )
                              }
                              className="hover:bg-[#FAF8F3]/60 dark:hover:bg-white/[0.02] cursor-pointer"
                            >
                              <td className="py-2.5 px-3 text-slate-400 font-semibold">
                                {idx + 1}
                              </td>
                              <td className="py-2.5 px-2">
                                <div
                                  className={`w-4 h-4 rounded flex items-center justify-center border ${
                                    checked
                                      ? "bg-[#E8C16D] border-[#E8C16D] text-[#0A0E1A]"
                                      : "border-slate-300 dark:border-white/25"
                                  }`}
                                >
                                  {checked && <Check className="w-3 h-3 stroke-[3]" />}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 font-bold text-[#0A0E1A] dark:text-white">
                                <span className="inline-flex items-center gap-1.5">
                                  <span>{f.sku}</span>
                                  {f.isPrimary && <Star className="w-3.5 h-3.5 text-sky-500" />}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 font-semibold text-slate-600 dark:text-slate-300">
                                {f.color}
                              </td>
                              <td className="py-2.5 px-3 text-right font-bold text-[#0A0E1A] dark:text-white">
                                <div>{f.perUnitQty}</div>
                                <div className="text-[10px] text-slate-400 font-semibold">
                                  {f.unit}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-right font-bold text-[#0A0E1A] dark:text-white">
                                <div>{f.requiredQty}</div>
                                <div className="text-[10px] text-slate-400 font-semibold">
                                  {f.unit}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-right font-bold text-[#0A0E1A] dark:text-white">
                                <div>{f.realStock}</div>
                                <div className="text-[10px] text-slate-400 font-semibold">
                                  {f.unit}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-right font-bold text-[#0A0E1A] dark:text-white">
                                <div>{f.availableStock}</div>
                                <div className="text-[10px] text-slate-400 font-semibold">
                                  {f.unit}
                                </div>
                              </td>
                              <td
                                className={`py-2.5 px-3 text-right font-black ${
                                  f.shortSurplus < 0 ? "text-rose-500" : "text-emerald-500"
                                }`}
                              >
                                <div>{Math.abs(f.shortSurplus)}</div>
                                <div className="text-[10px] text-slate-400 font-semibold">
                                  {f.unit}
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Trim Cost */}
              <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] overflow-hidden">
                <div className="px-4 py-2.5 border-b border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3]/70 dark:bg-[#14171F] flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs sm:text-sm font-black text-[#0A0E1A] dark:text-white">
                    Trim Cost.
                  </h3>
                  <div className="flex items-center gap-2">
                    <div className="w-[180px]">
                      <ThemeSelectDropdown
                        value={trimUserId}
                        onChange={setTrimUserId}
                        options={[
                          { value: "", label: "Select user" },
                          ...(data?.users || []).map((u) => ({ value: u.id, label: u.name })),
                        ]}
                        searchable
                        searchPlaceholder="Search user..."
                        usePortal
                        className="w-full"
                        buttonClassName="h-8 w-full justify-between rounded-lg border-[#E7E0D2] bg-white px-2.5 text-xs font-semibold text-[#0A0E1A] dark:border-white/[0.12] dark:bg-[#080B11] dark:text-white"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => onSendNotify("Trim")}
                      disabled={sendingSection === "Trim"}
                      className="h-11 px-3.5 rounded-lg border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <span>Send</span>
                      <Bell className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-[#6A4D1D] dark:text-[#E8C16D] font-bold">
                      <tr>
                        <th className="py-2.5 px-3 w-10">No.</th>
                        <th className="py-2.5 px-2 w-9">
                          <button
                            type="button"
                            onClick={() => {
                              const all = (data?.trims || []).map((t) => t.sku);
                              setSelectedTrims((prev) =>
                                all.length > 0 && all.every((s) => prev.includes(s)) ? [] : all
                              );
                            }}
                            className={`w-4 h-4 rounded flex items-center justify-center border cursor-pointer ${
                              (data?.trims || []).length > 0 &&
                              (data?.trims || []).every((t) => selectedTrims.includes(t.sku))
                                ? "bg-[#E8C16D] border-[#E8C16D] text-[#0A0E1A]"
                                : "border-slate-300 dark:border-white/25"
                            }`}
                          >
                            {(data?.trims || []).length > 0 &&
                              (data?.trims || []).every((t) => selectedTrims.includes(t.sku)) && (
                                <Check className="w-3 h-3 stroke-[3]" />
                              )}
                          </button>
                        </th>
                        <th className="py-2.5 px-3">Trim SKU.</th>
                        <th className="py-2.5 px-3">Department.</th>
                        <th className="py-2.5 px-3 text-right">Per Unit Qty.</th>
                        <th className="py-2.5 px-3 text-right">Required Qty.</th>
                        <th className="py-2.5 px-3 text-right">Real Stock.</th>
                        <th className="py-2.5 px-3 text-right">Available Stock.</th>
                        <th className="py-2.5 px-3 text-right">Short/Surplus Stock.</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E7E0D2]/60 dark:divide-white/[0.06]">
                      {(data?.trims || []).length === 0 ? (
                        <tr>
                          <td colSpan={9} className="py-6 text-center text-slate-400">
                            No trim requirements found for this lot.
                          </td>
                        </tr>
                      ) : (
                        (data?.trims || []).map((t, idx) => {
                          const checked = selectedTrims.includes(t.sku);
                          return (
                            <tr
                              key={t.id}
                              onClick={() =>
                                setSelectedTrims((prev) =>
                                  prev.includes(t.sku)
                                    ? prev.filter((x) => x !== t.sku)
                                    : [...prev, t.sku]
                                )
                              }
                              className="hover:bg-[#FAF8F3]/60 dark:hover:bg-white/[0.02] cursor-pointer"
                            >
                              <td className="py-2.5 px-3 text-slate-400 font-semibold">
                                {idx + 1}
                              </td>
                              <td className="py-2.5 px-2">
                                <div
                                  className={`w-4 h-4 rounded flex items-center justify-center border ${
                                    checked
                                      ? "bg-[#E8C16D] border-[#E8C16D] text-[#0A0E1A]"
                                      : "border-slate-300 dark:border-white/25"
                                  }`}
                                >
                                  {checked && <Check className="w-3 h-3 stroke-[3]" />}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 font-bold text-[#0A0E1A] dark:text-white">
                                {t.sku}
                              </td>
                              <td className="py-2.5 px-3 font-semibold text-slate-600 dark:text-slate-300">
                                {t.department}
                              </td>
                              <td className="py-2.5 px-3 text-right font-bold text-[#0A0E1A] dark:text-white">
                                <div>{t.perUnitQty}</div>
                                <div className="text-[10px] text-slate-400 font-semibold">
                                  {t.unit}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-right font-bold text-[#0A0E1A] dark:text-white">
                                <div>{t.requiredQty}</div>
                                <div className="text-[10px] text-slate-400 font-semibold">
                                  {t.unit}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-right font-bold text-[#0A0E1A] dark:text-white">
                                <div>{t.realStock}</div>
                                <div className="text-[10px] text-slate-400 font-semibold">
                                  {t.unit}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-right font-bold text-[#0A0E1A] dark:text-white">
                                <div>{t.availableStock}</div>
                                <div className="text-[10px] text-slate-400 font-semibold">
                                  {t.unit}
                                </div>
                              </td>
                              <td
                                className={`py-2.5 px-3 text-right font-black ${
                                  t.shortSurplus < 0 ? "text-rose-500" : "text-emerald-500"
                                }`}
                              >
                                <div>{Math.abs(t.shortSurplus)}</div>
                                <div className="text-[10px] text-slate-400 font-semibold">
                                  {t.unit}
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Bottom 2 Placeholder Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3]/60 dark:bg-[#14171F] py-3 px-4 text-center">
                  <div className="text-xs font-black text-[#0A0E1A] dark:text-white">
                    Department Status
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Feature will be available soon
                  </div>
                </div>
                <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3]/60 dark:bg-[#14171F] py-3 px-4 text-center">
                  <div className="text-xs font-black text-[#0A0E1A] dark:text-white">
                    History Report
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Feature will be available soon
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3 border-t border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3] dark:bg-[#080B11] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs">
            <span className="font-bold text-slate-600 dark:text-slate-300">
              Is Planning Complete?
            </span>
            <button
              type="button"
              onClick={onToggleComplete}
              disabled={togglingComplete}
              className={`w-9 h-5 rounded-full transition-colors p-0.5 cursor-pointer ${
                data?.isPlanningComplete ? "bg-emerald-500" : "bg-slate-300 dark:bg-white/20"
              }`}
            >
              <div
                className={`w-4 h-4 rounded-full bg-white transition-transform ${
                  data?.isPlanningComplete ? "translate-x-4" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          <div className="flex items-center gap-1.5 text-[11px] font-bold text-rose-500">
            <Megaphone className="w-3.5 h-3.5" />
            <span>MATERIAL RATE RETRIEVE FROM LATEST PURCHASE HISTORY.</span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="h-8 px-4 rounded-lg border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#14171F] text-xs font-bold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

export function CuttingDetailModal({
  open,
  loading,
  data,
  onClose,
}: {
  open: boolean;
  loading: boolean;
  data: LotCuttingDetailResponse | null;
  onClose: () => void;
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[1350px] rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#0F1626] shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3] dark:bg-[#080B11] flex items-center justify-between">
          <h3 className="text-[20px] font-black text-[#0A0E1A] dark:text-white">Cutting</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 custom-scrollbar">
          {loading && !data ? (
            <div className="py-20 flex items-center justify-center gap-2 text-xs text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Loading cutting details...</span>
            </div>
          ) : data ? (
            <>
              <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3]/60 dark:bg-[#14171F] p-4 flex flex-col md:flex-row items-start md:items-center gap-4">
                <LotThumb src={data.imageUrl} alt={data.productSku} sizeClass="w-[160px] h-[160px]" />
                <div className="flex-1 min-w-0 w-full space-y-3">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="px-3 py-1 rounded-lg border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#080B11] font-extrabold text-[#0A0E1A] dark:text-white">
                      Lot. {data.lotNo}
                    </span>
                    <span className="px-3 py-1 rounded-lg border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#080B11] font-extrabold text-[#0A0E1A] dark:text-white">
                      SKU. {data.productSku}
                    </span>
                    <span className="px-3 py-1 rounded-lg border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#080B11] font-extrabold text-[#0A0E1A] dark:text-white">
                      Target. {data.targetQty} Pcs
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] px-5 py-4 flex items-center justify-between">
                      <div>
                        <div className="text-sm font-bold text-slate-600 dark:text-slate-300">
                          Order
                        </div>
                        <div className="text-xl font-black text-sky-500 mt-1">
                          {data.orderQty} Pcs
                        </div>
                      </div>
                      <Box className="w-7 h-7 text-sky-500" />
                    </div>

                    <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] px-5 py-4 flex items-center justify-between">
                      <div>
                        <div className="text-sm font-bold text-slate-600 dark:text-slate-300">
                          Return
                        </div>
                        <div className="text-xl font-black text-emerald-500 mt-1">
                          {data.returnQty} Pcs
                        </div>
                      </div>
                      <RotateCcw className="w-7 h-7 text-emerald-500" />
                    </div>

                    <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] px-5 py-4 flex items-center justify-between">
                      <div>
                        <div className="text-sm font-bold text-slate-600 dark:text-slate-300">
                          Short
                        </div>
                        <div className="text-xl font-black text-rose-500 mt-1">
                          {data.shortQty} Pcs
                        </div>
                      </div>
                      <AlertTriangle className="w-7 h-7 text-rose-500" />
                    </div>

                    <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] px-5 py-4 flex items-center justify-between">
                      <div>
                        <div className="text-sm font-bold text-slate-600 dark:text-slate-300">
                          Pending
                        </div>
                        <div className="text-xl font-black text-orange-500 mt-1">
                          {data.pendingQty} Pcs
                        </div>
                      </div>
                      <Clock className="w-7 h-7 text-orange-500" />
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3]/40 dark:bg-[#14171F] overflow-hidden flex flex-col">
                  <div className="p-4 lg:h-[96px] border-b border-[#E7E0D2] dark:border-white/[0.08] flex items-center justify-between gap-3">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <Home className="w-5 h-5 text-slate-500 dark:text-slate-400" />
                        <span className="px-3 py-0.5 rounded-full bg-white dark:bg-[#080B11] border border-[#E7E0D2] dark:border-white/[0.12] text-sm font-bold text-[#0A0E1A] dark:text-white">
                          {data.worksiteType}
                        </span>
                        <span className="text-lg font-black text-[#0A0E1A] dark:text-white">
                          {data.partyName}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-base text-slate-500 dark:text-slate-400">
                        <Calendar className="w-4 h-4" />
                        <span>Exp. completion.</span>
                        <strong className="text-[#0A0E1A] dark:text-white font-bold">
                          {data.expCompletionDate}
                        </strong>
                      </div>
                    </div>

                    {data.overdueDays > 0 && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-500 text-white text-xs font-bold shrink-0">
                        <Clock className="w-3.5 h-3.5" />
                        {data.overdueDays}d overdue
                      </span>
                    )}
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-[#6A4D1D] dark:text-[#E8C16D] font-bold">
                        <tr>
                          <th className="py-2.5 px-3">Size</th>
                          <th className="py-2.5 px-3 text-right">Target Qty</th>
                          <th className="py-2.5 px-3 text-right">Order Qty</th>
                          <th className="py-2.5 px-3 text-right">Return Qty / Bundle</th>
                          <th className="py-2.5 px-3 text-right">Short Qty</th>
                          <th className="py-2.5 px-3 text-right">Pending Qty</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E7E0D2]/60 dark:divide-white/[0.06]">
                        {data.sizeRows.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="py-8 text-center text-slate-400">
                              No size breakdown available.
                            </td>
                          </tr>
                        ) : (
                          data.sizeRows.map((sr) => (
                            <tr key={sr.size}>
                              <td className="py-2.5 px-3 font-black text-[#0A0E1A] dark:text-white">
                                {sr.size}
                              </td>
                              <td className="py-2.5 px-3 text-right font-bold text-sky-500">
                                <div>{sr.targetQty}</div>
                                <div className="text-[10px] text-slate-400">PCS</div>
                              </td>
                              <td className="py-2.5 px-3 text-right font-bold text-sky-500">
                                <div>{sr.orderQty}</div>
                                <div className="text-[10px] text-slate-400">PCS</div>
                              </td>
                              <td className="py-2.5 px-3 text-right font-bold text-emerald-500">
                                <div>
                                  {sr.returnQty} / {sr.bundleCount}
                                </div>
                                <div className="text-[10px] text-slate-400">PCS</div>
                              </td>
                              <td className="py-2.5 px-3 text-right font-bold text-rose-500">
                                <div>{sr.shortQty}</div>
                                <div className="text-[10px] text-slate-400">PCS</div>
                              </td>
                              <td className="py-2.5 px-3 text-right font-bold text-orange-500">
                                <div>{sr.pendingQty}</div>
                                <div className="text-[10px] text-slate-400">PCS</div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                      {data.sizeRows.length > 0 && (
                        <tfoot className="bg-[#FAF8F3] dark:bg-[#080B11] border-t border-[#E7E0D2] dark:border-white/[0.08] font-black">
                          <tr>
                            <td className="py-2.5 px-3 text-[#0A0E1A] dark:text-white">Total</td>
                            <td className="py-2.5 px-3 text-right text-sky-500">
                              {data.sizeRows.reduce((s, r) => s + r.targetQty, 0)}
                            </td>
                            <td className="py-2.5 px-3 text-right text-sky-500">
                              {data.sizeRows.reduce((s, r) => s + r.orderQty, 0)}
                            </td>
                            <td className="py-2.5 px-3 text-right text-emerald-500">
                              {data.sizeRows.reduce((s, r) => s + r.returnQty, 0)} /{" "}
                              {data.sizeRows.reduce((s, r) => s + r.bundleCount, 0)}
                            </td>
                            <td className="py-2.5 px-3 text-right text-rose-500">
                              {data.sizeRows.reduce((s, r) => s + r.shortQty, 0)}
                            </td>
                            <td className="py-2.5 px-3 text-right text-orange-500">
                              {data.sizeRows.reduce((s, r) => s + r.pendingQty, 0)}
                            </td>
                          </tr>
                        </tfoot>
                      )}
                    </table>
                  </div>
                </div>

                <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3]/40 dark:bg-[#14171F] overflow-hidden flex flex-col">
                  <div className="p-4 lg:h-[96px] border-b border-[#E7E0D2] dark:border-white/[0.08] flex items-center gap-2">
                    <Box className="w-5 h-5 text-indigo-500" />
                    <h4 className="text-base font-black text-[#0A0E1A] dark:text-white">
                      Material Details
                    </h4>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-[#6A4D1D] dark:text-[#E8C16D] font-bold">
                        <tr>
                          <th className="py-2.5 px-3">Material SKU</th>
                          <th className="py-2.5 px-3 text-right">Required</th>
                          <th className="py-2.5 px-3 text-right">Issued</th>
                          <th className="py-2.5 px-3 text-right">Used</th>
                          <th className="py-2.5 px-3 text-right">Return</th>
                          <th className="py-2.5 px-3 text-right">Short</th>
                          <th className="py-2.5 px-3 text-right">Balance</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E7E0D2]/60 dark:divide-white/[0.06]">
                        {data.materialRows.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="py-8 text-center text-slate-400">
                              No material details found for this lot.
                            </td>
                          </tr>
                        ) : (
                          data.materialRows.map((m) => (
                            <tr key={m.sku}>
                              <td className="py-2.5 px-3 font-bold text-[#0A0E1A] dark:text-white">
                                {m.sku}
                              </td>
                              <td className="py-2.5 px-3 text-right font-bold text-[#0A0E1A] dark:text-white">
                                <div>{m.requiredQty}</div>
                                <div className="text-[10px] text-slate-400">{m.unit}</div>
                              </td>
                              <td className="py-2.5 px-3 text-right font-bold text-sky-500">
                                <div>{m.issuedQty}</div>
                                <div className="text-[10px] text-slate-400">{m.unit}</div>
                              </td>
                              <td className="py-2.5 px-3 text-right font-bold text-emerald-500">
                                <div>{m.usedQty}</div>
                                <div className="text-[10px] text-slate-400">{m.unit}</div>
                              </td>
                              <td className="py-2.5 px-3 text-right font-bold text-rose-500">
                                <div>{m.returnQty}</div>
                                <div className="text-[10px] text-slate-400">{m.unit}</div>
                              </td>
                              <td className="py-2.5 px-3 text-right font-bold text-rose-500">
                                <div>{m.shortQty}</div>
                                <div className="text-[10px] text-slate-400">{m.unit}</div>
                              </td>
                              <td className="py-2.5 px-3 text-right font-bold text-[#0A0E1A] dark:text-white">
                                <div>{m.balanceQty}</div>
                                <div className="text-[10px] text-slate-400">{m.unit}</div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                      {data.materialRows.length > 0 && (
                        <tfoot className="bg-[#FAF8F3] dark:bg-[#080B11] border-t border-[#E7E0D2] dark:border-white/[0.08] font-black">
                          <tr>
                            <td className="py-2.5 px-3 text-[#0A0E1A] dark:text-white">Total</td>
                            <td className="py-2.5 px-3 text-right text-[#0A0E1A] dark:text-white">
                              {Math.round(
                                data.materialRows.reduce((s, r) => s + r.requiredQty, 0) * 100
                              ) / 100}
                            </td>
                            <td className="py-2.5 px-3 text-right text-sky-500">
                              {Math.round(
                                data.materialRows.reduce((s, r) => s + r.issuedQty, 0) * 100
                              ) / 100}
                            </td>
                            <td className="py-2.5 px-3 text-right text-emerald-500">
                              {Math.round(
                                data.materialRows.reduce((s, r) => s + r.usedQty, 0) * 100
                              ) / 100}
                            </td>
                            <td className="py-2.5 px-3 text-right text-rose-500">
                              {Math.round(
                                data.materialRows.reduce((s, r) => s + r.returnQty, 0) * 100
                              ) / 100}
                            </td>
                            <td className="py-2.5 px-3 text-right text-rose-500">
                              {Math.round(
                                data.materialRows.reduce((s, r) => s + r.shortQty, 0) * 100
                              ) / 100}
                            </td>
                            <td className="py-2.5 px-3 text-right text-[#0A0E1A] dark:text-white">
                              {Math.round(
                                data.materialRows.reduce((s, r) => s + r.balanceQty, 0) * 100
                              ) / 100}
                            </td>
                          </tr>
                        </tfoot>
                      )}
                    </table>
                  </div>
                </div>
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function StageDetailModal({
  open,
  loading,
  stageTitle,
  data,
  onClose,
}: {
  open: boolean;
  loading: boolean;
  stageTitle: string;
  data: LotStageDetailResponse | null;
  onClose: () => void;
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[1350px] rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#0F1626] shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3] dark:bg-[#080B11] flex items-center justify-between">
          <h3 className="text-[20px] font-black text-[#0A0E1A] dark:text-white">
            {data?.title || stageTitle}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 custom-scrollbar">
          {loading && !data ? (
            <div className="py-20 flex items-center justify-center gap-2 text-xs text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Loading stage details...</span>
            </div>
          ) : data ? (
            <>
              <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3]/60 dark:bg-[#14171F] p-4 flex flex-col md:flex-row items-start md:items-center gap-4">
                <LotThumb src={data.imageUrl} alt={data.productSku} sizeClass="w-[160px] h-[160px]" />
                <div className="flex-1 min-w-0 w-full space-y-3">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="px-3 py-1 rounded-lg border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#080B11] font-extrabold text-[#0A0E1A] dark:text-white">
                      Lot. {data.lotNo}
                    </span>
                    <span className="px-3 py-1 rounded-lg border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#080B11] font-extrabold text-[#0A0E1A] dark:text-white">
                      SKU. {data.productSku}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] px-5 py-4 flex items-center justify-between">
                      <div>
                        <div className="text-sm font-bold text-slate-600 dark:text-slate-300">
                          Issue
                        </div>
                        <div className="text-xl font-black text-sky-500 mt-1">
                          {data.issueQty} Pcs
                        </div>
                      </div>
                      <Box className="w-7 h-7 text-sky-500" />
                    </div>

                    <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] px-5 py-4 flex items-center justify-between">
                      <div>
                        <div className="text-sm font-bold text-slate-600 dark:text-slate-300">
                          {data.department === "Finishing" ? "Stock In" : "Return"}
                        </div>
                        <div className="text-xl font-black text-emerald-500 mt-1">
                          {data.department === "Finishing"
                            ? data.stockInQty ?? data.returnQty
                            : data.returnQty}{" "}
                          Pcs
                        </div>
                      </div>
                      <RotateCcw className="w-7 h-7 text-emerald-500" />
                    </div>

                    <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] px-5 py-4 flex items-center justify-between">
                      <div>
                        <div className="text-sm font-bold text-slate-600 dark:text-slate-300">
                          Short
                        </div>
                        <div className="text-xl font-black text-rose-500 mt-1">
                          {data.shortQty} Pcs
                        </div>
                      </div>
                      <AlertTriangle className="w-7 h-7 text-rose-500" />
                    </div>

                    {data.department === "Finishing" ? (
                      <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] px-5 py-4 flex items-center justify-between">
                        <div>
                          <div className="text-sm font-bold text-slate-600 dark:text-slate-300">
                            Pending
                          </div>
                          <div className="text-xl font-black text-orange-500 mt-1">
                            {data.pendingQty ??
                              Math.max(0, data.issueQty - data.returnQty - data.shortQty)}{" "}
                            Pcs
                          </div>
                        </div>
                        <Clock className="w-7 h-7 text-orange-500" />
                      </div>
                    ) : (
                      <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] px-5 py-4 flex items-center justify-between">
                        <div>
                          <div className="text-sm font-bold text-slate-600 dark:text-slate-300">
                            Surplus
                          </div>
                          <div className="text-xl font-black text-emerald-500 mt-1">
                            {data.surplusQty} Pcs
                          </div>
                        </div>
                        <PlusCircle className="w-7 h-7 text-emerald-500" />
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {data.partyCards.length === 0 ? (
                <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3]/40 dark:bg-[#14171F] py-10 text-center text-xs text-slate-400">
                  No party or issue records found for this stage.
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {data.partyCards.map((pc, pIdx) => (
                    <div
                      key={`${pc.partyName}-${pc.processName}-${pIdx}`}
                      className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3]/40 dark:bg-[#14171F] overflow-hidden flex flex-col"
                    >
                      <div className="p-4 border-b border-[#E7E0D2] dark:border-white/[0.08] flex items-start justify-between gap-3">
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2.5">
                            {pc.worksiteType?.toLowerCase().includes("out") ? (
                              <Building2 className="w-5 h-5 text-indigo-400" />
                            ) : (
                              <Home className="w-5 h-5 text-slate-500 dark:text-slate-400" />
                            )}
                            <span className="px-3 py-0.5 rounded-full bg-white dark:bg-[#080B11] border border-[#E7E0D2] dark:border-white/[0.12] text-sm font-bold text-[#0A0E1A] dark:text-white">
                              {pc.worksiteType}
                            </span>
                            <span className="text-lg font-black text-[#0A0E1A] dark:text-white">
                              {pc.partyName}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-base text-slate-500 dark:text-slate-400">
                            <Calendar className="w-4 h-4" />
                            <span>Exp. completion.</span>
                            <strong className="text-[#0A0E1A] dark:text-white font-bold">
                              {pc.expCompletionDate}
                            </strong>
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-1.5 shrink-0">
                          {pc.isCompleted ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500 text-white text-xs font-bold">
                              <Clock className="w-3.5 h-3.5" />
                              Completed
                            </span>
                          ) : pc.overdueDays > 0 ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-500 text-white text-xs font-bold">
                              <Clock className="w-3.5 h-3.5" />
                              {pc.overdueDays}d overdue
                            </span>
                          ) : (pc.daysLeft ?? 0) > 0 ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-orange-500 text-white text-xs font-bold">
                              <Clock className="w-3.5 h-3.5" />
                              {pc.daysLeft}d left
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-500 text-xs font-bold">
                              <Clock className="w-3.5 h-3.5" />
                              In Process
                            </span>
                          )}
                          {pc.processName && (
                            <span className="px-2.5 py-0.5 rounded-full bg-white dark:bg-[#080B11] border border-[#E7E0D2] dark:border-white/[0.12] text-[11px] font-bold text-[#0A0E1A] dark:text-slate-200">
                              {pc.processName}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-[#6A4D1D] dark:text-[#E8C16D] font-bold">
                            <tr>
                              <th className="py-2.5 px-3">Size</th>
                              <th className="py-2.5 px-3 text-right">Issue Qty</th>
                              <th className="py-2.5 px-3 text-right">Return Qty</th>
                              <th className="py-2.5 px-3 text-right">Short Qty</th>
                              <th className="py-2.5 px-3 text-right">Pending Qty</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E7E0D2]/60 dark:divide-white/[0.06]">
                            {pc.sizeRows.length === 0 ? (
                              <tr>
                                <td colSpan={5} className="py-6 text-center text-slate-400">
                                  No size breakdown available.
                                </td>
                              </tr>
                            ) : (
                              pc.sizeRows.map((sr) => (
                                <tr key={sr.size}>
                                  <td className="py-2.5 px-3 font-black text-[#0A0E1A] dark:text-white">
                                    {sr.size}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-bold text-sky-500">
                                    <div>{sr.issueQty}</div>
                                    <div className="text-[10px] text-slate-400">PCS</div>
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-bold text-emerald-500">
                                    <div>{sr.returnQty}</div>
                                    <div className="text-[10px] text-slate-400">PCS</div>
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-bold text-rose-500">
                                    <div>{sr.shortQty}</div>
                                    <div className="text-[10px] text-slate-400">PCS</div>
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-bold text-orange-500">
                                    <div>{sr.pendingQty}</div>
                                    <div className="text-[10px] text-slate-400">PCS</div>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                          {pc.sizeRows.length > 0 && (
                            <tfoot className="bg-[#FAF8F3] dark:bg-[#080B11] border-t border-[#E7E0D2] dark:border-white/[0.08] font-black">
                              <tr>
                                <td className="py-2.5 px-3 text-[#0A0E1A] dark:text-white">
                                  Total
                                </td>
                                <td className="py-2.5 px-3 text-right text-sky-500">
                                  {pc.sizeRows.reduce((s, r) => s + r.issueQty, 0)}
                                </td>
                                <td className="py-2.5 px-3 text-right text-emerald-500">
                                  {pc.sizeRows.reduce((s, r) => s + r.returnQty, 0)}
                                </td>
                                <td className="py-2.5 px-3 text-right text-rose-500">
                                  {pc.sizeRows.reduce((s, r) => s + r.shortQty, 0)}
                                </td>
                                <td className="py-2.5 px-3 text-right text-orange-500">
                                  {pc.sizeRows.reduce((s, r) => s + r.pendingQty, 0)}
                                </td>
                              </tr>
                            </tfoot>
                          )}
                        </table>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
