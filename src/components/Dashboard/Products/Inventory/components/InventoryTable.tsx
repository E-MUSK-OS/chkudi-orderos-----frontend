"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Boxes,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  RefreshCw,
  Loader2,
} from "lucide-react";
import type { Inventory, InventoryPagination } from "../types/inventory.types";
import { searchMyntraInventory } from "../services/inventory.service";
import InventoryActionMenu from "./InventoryActionMenu";
import Pagination from "@/components/ui/Pagination";

function isMyntraMarketplaceEnabled(marketplace?: string | null): boolean {
  const raw = String(marketplace || "").trim().toUpperCase();
  if (!raw) return false;
  const tokens = raw.split(",").map((t) => t.trim()).filter(Boolean);
  return tokens.some(
    (t) =>
      t === "MYNTRA" ||
      t === "ALL" ||
      t === "ALL MARKETPLACE" ||
      t === "ALL MARKETPLACES"
  );
}

function getToken(): string {
  if (typeof window === "undefined") return "";
  return localStorage.getItem("accessToken") ?? "";
}

function extractMyntraSkuCounts(raw: unknown): Record<string, number> {
  const counts: Record<string, number> = {};
  const payload =
    raw && typeof raw === "object" && "data" in (raw as Record<string, unknown>)
      ? (raw as Record<string, unknown>).data
      : raw;

  const inspectList = (list: unknown[]) => {
    for (const item of list) {
      if (!item || typeof item !== "object") continue;
      const obj = item as Record<string, unknown>;
      const sku = String(obj.skuCode || obj.sku || obj.sellerSkuCode || "").trim();
      const rawCount =
        obj.count ?? obj.quantity ?? obj.availableCount ?? obj.inventoryCount;
      if (sku && rawCount !== undefined && rawCount !== null && !Number.isNaN(Number(rawCount))) {
        counts[sku] = Number(rawCount);
      }
    }
  };

  if (Array.isArray(payload)) {
    inspectList(payload);
  } else if (payload && typeof payload === "object") {
    const obj = payload as Record<string, unknown>;
    if (Array.isArray(obj.inventory)) inspectList(obj.inventory);
    else if (Array.isArray(obj.skus)) inspectList(obj.skus);
    else if (Array.isArray(obj.data)) inspectList(obj.data);
    else {
      for (const [k, v] of Object.entries(obj)) {
        if (typeof v === "number") {
          counts[k] = v;
        } else if (v && typeof v === "object") {
          const inner = v as Record<string, unknown>;
          const rawCount =
            inner.count ?? inner.quantity ?? inner.availableCount ?? inner.inventoryCount;
          if (rawCount !== undefined && rawCount !== null && !Number.isNaN(Number(rawCount))) {
            counts[k] = Number(rawCount);
          }
        }
      }
    }
  }
  return counts;
}

interface Props {
  inventories: Inventory[];
  pagination?: InventoryPagination;
  isLoading: boolean;
  isError: boolean;
  visibleCols?: Record<string, boolean>;
  onEdit: (inventory: Inventory) => void;
  onAdjust: (inventory: Inventory) => void;
  onDelete: (inventory: Inventory) => void;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  tableContainerRef?: React.RefObject<HTMLDivElement | null>;
}

