"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ExternalLink,
  Image as ImageIcon,
  Info,
  Loader2,
} from "lucide-react";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import { API_BASE_URL } from "@/lib/config";
import {
  getMaterialPlanning,
  type MaterialPlanningProduct,
  type MaterialPlanningResponse,
} from "./services/materialFreshStock.service";

const MEDIA_BASE_URL = API_BASE_URL.replace(/\/api\/v1\/?$/, "");

function resolveImageUrl(url?: string | null) {
  const clean = String(url || "").trim();
  if (!clean) return "";
  if (clean.startsWith("http://") || clean.startsWith("https://") || clean.startsWith("data:")) {
    return clean;
  }
  return `${MEDIA_BASE_URL}${clean.startsWith("/") ? "" : "/"}${clean}`;
}

export default function MaterialStockPlanningView({ sku }: { sku: string }) {
  const router = useRouter();
  const [data, setData] = useState<MaterialPlanningResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedProductSku, setSelectedProductSku] = useState<string>("");
  const [sizeAllocations, setSizeAllocations] = useState<Record<string, number>>({});

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setError(null);
    getMaterialPlanning(sku)
      .then((res) => {
        if (!active) return;
        setData(res);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load planning details");
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [sku]);

  const selectedProduct: MaterialPlanningProduct | null = useMemo(() => {
    if (!data?.products?.length || !selectedProductSku) return null;
    return data.products.find((p) => p.productSku === selectedProductSku) || null;
  }, [data, selectedProductSku]);

  const possiblePieces = useMemo(() => {
    if (!data || !selectedProduct || selectedProduct.avgCons <= 0) return 0;
    return Math.floor(data.material.currentStock / selectedProduct.avgCons);
  }, [data, selectedProduct]);

  const allocatedTotal = useMemo(() => {
    return Object.values(sizeAllocations).reduce((sum, v) => sum + (Number(v) || 0), 0);
  }, [sizeAllocations]);

  const remainingPieces = Math.max(0, possiblePieces - allocatedTotal);

  const handleSelectProduct = (prodSku: string) => {
    setSelectedProductSku(prodSku);
    setSizeAllocations({});
  };

  const handleSizeChange = (size: string, val: string) => {
    const num = Math.max(0, parseInt(val || "0", 10) || 0);
    setSizeAllocations((prev) => ({ ...prev, [size]: num }));
  };

  const resolvedImg = resolveImageUrl(data?.material.imageUrl);

  return (
    <DashboardLayout title="Material Stock - [ Fresh ] Planning">
      <div className="h-[calc(100vh-140px)] flex flex-col gap-3 overflow-hidden w-full">
        {/* Top Bar */}
        <section className="shrink-0 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] px-4 sm:px-5 py-3 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-base sm:text-lg font-black text-[#0A0E1A] dark:text-white tracking-tight">
              Material Stock - [ Fresh ]
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => router.push("/dashboard/report/inventory/material-stock/fresh")}
              className="h-9 px-4 rounded-full border border-[#E8C16D] dark:border-[#E8C16D]/50 bg-[#FEFAEE] dark:bg-[#1A160E] text-xs font-bold text-[#6A4D1D] dark:text-[#E8C16D] inline-flex items-center gap-1.5 hover:bg-[#F5E6BE]/60 dark:hover:bg-[#E8C16D]/15 cursor-pointer transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to List</span>
            </button>

            <button
              type="button"
              onClick={() => router.push("/dashboard/production/production-target")}
              className="h-9 px-3.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F3] dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white inline-flex items-center gap-1.5 hover:border-[#E8C16D] cursor-pointer transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#6A4D1D] dark:text-[#E8C16D]" />
              <span>Go to Production Target</span>
            </button>
          </div>
        </section>

        {isLoading ? (
          <div className="flex-1 flex items-center justify-center rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626]">
            <Loader2 className="w-6 h-6 animate-spin text-[#B88728] dark:text-[#E8C16D]" />
          </div>
        ) : error || !data ? (
          <div className="flex-1 flex items-center justify-center rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] text-sm font-bold text-rose-600 dark:text-rose-400">
            {error || "No planning data found"}
          </div>
        ) : (
          <>
            {/* Material Summary Card */}
            <section className="shrink-0 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-5 shadow-sm flex flex-col lg:flex-row gap-5 items-stretch">
              <div className="w-full lg:w-56 h-44 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3] dark:bg-[#080B11] flex flex-col items-center justify-center text-slate-400 shrink-0 overflow-hidden">
                {resolvedImg ? (
                  <img
                    src={resolvedImg}
                    alt={data.material.sku}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="flex items-center gap-1.5 text-xs font-medium">
                    <ImageIcon className="w-4 h-4 opacity-60" />
                    <span>No image available</span>
                  </div>
                )}
              </div>

              <div className="flex-1 flex flex-col justify-start gap-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base sm:text-lg font-black text-[#0A0E1A] dark:text-white">
                        {data.material.sku}
                      </h2>
                      <span className="rounded-full border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F3] dark:bg-[#080B11] px-2.5 py-0.5 text-[11px] font-bold text-[#0A0E1A] dark:text-slate-200">
                        {data.material.manufacturingGroup}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mt-0.5">
                      {data.material.category}
                    </p>
                  </div>

                  <span className="rounded-full border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F3] dark:bg-[#080B11] px-3 py-1 text-xs font-bold text-[#0A0E1A] dark:text-slate-200">
                    Master SKU: {data.material.masterSku}
                  </span>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3] dark:bg-[#080B11] px-4 py-4 flex items-center justify-between">
                    <div>
                      <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                        Selected Taka Qty
                      </div>
                      <div className="mt-1.5 text-sm sm:text-base font-black text-[#0A0E1A] dark:text-white">
                        {data.material.currentStock} {data.material.unit}
                      </div>
                    </div>
                    <Info className="w-4 h-4 text-sky-500 shrink-0" />
                  </div>

                  <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3] dark:bg-[#080B11] px-4 py-4">
                    <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                      Possible Pieces
                    </div>
                    <div className="mt-1.5 text-sm sm:text-base font-black text-[#0A0E1A] dark:text-white">
                      {possiblePieces} Pcs
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3] dark:bg-[#080B11] px-4 py-4">
                    <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                      Allocated Sizes
                    </div>
                    <div className="mt-1.5 text-sm sm:text-base font-black text-[#0A0E1A] dark:text-white">
                      {allocatedTotal} Pcs
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3] dark:bg-[#080B11] px-4 py-4">
                    <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                      Remaining
                    </div>
                    <div className="mt-1.5 text-sm sm:text-base font-black text-[#0A0E1A] dark:text-white">
                      {remainingPieces} Pcs
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* 3-Column Planning Workspace */}
            <section className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-3 gap-3 overflow-hidden">
              {/* 1. Select product */}
              <div className="flex flex-col min-h-0 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden">
                <div className="px-4 py-2.5 border-b border-[#E7E0D2] dark:border-white/[0.08] flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-[#0A0E1A] dark:text-white">
                    Select product
                  </span>
                  {selectedProduct && (
                    <span className="rounded-full border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F3] dark:bg-[#080B11] px-2.5 py-0.5 text-[11px] font-bold text-[#0A0E1A] dark:text-slate-200 truncate max-w-[160px]">
                      {selectedProduct.productSku}
                    </span>
                  )}
                </div>
                <div className="flex-1 min-h-0 overflow-y-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
                  <table className="w-full text-xs border-collapse">
                    <thead className="bg-[#FEFAEE] dark:bg-[#080B11] text-[#6A4D1D] dark:text-[#E8C16D] border-b border-[#E7E0D2] dark:border-white/[0.08]">
                      <tr>
                        <th className="py-2 px-4 text-left font-bold">Product</th>
                        <th className="py-2 px-4 text-right font-bold">Avg Cons.</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E7E0D2]/60 dark:divide-white/[0.06]">
                      {data.products.length === 0 ? (
                        <tr>
                          <td colSpan={2} className="py-8 text-center text-slate-500 dark:text-slate-400">
                            No products linked
                          </td>
                        </tr>
                      ) : (
                        data.products.map((prod) => {
                          const isSelected = selectedProductSku === prod.productSku;
                          return (
                            <tr
                              key={prod.productSku}
                              onClick={() => handleSelectProduct(prod.productSku)}
                              className={`cursor-pointer transition-colors ${
                                isSelected
                                  ? "bg-[#FEFAEE] dark:bg-[#E8C16D]/10"
                                  : "hover:bg-[#FAF8F3] dark:hover:bg-white/[0.03]"
                              }`}
                            >
                              <td className="py-2.5 px-4 flex items-center gap-2.5 font-bold text-[#0A0E1A] dark:text-white">
                                <span
                                  className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                                    isSelected
                                      ? "border-[#0A0E1A] bg-white dark:border-[#E8C16D] dark:bg-[#080B11]"
                                      : "border-slate-300 bg-white dark:border-white/[0.25] dark:bg-transparent"
                                  }`}
                                >
                                  {isSelected && (
                                    <span className="w-2 h-2 rounded-full bg-[#0A0E1A] dark:bg-[#E8C16D]" />
                                  )}
                                </span>
                                <span>{prod.productSku}</span>
                              </td>
                              <td className="py-2.5 px-4 text-right font-bold text-[#0A0E1A] dark:text-slate-200">
                                {prod.avgCons.toFixed(2)}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* 2. Size planning */}
              <div className="flex flex-col min-h-0 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden">
                <div className="px-4 py-2.5 border-b border-[#E7E0D2] dark:border-white/[0.08] flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-[#0A0E1A] dark:text-white">
                    Size planning
                  </span>
                  <div className="flex items-center gap-1.5 text-[11px] font-bold">
                    <span className="rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] px-2.5 py-0.5 text-[#0A0E1A] dark:text-slate-200">
                      Possible: {possiblePieces}
                    </span>
                    <span className="rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] px-2.5 py-0.5 text-[#0A0E1A] dark:text-slate-200">
                      Remaining: {remainingPieces}
                    </span>
                  </div>
                </div>
                <div className="flex-1 min-h-0 overflow-y-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
                  {!selectedProduct ? (
                    <p className="p-4 text-xs font-medium text-slate-500 dark:text-slate-400">
                      Select a product to start size planning.
                    </p>
                  ) : (
                    <table className="w-full text-xs border-collapse">
                      <thead className="bg-[#FEFAEE] dark:bg-[#080B11] text-[#6A4D1D] dark:text-[#E8C16D] border-b border-[#E7E0D2] dark:border-white/[0.08]">
                        <tr>
                          <th className="py-2 px-4 text-left font-bold">Size</th>
                          <th className="py-2 px-4 text-right font-bold">Reference Qty</th>
                          <th className="py-2 px-4 text-right font-bold">Planned Qty</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E7E0D2]/60 dark:divide-white/[0.06]">
                        {selectedProduct.sizes.map((sz) => (
                          <tr key={sz} className="hover:bg-[#FAF8F3]/60 dark:hover:bg-white/[0.02]">
                            <td className="py-2.5 px-4 font-black text-[#0A0E1A] dark:text-white">
                              {sz}
                            </td>
                            <td className="py-2.5 px-4 text-right font-bold text-[#0A0E1A] dark:text-slate-200">
                              {selectedProduct.avgCons.toFixed(2)}
                            </td>
                            <td className="py-2 px-4 text-right">
                              <input
                                type="number"
                                min={0}
                                value={sizeAllocations[sz] ?? ""}
                                onChange={(e) => handleSizeChange(sz, e.target.value)}
                                placeholder="0"
                                className="h-8 w-24 rounded-lg border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F3] dark:bg-[#080B11] px-2.5 text-right text-xs font-bold text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>

              {/* 3. Other fabric planning */}
              <div className="flex flex-col min-h-0 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden">
                <div className="px-4 py-2.5 border-b border-[#E7E0D2] dark:border-white/[0.08] flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-[#0A0E1A] dark:text-white">
                    Other fabric planning
                  </span>
                  {selectedProduct && (
                    <span className="rounded-full border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F3] dark:bg-[#080B11] px-2.5 py-0.5 text-[11px] font-bold text-[#0A0E1A] dark:text-slate-200 truncate max-w-[160px]">
                      {selectedProduct.productSku}
                    </span>
                  )}
                </div>
                <div className="flex-1 min-h-0 overflow-y-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
                  {!selectedProduct ? (
                    <p className="p-4 text-xs font-medium text-slate-500 dark:text-slate-400">
                      Select a product to load fabric details.
                    </p>
                  ) : (
                    <table className="w-full text-xs border-collapse">
                      <thead className="bg-[#FEFAEE] dark:bg-[#080B11] text-[#6A4D1D] dark:text-[#E8C16D] border-b border-[#E7E0D2] dark:border-white/[0.08]">
                        <tr>
                          <th className="py-2 px-3 text-left font-bold">Material</th>
                          <th className="py-2 px-3 text-right font-bold">Qty</th>
                          <th className="py-2 px-3 text-right font-bold">Consumption</th>
                          <th className="py-2 px-3 text-right font-bold">Possible Qty</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E7E0D2]/60 dark:divide-white/[0.06]">
                        {selectedProduct.otherFabrics.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="py-8 text-center text-slate-500 dark:text-slate-400">
                              No additional fabrics found.
                            </td>
                          </tr>
                        ) : (
                          selectedProduct.otherFabrics.map((ofab) => {
                            const reqQty = Number((allocatedTotal * ofab.avgCons).toFixed(2));
                            return (
                              <tr key={ofab.sku} className="hover:bg-[#FAF8F3]/60 dark:hover:bg-white/[0.02]">
                                <td className="py-2.5 px-3 font-bold text-[#0A0E1A] dark:text-white">
                                  {ofab.sku}
                                </td>
                                <td className="py-2.5 px-3 text-right font-bold text-[#0A0E1A] dark:text-slate-200">
                                  {reqQty} {ofab.unit}
                                </td>
                                <td className="py-2.5 px-3 text-right font-bold text-[#0A0E1A] dark:text-slate-200">
                                  {ofab.avgCons.toFixed(2)}
                                </td>
                                <td className="py-2.5 px-3 text-right font-bold text-emerald-600 dark:text-emerald-400">
                                  {ofab.avgCons > 0 ? Math.floor(reqQty / ofab.avgCons) : 0}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            </section>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
