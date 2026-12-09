"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ClipboardCheck,
  Eye,
  FileSpreadsheet,
  Save,
  User,
  UserPlus,
  X,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import DatePicker from "@/components/ui/DatePicker";
import ReactSelect, { SelectOption } from "@/components/ui/ReactSelect";
import Pagination from "@/components/ui/Pagination";
import LedgerBookModal from "@/components/Dashboard/OfflineSales/SalesChallan/components/LedgerBookModal";
import {
  StockAssessmentMaterialCandidate,
  StockAssessmentParty,
} from "./types/stockAssessment.types";
import { stockAssessmentService } from "./services/stockAssessment.service";

export default function StockAssessmentCreatePage() {
  const router = useRouter();
  const todayStr = useMemo(() => new Date().toISOString().split("T")[0], []);
  const [assessmentDate, setAssessmentDate] = useState(todayStr);
  const [parties, setParties] = useState<StockAssessmentParty[]>([]);
  const [selectedPartyId, setSelectedPartyId] = useState("");
  const [partyDrawerOpen, setPartyDrawerOpen] = useState(false);
  const [ledgerModalOpen, setLedgerModalOpen] = useState(false);

  const [materials, setMaterials] = useState<StockAssessmentMaterialCandidate[]>([]);
  const [loadingMaterials, setLoadingMaterials] = useState(false);
  const [dirtyIds, setDirtyIds] = useState<Record<string, boolean>>({});
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [saving, setSaving] = useState(false);

  const loadParties = () => {
    stockAssessmentService
      .getParties()
      .then((res) => setParties(res.data || []))
      .catch((err) => toast.error(err?.message || "Failed to load parties"));
  };

  useEffect(() => {
    loadParties();
    const timer = setTimeout(() => setPartyDrawerOpen(true), 150);
    return () => clearTimeout(timer);
  }, []);

  const selectedParty = useMemo(
    () => parties.find((p) => p.id === selectedPartyId) || null,
    [parties, selectedPartyId]
  );

  useEffect(() => {
    if (!selectedParty) {
      setMaterials([]);
      setDirtyIds({});
      return;
    }
    setLoadingMaterials(true);
    stockAssessmentService
      .getPartyMaterials(selectedParty.partyName, selectedParty.id)
      .then((res) => {
        setMaterials(res.data || []);
        setDirtyIds({});
        setPage(1);
      })
      .catch((err) => toast.error(err?.message || "Failed to load materials"))
      .finally(() => setLoadingMaterials(false));
  }, [selectedParty]);

  const totalPages = Math.max(1, Math.ceil(materials.length / Math.max(1, limit)));
  const pagedMaterials = useMemo(() => {
    const start = (page - 1) * limit;
    return materials.slice(start, start + limit).map((item, i) => ({
      item,
      realIdx: start + i,
    }));
  }, [materials, page, limit]);

  const partySelectOptions = useMemo<SelectOption[]>(
    () =>
      parties.map((p) => ({
        value: p.id,
        label: p.partyName,
      })),
    [parties]
  );

  const partyAddress = useMemo(() => {
    if (!selectedParty) return "—";
    const parts = [
      selectedParty.addressLine1,
      selectedParty.addressLine2,
      selectedParty.city,
      selectedParty.state,
      selectedParty.pincode,
    ].filter(Boolean);
    return parts.length > 0 ? parts.join(", ") : "—";
  }, [selectedParty]);

  const itemsToSave = useMemo(() => {
    const dirty = materials.filter((m) => dirtyIds[m.variantId]);
    return dirty.length > 0 ? dirty : materials;
  }, [materials, dirtyIds]);

  const handleRealStockChange = (variantId: string, val: number) => {
    setMaterials((prev) =>
      prev.map((m) =>
        m.variantId === variantId ? { ...m, realStock: val } : m
      )
    );
    setDirtyIds((prev) => ({ ...prev, [variantId]: true }));
  };

  const handleRemarkChange = (variantId: string, remarks: string) => {
    setMaterials((prev) =>
      prev.map((m) =>
        m.variantId === variantId ? { ...m, remarks } : m
      )
    );
    setDirtyIds((prev) => ({ ...prev, [variantId]: true }));
  };

  const handleSave = async () => {
    if (!selectedParty) {
      toast.error("Please select a party first");
      setPartyDrawerOpen(true);
      return;
    }
    if (itemsToSave.length === 0) {
      toast.error("No materials available to assess");
      return;
    }
    try {
      setSaving(true);
      await stockAssessmentService.createAssessments({
        assessmentDate,
        partyId: selectedParty.id,
        partyName: selectedParty.partyName,
        items: itemsToSave.map((m) => ({
          materialId: m.materialId,
          variantId: m.variantId,
          sku: m.sku,
          unit: m.unit,
          availableStock: m.availableStock,
          realStock: m.realStock,
          remarks: m.remarks || "",
        })),
      });
      toast.success("Stock assessment saved");
      router.push("/dashboard/inventory/material/stock-management/stock-assessment");
    } catch (err: any) {
      toast.error(err?.message || "Failed to save stock assessment");
    } finally {
      setSaving(false);
    }
  };

  const thCls =
    "py-2.5 sm:py-3 px-3 text-xs sm:text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] border-r border-[#F5E6BE] dark:border-white/[0.08] last:border-r-0 whitespace-nowrap";
  const tdCls =
    "py-2.5 px-3 border-r border-[#F0EAE0] dark:border-white/[0.06] last:border-r-0 align-middle";

  return (
    <DashboardLayout title="Create Stock Assessment">
      <div className="flex flex-col gap-3 sm:gap-4 font-sans w-full min-h-[calc(100dvh-135px)] xl:h-[calc(100dvh-135px)] xl:overflow-hidden">
        {/* 1. Top Header Bar */}
        <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard/inventory/material/stock-management/stock-assessment"
              title="Back"
              aria-label="Back to Stock Assessment"
              className="inline-flex items-center justify-center h-10 w-10 sm:h-11 sm:w-11 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] text-[#B88728] dark:text-[#E8C16D] hover:bg-[#F5E6BE] dark:hover:bg-[#131B2E] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D] space-y-1.5">
              <ClipboardCheck className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
            </div>
            <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black tracking-tight text-[#0A0E1A] dark:text-white">
              Stock Assessment
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto justify-end">
            <div className="w-full sm:w-36">
              <DatePicker
                allowInput
                value={assessmentDate}
                onChange={(_, dateStr) => setAssessmentDate(dateStr || todayStr)}
                placeholder="YYYY-MM-DD"
                dateFormat="yyyy-MM-dd"
                className="w-full"
                buttonClassName="h-10 sm:h-11 px-2.5 rounded-2xl text-xs sm:text-sm font-semibold border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
              />
            </div>

            <button
              type="button"
              onClick={() => setPartyDrawerOpen(true)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-10 sm:h-11 px-4 rounded-2xl text-xs font-bold transition-all shadow-xs active:scale-[0.98] cursor-pointer border border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] hover:bg-[#FFF3D6] dark:hover:bg-[#262014] ring-2 ring-[#E8C16D]/25 shrink-0"
            >
              <Eye className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate max-w-[180px]">
                {selectedParty ? selectedParty.partyName : "Select Party"}
              </span>
            </button>

            <button
              type="button"
              disabled={saving || !selectedParty || materials.length === 0}
              onClick={handleSave}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] active:scale-[0.98] px-4 sm:px-6 py-2 text-xs sm:text-sm font-bold text-[#0A0E1A] transition-all shadow-md cursor-pointer min-h-[40px] shrink-0 disabled:opacity-45 disabled:hover:bg-[#E8C16D] disabled:cursor-not-allowed"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? "Saving..." : "Save"}</span>
            </button>
          </div>
        </section>

        {/* 2. Main Content Area (Full-width Table + Slide-over Party Details Drawer like MIN) */}
        <div className="relative flex-1 min-h-[340px] xl:min-h-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden flex flex-col">
          <div className="flex-1 min-h-0 overflow-auto custom-scrollbar">
            <table className="w-full text-left border-collapse font-sans">
              <thead className="sticky top-0 z-10">
 <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-xs sm:text-sm font-bold tracking-wider text-[#6A4D1D] dark:text-[#E8C16D]">
 <th className={`${thCls} w-14 text-left`}>No.</th>
 <th className={`${thCls} min-w-[200px]`}>Material SKU.</th>
 <th className={`${thCls} text-left min-w-[150px]`}>
 Available Stock.
 </th>
 <th className={`${thCls} text-left min-w-[150px]`}>
 Real Stock.
 </th>
 <th className={`${thCls} text-left min-w-[150px]`}>
 Surplus/Short
 </th>
 <th className={`${thCls} min-w-[180px]`}>Remark.</th>
 </tr>
 </thead>
              <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06] bg-white dark:bg-[#0F1626] text-xs sm:text-sm">
                {loadingMaterials ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-12 text-center text-xs text-slate-500 dark:text-slate-400"
                    >
                      Loading materials...
                    </td>
                  </tr>
                ) : materials.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-16 text-center">
                      <div className="flex flex-col items-center gap-2 text-slate-400">
                        <FileSpreadsheet className="h-8 w-8 opacity-50" />
                        <span className="text-xs font-medium">
                          {selectedParty
                            ? "No materials found for this party"
                            : "No data available — select a party"}
                        </span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  pagedMaterials.map(({ item: row, realIdx }) => {
                    const diff =
                      Math.round(
                        ((Number(row.availableStock) || 0) -
                          (Number(row.realStock) || 0)) *
                          100
                      ) / 100;
                    const unitLabel = String(row.unit || "KG").toUpperCase();
                    return (
                      <tr
                        key={row.variantId}
                        className="hover:bg-[#FEFAEE]/50 dark:hover:bg-white/[0.02]"
                      >
                        <td
                          className={`${tdCls} text-left font-mono text-xs text-slate-500`}
                        >
                          {realIdx + 1}
                        </td>
                        <td
                          className={`${tdCls} text-xs font-bold text-[#0A0E1A] dark:text-white`}
                        >
                          {row.sku}
                        </td>
                        <td className={`${tdCls} text-left`}>
                          <div className="w-full h-10 sm:h-11 px-3 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/60 dark:bg-[#080B11] flex items-center justify-end font-mono text-xs font-bold text-[#0A0E1A] dark:text-white">
                            {row.availableStock}
                          </div>
                          <div className="text-[10px] font-semibold uppercase text-slate-400 mt-0.5">
                            {unitLabel}
                          </div>
                        </td>
                        <td className={`${tdCls} text-left`}>
                          <input aria-label="Enter number"
                            type="number"
                            step="any"
                            value={row.realStock}
                            onChange={(e) =>
                              handleRealStockChange(
                                row.variantId,
                                parseFloat(e.target.value) || 0
                              )
                            }
                            className="w-full h-10 sm:h-11 px-3 text-left font-mono text-xs font-bold rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white focus:outline-none focus:border-[#E8C16D]"
                          />
                          <div className="text-[10px] font-semibold uppercase text-slate-400 mt-0.5">
                            {unitLabel}
                          </div>
                        </td>
                        <td className={`${tdCls} text-left`}>
                          <div
                            className={`w-full h-10 sm:h-11 px-3 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/60 dark:bg-[#080B11] flex items-center justify-end font-mono text-xs font-bold ${
                              diff > 0
                                ? "text-emerald-600 dark:text-emerald-400"
                                : diff < 0
                                  ? "text-rose-600 dark:text-rose-400"
                                  : "text-[#0A0E1A] dark:text-white"
                            }`}
                          >
                            {diff}
                          </div>
                          <div className="text-[10px] font-semibold uppercase text-slate-400 mt-0.5">
                            {unitLabel}
                          </div>
                        </td>
                        <td className={tdCls}>
                          <input aria-label="Remark"
                            type="text"
                            value={row.remarks || ""}
                            onChange={(e) =>
                              handleRemarkChange(row.variantId, e.target.value)
                            }
                            placeholder="Remark"
                            className="w-full h-10 sm:h-11 px-3 text-xs font-medium rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#E8C16D]"
                          />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <Pagination
            page={page}
            totalPages={totalPages}
            total={materials.length}
            limit={limit}
            options={[10, 20, 50, 100]}
            itemName="entries"
            variant="dark"
            className="shrink-0 border-t border-[#F1E8D0] bg-[#FEFAEE] dark:bg-none dark:bg-[#080B11] px-4 sm:px-6 py-3 sm:py-3.5 dark:border-white/[0.08]"
            onPageChange={setPage}
            onLimitChange={(l) => {
              setLimit(l);
              setPage(1);
            }}
          />

          {/* Slide-over Party Details Drawer (Same as MIN) */}
          <div
            className={`absolute inset-0 z-30 bg-black/40 backdrop-blur-[1px] transition-opacity duration-200 ${
              partyDrawerOpen
                ? "opacity-100 pointer-events-auto"
                : "opacity-0 pointer-events-none"
            }`}
            onClick={() => setPartyDrawerOpen(false)}
          />
          <div
            className={`absolute top-0 right-0 bottom-0 z-40 w-full max-w-md sm:max-w-lg bg-white dark:bg-[#0B0E14] border-l border-[#E7E0D2] dark:border-white/[0.08] shadow-2xl flex flex-col transform transition-transform duration-300 ease-in-out ${
              partyDrawerOpen
                ? "translate-x-0 pointer-events-auto"
                : "translate-x-full pointer-events-none"
            }`}
          >
            <div className="flex items-center justify-between px-5 sm:px-6 pt-5 pb-3 border-b border-[#E7E0D2] dark:border-white/[0.08] shrink-0">
              <h2 className="text-base sm:text-lg font-bold text-[#0A0E1A] dark:text-white">
                Party Details
              </h2>
              <button
                type="button"
                onClick={() => setPartyDrawerOpen(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar p-5 sm:p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#0A0E1A] dark:text-slate-200 mb-1.5">
                  Select Party
                </label>
                <div className="flex items-center gap-2">
                  <div className="flex-1 min-w-0">
                    <ReactSelect
                      options={partySelectOptions}
                      value={
                        partySelectOptions.find((o) => o.value === selectedPartyId) ||
                        null
                      }
                      onChange={(opt: any) => setSelectedPartyId(opt?.value || "")}
                      placeholder="Select Party..."
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setLedgerModalOpen(true)}
                    title="Add New Party"
                    className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FEFAEE] dark:bg-[#080B11] text-[#6A4D1D] dark:text-[#E8C16D] hover:bg-[#FDF2D1] dark:hover:bg-[#131B2E] cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/50 dark:bg-[#080B11] flex items-center justify-center min-h-[108px]">
                  <User className="w-8 h-8 text-slate-400 dark:text-slate-500" />
                </div>

                <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#F7F5F0]/60 dark:bg-[#080B11] p-2.5">
                    <div className="text-[10px] font-semibold uppercase text-slate-400">
                      Name
                    </div>
                    <div className="mt-0.5 text-xs font-bold text-[#0A0E1A] dark:text-white truncate">
                      {selectedParty?.partyName || "—"}
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#F7F5F0]/60 dark:bg-[#080B11] p-2.5">
                    <div className="text-[10px] font-semibold uppercase text-slate-400">
                      Mobile
                    </div>
                    <div className="mt-0.5 text-xs font-bold font-mono text-[#0A0E1A] dark:text-white truncate">
                      {selectedParty?.phone || selectedParty?.whatsapp || "—"}
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#F7F5F0]/60 dark:bg-[#080B11] p-2.5">
                    <div className="text-[10px] font-semibold uppercase text-slate-400">
                      Address
                    </div>
                    <div className="mt-0.5 text-xs font-semibold text-[#0A0E1A] dark:text-slate-200 truncate">
                      {partyAddress}
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#F7F5F0]/60 dark:bg-[#080B11] p-2.5">
                    <div className="text-[10px] font-semibold uppercase text-slate-400">
                      GST
                    </div>
                    <div className="mt-0.5 text-xs font-bold font-mono text-[#0A0E1A] dark:text-white truncate">
                      {selectedParty?.gstin || "—"}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end px-5 sm:px-6 py-3.5 border-t border-[#E7E0D2] dark:border-white/[0.08] shrink-0">
              <button
                type="button"
                onClick={() => setPartyDrawerOpen(false)}
                className="h-10 sm:h-11 px-6 rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] text-[#0A0E1A] text-xs font-bold cursor-pointer"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      </div>

      {ledgerModalOpen && (
        <LedgerBookModal
          isOpen={ledgerModalOpen}
          onClose={() => setLedgerModalOpen(false)}
          onPartyCreated={(created) => {
            const nextParty: StockAssessmentParty = {
              id: created.id,
              partyName: created.partyName,
              phone: created.phone || "",
              addressLine1: created.addressLine1 || "",
              city: created.city || "",
              state: created.state || "",
              gstin: created.gstin || "",
            };
            setParties((prev) => [nextParty, ...prev]);
            setSelectedPartyId(created.id);
            setLedgerModalOpen(false);
          }}
        />
      )}
    </DashboardLayout>
  );
}
