"use client";

import React, { useState } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import Modal from "@/components/ui/Modal";
import Button from "@/components/ui/Button";
import { API_BASE_URL } from "@/lib/config";
import {
  overrideMyntraDiscount,
  registerMyntraFailureInventory,
  updateMyntraExpiry,
  updateMyntraInventory,
  upsertMyntraSkus,
  upsertMyntraWarehouseSkus,
} from "../services/inventory.service";

export type MyntraInventoryToolMode =
  | "discount"
  | "expiry"
  | "failureAck"
  | "upsertSku"
  | "upsertWarehouse"
  | null;

interface Props {
  mode: MyntraInventoryToolMode;
  onClose: () => void;
}

function getToken(): string {
  if (typeof window === "undefined") return "";
  return localStorage.getItem("accessToken") ?? "";
}

function formatMyntraDateTime(yyyyMmDd: string, timePart: string): string {
  const [y, m, d] = yyyyMmDd.split("-");
  if (!y || !m || !d) return yyyyMmDd;
  return `${d}-${m}-${y} ${timePart}`;
}

const MyntraInventoryToolsModal = ({ mode, onClose }: Props) => {
  const [skuCode, setSkuCode] = useState("");
  const [price, setPrice] = useState("999");
  const [warehouseName, setWarehouseName] = useState("WH1");
  const [skusList, setSkusList] = useState("SKU1, SKU2");
  const [warehouseStockQty, setWarehouseStockQty] = useState("");
  const [discount, setDiscount] = useState("10");
  const [startDate, setStartDate] = useState(
    () => new Date().toISOString().slice(0, 10)
  );
  const [endDate, setEndDate] = useState(
    () => new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
  );
  const [expiryDate, setExpiryDate] = useState(
    () => new Date(Date.now() + 180 * 86400000).toISOString().slice(0, 10)
  );
  const [callbackUrl, setCallbackUrl] = useState(
    () => `${API_BASE_URL}/myntra-orders/webhooks/failure-inventory`
  );
  const [isLoading, setIsLoading] = useState(false);

  const titleMap: Record<Exclude<MyntraInventoryToolMode, null>, string> = {
    discount: "Myntra Discount Override",
    expiry: "Myntra Update Expiry",
    failureAck: "Myntra Failure Inventory Callback",
    upsertSku: "Myntra Add / Update SKU",
    upsertWarehouse: "Myntra Upsert Warehouse SKUs",
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mode) return;
    try {
      setIsLoading(true);
      const token = getToken();
      if (mode === "discount") {
        if (!skuCode.trim()) {
          toast.error("SKU is required.");
          return;
        }
        await overrideMyntraDiscount(
          {
            startDate: formatMyntraDateTime(startDate, "00:00:00"),
            endDate: formatMyntraDateTime(endDate, "23:59:59"),
            discountType: "FlatPercent",
            discountEntries: [
              { sku: skuCode.trim(), discount: Number(discount) || 0 },
            ],
          },
          token
        );
        toast.success(`Myntra discount updated for ${skuCode.trim()}.`);
      } else if (mode === "expiry") {
        if (!skuCode.trim()) {
          toast.error("SKU is required.");
          return;
        }
        await updateMyntraExpiry(
          [{ sku: skuCode.trim(), expiryDate }],
          token
        );
        toast.success(`Myntra expiry updated for ${skuCode.trim()}.`);
      } else if (mode === "failureAck") {
        if (!callbackUrl.trim()) {
          toast.error("Callback URL is required.");
          return;
        }
        await registerMyntraFailureInventory(
          { url: callbackUrl.trim(), method: "POST" },
          token
        );
        toast.success("Myntra failure inventory callback registered.");
      } else if (mode === "upsertSku") {
        if (!skuCode.trim()) {
          toast.error("SKU is required.");
          return;
        }
        await upsertMyntraSkus(
          [{ sku: skuCode.trim(), price: Number(price) || 0 }],
          token
        );
        toast.success(`Upserted Myntra SKU ${skuCode.trim()}.`);
      } else if (mode === "upsertWarehouse") {
        const skus = skusList
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        if (!warehouseName.trim() || skus.length === 0) {
          toast.error("Warehouse name and at least one SKU are required.");
          return;
        }
        const trimmedWh = warehouseName.trim();
        await upsertMyntraWarehouseSkus(
          [{ warehouseName: trimmedWh, skus }],
          token
        );
        const trimmedQty = warehouseStockQty.trim();
        if (trimmedQty !== "") {
          const parsedQty = Math.max(0, Number(trimmedQty) || 0);
          await updateMyntraInventory(
            skus.map((sku) => ({
              sku,
              store_code: trimmedWh,
              quantity: parsedQty,
              processingSla: 3,
            })),
            token
          );
          toast.success(
            `Upserted Myntra warehouse ${trimmedWh} & synced stock (${parsedQty}).`
          );
        } else {
          toast.success(`Upserted Myntra warehouse ${trimmedWh}.`);
        }
      }
      onClose();
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Myntra inventory API failed."
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal
      open={Boolean(mode)}
      onClose={onClose}
      title={mode ? titleMap[mode] : ""}
    >
      {!mode ? null : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "failureAck" ? (
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                Failure Inventory Callback URL
              </label>
              <input
                type="url"
                value={callbackUrl}
                onChange={(e) => setCallbackUrl(e.target.value)}
                placeholder="https://your-domain.com/api/v1/myntra-orders/webhooks/failure-inventory"
                className="w-full h-11 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] px-4 text-sm text-[#0A0E1A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#E8C16D]/50"
              />
            </div>
          ) : mode === "upsertWarehouse" ? (
            <>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Warehouse Name / Code
                </label>
                <input
                  type="text"
                  value={warehouseName}
                  onChange={(e) => setWarehouseName(e.target.value)}
                  placeholder="WH1"
                  className="w-full h-11 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] px-4 text-sm text-[#0A0E1A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#E8C16D]/50"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  SKUs (comma separated)
                </label>
                <input
                  type="text"
                  value={skusList}
                  onChange={(e) => setSkusList(e.target.value)}
                  placeholder="SKU1, SKU2"
                  className="w-full h-11 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] px-4 text-sm text-[#0A0E1A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#E8C16D]/50"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Initial Stock Quantity (optional, syncs via Myntra Inventory API)
                </label>
                <input
                  type="number"
                  min={0}
                  value={warehouseStockQty}
                  onChange={(e) => setWarehouseStockQty(e.target.value)}
                  placeholder="e.g. 10 (leave blank to skip inventory update)"
                  className="w-full h-11 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] px-4 text-sm text-[#0A0E1A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#E8C16D]/50"
                />
              </div>
            </>
          ) : (
            <>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Myntra SKU
                </label>
                <input
                  type="text"
                  value={skuCode}
                  onChange={(e) => setSkuCode(e.target.value)}
                  placeholder="Enter Myntra SKU..."
                  className="w-full h-11 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] px-4 text-sm text-[#0A0E1A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#E8C16D]/50"
                />
              </div>

              {mode === "discount" ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                      Discount (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={discount}
                      onChange={(e) => setDiscount(e.target.value)}
                      className="w-full h-11 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] px-4 text-sm text-[#0A0E1A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#E8C16D]/50"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                      Start Date
                    </label>
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="w-full h-11 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] px-3 text-sm text-[#0A0E1A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#E8C16D]/50"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                      End Date
                    </label>
                    <input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="w-full h-11 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] px-3 text-sm text-[#0A0E1A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#E8C16D]/50"
                    />
                  </div>
                </div>
              ) : mode === "expiry" ? (
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    Expiry Date
                  </label>
                  <input
                    type="date"
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                    className="w-full h-11 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] px-3 text-sm text-[#0A0E1A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#E8C16D]/50"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    Price
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="w-full h-11 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] px-4 text-sm text-[#0A0E1A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#E8C16D]/50"
                  />
                </div>
              )}
            </>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <Button type="button" variant="outline" fullWidth={false} onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" fullWidth={false} disabled={isLoading}>
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
              ) : (
                <RefreshCw className="h-4 w-4 mr-1.5" />
              )}
              <span>Submit to Myntra</span>
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
};

export default MyntraInventoryToolsModal;
