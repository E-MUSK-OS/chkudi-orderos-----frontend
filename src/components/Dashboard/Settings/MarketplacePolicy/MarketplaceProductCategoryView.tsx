"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Edit3,
  Layers,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import Pagination from "@/components/ui/Pagination";
import SearchBar from "@/components/ui/SearchBar";
import ThemeSelectDropdown, { ThemeSelectOption } from "@/components/ui/ThemeSelectDropdown";
import { MarketplaceLogo } from "@/components/Dashboard/Settings/Webstore/utils/marketplaceLogos";
import { settingMastersService } from "@/components/Dashboard/Settings/SettingMasters/services/settingMasters.service";
import { showDeleteConfirmation } from "@/utils/deleteConfirmation";
import type { MarketplaceAllInfoOption } from "./services/marketplacePolicy.service";
import {
  MarketplaceProductCategoryPayload,
  MarketplaceProductCategoryRecord,
  marketplaceProductCategoryService,
} from "./services/marketplaceProductCategory.service";

function createInitialForm(): MarketplaceProductCategoryPayload {
  return {
    marketplaceName: "",
    marketplaceCategoryName: "",
    productCategory: "",
  };
}

interface FormErrors {
  marketplaceName?: string;
  marketplaceCategoryName?: string;
  productCategory?: string;
}

