"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Package, Plus, Save, Search, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import DatePicker from "@/components/ui/DatePicker";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import {
  setMakingService,
  type SetMakingProductOption,
  type SetMakingSizeRow,
} from "./services/setMaking.service";

const panel =
  "rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm";
const field =
  "h-9 w-full rounded-full border border-[#E7E0D2] bg-white px-3.5 text-xs font-semibold text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white";

const MARKETPLACES = [
  { value: "Amazon", label: "Amazon" },
  { value: "Flipkart", label: "Flipkart" },
  { value: "Myntra", label: "Myntra" },
  { value: "Meesho", label: "Meesho" },
  { value: "Ajio", label: "Ajio" },
  { value: "Direct", label: "Direct" },
];

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

export default function CreateSetMakingView() {
  const router = useRouter();
  const params = useSearchParams();
  const editId = params.get("id");
  const isEditing = Boolean(editId);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [products, setProducts] = useState<SetMakingProductOption[]>([]);
  const [productSearch, setProductSearch] = useState("");
  const [selectedProduct, setSelectedProduct] = useState<SetMakingProductOption | null>(null);

  const [batchId, setBatchId] = useState("");
  const [setDate, setSetDate] = useState(todayIso());
  const [marketplace, setMarketplace] = useState("Amazon");
  const [companyName, setCompanyName] = useState("");
  const [brand, setBrand] = useState("");
  const [childProducts, setChildProducts] = useState<string[]>([]);
  const [childInput, setChildInput] = useState("");
  const [sizes, setSizes] = useState<SetMakingSizeRow[]>([]);
  const [remarks, setRemarks] = useState("");
  const [preparedBy, setPreparedBy] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await setMakingService.getAll();
      const prods = Array.isArray(data.products) ? data.products : [];
      setProducts(prods);
      setCompanyName(data.defaultCompanyName || "");
      setPreparedBy(data.preparedBy || "");

      if (editId) {
        const rec = (data.records || []).find((r) => r.id === editId);
        if (!rec) {
          toast.error("Set Making batch not found.");
          return;
        }
        setBatchId(rec.batchId);
        const dt = new Date(rec.setDate);
        setSetDate(
          Number.isNaN(dt.getTime())
            ? todayIso()
            : `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(
                dt.getDate()
              ).padStart(2, "0")}`
        );
        setMarketplace(rec.marketplace || "Amazon");
        setCompanyName(rec.companyName || data.defaultCompanyName || "");
        setBrand(rec.brand || "");
        setChildProducts(Array.isArray(rec.childProducts) ? rec.childProducts : []);
        setSizes(Array.isArray(rec.sizes) ? rec.sizes : []);
        setRemarks(rec.remarks || "");
        setPreparedBy(rec.preparedBy || data.preparedBy || "");

        const matchedProd =
          prods.find((p) => p.id === rec.productId || p.sku === rec.productSku) || {
            id: rec.productId || rec.productSku,
            sku: rec.productSku,
            name: rec.productSku,
            brand: rec.brand || "",
            category: "",
            sizes: (rec.sizes || []).map((s) => s.size),
            childSkus: rec.childProducts || [],
          };
        setSelectedProduct(matchedProd);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load products.");
    } finally {
      setLoading(false);
    }
  }, [editId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Load products and existing batch on mount.
    void loadData();
  }, [loadData]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) =>
      [p.sku, p.name, p.brand, p.category].join(" ").toLowerCase().includes(q)
    );
  }, [products, productSearch]);

  const handleSelectProduct = (prod: SetMakingProductOption) => {
    setSelectedProduct(prod);
    setBrand(prod.brand || "");
    setChildProducts(prod.childSkus.slice(0, 4));
    setSizes(
      prod.sizes.length > 0
        ? prod.sizes.map((sz) => ({ size: sz, setQty: 0, stockInQty: 0 }))
        : [{ size: "", setQty: 0, stockInQty: 0 }]
    );
  };

  const addChildProduct = () => {
    const val = childInput.trim();
    if (!val) return;
    if (!childProducts.includes(val)) {
      setChildProducts((prev) => [...prev, val]);
    }
    setChildInput("");
  };

  const removeChildProduct = (val: string) => {
    setChildProducts((prev) => prev.filter((c) => c !== val));
  };

  const addSizeRow = () => {
    setSizes((prev) => [...prev, { size: "", setQty: 0, stockInQty: 0 }]);
  };

  const updateSizeRow = (idx: number, patch: Partial<SetMakingSizeRow>) => {
    setSizes((prev) => prev.map((row, i) => (i === idx ? { ...row, ...patch } : row)));
  };

  const removeSizeRow = (idx: number) => {
    setSizes((prev) => prev.filter((_, i) => i !== idx));
  };

  const totalSetQty = useMemo(
    () => sizes.reduce((sum, s) => sum + Number(s.setQty || 0), 0),
    [sizes]
  );

  const handleSave = async () => {
    if (!selectedProduct) {
      toast.error("Select a product (Set SKU) from the left panel.");
      return;
    }
    const validSizes = sizes.filter((s) => s.size.trim() && Number(s.setQty) > 0);
    if (!validSizes.length) {
      toast.error("Enter at least one size with Set Qty greater than 0.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        batchId: batchId || undefined,
        setDate,
        productId: selectedProduct.id,
        productSku: selectedProduct.sku,
        marketplace,
        companyName,
        brand,
        childProducts,
        sizes: validSizes,
        remarks,
        preparedBy,
      };
      const saved =
        isEditing && editId
          ? await setMakingService.update(editId, payload)
          : await setMakingService.create(payload);
      toast.success(`${isEditing ? "Updated" : "Saved"} batch ${saved.batchId}`);
      router.push("/dashboard/production/in-house/finishing/set-making");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save Set Making batch.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout title="Set Making">
      <div className="space-y-4 font-sans min-w-0 w-full">
        {/* Top Header */}
        <section className={`${panel} p-3.5 sm:p-5`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]">
                <Package className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-lg sm:text-xl font-black tracking-tight text-[#0A0E1A] dark:text-white">
                  {isEditing ? "Edit Set Making" : "Set Making"}
                </h1>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                  {isEditing ? `Batch ID: ${batchId}` : "Pair child products into a Set SKU"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => router.push("/dashboard/production/in-house/finishing/set-making")}
                className="inline-flex h-10 items-center gap-1.5 rounded-2xl border border-[#E8C16D]/50 bg-[#FFF9EC] px-4 text-xs sm:text-sm font-bold text-[#B88728] hover:bg-[#FFF3D6] dark:border-[#E8C16D]/40 dark:bg-[#1A160E] dark:text-[#E8C16D] dark:hover:border-[#E8C16D] dark:hover:bg-[#262014] cursor-pointer transition-colors"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Back to List</span>
              </button>
              <DatePicker
                allowInput
                value={setDate}
                onChange={(_, str) => setSetDate(str || todayIso())}
                placeholder="YYYY-MM-DD"
                dateFormat="yyyy-MM-dd"
                className="w-40"
                buttonClassName="h-10 rounded-2xl border-[#E7E0D2] bg-white px-3 text-xs font-semibold dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white"
              />
            </div>
          </div>
        </section>

        {/* Main Two-Column Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-[290px_1fr] gap-4 min-h-[calc(100dvh-230px)]">
          {/* Left Panel: Select Product (Set SKU) */}
          <aside className={`${panel} flex flex-col overflow-hidden p-3.5`}>
            <h2 className="text-xs font-black text-[#0A0E1A] dark:text-white mb-2.5">
              Select product (Set SKU)
            </h2>
            <label className="relative mb-3 block">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder="Search SKU..."
                className="h-9 w-full rounded-full border border-[#E7E0D2] bg-white pl-8 pr-3 text-xs outline-none focus:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
              />
            </label>
            <div className="flex-1 overflow-y-auto custom-scrollbar space-y-1.5 max-h-[60vh]">
              {loading ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  Loading products...
                </div>
              ) : filteredProducts.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  No products found
                </div>
              ) : (
                filteredProducts.map((prod) => {
                  const active = selectedProduct?.id === prod.id;
                  return (
                    <button
                      key={prod.id}
                      type="button"
                      onClick={() => handleSelectProduct(prod)}
                      className={`flex w-full items-center gap-2.5 rounded-xl border p-2 text-left transition-all cursor-pointer ${
                        active
                          ? "border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E]"
                          : "border-transparent hover:border-[#E7E0D2] hover:bg-[#FAF8F4] dark:hover:border-white/[0.08] dark:hover:bg-white/[0.03]"
                      }`}
                    >
                      <div className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-lg border border-[#E7E0D2] bg-white text-slate-400 dark:border-white/[0.08] dark:bg-[#080B11]">
                        {prod.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={prod.imageUrl} alt={prod.sku} className="h-full w-full object-cover" />
                        ) : (
                          <Package className="h-4 w-4" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-bold text-[#0A0E1A] dark:text-white">
                          {prod.sku}
                        </div>
                        <div className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                          {prod.brand || prod.category || prod.name}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* Right Panel: Details or Empty State */}
          <section className={`${panel} flex flex-col p-5`}>
            {!selectedProduct ? (
              <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-[#E7E0D2] py-20 text-center dark:border-white/[0.1]">
                <div className="grid h-14 w-14 place-items-center rounded-2xl border border-[#E7E0D2] bg-[#FAF8F4] text-slate-400 dark:border-white/[0.08] dark:bg-[#080B11]">
                  <Package className="h-7 w-7" />
                </div>
                <p className="mt-3 text-sm font-bold text-[#0A0E1A] dark:text-slate-200">
                  No product selected
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Click any product on the left to load its details
                </p>
              </div>
            ) : (
              <div className="flex flex-1 flex-col space-y-5">
                {/* Metadata */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="space-y-1">
                    <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                      Set SKU
                    </span>
                    <div className="flex h-9 items-center rounded-full border border-[#E8C16D]/50 bg-[#FFF9EC] px-3.5 text-xs font-bold text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] truncate">
                      {selectedProduct.sku}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                      Marketplace
                    </span>
                    <ThemeSelectDropdown
                      value={marketplace}
                      onChange={setMarketplace}
                      options={MARKETPLACES}
                      usePortal
                      className="w-full"
                      buttonClassName="h-9 sm:h-9 w-full justify-between rounded-full border-[#E7E0D2] bg-white px-3.5 text-xs font-semibold dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                    />
                  </div>
                  <label className="space-y-1 block">
                    <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                      Company
                    </span>
                    <input
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="Company name"
                      className={field}
                    />
                  </label>
                  <label className="space-y-1 block">
                    <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                      Brand
                    </span>
                    <input
                      value={brand}
                      onChange={(e) => setBrand(e.target.value)}
                      placeholder="Brand name"
                      className={field}
                    />
                  </label>
                </div>

                {/* Child Products */}
                <div className="space-y-2">
                  <span className="text-xs font-bold text-[#0A0E1A] dark:text-white">
                    Child Products
                  </span>
                  <div className="flex items-center gap-2">
                    <input
                      value={childInput}
                      onChange={(e) => setChildInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addChildProduct();
                        }
                      }}
                      placeholder="Add child SKU (press Enter)..."
                      className={`${field} max-w-sm`}
                    />
                    <button
                      type="button"
                      onClick={addChildProduct}
                      className="inline-flex h-9 items-center gap-1 rounded-full bg-[#E8C16D] px-4 text-xs font-bold text-[#0A0E1A] hover:bg-[#d4af5a] cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add</span>
                    </button>
                  </div>
                  {childProducts.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {childProducts.map((child) => (
                        <span
                          key={child}
                          className="inline-flex items-center gap-1.5 rounded-full border border-[#E8C16D]/40 bg-[#FFF9EC] px-3 py-1 text-xs font-semibold text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]"
                        >
                          <span>{child}</span>
                          <button
                            type="button"
                            onClick={() => removeChildProduct(child)}
                            className="hover:text-rose-500 cursor-pointer"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Size-wise Set Qty Table */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#0A0E1A] dark:text-white">
                      Size-wise Set Quantities
                    </span>
                    <button
                      type="button"
                      onClick={addSizeRow}
                      className="inline-flex h-8 items-center gap-1 rounded-full border border-[#E8C16D]/50 bg-[#FFF9EC] px-3 text-[11px] font-bold text-[#B88728] hover:bg-[#FFF3D6] dark:bg-[#1A160E] dark:text-[#E8C16D] dark:hover:bg-[#262014] cursor-pointer"
                    >
                      <Plus className="h-3 w-3" />
                      <span>Add Size</span>
                    </button>
                  </div>
                  <div className="overflow-hidden rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08]">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#F5E6BE] bg-[#FEFAEE] text-[11px] font-bold text-[#6A4D1D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-[#E8C16D]">
                          <th className="w-12 px-3 py-2.5 text-center">No.</th>
                          <th className="px-3 py-2.5">Size</th>
                          <th className="w-40 px-3 py-2.5 text-right">Set Qty</th>
                          <th className="w-14 px-3 py-2.5 text-center" />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                        {sizes.map((row, idx) => (
                          <tr key={idx}>
                            <td className="px-3 py-2 text-center font-mono text-slate-500">
                              {idx + 1}
                            </td>
                            <td className="px-3 py-2">
                              <input
                                value={row.size}
                                onChange={(e) => updateSizeRow(idx, { size: e.target.value })}
                                placeholder="e.g. M, L, XL"
                                className={`${field} h-8 max-w-[200px]`}
                              />
                            </td>
                            <td className="px-3 py-2 text-right">
                              <input
                                type="number"
                                min={0}
                                value={row.setQty}
                                onChange={(e) =>
                                  updateSizeRow(idx, { setQty: Math.max(0, Number(e.target.value) || 0) })
                                }
                                className={`${field} h-8 w-28 text-right font-mono ml-auto`}
                              />
                            </td>
                            <td className="px-3 py-2 text-center">
                              <button
                                type="button"
                                onClick={() => removeSizeRow(idx)}
                                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="border-t border-[#E7E0D2] bg-[#FEFAEE]/70 text-xs font-bold dark:border-white/[0.08] dark:bg-[#080B11]">
                          <td colSpan={2} className="px-3 py-2.5">
                            Total Sizes: {sizes.length}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono">
                            Total: {totalSetQty}
                          </td>
                          <td />
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>

                {/* Remarks + Save Footer */}
                <div className="mt-auto flex flex-wrap items-center gap-3 border-t border-[#E7E0D2] pt-4 dark:border-white/[0.08]">
                  <input
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="Remarks (optional)..."
                    className={`${field} flex-1 min-w-[200px]`}
                  />
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSave()}
                    className="inline-flex h-10 items-center gap-2 rounded-2xl bg-[#E8C16D] px-6 text-xs sm:text-sm font-bold text-[#0A0E1A] shadow-sm hover:bg-[#d4af5a] disabled:opacity-60 cursor-pointer"
                  >
                    <Save className="h-4 w-4" />
                    <span>{saving ? "Saving..." : isEditing ? "Update" : "Save"}</span>
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </DashboardLayout>
  );
}
