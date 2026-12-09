"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowDownWideNarrow,
  ArrowLeft,
  Barcode,
  Printer,
  ShoppingBasket,
  X,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import ThemeSelectDropdown, { ThemeSelectOption } from "@/components/ui/ThemeSelectDropdown";
import { OpeningStockStaffUser } from "../StockManagement/types/openingStock.types";
import {
  BasketLabelModal,
  OutwardBasketModal,
} from "./components/InwardModals";
import {
  RemnantBasket,
  RemnantMaterialOption,
} from "./types/remnantManagement.types";
import { remnantManagementService } from "./services/remnantManagement.service";

export default function OutwardCreatePage() {
  const [baskets, setBaskets] = useState<RemnantBasket[]>([]);
  const [materials, setMaterials] = useState<RemnantMaterialOption[]>([]);
  const [racks, setRacks] = useState<string[]>([]);
  const [staffUsers, setStaffUsers] = useState<OpeningStockStaffUser[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedSku, setSelectedSku] = useState("");
  const [barcodeSearch, setBarcodeSearch] = useState("");
  const [sortDrawerOpen, setSortDrawerOpen] = useState(false);

  const [printBasket, setPrintBasket] = useState<RemnantBasket | null>(null);
  const [outwardBasket, setOutwardBasket] = useState<RemnantBasket | null>(null);
  const [saving, setSaving] = useState(false);

  const fetchBaskets = useCallback(async () => {
    try {
      setLoading(true);
      const res = await remnantManagementService.getBaskets({
        barcode: barcodeSearch,
      });
      setBaskets(res.data?.baskets || []);
      setMaterials(res.data?.materials || []);
      setRacks(res.data?.racks || []);
      setStaffUsers(res.data?.staffUsers || []);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load baskets");
    } finally {
      setLoading(false);
    }
  }, [barcodeSearch]);

  useEffect(() => {
    fetchBaskets();
  }, [fetchBaskets]);

  const skuOptions: ThemeSelectOption[] = useMemo(
    () => materials.map((m) => ({ value: m.sku, label: m.sku })),
    [materials]
  );

  const showGrid = Boolean(selectedSku || barcodeSearch.trim());

  const matchingBaskets = useMemo(() => {
    if (!showGrid) return [];
    const skuLower = selectedSku.trim().toLowerCase();
    return baskets
      .map((b) => {
        const filteredItems = b.items.filter(
          (it) =>
            it.qty > 0 && (!skuLower || it.sku.toLowerCase() === skuLower)
        );
        return { ...b, filteredItems };
      })
      .filter((b) => b.filteredItems.length > 0);
  }, [baskets, selectedSku, showGrid]);

  const sortedQtyEntries = useMemo(() => {
    const list: Array<{
      basket: RemnantBasket;
      itemId: string;
      qty: number;
      unit: string;
    }> = [];
    for (const b of matchingBaskets) {
      for (const it of b.filteredItems) {
        list.push({
          basket: b,
          itemId: it.id,
          qty: it.qty,
          unit: it.unit,
        });
      }
    }
    return list.sort((a, b) => b.qty - a.qty);
  }, [matchingBaskets]);

  const handleSaveOutward = async (payload: {
    basketId: string;
    rackNo: string;
    checkedBy: string;
    entries: Array<{ inwardItemId: string; qty: number }>;
  }) => {
    try {
      setSaving(true);
      await remnantManagementService.createOutward({
        ...payload,
        source: "Direct",
      });
      toast.success("Outward saved successfully");
      setOutwardBasket(null);
      fetchBaskets();
    } catch (err: any) {
      toast.error(err?.message || "Failed to save outward entry");
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout title="Outward [ Basket ]">
      <div className="flex flex-col gap-3 sm:gap-4 font-sans w-full min-h-[calc(100dvh-135px)] xl:h-[calc(100dvh-135px)] xl:overflow-hidden">
        {/* Header Card */}
        <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm flex items-center gap-3">
          <Link
            href="/dashboard/inventory/material/remnant-management/outward"
            title="Back"
            className="inline-flex items-center justify-center h-10 w-10 sm:h-11 sm:w-11 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] text-[#B88728] dark:text-[#E8C16D] hover:bg-[#F5E6BE] dark:hover:bg-[#131B2E] transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
            <ShoppingBasket className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
          </div>
          <div className="space-y-1.5 min-w-0">
            <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black tracking-tight text-[#0A0E1A] dark:text-white">
              Outward [ Basket ]
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Basket Management - Outward
            </p>
          </div>
        </section>

        {/* Main Workspace Card */}
        <div className="relative flex-1 min-h-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm flex flex-col overflow-hidden">
          {/* Toolbar */}
          <div className="shrink-0 p-3 sm:p-4 border-b border-[#F0EAE0] dark:border-white/[0.08] flex flex-wrap items-center gap-2.5">
            <div className="w-full sm:w-64">
              <ThemeSelectDropdown
                value={selectedSku}
                onChange={setSelectedSku}
                options={skuOptions}
                placeholder="Select Material"
                className="w-full"
                buttonClassName="w-full h-10 sm:h-11 px-3 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11]"
                usePortal
              />
            </div>

            <div className="relative w-full sm:w-56">
              <Barcode className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#B88728] dark:text-[#E8C16D] pointer-events-none" />
              <input aria-label="Scan barcode"
                type="search"
                autoComplete="off"
                value={barcodeSearch}
                onChange={(e) => setBarcodeSearch(e.target.value)}
                placeholder="Scan barcode..."
                className="w-full h-10 sm:h-11 pl-9 pr-3 text-xs font-medium rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#E8C16D]"
              />
            </div>

            <button
              type="button"
              onClick={() => setSortDrawerOpen(true)}
              className="h-10 sm:h-11 px-4 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FFF9EC] dark:bg-[#1A160E] text-xs font-bold text-[#B88728] dark:text-[#E8C16D] hover:bg-[#F5E6BE] dark:hover:bg-white/[0.08] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowDownWideNarrow className="h-4 w-4" />
              Sort by Qty
            </button>
          </div>

          {/* Basket Cards Grid */}
          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-3 sm:p-4">
            {!showGrid ? (
              <div className="h-full min-h-[260px] flex flex-col items-center justify-center gap-2 text-slate-400">
                <ShoppingBasket className="h-10 w-10 sm:h-11 sm:w-11 opacity-40" />
                <span className="text-xs font-medium">
                  Select a Material SKU or scan a barcode to view baskets
                </span>
              </div>
            ) : loading ? (
              <div className="py-16 text-center text-xs text-slate-500 dark:text-slate-400">
                Loading baskets...
              </div>
            ) : matchingBaskets.length === 0 ? (
              <div className="py-16 flex flex-col items-center gap-2 text-slate-400">
                <ShoppingBasket className="h-8 w-8 opacity-50" />
                <span className="text-xs font-medium">
                  No baskets contain this material
                </span>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
                {matchingBaskets.map((basket) => (
                  <div
                    key={basket.id}
                    onClick={() => setOutwardBasket(basket)}
                    className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] hover:border-[#E8C16D] bg-[#FEFAEE]/40 dark:bg-[#080B11] flex flex-col overflow-hidden shadow-2xs transition-colors cursor-pointer"
                  >
                    <div className="p-3 border-b border-[#F0EAE0] dark:border-white/[0.08] flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1 text-xs">
                        <div className="truncate">
                          <span className="text-slate-500 dark:text-slate-400 mr-1">
                            Basket Name.
                          </span>
                          <span className="font-black text-[#0A0E1A] dark:text-white">
                            {basket.basketName} ({basket.basketGroup})
                          </span>
                        </div>
                        <div className="text-[11px]">
                          <span className="text-slate-500 dark:text-slate-400 mr-1">
                            Rack Address.
                          </span>
                          <span className="font-bold text-[#0A0E1A] dark:text-slate-200">
                            {basket.rackNo || "R-01"}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPrintBasket(basket);
                        }}
                        title="Print Basket Label"
                        className="h-7 w-7 rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] text-slate-600 dark:text-slate-300 hover:text-[#B88728] dark:hover:text-[#E8C16D] inline-flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <Printer className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="flex-1 max-h-44 overflow-y-auto custom-scrollbar divide-y divide-[#F0EAE0] dark:divide-white/[0.06] bg-white dark:bg-[#0F1626]">
                      {basket.filteredItems.map((it) => (
                        <div
                          key={it.id}
                          className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                        >
                          <span className="font-semibold text-[#0A0E1A] dark:text-slate-200 truncate">
                            {it.sku}
                          </span>
                          <div className="text-left shrink-0">
                            <div className="font-mono font-bold text-[#0A0E1A] dark:text-white">
                              {it.qty}
                            </div>
                            <div className="text-[9px] uppercase text-slate-400">
                              {it.unit}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Slide-over Sort by Qty Drawer (Image 5) */}
          <div
            className={`absolute inset-0 z-30 bg-black/40 backdrop-blur-[1px] transition-opacity duration-200 ${
              sortDrawerOpen
                ? "opacity-100 pointer-events-auto"
                : "opacity-0 pointer-events-none"
            }`}
            onClick={() => setSortDrawerOpen(false)}
          />
          <div
            className={`absolute top-0 right-0 bottom-0 z-40 w-full max-w-md bg-white dark:bg-[#0B0E14] border-l border-[#E7E0D2] dark:border-white/[0.08] shadow-2xl flex flex-col transform transition-transform duration-300 ease-in-out ${
              sortDrawerOpen
                ? "translate-x-0 pointer-events-auto"
                : "translate-x-full pointer-events-none"
            }`}
          >
            <div className="flex items-center justify-between px-5 pt-5 pb-3 border-b border-[#E7E0D2] dark:border-white/[0.08]">
              <h2 className="text-base font-bold text-[#0A0E1A] dark:text-white">
                Sort by Qty
              </h2>
              <button
                type="button"
                onClick={() => setSortDrawerOpen(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar">
              <table className="w-full text-left border-collapse text-xs font-sans">
                <thead className="sticky top-0 bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08]">
 <tr>
 <th className="py-2.5 sm:py-3 px-4 font-bold text-[#6A4D1D] dark:text-[#E8C16D] text-left">
 Basket
 </th>
 <th className="py-2.5 sm:py-3 px-4 font-bold text-[#6A4D1D] dark:text-[#E8C16D] text-left">
 Group
 </th>
 <th className="py-2.5 sm:py-3 px-4 font-bold text-[#6A4D1D] dark:text-[#E8C16D] text-left">
 Rack
 </th>
 <th className="py-2.5 sm:py-3 px-4 text-left font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
 Qty
 </th>
 </tr>
 </thead>
                <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06] bg-white dark:bg-[#0F1626] text-xs sm:text-sm">
                  {sortedQtyEntries.length === 0 ? (
                    <tr>
                      <td
                        colSpan={4}
                        className="py-10 text-center text-slate-400"
                      >
                        No items to sort
                      </td>
                    </tr>
                  ) : (
                    sortedQtyEntries.map((entry) => (
                      <tr
                        key={entry.itemId}
                        onClick={() => {
                          setSortDrawerOpen(false);
                          setOutwardBasket(entry.basket);
                        }}
                        className="hover:bg-[#FEFAEE] dark:hover:bg-white/[0.04] cursor-pointer transition-colors"
                      >
                        <td className="py-2.5 px-4 font-bold text-[#0A0E1A] dark:text-white text-left">
                          {entry.basket.basketName}
                        </td>
                        <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300 text-left">
                          {entry.basket.basketGroup}
                        </td>
                        <td className="py-2.5 px-4 text-slate-500 dark:text-slate-400 text-left">
                          {entry.basket.rackNo || "-"}
                        </td>
                        <td className="py-2.5 px-4 text-left">
                          <div className="font-mono font-bold text-[#0A0E1A] dark:text-white">
                            {entry.qty}
                          </div>
                          <div className="text-[9px] uppercase text-slate-400">
                            {entry.unit}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {printBasket && (
        <BasketLabelModal
          basket={printBasket}
          onClose={() => setPrintBasket(null)}
        />
      )}

      {outwardBasket && (
        <OutwardBasketModal
          basket={outwardBasket}
          selectedSku={selectedSku}
          racks={racks}
          staffUsers={staffUsers}
          saving={saving}
          onClose={() => setOutwardBasket(null)}
          onSave={handleSaveOutward}
        />
      )}
    </DashboardLayout>
  );
}