export default function MarketplaceProductCategoryView() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [records, setRecords] = useState<MarketplaceProductCategoryRecord[]>([]);
  const [marketplaceInfos, setMarketplaceInfos] = useState<MarketplaceAllInfoOption[]>([]);
  const [subCategories, setSubCategories] = useState<string[]>([]);

  // Filter & pagination state (default 10 rows per page)
  const [selectedMarketplace, setSelectedMarketplace] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // View mode & form state
  const [mode, setMode] = useState<"list" | "form">("list");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<MarketplaceProductCategoryPayload>(createInitialForm);
  const [errors, setErrors] = useState<FormErrors>({});

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const [data, masterSubCategoryOpts] = await Promise.all([
        marketplaceProductCategoryService.getAll(),
        settingMastersService.getFieldOptions("subcategory").catch(() => []),
      ]);

      setRecords(data.records || []);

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

      // Take Master Product Category options from Setting Masters -> Product Sub Category
      const subCatMap = new Map<string, string>();
      for (const opt of masterSubCategoryOpts || []) {
        if (opt?.isActive === false) continue;
        const val = (opt?.value || opt?.label || "").trim();
        if (!val) continue;
        const key = val.toLowerCase();
        if (!subCatMap.has(key)) subCatMap.set(key, val);
      }

      setSubCategories(
        Array.from(subCatMap.values()).sort((a, b) => a.localeCompare(b))
      );
    } catch (err: unknown) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Failed to load marketplace product categories"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const marketplaceOptions: ThemeSelectOption[] = useMemo(
    () =>
      marketplaceInfos.map((m) => ({
        value: m.marketplacename,
        label: m.marketplacename,
      })),
    [marketplaceInfos]
  );

  const subCategoryOptions: ThemeSelectOption[] = useMemo(
    () => subCategories.map((sc) => ({ value: sc, label: sc })),
    [subCategories]
  );

  const filteredRecords = useMemo(() => {
    const mkt = selectedMarketplace.trim().toLowerCase();
    const q = searchQuery.trim().toLowerCase();
    return records.filter((r) => {
      if (mkt && r.marketplaceName.trim().toLowerCase() !== mkt) return false;
      if (
        q &&
        !r.marketplaceName.toLowerCase().includes(q) &&
        !r.marketplaceCategoryName.toLowerCase().includes(q) &&
        !r.productCategory.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [records, selectedMarketplace, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / pageSize));
  const paginatedRecords = useMemo(
    () => filteredRecords.slice((page - 1) * pageSize, page * pageSize),
    [filteredRecords, page, pageSize]
  );

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const handleOpenCreate = () => {
    setEditingId(null);
    setForm(createInitialForm());
    setErrors({});
    setMode("form");
  };

  const handleOpenEdit = (record: MarketplaceProductCategoryRecord) => {
    setEditingId(record.id);
    setForm({
      marketplaceName: record.marketplaceName,
      marketplaceCategoryName: record.marketplaceCategoryName,
      productCategory: record.productCategory,
    });
    setErrors({});
    setMode("form");
  };

  const handleBack = () => {
    setMode("list");
    setEditingId(null);
    setErrors({});
  };

  const validateForm = (): boolean => {
    const nextErrors: FormErrors = {};
    if (!form.marketplaceName.trim()) {
      nextErrors.marketplaceName = "Please select a Marketplace.";
    }
    if (!form.marketplaceCategoryName.trim()) {
      nextErrors.marketplaceCategoryName = "Please enter a Marketplace Category.";
    }
    if (!form.productCategory.trim()) {
      nextErrors.productCategory = "Please select a Master Product Category.";
    }
    setErrors(nextErrors);
    const firstError = Object.values(nextErrors)[0];
    if (firstError) {
      toast.error(firstError);
      return false;
    }
    return true;
  };

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!validateForm()) return;

    const payload: MarketplaceProductCategoryPayload = {
      marketplaceName: form.marketplaceName.trim(),
      marketplaceCategoryName: form.marketplaceCategoryName.trim(),
      productCategory: form.productCategory.trim(),
    };

    try {
      setSaving(true);
      if (editingId) {
        await marketplaceProductCategoryService.update(editingId, payload);
        toast.success("Marketplace product category updated successfully.");
      } else {
        await marketplaceProductCategoryService.create(payload);
        toast.success("Marketplace product category saved successfully.");
      }
      setMode("list");
      setEditingId(null);
      setForm(createInitialForm());
      await fetchData();
    } catch (err: unknown) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Failed to save marketplace product category"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (record: MarketplaceProductCategoryRecord) => {
    const confirmation = await showDeleteConfirmation({
      title: "Delete Category Mapping?",
      text: `Are you sure you want to delete "${record.marketplaceCategoryName}" (${record.marketplaceName})?`,
    });
    if (!confirmation.isConfirmed) return;

    try {
      await marketplaceProductCategoryService.remove(record.id);
      setRecords((prev) => prev.filter((r) => r.id !== record.id));
      toast.success("Marketplace product category deleted.");
    } catch (err: unknown) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Failed to delete marketplace product category"
      );
    }
  };

  return (
    <DashboardLayout title="Marketplace - Product Category">
      <div
        className={`mx-auto flex w-full max-w-[1600px] flex-col gap-4 font-sans sm:gap-6 ${
          mode === "list"
            ? "min-h-0 xl:h-[calc(100dvh-135px)] xl:min-h-[520px] xl:overflow-hidden"
            : "min-h-0"
        }`}
      >
        {/* Page Header Card */}
        <div className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-7 shadow-sm">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
              <div className="grid h-12 w-12 sm:h-14 sm:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
                <Layers className="h-6 w-6 sm:h-7 sm:w-7" />
              </div>
              <div className="space-y-1.5 min-w-0">
                <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[26px] font-black tracking-tight text-[#0A0E1A] dark:text-white">
                  Marketplace - Product Category
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  Map marketplace categories to your product sub categories.
                </p>
              </div>
            </div>

            {mode === "list" ? (
              <button
                type="button"
                onClick={handleOpenCreate}
                title="Add Marketplace Product Category"
                className="w-full md:w-auto inline-flex items-center justify-center gap-1.5 h-10 sm:h-11 px-5 rounded-xl sm:rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] text-xs sm:text-sm font-bold text-[#0A0E1A] shadow-sm cursor-pointer transition-all shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Add Category</span>
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSave()}
                  className="inline-flex items-center justify-center gap-1.5 h-10 sm:h-11 px-5 rounded-xl sm:rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] text-xs sm:text-sm font-bold text-[#0A0E1A] shadow-sm cursor-pointer disabled:opacity-50 transition-all"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? "Saving..." : "Save"}</span>
                </button>
                <button
                  type="button"
                  onClick={handleBack}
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
          <>
            {/* Filter Toolbar Card */}
            <div className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 sm:p-5 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-between gap-2.5 sm:gap-3">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 flex-1 min-w-0">
                  <ThemeSelectDropdown
                    value={selectedMarketplace}
                    onChange={(val) => {
                      setSelectedMarketplace(val);
                      setPage(1);
                    }}
                    options={marketplaceOptions}
                    placeholder="Select Marketplace"
                    showAllLabel
                    searchable
                    searchPlaceholder="Search marketplace..."
                    usePortal
                    className="w-full sm:w-64"
                    buttonClassName="w-full justify-between h-10 sm:h-11 px-3.5 text-xs sm:text-sm rounded-2xl border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11]"
                  />

                  <SearchBar
                    value={searchQuery}
                    onChange={(val) => {
                      setSearchQuery(val);
                      setPage(1);
                    }}
                    placeholder="Search marketplace or category..."
                    ariaLabel="Search marketplace or category"
                    className="w-full sm:max-w-xs"
                  />
                </div>
              </div>
            </div>

            {/* Table Card */}
            <section className="flex min-h-0 flex-1 flex-col max-h-[65dvh] xl:max-h-none rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden">
              <div className="w-full min-h-0 flex-1 overflow-auto overscroll-contain custom-scrollbar">
                <table className="w-full text-left border-collapse min-w-[700px] font-sans">
                  <thead className="sticky top-0 z-10">
                    <tr className="border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] text-xs sm:text-sm font-bold tracking-wider text-[#6A4D1D] dark:text-[#E8C16D] divide-x divide-[#F0EAE0] dark:divide-white/[0.06]">
                      <th className="py-3.5 px-4 text-center w-16">No.</th>
                      <th className="py-3.5 px-4 text-left">Marketplace</th>
                      <th className="py-3.5 px-4 text-left">Marketplace Category Name</th>
                      <th className="py-3.5 px-4 text-left">Product Category</th>
                      <th className="py-3.5 px-4 text-center w-28">Edit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06] text-xs sm:text-sm bg-white dark:bg-[#0F1626]">
                    {loading ? (
                      <tr>
                        <td colSpan={5} className="py-16 text-center text-slate-400">
                          Loading marketplace product categories...
                        </td>
                      </tr>
                    ) : paginatedRecords.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-16 text-center text-slate-400">
                          {records.length === 0
                            ? 'No marketplace product categories found. Click "+ Add Category" to create one.'
                            : "No matching categories found for the selected filter."}
                        </td>
                      </tr>
                    ) : (
                      paginatedRecords.map((record, idx) => (
                        <tr
                          key={record.id}
                          className="transition-colors hover:bg-[#FEFAEE]/60 dark:hover:bg-white/[0.03] divide-x divide-[#F0EAE0] dark:divide-white/[0.06]"
                        >
                          <td className="py-3.5 px-4 text-center font-bold text-slate-500 dark:text-slate-400">
                            {(page - 1) * pageSize + idx + 1}
                          </td>
                          <td className="py-3.5 px-4 text-left">
                            <div className="flex items-center gap-2.5">
                              <MarketplaceLogo
                                name={record.marketplaceName}
                                logoUrl={record.marketplaceLogo}
                                className="w-7 h-7 shrink-0"
                              />
                              <span className="font-semibold text-slate-900 dark:text-white">
                                {record.marketplaceName}
                              </span>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-left font-medium text-slate-800 dark:text-slate-200">
                            {record.marketplaceCategoryName}
                          </td>
                          <td className="py-3.5 px-4 text-left">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 dark:bg-[#1A160E] dark:text-[#E8C16D]">
                              {record.productCategory}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleOpenEdit(record)}
                                title="Edit Category Mapping"
                                className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-[#E8C16D] hover:bg-[#d8b05c] text-[#0A0E1A] cursor-pointer transition"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDelete(record)}
                                title="Delete Category Mapping"
                                className="inline-flex items-center justify-center w-8 h-8 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer transition"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <Pagination
                page={page}
                totalPages={totalPages}
                totalRecords={filteredRecords.length}
                pageSize={pageSize}
                itemName="categories"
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
          </>
        ) : (
          /* Create / Edit Form View */
          <form
            onSubmit={handleSave}
            className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-7 shadow-sm space-y-5"
          >
            <div className="flex items-center gap-2.5 border-b border-[#E7E0D2] dark:border-white/[0.08] pb-4">
              <div className="grid h-8 w-8 place-items-center rounded-xl bg-[#FFF9EC] dark:bg-[#1A160E] border border-[#E8C16D]/30 text-[#B88728] dark:text-[#E8C16D] shrink-0">
                <Layers className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-black text-[#0A0E1A] dark:text-white tracking-tight">
                  {editingId
                    ? "Edit Marketplace Product Category"
                    : "Add Marketplace Product Category"}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Map a marketplace category name to a product sub category
                </p>
              </div>
            </div>

            <div className="max-w-2xl space-y-4">
              {/* Marketplace */}
              <div className="grid grid-cols-1 sm:grid-cols-[210px_minmax(0,1fr)] gap-1.5 sm:gap-4 sm:items-center">
                <label className="text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200 sm:text-right sm:whitespace-nowrap">
                  Marketplace <span className="text-red-500">*</span>
                </label>
                <div className="space-y-1">
                  <ThemeSelectDropdown
                    value={form.marketplaceName}
                    onChange={(val) => {
                      setForm((prev) => ({ ...prev, marketplaceName: val }));
                      if (errors.marketplaceName) {
                        setErrors((prev) => ({ ...prev, marketplaceName: undefined }));
                      }
                    }}
                    options={marketplaceOptions}
                    placeholder="Select Marketplace"
                    searchable
                    searchPlaceholder="Search marketplace..."
                    usePortal
                    className="w-full"
                    buttonClassName="w-full justify-between h-10 sm:h-11 px-4 text-xs sm:text-sm rounded-2xl border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11]"
                  />
                  {errors.marketplaceName && (
                    <p className="text-xs text-red-600 dark:text-red-400">
                      {errors.marketplaceName}
                    </p>
                  )}
                </div>
              </div>

              {/* Marketplace Category */}
              <div className="grid grid-cols-1 sm:grid-cols-[210px_minmax(0,1fr)] gap-1.5 sm:gap-4 sm:items-center">
                <label
                  htmlFor="marketplace-category-input"
                  className="text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200 sm:text-right sm:whitespace-nowrap"
                >
                  Marketplace Category <span className="text-red-500">*</span>
                </label>
                <div className="space-y-1">
                  <input
                    id="marketplace-category-input"
                    type="text"
                    value={form.marketplaceCategoryName}
                    onChange={(e) => {
                      const val = e.target.value;
                      setForm((prev) => ({ ...prev, marketplaceCategoryName: val }));
                      if (errors.marketplaceCategoryName) {
                        setErrors((prev) => ({
                          ...prev,
                          marketplaceCategoryName: undefined,
                        }));
                      }
                    }}
                    placeholder="Enter marketplace category name"
                    className="w-full h-10 sm:h-11 px-4 text-xs sm:text-sm rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 outline-none focus:border-[#E8C16D] focus:ring-2 focus:ring-[#E8C16D]/30 transition-all"
                  />
                  {errors.marketplaceCategoryName && (
                    <p className="text-xs text-red-600 dark:text-red-400">
                      {errors.marketplaceCategoryName}
                    </p>
                  )}
                </div>
              </div>

              {/* Master Product Category (Sub Category) */}
              <div className="grid grid-cols-1 sm:grid-cols-[210px_minmax(0,1fr)] gap-1.5 sm:gap-4 sm:items-center">
                <label className="text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200 sm:text-right sm:whitespace-nowrap">
                  Master Product Category <span className="text-red-500">*</span>
                </label>
                <div className="space-y-1">
                  <ThemeSelectDropdown
                    value={form.productCategory}
                    onChange={(val) => {
                      setForm((prev) => ({ ...prev, productCategory: val }));
                      if (errors.productCategory) {
                        setErrors((prev) => ({ ...prev, productCategory: undefined }));
                      }
                    }}
                    options={subCategoryOptions}
                    placeholder="Select Category"
                    searchable
                    searchPlaceholder="Search sub category..."
                    usePortal
                    className="w-full"
                    buttonClassName="w-full justify-between h-10 sm:h-11 px-4 text-xs sm:text-sm rounded-2xl border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11]"
                  />
                  {errors.productCategory && (
                    <p className="text-xs text-red-600 dark:text-red-400">
                      {errors.productCategory}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </form>
        )}
      </div>
    </DashboardLayout>
  );
}
