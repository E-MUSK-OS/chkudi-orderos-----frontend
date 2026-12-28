"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ClipboardCheck,
  Edit3,
  Plus,
  Save,
  Trash2,
  Percent,
  Wallet,
  ShieldAlert,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import ThemeSelectDropdown, { ThemeSelectOption } from "@/components/ui/ThemeSelectDropdown";
import Pagination from "@/components/ui/Pagination";
import DatePicker from "@/components/ui/DatePicker";
import { showDeleteConfirmation } from "@/utils/deleteConfirmation";
import { MarketplaceLogo } from "@/components/Dashboard/Settings/Webstore/utils/marketplaceLogos";
import { settingMastersService } from "@/components/Dashboard/Settings/SettingMasters/services/settingMasters.service";
import { productCategoryOptions } from "@/components/Dashboard/Products/ManageProducts/constants/product.constants";
import {
  CommissionStructureRow,
  MarketplaceAllInfoOption,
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
    category: "",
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
    paymentDueDuration: 0,
    returnPendingDues: 0,
    paymentSchedule: 0,
    claimReturnDeliveredDays: 0,
    claimRtoDispatchedDays: 0,
    claimBuyerReturnApproveDays: 0,
    commissionStructures: [],
  };
}

export default function MarketplacePolicyView() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [policies, setPolicies] = useState<MarketplacePolicy[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [marketplaceInfos, setMarketplaceInfos] = useState<MarketplaceAllInfoOption[]>([]);
  const [categories, setCategories] = useState<string[]>([]);

  const [mode, setMode] = useState<"list" | "form">("list");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<MarketplacePolicyPayload>(() =>
    createDefaultForm("1")
  );

  const applyPoliciesData = useCallback(
    (
      data: Awaited<ReturnType<typeof marketplacePolicyService.getPolicies>>,
      masterCategoryOpts: Awaited<ReturnType<typeof settingMastersService.getFieldOptions>>
    ) => {
      setPolicies(data.policies || []);

      if (Array.isArray(data.marketplaceInfos) && data.marketplaceInfos.length > 0) {
        setMarketplaceInfos(data.marketplaceInfos);
      } else {
        setMarketplaceInfos(
          (data.marketplaces || []).map((name, i) => ({
            id: `${name}-${i}`,
            marketplacename: name,
            logoUrl: null,
            avtarUrl: null,
          }))
        );
      }

      const catSet = new Set<string>();
      for (const category of productCategoryOptions) {
        if (category.value?.trim()) catSet.add(category.value.trim());
      }
      for (const c of data.categories || []) {
        if (c?.trim()) catSet.add(c.trim());
      }
      for (const opt of masterCategoryOpts || []) {
        const val = (opt?.value || opt?.label || "").trim();
        if (val) catSet.add(val);
      }
      setCategories(Array.from(catSet).sort((a, b) => a.localeCompare(b)));
    },
    []
  );

  const loadPoliciesData = useCallback(async () => {
    const [data, masterCategoryOpts] = await Promise.all([
      marketplacePolicyService.getPolicies(),
      settingMastersService.getFieldOptions("category").catch(() => []),
    ]);
    applyPoliciesData(data, masterCategoryOpts);
  }, [applyPoliciesData]);

  useEffect(() => {
    let active = true;
    Promise.all([
      marketplacePolicyService.getPolicies(),
      settingMastersService.getFieldOptions("category").catch(() => []),
    ])
      .then(([data, masterCategoryOpts]) => {
        if (active) applyPoliciesData(data, masterCategoryOpts);
      })
      .catch((err: unknown) => {
        if (active) {
          toast.error(
            err instanceof Error ? err.message : "Failed to load marketplace policies"
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [applyPoliciesData]);

  const marketplaceOptions: ThemeSelectOption[] = useMemo(
    () =>
      marketplaceInfos.map((m) => ({
        value: m.marketplacename,
        label: m.marketplacename,
      })),
    [marketplaceInfos]
  );

  const totalPages = Math.max(1, Math.ceil(policies.length / pageSize));
  const paginatedPolicies = useMemo(
    () => policies.slice((page - 1) * pageSize, page * pageSize),
    [page, pageSize, policies]
  );

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const categoryOptions: ThemeSelectOption[] = useMemo(() => {
    const opts = categories.map((c) => ({ value: c, label: c }));
    if (
      form.category &&
      !categories.some((c) => c.toLowerCase() === form.category?.trim().toLowerCase())
    ) {
      opts.unshift({ value: form.category, label: form.category });
    }
    return opts;
  }, [categories, form.category]);

  const selectedMarketplaceInfo = useMemo(() => {
    if (!form.marketplaceName) return null;
    const lower = form.marketplaceName.trim().toLowerCase();
    return (
      marketplaceInfos.find((m) => m.marketplacename.trim().toLowerCase() === lower) ||
      null
    );
  }, [form.marketplaceName, marketplaceInfos]);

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
      category: policy.category || "",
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
      paymentDueDuration: Number(policy.paymentDueDuration || 0),
      returnPendingDues: Number(policy.returnPendingDues || 0),
      paymentSchedule: Number(policy.paymentSchedule || 0),
      claimReturnDeliveredDays: Number(policy.claimReturnDeliveredDays || 0),
      claimRtoDispatchedDays: Number(policy.claimRtoDispatchedDays || 0),
      claimBuyerReturnApproveDays: Number(policy.claimBuyerReturnApproveDays || 0),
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
      await loadPoliciesData();
      setMode("list");
      setEditingId(null);
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Failed to save marketplace policy"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    const confirmation = await showDeleteConfirmation({
      title: "Delete Marketplace Policy?",
      text: "This marketplace policy will be permanently deleted.",
      confirmText: "Delete Policy",
    });
    if (!confirmation.isConfirmed) return;

    try {
      await marketplacePolicyService.deletePolicy(id);
      setPolicies((prev) => prev.filter((p) => p.id !== id));
      toast.success("Marketplace policy deleted.");
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Failed to delete marketplace policy"
      );
    }
  };

  const setNumField = (key: keyof MarketplacePolicyPayload, raw: string) => {
    const val = parseFloat(raw);
    setForm((prev) => ({
      ...prev,
      [key]: Number.isFinite(val) ? val : 0,
    }));
  };

  const handleAddCommissionRow = () => {
    setForm((prev) => ({
      ...prev,
      commissionStructures: [
        ...prev.commissionStructures,
        {
          categoryName: prev.category || "",
          commissionPct: 0,
          taxOnCommissionPct: 0,
          appliedFrom: "",
        },
      ],
    }));
  };

  const handleUpdateCommissionRow = (
    idx: number,
    field: keyof CommissionStructureRow,
    value: string
  ) => {
    setForm((prev) => ({
      ...prev,
      commissionStructures: prev.commissionStructures.map((row, i) => {
        if (i !== idx) return row;
        if (field === "commissionPct" || field === "taxOnCommissionPct") {
          const parsed = parseFloat(value);
          return { ...row, [field]: Number.isFinite(parsed) ? parsed : 0 };
        }
        return { ...row, [field]: value };
      }),
    }));
  };

  const handleRemoveCommissionRow = (idx: number) => {
    setForm((prev) => ({
      ...prev,
      commissionStructures: prev.commissionStructures.filter((_, i) => i !== idx),
    }));
  };

  const numInputClass =
    "w-24 h-9 px-2.5 text-right font-mono text-xs rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D] focus:ring-2 focus:ring-[#E8C16D]/30 transition-all";

  return (
    <DashboardLayout title="Marketplace Policy">
      <div
        className={`mx-auto flex w-full max-w-[1600px] flex-col gap-4 font-sans sm:gap-6 ${
          mode === "list"
            ? "h-[calc(100dvh-135px)] min-h-0 overflow-hidden"
            : "min-h-0"
        }`}
      >
        {/* Page Header Card (UI.md / allui.md Section 2) */}
        <div className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-7 shadow-sm">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
              <div className="grid h-12 w-12 sm:h-14 sm:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
                <ClipboardCheck className="h-6 w-6 sm:h-7 sm:w-7" />
              </div>
              <div className="space-y-1.5 min-w-0">
                <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[26px] font-black tracking-tight text-[#0A0E1A] dark:text-white">
                  Marketplace Policy
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  Configure shipping, payment gateway, fulfillment, commission, and claim policies per marketplace.
                </p>
              </div>
            </div>

            {mode === "list" ? (
              <button
                type="button"
                onClick={handleOpenCreate}
                className="w-full md:w-auto inline-flex items-center justify-center gap-1.5 h-10 sm:h-11 px-5 rounded-xl sm:rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] text-xs sm:text-sm font-bold text-[#0A0E1A] shadow-sm cursor-pointer transition-all"
                title="Add Marketplace Policy"
              >
                <Plus className="w-4 h-4" />
                <span>Add Policy</span>
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                {/* {editingId && (
                  <span className="inline-flex items-center px-3 py-1 rounded-xl bg-[#FFF9EC] dark:bg-[#1A160E] border border-[#E8C16D]/40 text-xs font-bold text-[#B88728] dark:text-[#E8C16D]">
                    Edit : ON
                  </span>
                )} */}
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSave}
                  className="inline-flex items-center justify-center gap-1.5 h-10 sm:h-11 px-5 rounded-xl sm:rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] text-xs sm:text-sm font-bold text-[#0A0E1A] shadow-sm cursor-pointer disabled:opacity-50 transition-all"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? "Saving..." : "Save"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("list");
                    setEditingId(null);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 h-10 sm:h-11 px-4 rounded-xl sm:rounded-2xl border border-[#E8C16D]/60 dark:border-white/[0.15] bg-[#FEFAEE] dark:bg-[#080B11] text-xs sm:text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] hover:bg-[#FDF2D1] dark:hover:bg-[#E8C16D] dark:hover:text-[#0A0E1A] cursor-pointer transition-all"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {mode === "list" ? (
          /* List View Table Card (allui.md Section 4) */
          <section className="flex min-h-0 flex-1 flex-col max-h-[65dvh] lg:max-h-none rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden">
            <div className="shrink-0 flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-[#E7E0D2] dark:border-white/[0.08] px-5 py-4 bg-white dark:bg-[#0F1626] gap-2">
              <div className="flex items-center gap-2.5">
                <div className="grid h-7 w-7 place-items-center rounded-lg bg-[#FFF9EC] dark:bg-[#1A160E] border border-[#E8C16D]/30 text-[#B88728] dark:text-[#E8C16D] shrink-0">
                  <ClipboardCheck className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black text-[#0A0E1A] dark:text-white tracking-tight">
                    Configured Marketplace Policies
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Shipping, PG, fulfillment, and claim policies per marketplace &amp; category
                  </p>
                </div>
              </div>
              <span className="rounded-lg border border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] px-2.5 py-0.5 text-xs font-bold text-[#B88728] dark:text-[#E8C16D] self-start sm:self-center">
                {policies.length} {policies.length === 1 ? "Policy" : "Policies"}
              </span>
            </div>

            <div className="w-full min-h-0 flex-1 overflow-auto overscroll-contain custom-scrollbar">
              <table className="w-full text-left border-collapse min-w-[920px] font-sans">
                <thead className="sticky top-0 z-10">
                  <tr className="border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] text-xs sm:text-sm font-bold tracking-wider text-[#6A4D1D] dark:text-[#E8C16D] divide-x divide-[#F0EAE0] dark:divide-white/[0.06]">
                    <th className="py-3.5 px-4 text-center w-14">No.</th>
                    <th className="py-3.5 px-4 text-left">Marketplace</th>
                    <th className="py-3.5 px-4 text-left">Category</th>
                    <th className="py-3.5 px-4 text-left">Shipping Charge [Max]</th>
                    <th className="py-3.5 px-4 text-left">PG Charge [Max]</th>
                    <th className="py-3.5 px-4 text-left">Fulfillment Charge [Max]</th>
                    <th className="py-3.5 px-4 text-left">Other Charge [Max]</th>
                    <th className="py-3.5 px-4 text-center w-28">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06] text-xs sm:text-sm bg-white dark:bg-[#0F1626]">
                  {loading ? (
                    <tr>
                      <td colSpan={8} className="py-16 text-center text-slate-400">
                        Loading marketplace policies...
                      </td>
                    </tr>
                  ) : policies.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-16 text-center text-slate-400">
                        No marketplace policies found. Click &quot;+ Add Policy&quot; to create one.
                      </td>
                    </tr>
                  ) : (
                    paginatedPolicies.map((p, idx) => {
                      const maxShipping = Math.max(
                        Number(p.zonalShippingCharge || 0),
                        Number(p.localShippingCharge || 0),
                        Number(p.nationalShippingCharge || 0)
                      );
                      return (
                        <tr
                          key={p.id}
                          className="transition-colors hover:bg-[#FEFAEE]/60 dark:hover:bg-white/[0.03] divide-x divide-[#F0EAE0] dark:divide-white/[0.06]"
                        >
                          <td className="py-3.5 px-4 text-center font-bold text-slate-500 dark:text-slate-400">
                            {(page - 1) * pageSize + idx + 1}
                          </td>
                          <td className="py-3.5 px-4 text-left">
                            <div className="flex items-center gap-2.5">
                              <MarketplaceLogo
                                name={p.marketplaceName}
                                logoUrl={p.marketplaceLogo}
                                className="w-7 h-7 shrink-0"
                              />
                              <span className="font-semibold text-slate-900 dark:text-white">
                                {p.marketplaceName}
                              </span>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-left">
                            {p.category ? (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 dark:bg-[#1A160E] dark:text-[#E8C16D]">
                                {p.category}
                              </span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-left font-mono font-semibold text-[#0A0E1A] dark:text-white whitespace-nowrap">
                            {fmtMoney(maxShipping)}
                          </td>
                          <td className="py-3.5 px-4 text-left font-mono font-semibold text-[#0A0E1A] dark:text-white whitespace-nowrap">
                            {fmtMoney(p.pgCharge || 0)}
                          </td>
                          <td className="py-3.5 px-4 text-left font-mono font-semibold text-[#0A0E1A] dark:text-white whitespace-nowrap">
                            {fmtMoney(p.fullfillmentCharge || 0)}
                          </td>
                          <td className="py-3.5 px-4 text-left font-mono font-semibold text-[#0A0E1A] dark:text-white whitespace-nowrap">
                            {fmtMoney(p.otherCharge || 0)}
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleOpenEdit(p)}
                                title="Edit Policy"
                                className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-[#E8C16D] hover:bg-[#d8b05c] text-[#0A0E1A] cursor-pointer transition"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDelete(p.id)}
                                title="Delete Policy"
                                className="inline-flex items-center justify-center w-8 h-8 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer transition"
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
            <Pagination
              page={page}
              totalPages={totalPages}
              totalRecords={policies.length}
              pageSize={pageSize}
              itemName="policies"
              variant="theme"
              options={[10, 20, 50, 100]}
              className="shrink-0 border-t border-[#F1E8D0] bg-[#FEFAEE] px-4 py-3 dark:border-white/[0.08] dark:bg-[#080B11] sm:px-6 sm:py-3.5"
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPage(1);
              }}
            />
          </section>
        ) : (
          /* Create / Edit View */
          <div className="space-y-4">
            {/* Code, Marketplace Name (with Logo Preview) & Category Strip */}
            <div className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-5 shadow-sm grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
              {/* Code */}
              <div className="md:col-span-2 flex flex-col gap-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#B88728] dark:text-[#E8C16D]">
                  Code
                </label>
                <input
                  aria-label="Code"
                  type="text"
                  value={form.code}
                  readOnly
                  disabled
                  tabIndex={-1}
                  className="w-full h-10 sm:h-11 px-3 text-xs font-semibold font-mono rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-slate-100/80 dark:bg-white/[0.04] text-slate-600 dark:text-slate-300 opacity-75 cursor-not-allowed outline-none select-none"
                />
              </div>

              {/* Marketplace Name + Selected Logo */}
              <div className="md:col-span-6 flex flex-col gap-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#B88728] dark:text-[#E8C16D]">
                  Marketplace Name <span className="text-red-500">*</span>
                </label>
                <div className="flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <ThemeSelectDropdown
                      value={form.marketplaceName}
                      onChange={(v) =>
                        setForm((prev) => ({ ...prev, marketplaceName: v }))
                      }
                      options={marketplaceOptions}
                      placeholder="Select Marketplace..."
                      searchable
                      searchPlaceholder="Search marketplace..."
                      className="w-full"
                      buttonClassName="w-full justify-between h-10 sm:h-11 px-3 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11]"
                    />
                  </div>
                  {form.marketplaceName && (
                    <div
                      title={form.marketplaceName}
                      className="h-10 sm:h-11 px-2.5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-slate-50 dark:bg-white flex items-center justify-center shrink-0 shadow-xs"
                    >
                      <MarketplaceLogo
                        name={form.marketplaceName}
                        logoUrl={selectedMarketplaceInfo?.logoUrl}
                        className="w-24 h-8"
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Category Dropdown */}
              <div className="md:col-span-4 flex flex-col gap-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#B88728] dark:text-[#E8C16D]">
                  Category
                </label>
                <ThemeSelectDropdown
                  value={form.category || ""}
                  onChange={(v) =>
                    setForm((prev) => ({ ...prev, category: v }))
                  }
                  options={categoryOptions}
                  placeholder="Select Category..."
                  searchable
                  searchPlaceholder="Search category..."
                  className="w-full"
                  buttonClassName="w-full justify-between h-10 sm:h-11 px-3 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11]"
                />
              </div>
            </div>

            {/* Two-Column Content */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
              {/* Left: Marketplace Category - Commission Structure */}
              <div className="xl:col-span-6 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Percent className="h-4 w-4 text-[#B88728] dark:text-[#E8C16D]" />
                    <h2 className="text-xs font-bold uppercase tracking-wider text-[#6A4D1D] dark:text-[#E8C16D]">
                      Marketplace Category - Commission Structure
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddCommissionRow}
                    className="inline-flex items-center gap-1 h-8 px-3 rounded-xl bg-[#E8C16D] hover:bg-[#d8b05c] text-xs font-bold text-[#0A0E1A] cursor-pointer transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Row</span>
                  </button>
                </div>

                <div className="overflow-x-auto custom-scrollbar">
                  <table className="w-full text-left border-collapse min-w-[540px] font-sans">
                    <thead>
                      <tr className="border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE]/60 dark:bg-[#080B11]/70 text-xs font-bold text-[#6A4D1D] dark:text-[#E8C16D] divide-x divide-[#F0EAE0] dark:divide-white/[0.06] whitespace-nowrap">
                        <th className="py-3 px-2.5 text-center w-10">No.</th>
                        <th className="py-3 px-2.5 text-left">Category Name</th>
                        <th className="py-3 px-2.5 text-left">Commission [%]</th>
                        <th className="py-3 px-2.5 text-left">Tax On Commission [%]</th>
                        <th className="py-3 px-2.5 w-32 text-left">Applied From</th>
                        <th className="py-3 px-2 text-center w-10"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06] text-xs bg-white dark:bg-[#0F1626]">
                      {form.commissionStructures.length === 0 ? (
                        <tr>
                          <td
                            colSpan={6}
                            className="py-16 text-center text-slate-400"
                          >
                            No commission records added. Click &quot;+ Add Row&quot; to configure category rates.
                          </td>
                        </tr>
                      ) : (
                        form.commissionStructures.map((row, idx) => (
                          <tr
                            key={idx}
                            className="divide-x divide-[#F0EAE0] dark:divide-white/[0.06]"
                          >
                            <td className="py-2 px-2.5 text-center font-mono text-slate-500">
                              {idx + 1}
                            </td>
                            <td className="py-2 px-2">
                              <input
                                aria-label="Category Name"
                                type="text"
                                value={row.categoryName}
                                onChange={(e) =>
                                  handleUpdateCommissionRow(idx, "categoryName", e.target.value)
                                }
                                placeholder="Category"
                                className="w-full h-8 px-2.5 text-xs rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                              />
                            </td>
                            <td className="py-2 px-2">
                              <input
                                aria-label="Commission Percentage"
                                type="number"
                                step="any"
                                value={row.commissionPct}
                                onChange={(e) =>
                                  handleUpdateCommissionRow(idx, "commissionPct", e.target.value)
                                }
                                className="w-full h-8 px-2.5 text-right font-mono text-xs rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                              />
                            </td>
                            <td className="py-2 px-2">
                              <input
                                aria-label="Tax On Commission Percentage"
                                type="number"
                                step="any"
                                value={row.taxOnCommissionPct}
                                onChange={(e) =>
                                  handleUpdateCommissionRow(
                                    idx,
                                    "taxOnCommissionPct",
                                    e.target.value
                                  )
                                }
                                className="w-full h-8 px-2.5 text-right font-mono text-xs rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                              />
                            </td>
                            <td className="py-2 px-2">
                              <DatePicker
                                value={row.appliedFrom}
                                  onChange={(_, dateStr) =>
                                    handleUpdateCommissionRow(idx, "appliedFrom", dateStr || "")
                                }
                                  placeholder="Select date"
                                  dateFormat="yyyy-MM-dd"
                                  className="w-full"
                                  buttonClassName="h-8 w-full justify-between rounded-lg border-[#E7E0D2] bg-white px-2 font-mono text-[11px] text-[#0A0E1A] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                              />
                            </td>
                            <td className="py-2 px-2 text-center">
                              <button
                                type="button"
                                onClick={() => handleRemoveCommissionRow(idx)}
                                title="Remove row"
                                className="inline-flex items-center justify-center w-7 h-7 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer transition"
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
              </div>

              {/* Right: Charges & Return Policy Settings */}
              <div className="xl:col-span-6 space-y-4">
                {/* Marketplace Charges, Payment & Return Schedule Settings */}
                <div className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#6A4D1D] dark:text-[#E8C16D]">
                    <Wallet className="h-4 w-4 text-[#B88728] dark:text-[#E8C16D]" />
                    <span>Marketplace Charges, Payment &amp; Return Schedule Settings</span>
                  </div>
                  <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-600 dark:text-slate-300">
                        Zonal Max. Shipping Charge [Kg.]
                      </span>
                      <input
                        aria-label="Zonal Max Shipping Charge"
                        type="number"
                        step="any"
                        value={form.zonalShippingCharge}
                        onChange={(e) =>
                          setNumField("zonalShippingCharge", e.target.value)
                        }
                        className={numInputClass}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-600 dark:text-slate-300">
                        Tax On Shipping [%]
                      </span>
                      <input
                        aria-label="Tax On Shipping"
                        type="number"
                        step="any"
                        value={form.taxOnShipping}
                        onChange={(e) =>
                          setNumField("taxOnShipping", e.target.value)
                        }
                        className={numInputClass}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-600 dark:text-slate-300">
                        Local Max. Shipping Charge [Kg.]
                      </span>
                      <input
                        aria-label="Local Max Shipping Charge"
                        type="number"
                        step="any"
                        value={form.localShippingCharge}
                        onChange={(e) =>
                          setNumField("localShippingCharge", e.target.value)
                        }
                        className={numInputClass}
                      />
                    </div>
                    <div className="hidden sm:block" />

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-600 dark:text-slate-300">
                        National Max. Shipping Charge [Kg.]
                      </span>
                      <input
                        aria-label="National Max Shipping Charge"
                        type="number"
                        step="any"
                        value={form.nationalShippingCharge}
                        onChange={(e) =>
                          setNumField("nationalShippingCharge", e.target.value)
                        }
                        className={numInputClass}
                      />
                    </div>
                    <div className="hidden sm:block" />

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-600 dark:text-slate-300">
                        PG Charge [Max.]
                      </span>
                      <input
                        aria-label="PG Charge"
                        type="number"
                        step="any"
                        value={form.pgCharge}
                        onChange={(e) => setNumField("pgCharge", e.target.value)}
                        className={numInputClass}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-600 dark:text-slate-300">
                        Tax On PG [%]
                      </span>
                      <input
                        aria-label="Tax On PG"
                        type="number"
                        step="any"
                        value={form.taxOnPg}
                        onChange={(e) => setNumField("taxOnPg", e.target.value)}
                        className={numInputClass}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-600 dark:text-slate-300">
                        Fulfillment Charge [Max.]
                      </span>
                      <input
                        aria-label="Fulfillment Charge"
                        type="number"
                        step="any"
                        value={form.fullfillmentCharge}
                        onChange={(e) =>
                          setNumField("fullfillmentCharge", e.target.value)
                        }
                        className={numInputClass}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-600 dark:text-slate-300">
                        Tax On Fulfillment [%]
                      </span>
                      <input
                        aria-label="Tax On Fulfillment"
                        type="number"
                        step="any"
                        value={form.taxOnFullfillment}
                        onChange={(e) =>
                          setNumField("taxOnFullfillment", e.target.value)
                        }
                        className={numInputClass}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-600 dark:text-slate-300">
                        Other Charge [Max]
                      </span>
                      <input
                        aria-label="Other Charge"
                        type="number"
                        step="any"
                        value={form.otherCharge}
                        onChange={(e) =>
                          setNumField("otherCharge", e.target.value)
                        }
                        className={numInputClass}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-600 dark:text-slate-300">
                        Tax On Other [%]
                      </span>
                      <input
                        aria-label="Tax On Other"
                        type="number"
                        step="any"
                        value={form.taxOnOther}
                        onChange={(e) =>
                          setNumField("taxOnOther", e.target.value)
                        }
                        className={numInputClass}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-600 dark:text-slate-300">
                        Payment Due Duration [Days]
                      </span>
                      <input
                        aria-label="Payment Due Duration"
                        type="number"
                        value={form.paymentDueDuration}
                        onChange={(e) =>
                          setNumField("paymentDueDuration", e.target.value)
                        }
                        className={numInputClass}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-600 dark:text-slate-300">
                        Return Pending Dues [Days]
                      </span>
                      <input
                        aria-label="Return Pending Dues"
                        type="number"
                        value={form.returnPendingDues}
                        onChange={(e) =>
                          setNumField("returnPendingDues", e.target.value)
                        }
                        className={numInputClass}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-600 dark:text-slate-300">
                        Payment Schedule [Days]
                      </span>
                      <input
                        aria-label="Payment Schedule"
                        type="number"
                        value={form.paymentSchedule}
                        onChange={(e) =>
                          setNumField("paymentSchedule", e.target.value)
                        }
                        className={numInputClass}
                      />
                    </div>
                  </div>
                </div>

                {/* Marketplace Return & Claim Policy Settings */}
                <div className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#6A4D1D] dark:text-[#E8C16D]">
                    <ShieldAlert className="h-4 w-4 text-[#B88728] dark:text-[#E8C16D]" />
                    <span>Marketplace Return &amp; Claim Policy Settings</span>
                  </div>
                  <div className="p-4 sm:p-5 space-y-3 text-xs">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-slate-600 dark:text-slate-300">
                        Marketplace declared{" "}
                        <strong className="text-[#0A0E1A] dark:text-white">
                          Return Delivered
                        </strong>{" "}
                        but not received, then due days for opening claim.
                      </span>
                      <input
                        aria-label="Return Delivered Claim Days"
                        type="number"
                        step="any"
                        value={form.claimReturnDeliveredDays}
                        onChange={(e) =>
                          setNumField("claimReturnDeliveredDays", e.target.value)
                        }
                        className={`${numInputClass} shrink-0`}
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
                      <input
                        aria-label="RTO Dispatched Claim Days"
                        type="number"
                        value={form.claimRtoDispatchedDays}
                        onChange={(e) =>
                          setNumField("claimRtoDispatchedDays", e.target.value)
                        }
                        className={`${numInputClass} shrink-0`}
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
                      <input
                        aria-label="Buyer Return Approve Claim Days"
                        type="number"
                        value={form.claimBuyerReturnApproveDays}
                        onChange={(e) =>
                          setNumField(
                            "claimBuyerReturnApproveDays",
                            e.target.value
                          )
                        }
                        className={`${numInputClass} shrink-0`}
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