const InventoryTable = ({
  inventories,
  pagination,
  isLoading,
  isError,
  visibleCols = {},
  onEdit,
  onAdjust,
  onDelete,
  onPageChange,
  onPageSizeChange,
  tableContainerRef,
}: Props) => {
  const internalRef = useRef<HTMLDivElement>(null);
  const resolvedRef = tableContainerRef || internalRef;
  const showCol = (key: string) => visibleCols[key] !== false;

  const [myntraCounts, setMyntraCounts] = useState<Record<string, number>>({});
  const [amazonInputs, setAmazonInputs] = useState<Record<string, string>>({});
  const [flipkartInputs, setFlipkartInputs] = useState<Record<string, string>>({});
  const [myntraLoadingSkus, setMyntraLoadingSkus] = useState<Record<string, boolean>>({});

  const fetchMyntraForSkus = useCallback(async (skus: string[]) => {
    const cleanSkus = Array.from(new Set(skus.map((s) => s.trim()).filter(Boolean)));
    if (cleanSkus.length === 0) return;

    const loadingPatch: Record<string, boolean> = {};
    cleanSkus.forEach((s) => {
      loadingPatch[s] = true;
    });
    setMyntraLoadingSkus((prev) => ({ ...prev, ...loadingPatch }));

    try {
      const res = await searchMyntraInventory(cleanSkus, getToken());
      const parsed = extractMyntraSkuCounts(res?.data ?? res);
      setMyntraCounts((prev) => ({ ...prev, ...parsed }));
    } catch {
      // Keep existing counts if Myntra is disconnected or errors
    } finally {
      const donePatch: Record<string, boolean> = {};
      cleanSkus.forEach((s) => {
        donePatch[s] = false;
      });
      setMyntraLoadingSkus((prev) => ({ ...prev, ...donePatch }));
    }
  }, []);

  useEffect(() => {
    if (!showCol("myntra")) return;
    const skus = inventories
      .filter((inv) =>
        isMyntraMarketplaceEnabled(inv.productVariant?.product?.marketplace)
      )
      .map(
        (inv) =>
          inv.productVariant?.myntraSku ||
          inv.productVariant?.product?.myntraSku ||
          ""
      )
      .filter(Boolean);
    if (skus.length > 0) {
      fetchMyntraForSkus(skus);
    }
  }, [inventories, fetchMyntraForSkus, visibleCols.myntra]);

  useEffect(() => {
    resolvedRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, [pagination?.page, pagination?.limit, resolvedRef]);

  if (isLoading) {
    return (
      <div className="lg:h-full flex flex-col items-center justify-center rounded-2xl sm:rounded-3xl border border-[#E7E0D2] bg-white shadow-sm dark:border-white/[0.08] dark:bg-[#0F1626] p-12">
        <RefreshCw className="h-8 w-8 animate-spin text-[#B88728] dark:text-[#F5C451]" />
        <p className="mt-4 text-sm font-semibold text-slate-600 dark:text-slate-400">
          Loading inventories...
        </p>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="lg:h-full flex flex-col items-center justify-center rounded-2xl sm:rounded-3xl border border-rose-200 bg-rose-50/40 p-10 text-center shadow-sm dark:border-rose-500/20 dark:bg-rose-500/10">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-rose-600 dark:bg-rose-500/20 dark:text-rose-400">
          <AlertCircle className="h-6 w-6" />
        </div>
        <h3 className="text-base font-bold text-rose-800 dark:text-rose-300">
          Failed to load inventories
        </h3>
        <p className="mt-1 text-xs sm:text-sm text-rose-600 max-w-md dark:text-rose-400">
          An error occurred while fetching inventory data. Please try refreshing.
        </p>
      </div>
    );
  }

  if (!inventories.length) {
    return (
      <div className="lg:h-full flex flex-col items-center justify-center rounded-2xl sm:rounded-3xl border border-[#E7E0D2] bg-white p-8 sm:p-12 text-center shadow-sm dark:border-white/[0.08] dark:bg-[#0F1626]">
        <div className="mb-3 sm:mb-4 flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 dark:bg-[#F5C451]/15 dark:text-[#F5C451] dark:border-[#F5C451]/30">
          <Boxes className="h-6 w-6 sm:h-7 sm:w-7" />
        </div>
        <h3 className="text-sm sm:text-base font-bold text-[#0A0E1A] dark:text-white">
          No Inventories Found
        </h3>
        <p className="mt-1 text-xs sm:text-sm text-slate-500 max-w-sm dark:text-slate-400">
          No inventory records matched your search or filter criteria. Try clearing your filters or adding new inventory.
        </p>
      </div>
    );
  }

  return (
    <div className="lg:h-full flex flex-col lg:min-h-0 overflow-hidden rounded-2xl sm:rounded-3xl border border-[#E7E0D2] bg-white shadow-sm dark:border-white/[0.08] dark:bg-[#0F1626]">
      <div
        ref={resolvedRef}
        className="w-full overflow-x-auto lg:flex-1 lg:min-h-0 lg:overflow-y-auto custom-scrollbar"
        style={{ WebkitOverflowScrolling: "touch" }}
      >
        <table className="w-full min-w-[950px] lg:min-w-[1100px] border-collapse text-left font-sans relative">
          <thead className="lg:sticky lg:top-0 z-10 bg-[#FEFAEE] dark:bg-[#080B11] text-xs sm:text-sm font-bold tracking-wider text-[#6A4D1D] border-b border-[#F5E6BE] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-[#F5C451] shadow-xs">
 <tr>
 {showCol("product") && (
 <th className="px-3 sm:px-4 py-2.5 sm:py-3 text-left font-bold whitespace-nowrap w-[240px] max-w-[280px]">
 Product
 </th>
 )}
 {showCol("variantSku") && (
 <th className="px-3 sm:px-4 py-2.5 sm:py-3 text-left font-bold whitespace-nowrap w-[150px] min-w-[130px]">
 Variant SKU
 </th>
 )}
 {showCol("warehouse") && (
 <th className="px-3 sm:px-4 py-2.5 sm:py-3 text-left font-bold whitespace-nowrap min-w-[150px]">
 Warehouse
 </th>
 )}
 {showCol("available") && (
 <th className="px-3 sm:px-4 py-2.5 sm:py-3 text-left font-bold whitespace-nowrap min-w-[100px]">
 Available
 </th>
 )}
 {showCol("reserved") && (
 <th className="px-3 sm:px-4 py-2.5 sm:py-3 text-left font-bold whitespace-nowrap min-w-[100px]">
 Reserved
 </th>
 )}
 {showCol("incoming") && (
 <th className="px-3 sm:px-4 py-2.5 sm:py-3 text-left font-bold whitespace-nowrap min-w-[100px]">
 Incoming
 </th>
 )}
 {showCol("damaged") && (
 <th className="px-3 sm:px-4 py-2.5 sm:py-3 text-left font-bold whitespace-nowrap min-w-[100px]">
 Damaged
 </th>
 )}
 {showCol("reorder") && (
 <th className="px-3 sm:px-4 py-2.5 sm:py-3 text-left font-bold whitespace-nowrap min-w-[100px]">
 Reorder
 </th>
 )}
 {showCol("status") && (
 <th className="px-3 sm:px-4 py-2.5 sm:py-3 text-left font-bold whitespace-nowrap min-w-[130px]">
 Status
 </th>
 )}
 {showCol("myntra") && (
 <th className="px-3 sm:px-4 py-2.5 sm:py-3 text-left font-bold whitespace-nowrap min-w-[190px]">
 Myntra
 </th>
 )}
 {showCol("amazon") && (
 <th className="px-3 sm:px-4 py-2.5 sm:py-3 text-left font-bold whitespace-nowrap min-w-[160px]">
 Amazon
 </th>
 )}
 {showCol("flipkart") && (
 <th className="px-3 sm:px-4 py-2.5 sm:py-3 text-left font-bold whitespace-nowrap min-w-[160px]">
 Flipkart
 </th>
 )}
 {showCol("action") && (
 <th className="px-3 sm:px-4 py-2.5 sm:py-3 text-left font-bold whitespace-nowrap w-20">
 Action
 </th>
 )}
 </tr>
 </thead>

          <tbody className="divide-y divide-[#E7E0D2] bg-white text-xs sm:text-sm font-sans dark:divide-white/[0.06] dark:bg-[#0F1626]">
            {inventories.map((inventory) => {
              const isOutOfStock = inventory.availableStock === 0;
              const isLowStock =
                !isOutOfStock &&
                inventory.availableStock <= inventory.reorderLevel;

              const variantAsin =
                inventory.productVariant?.asin ||
                inventory.productVariant?.product?.asin;
              const variantMyntra = isMyntraMarketplaceEnabled(
                inventory.productVariant?.product?.marketplace
              )
                ? inventory.productVariant?.myntraSku ||
                  inventory.productVariant?.product?.myntraSku
                : null;
              const variantFsn =
                inventory.productVariant?.fsnCode ||
                inventory.productVariant?.product?.fsnCode;

              return (
                <tr
                  key={inventory.id}
                  className="hover:bg-slate-50/80 transition-colors dark:hover:bg-white/[0.06]"
                >
                  {/* Product */}
                  {showCol("product") && (
                  <td className="px-3 sm:px-4 py-3.5 text-left max-w-[280px]">
                    <div
                      className="font-bold text-[#0A0E1A] truncate dark:text-white"
                      title={inventory.productVariant?.product?.productName}
                    >
                      {inventory.productVariant?.product?.productName ||
                        "Unnamed Product"}
                    </div>
                    <div className="text-[11px] sm:text-xs font-semibold text-slate-500 mt-0.5 dark:text-slate-400">
                      {inventory.productVariant?.product?.masterSku || "-"}
                    </div>
                  </td>
                  )}

                  {/* Variant SKU & Marketplace Identifiers */}
                  {showCol("variantSku") && (
                  <td className="px-3 sm:px-4 py-3.5 text-left">
                    <span className="text-xs sm:text-sm font-semibold text-slate-900 font-mono dark:text-slate-200 block">
                      {inventory.productVariant?.variantSku || "-"}
                    </span>
                    {(variantAsin || variantMyntra || variantFsn) && (
                      <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                        {variantAsin && (
                          <span
                            className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/50 dark:bg-[#F5C451]/15 dark:text-[#F5C451] dark:border-[#F5C451]/30 shadow-2xs"
                            title={`ASIN: ${variantAsin}`}
                          >
                            ASIN: {variantAsin}
                          </span>
                        )}
                        {variantMyntra && (
                          <span
                            className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-pink-50 text-pink-700 border border-pink-200 dark:bg-pink-500/15 dark:text-pink-300 dark:border-pink-500/30 shadow-2xs"
                            title={`Myntra SKU: ${variantMyntra}`}
                          >
                            Myntra: {variantMyntra}
                          </span>
                        )}
                        {variantFsn && (
                          <span
                            className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30 shadow-2xs"
                            title={`FSN Code: ${variantFsn}`}
                          >
                            FSN: {variantFsn}
                          </span>
                        )}
                      </div>
                    )}
                  </td>
                  )}

                  {/* Warehouse */}
                  {showCol("warehouse") && (
                  <td className="px-3 sm:px-4 py-3.5 text-left">
                    <div className="flex flex-col items-start">
                      <span className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-200">
                        {inventory.warehouse?.warehouseName || "-"}
                      </span>
                      {inventory.warehouse?.warehouseCode && (
                        <span className="mt-1 inline-flex rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600 border border-slate-200/60 dark:bg-white/[0.05] dark:text-slate-300 dark:border-white/[0.08]">
                          {inventory.warehouse.warehouseCode}
                        </span>
                      )}
                    </div>
                  </td>
                  )}

                  {/* Available */}
                  {showCol("available") && (
                  <td className="px-3 sm:px-4 py-3.5 text-left">
                    <span
                      className={`text-xs sm:text-sm font-bold ${
                        isOutOfStock
                          ? "text-rose-600 dark:text-rose-400"
                          : isLowStock
                            ? "text-amber-600 dark:text-amber-400"
                            : "text-emerald-600 dark:text-emerald-400"
                      }`}
                    >
                      {inventory.availableStock?.toLocaleString() ?? 0}
                    </span>
                  </td>
                  )}

                  {/* Reserved */}
                  {showCol("reserved") && (
                  <td className="px-3 sm:px-4 py-3.5 text-left">
                    <span className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-300">
                      {inventory.reservedStock?.toLocaleString() ?? 0}
                    </span>
                  </td>
                  )}

                  {/* Incoming */}
                  {showCol("incoming") && (
                  <td className="px-3 sm:px-4 py-3.5 text-left">
                    <span className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-300">
                      {inventory.incomingStock?.toLocaleString() ?? 0}
                    </span>
                  </td>
                  )}

                  {/* Damaged */}
                  {showCol("damaged") && (
                  <td className="px-3 sm:px-4 py-3.5 text-left">
                    <span
                      className={`text-xs sm:text-sm font-semibold ${
                        (inventory.damagedStock || 0) > 0
                          ? "text-rose-600 font-bold dark:text-rose-400"
                          : "text-slate-800 dark:text-slate-300"
                      }`}
                    >
                      {inventory.damagedStock?.toLocaleString() ?? 0}
                    </span>
                  </td>
                  )}

                  {/* Reorder Level */}
                  {showCol("reorder") && (
                  <td className="px-3 sm:px-4 py-3.5 text-left">
                    <span className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-300">
                      {inventory.reorderLevel?.toLocaleString() ?? 0}
                    </span>
                  </td>
                  )}

                  {/* Status */}
                  {showCol("status") && (
                  <td className="px-3 sm:px-4 py-3.5 text-left whitespace-nowrap">
                    {isOutOfStock ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-400">
                        <AlertCircle className="h-3.5 w-3.5" />
                        Out of Stock
                      </span>
                    ) : isLowStock ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-400">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Low Stock
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        In Stock
                      </span>
                    )}
                  </td>
                  )}

                  {/* Myntra (Auto-synced Qty Display) */}
                  {showCol("myntra") && (
                  <td className="px-3 sm:px-4 py-3.5 text-left whitespace-nowrap">
                    {variantMyntra ? (
                      <div className="flex items-center gap-1.5">
                        <span className="inline-flex h-8 min-w-[3.25rem] items-center justify-center rounded-lg border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F5] dark:bg-[#080B11] px-2.5 text-xs font-bold text-[#0A0E1A] dark:text-white">
                          {myntraCounts[variantMyntra] !== undefined
                            ? myntraCounts[variantMyntra]
                            : inventory.availableStock}
                        </span>
                        <button
                          type="button"
                          onClick={() => fetchMyntraForSkus([variantMyntra])}
                          disabled={myntraLoadingSkus[variantMyntra]}
                          title={`Refresh Myntra stock for ${variantMyntra}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F5] dark:bg-white/[0.04] text-slate-600 dark:text-slate-300 hover:border-[#E8C16D] cursor-pointer disabled:opacity-50"
                        >
                          {myntraLoadingSkus[variantMyntra] ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <RefreshCw className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>
                  )}

                  {/* Amazon (UI Only) */}
                  {showCol("amazon") && (
                  <td className="px-3 sm:px-4 py-3.5 text-left whitespace-nowrap">
                    {variantAsin ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={0}
                          value={amazonInputs[inventory.id] ?? ""}
                          onChange={(e) =>
                            setAmazonInputs((prev) => ({
                              ...prev,
                              [inventory.id]: e.target.value,
                            }))
                          }
                          placeholder="—"
                          className="h-8 w-16 rounded-lg border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#080B11] px-2 text-xs font-bold text-[#0A0E1A] dark:text-white focus:outline-none focus:ring-1 focus:ring-[#E8C16D]"
                        />
                        <button
                          type="button"
                          className="inline-flex h-8 items-center rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F5] dark:bg-white/[0.04] px-2.5 text-[11px] font-bold text-slate-700 dark:text-slate-300 hover:border-[#E8C16D] cursor-pointer"
                        >
                          Update
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>
                  )}

                  {/* Flipkart (UI Only) */}
                  {showCol("flipkart") && (
                  <td className="px-3 sm:px-4 py-3.5 text-left whitespace-nowrap">
                    {variantFsn ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={0}
                          value={flipkartInputs[inventory.id] ?? ""}
                          onChange={(e) =>
                            setFlipkartInputs((prev) => ({
                              ...prev,
                              [inventory.id]: e.target.value,
                            }))
                          }
                          placeholder="—"
                          className="h-8 w-16 rounded-lg border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#080B11] px-2 text-xs font-bold text-[#0A0E1A] dark:text-white focus:outline-none focus:ring-1 focus:ring-[#E8C16D]"
                        />
                        <button
                          type="button"
                          className="inline-flex h-8 items-center rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F5] dark:bg-white/[0.04] px-2.5 text-[11px] font-bold text-slate-700 dark:text-slate-300 hover:border-[#E8C16D] cursor-pointer"
                        >
                          Update
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>
                  )}

                  {/* Action */}
                  {showCol("action") && (
                  <td className="px-3 sm:px-4 py-3.5 text-left">
                    <div className="flex items-center justify-start">
                      <InventoryActionMenu
                        inventory={inventory}
                        onEdit={onEdit}
                        onAdjust={onAdjust}
                        onDelete={onDelete}
                      />
                    </div>
                  </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Pagination
        page={pagination?.page ?? 1}
        totalPages={pagination?.totalPages ?? 1}
        totalRecords={pagination?.total ?? 0}
        pageSize={pagination?.limit ?? 10}
        itemName="inventories"
        variant="dark"
        className="shrink-0 border-t border-[#F1E8D0] bg-[#FEFAEE] dark:bg-none dark:border-white/[0.08] dark:bg-[#080B11] px-4 sm:px-6 py-3 sm:py-3.5 mt-auto"
        onPageChange={onPageChange}
        onPageSizeChange={onPageSizeChange}
      />
    </div>
  );
};

export default InventoryTable;
