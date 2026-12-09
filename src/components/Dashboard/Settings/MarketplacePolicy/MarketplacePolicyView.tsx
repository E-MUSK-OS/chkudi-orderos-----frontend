"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ClipboardCheck,
  Edit3,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import ThemeSelectDropdown, { ThemeSelectOption } from "@/components/ui/ThemeSelectDropdown";
import {
  CommissionStructureRow,
  MarketplacePolicy,
  MarketplacePolicyPayload,
  marketplacePolicyService,
} from "./services/marketplacePolicy.service";

const fmtMoney = (n: number) =>
  `₹ ${Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

function createDefaultForm(nextCode = "1"): MarketplacePolicyPayload {
  return {
    code: nextCode,
    marketplaceName: "",
    zonalShippingCharge: 0,
    localShippingCharge: 0,
    nationalShippingCharge: 0,
    taxOnShipping: 0,
    pgCharge: 0,
    taxOnPg: 0,
    fullfillmentCharge: 0,
    taxOnFullfillment: 0,
    otherCharge: 0,
    taxOnOther: 0,
    paymentDueDuration: 7,
    returnPendingDues: 60,
    paymentSchedule: 15,
    claimReturnDeliveredDays: 40,
    claimRtoDispatchedDays: 0,
    claimBuyerReturnApproveDays: 0,
    commissionStructures: [],
  };
}

export default function MarketplacePolicyView() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [policies, setPolicies] = useState<MarketplacePolicy[]>([]);
  const [marketplaces, setMarketplaces] = useState<string[]>([]);

  const [mode, setMode] = useState<"list" | "form">("list");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<MarketplacePolicyPayload>(() =>
    createDefaultForm("1")
  );

  const fetchPolicies = useCallback(async () => {
    try {
      setLoading(true);
      const data = await marketplacePolicyService.getPolicies();
      setPolicies(data.policies || []);
      setMarketplaces(data.marketplaces || []);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load marketplace policies");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPolicies();
  }, [fetchPolicies]);

  const marketplaceOptions: ThemeSelectOption[] = useMemo(
    () => marketplaces.map((m) => ({ value: m, label: m })),
    [marketplaces]
  );

  const handleOpenCreate = () => {
    setEditingId(null);
    setForm(createDefaultForm(String(policies.length + 1)));
    setMode("form");
  };

  const handleOpenEdit = (policy: MarketplacePolicy) => {
    setEditingId(policy.id);
    setForm({
      code: policy.code || "1",
      marketplaceName: policy.marketplaceName || "",
      zonalShippingCharge: Number(policy.zonalShippingCharge || 0),
      localShippingCharge: Number(policy.localShippingCharge || 0),
      nationalShippingCharge: Number(policy.nationalShippingCharge || 0),
      taxOnShipping: Number(policy.taxOnShipping || 0),
      pgCharge: Number(policy.pgCharge || 0),
      taxOnPg: Number(policy.taxOnPg || 0),
      fullfillmentCharge: Number(policy.fullfillmentCharge || 0),
      taxOnFullfillment: Number(policy.taxOnFullfillment || 0),
      otherCharge: Number(policy.otherCharge || 0),
      taxOnOther: Number(policy.taxOnOther || 0),
      paymentDueDuration: Number(policy.paymentDueDuration ?? 7),
      returnPendingDues: Number(policy.returnPendingDues ?? 60),
      paymentSchedule: Number(policy.paymentSchedule ?? 15),
      claimReturnDeliveredDays: Number(policy.claimReturnDeliveredDays ?? 40),
      claimRtoDispatchedDays: Number(policy.claimRtoDispatchedDays ?? 0),
      claimBuyerReturnApproveDays: Number(
        policy.claimBuyerReturnApproveDays ?? 0
      ),
      commissionStructures: Array.isArray(policy.commissionStructures)
        ? policy.commissionStructures
        : [],
    });
    setMode("form");
  };

  const handleSave = async () => {
    if (!form.marketplaceName.trim()) {
      toast.error("Please select a Marketplace Name.");
      return;
    }
    try {
      setSaving(true);
      if (editingId) {
        await marketplacePolicyService.updatePolicy(editingId, form);
        toast.success("Marketplace policy updated.");
      } else {
        await marketplacePolicyService.createPolicy(form);
        toast.success("Marketplace policy saved.");
      }
      await fetchPolicies();
      setMode("list");
      setEditingId(null);
    } catch (err: any) {
      toast.error(err?.message || "Failed to save marketplace policy");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await marketplacePolicyService.deletePolicy(id);
      setPolicies((prev) => prev.filter((p) => p.id !== id));
      toast.success("Marketplace policy deleted.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete marketplace policy");
    }
  };

  const setNumField = (key: keyof MarketplacePolicyPayload, raw: string) => {
    const val = parseFloat(raw);
    setForm((prev) => ({
      ...prev,
      [key]: Number.isFinite(val) ? val : 0,
    }));
  };

  return (
    <DashboardLayout title="Marketplace">
      <div className="p-4 sm:p-6 space-y-4">
        {/* Header Card */}
        <div className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0B0F1A] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 sm:px-6 sm:py-4 flex flex-wrap items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="grid h-10 w-10 sm:h-11 sm:w-11 place-items-center rounded-2xl bg-[#FEFAEE] dark:bg-[#E8C16D]/10 text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/30 shrink-0">
              <ClipboardCheck className="h-5 w-5" />
            </div>
            <div className="min-w-0 space-y-1.5">
              <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black tracking-tight text-[#0A0E1A] dark:text-white">
                Marketplace
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                Setting / Marketplace Policy / Marketplace
              </p>
            </div>
          </div>

          {mode === "list" ? (
            <button
              type="button"
              onClick={handleOpenCreate}
              className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-4 rounded-2xl bg-[#E8C16D] hover:bg-[#d9b25d] text-xs font-bold text-[#0A0E1A] shadow-xs cursor-pointer transition"
              title="Add Marketplace Policy"
            >
              <Plus className="w-4 h-4" />
              <span>Add Policy</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              {editingId && (
                <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[#FFF9EC] dark:bg-[#E8C16D]/10 border border-[#E8C16D]/40 text-xs font-bold text-[#B88728] dark:text-[#E8C16D]">
                  Edit : ON
                </span>
              )}
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-4 rounded-2xl bg-[#E8C16D] hover:bg-[#d9b25d] text-xs font-bold text-[#0A0E1A] shadow-xs cursor-pointer disabled:opacity-50 transition"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? "Saving..." : "Save"}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("list");
                  setEditingId(null);
                }}
                className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-3.5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#0F1626] text-xs font-bold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
            </div>
          )}
        </div>

        {mode === "list" ? (
          /* List View */
          <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-xs overflow-hidden">
            <div className="overflow-x-auto custom-scrollbar">
              <table className="w-full text-left border-collapse min-w-[780px] font-sans">
                <thead>
 <tr className="border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] text-xs sm:text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] divide-x divide-[#E7E0D2]/70 dark:divide-white/[0.06]">
 <th className="py-2.5 sm:py-3 px-4 text-left w-14">No.</th>
 <th className="py-2.5 sm:py-3 px-4 text-left">Marketplace Name</th>
 <th className="py-2.5 sm:py-3 px-4 text-left">Shipping Charge [Max.]</th>
 <th className="py-2.5 sm:py-3 px-4 text-left">PG Charge [Max]</th>
 <th className="py-2.5 sm:py-3 px-4 text-left">Fullfillment Charge [Max]</th>
 <th className="py-2.5 sm:py-3 px-4 text-left">Other Charge [Max]</th>
 <th className="py-2.5 sm:py-3 px-4 text-left w-28">Edit</th>
 </tr>
 </thead>
                <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.05] text-xs sm:text-sm bg-white dark:bg-[#0F1626]">
                  {loading ? (
                    <tr>
                      <td colSpan={7} className="py-16 text-center text-slate-400">
                        Loading marketplace policies...
                      </td>
                    </tr>
                  ) : policies.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-16 text-center text-slate-400">
                        No marketplace policies found. Click &quot;+ Add Policy&quot; to create one.
                      </td>
                    </tr>
                  ) : (
                    policies.map((p, idx) => {
                      const maxShipping = Math.max(
                        Number(p.zonalShippingCharge || 0),
                        Number(p.localShippingCharge || 0),
                        Number(p.nationalShippingCharge || 0)
                      );
                      return (
                        <tr
                          key={p.id}
                          className="hover:bg-[#FFFDF7] dark:hover:bg-white/[0.02] divide-x divide-[#E7E0D2]/40 dark:divide-white/[0.05]"
                        >
                          <td className="py-3 px-4 text-left font-mono text-slate-500">
                            {idx + 1}
                          </td>
                          <td className="py-3 px-4 font-bold text-[#0A0E1A] dark:text-white text-left">
                            {p.marketplaceName}
                          </td>
                          <td className="py-3 px-4 text-left font-mono font-semibold text-[#0A0E1A] dark:text-white whitespace-nowrap">
                            {fmtMoney(maxShipping)}
                          </td>
                          <td className="py-3 px-4 text-left font-mono font-semibold text-[#0A0E1A] dark:text-white whitespace-nowrap">
                            {fmtMoney(p.pgCharge || 0)}
                          </td>
                          <td className="py-3 px-4 text-left font-mono font-semibold text-[#0A0E1A] dark:text-white whitespace-nowrap">
                            {fmtMoney(p.fullfillmentCharge || 0)}
                          </td>
                          <td className="py-3 px-4 text-left font-mono font-semibold text-[#0A0E1A] dark:text-white whitespace-nowrap">
                            {fmtMoney(p.otherCharge || 0)}
                          </td>
                          <td className="py-3 px-4 text-left">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleOpenEdit(p)}
                                title="Edit Policy"
                                className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#E8C16D] hover:bg-[#d9b25d] text-[#0A0E1A] cursor-pointer transition"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDelete(p.id)}
                                title="Delete Policy"
                                className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200 dark:border-white/[0.1] text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer transition"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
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
        ) : (
          /* Create / Edit View */
          <div className="space-y-4">
            {/* Code & Marketplace Name Strip */}
            <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 shadow-xs flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Code
                </span>
                <input aria-label="Input field"
                  type="text"
                  value={form.code}
                  readOnly
                  disabled
                  aria-readonly="true"
                  className="w-20 h-10 sm:h-11 px-3 text-xs font-mono rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#F3EFE6] dark:bg-white/[0.04] text-slate-500 dark:text-slate-400 cursor-not-allowed outline-none select-none"
                />
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Marketplace Name
                </span>
                <ThemeSelectDropdown
                  value={form.marketplaceName}
                  onChange={(v) =>
                    setForm((prev) => ({ ...prev, marketplaceName: v }))
                  }
                  options={marketplaceOptions}
                  placeholder="Select Marketplace..."
                  searchable
                  searchPlaceholder="Search marketplace..."
                  className="w-56"
                  buttonClassName="w-full justify-between h-10 sm:h-11 px-3 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11]"
                />
              </div>
            </div>

            {/* Two-Column Content */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
              {/* Left: Marketplace Category - Commission Structure */}
              <div className="xl:col-span-6 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-xs overflow-hidden">
                <div className="px-4 py-3 border-b border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/40 dark:bg-[#080B11] flex items-center justify-between gap-2">
                  <h2 className="text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-white">
                    Marketplace Category - Commission Structure
                  </h2>
                </div>

                <div className="overflow-x-auto custom-scrollbar">
                  <table className="w-full text-left border-collapse min-w-[540px] font-sans">
                    <thead>
 <tr className="border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] text-xs sm:text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] divide-x divide-[#E7E0D2]/70 dark:divide-white/[0.06] whitespace-nowrap">
 <th className="py-2.5 sm:py-3 px-2.5 text-left w-10">No.</th>
 <th className="py-2.5 sm:py-3 px-2.5 text-left">Category Name</th>
 <th className="py-2.5 sm:py-3 px-2.5 text-left">
 Commission [%]
 </th>
 <th className="py-2.5 sm:py-3 px-2.5 text-left">
 Tax On Commission [%]
 </th>
 <th className="py-2.5 sm:py-3 px-2.5 w-28 text-left">Applied From</th>
 </tr>
 </thead>
                    <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.05] text-xs sm:text-sm bg-white dark:bg-[#0F1626]">
                      {form.commissionStructures.length === 0 ? (
                        <tr>
                          <td
                            colSpan={5}
                            className="py-16 text-center text-slate-400"
                          >
                            No Marketplace commission records found...
                          </td>
                        </tr>
                      ) : (
                        form.commissionStructures.map((row, idx) => (
                          <tr
                            key={idx}
                            className="divide-x divide-[#E7E0D2]/40 dark:divide-white/[0.05]"
                          >
                            <td className="py-2.5 px-2.5 text-left font-mono text-slate-500">
                              {idx + 1}
                            </td>
                            <td className="py-2.5 px-2.5 text-[#0A0E1A] dark:text-white text-left">
                              {row.categoryName || "-"}
                            </td>
                            <td className="py-2.5 px-2.5 text-left font-mono text-[#0A0E1A] dark:text-white">
                              {Number(row.commissionPct || 0).toFixed(2)}
                            </td>
                            <td className="py-2.5 px-2.5 text-left font-mono text-[#0A0E1A] dark:text-white">
                              {Number(row.taxOnCommissionPct || 0).toFixed(2)}
                            </td>
                            <td className="py-2.5 px-2.5 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap text-left">
                              {row.appliedFrom || "-"}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Right: Charges & Return Policy Settings */}
              <div className="xl:col-span-6 space-y-4">
                {/* Marketplace Charges, Payment & Return Schedule Settings */}
                <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-xs overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] text-xs font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                    Marketplace Charges, Payment &amp; Return Schedule Settings
                  </div>
                  <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-600 dark:text-slate-300">
                        Zonal Max. Shipping Charge [Kg.]
                      </span>
                      <input aria-label="Enter number"
                        type="number"
                        step="any"
                        value={form.zonalShippingCharge}
                        onChange={(e) =>
                          setNumField("zonalShippingCharge", e.target.value)
                        }
                        className="w-24 h-8 px-2.5 text-right font-mono rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-600 dark:text-slate-300">
                        Tax On Shipping [%]
                      </span>
                      <input aria-label="Enter number"
                        type="number"
                        step="any"
                        value={form.taxOnShipping}
                        onChange={(e) =>
                          setNumField("taxOnShipping", e.target.value)
                        }
                        className="w-24 h-8 px-2.5 text-right font-mono rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-600 dark:text-slate-300">
                        Local Max. Shipping Charge [Kg.]
                      </span>
                      <input aria-label="Enter number"
                        type="number"
                        step="any"
                        value={form.localShippingCharge}
                        onChange={(e) =>
                          setNumField("localShippingCharge", e.target.value)
                        }
                        className="w-24 h-8 px-2.5 text-right font-mono rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                      />
                    </div>
                    <div className="hidden sm:block" />

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-600 dark:text-slate-300">
                        National Max. Shipping Charge [Kg.]
                      </span>
                      <input aria-label="Enter number"
                        type="number"
                        step="any"
                        value={form.nationalShippingCharge}
                        onChange={(e) =>
                          setNumField("nationalShippingCharge", e.target.value)
                        }
                        className="w-24 h-8 px-2.5 text-right font-mono rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                      />
                    </div>
                    <div className="hidden sm:block" />

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-600 dark:text-slate-300">
                        PG Charge [Max.]
                      </span>
                      <input aria-label="Enter number"
                        type="number"
                        step="any"
                        value={form.pgCharge}
                        onChange={(e) => setNumField("pgCharge", e.target.value)}
                        className="w-24 h-8 px-2.5 text-right font-mono rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-600 dark:text-slate-300">
                        Tax On PG [%]
                      </span>
                      <input aria-label="Enter number"
                        type="number"
                        step="any"
                        value={form.taxOnPg}
                        onChange={(e) => setNumField("taxOnPg", e.target.value)}
                        className="w-24 h-8 px-2.5 text-right font-mono rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-600 dark:text-slate-300">
                        Fullfillment Charge [Max.]
                      </span>
                      <input aria-label="Enter number"
                        type="number"
                        step="any"
                        value={form.fullfillmentCharge}
                        onChange={(e) =>
                          setNumField("fullfillmentCharge", e.target.value)
                        }
                        className="w-24 h-8 px-2.5 text-right font-mono rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-600 dark:text-slate-300">
                        Tax On Fullfillment [%]
                      </span>
                      <input aria-label="Enter number"
                        type="number"
                        step="any"
                        value={form.taxOnFullfillment}
                        onChange={(e) =>
                          setNumField("taxOnFullfillment", e.target.value)
                        }
                        className="w-24 h-8 px-2.5 text-right font-mono rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-600 dark:text-slate-300">
                        Other Charge [Max]
                      </span>
                      <input aria-label="Enter number"
                        type="number"
                        step="any"
                        value={form.otherCharge}
                        onChange={(e) =>
                          setNumField("otherCharge", e.target.value)
                        }
                        className="w-24 h-8 px-2.5 text-right font-mono rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-600 dark:text-slate-300">
                        Tax On Other [%]
                      </span>
                      <input aria-label="Enter number"
                        type="number"
                        step="any"
                        value={form.taxOnOther}
                        onChange={(e) =>
                          setNumField("taxOnOther", e.target.value)
                        }
                        className="w-24 h-8 px-2.5 text-right font-mono rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-600 dark:text-slate-300">
                        Payment Due Duration [Days]
                      </span>
                      <input aria-label="Enter number"
                        type="number"
                        value={form.paymentDueDuration}
                        onChange={(e) =>
                          setNumField("paymentDueDuration", e.target.value)
                        }
                        className="w-24 h-8 px-2.5 text-right font-mono rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-600 dark:text-slate-300">
                        Return Pending Dues [Days]
                      </span>
                      <input aria-label="Enter number"
                        type="number"
                        value={form.returnPendingDues}
                        onChange={(e) =>
                          setNumField("returnPendingDues", e.target.value)
                        }
                        className="w-24 h-8 px-2.5 text-right font-mono rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-600 dark:text-slate-300">
                        Payment Schedule [Days]
                      </span>
                      <input aria-label="Enter number"
                        type="number"
                        value={form.paymentSchedule}
                        onChange={(e) =>
                          setNumField("paymentSchedule", e.target.value)
                        }
                        className="w-24 h-8 px-2.5 text-right font-mono rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                      />
                    </div>
                  </div>
                </div>

                {/* Marketplace Return & Claim Policy Settings */}
                <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-xs overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] text-xs font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                    Marketplace Return &amp; Claim Policy Settings
                  </div>
                  <div className="p-4 space-y-3 text-xs">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-slate-600 dark:text-slate-300">
                        Marketplace declared{" "}
                        <strong className="text-[#0A0E1A] dark:text-white">
                          Return Delivered
                        </strong>{" "}
                        but not received, then due days for opening claim.
                      </span>
                      <input aria-label="Enter number"
                        type="number"
                        step="any"
                        value={form.claimReturnDeliveredDays}
                        onChange={(e) =>
                          setNumField("claimReturnDeliveredDays", e.target.value)
                        }
                        className="w-24 shrink-0 h-8 px-2.5 text-right font-mono rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-slate-600 dark:text-slate-300">
                        Marketplace not delivered &amp; RTO return then due days{" "}
                        <strong className="text-[#0A0E1A] dark:text-white">
                          (Dispatched)
                        </strong>{" "}
                        for claim of Reimbursement.
                      </span>
                      <input aria-label="Enter number"
                        type="number"
                        value={form.claimRtoDispatchedDays}
                        onChange={(e) =>
                          setNumField("claimRtoDispatchedDays", e.target.value)
                        }
                        className="w-24 shrink-0 h-8 px-2.5 text-right font-mono rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-slate-600 dark:text-slate-300">
                        Marketplace not delivered &amp; Buyer return then due
                        days{" "}
                        <strong className="text-[#0A0E1A] dark:text-white">
                          (Return Approve)
                        </strong>{" "}
                        for claim of Reimbursement.
                      </span>
                      <input aria-label="Enter number"
                        type="number"
                        value={form.claimBuyerReturnApproveDays}
                        onChange={(e) =>
                          setNumField(
                            "claimBuyerReturnApproveDays",
                            e.target.value
                          )
                        }
                        className="w-24 shrink-0 h-8 px-2.5 text-right font-mono rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
