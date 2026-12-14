"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowLeft, Filter, ScanLine, Search, Send } from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import {
  setMakingService,
  type SetMakingStockInRow,
} from "./services/setMaking.service";

const panel =
  "rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm";

function fmtQty(n: number | undefined | null): string {
  return Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function SetMakingStockInView() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [rows, setRows] = useState<SetMakingStockInRow[]>([]);
  const [inputQtyMap, setInputQtyMap] = useState<Record<string, number>>({});
  const [scanMode, setScanMode] = useState<"Accept" | "Remove">("Accept");
  const [scanValue, setScanValue] = useState("");
  const [skuFilter, setSkuFilter] = useState("");
  const [marketplaceFilter, setMarketplaceFilter] = useState("");
  const [companyFilter, setCompanyFilter] = useState("");
  const [brandFilter, setBrandFilter] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await setMakingService.getAll();
      setRows(Array.isArray(data.stockInRows) ? data.stockInRows : []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load Stock In rows.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Load set making stock-in summary on mount.
    void loadData();
  }, [loadData]);

  const marketplaceOptions = useMemo(
    () => [
      { value: "", label: "Marketplace" },
      ...Array.from(new Set(rows.map((r) => r.marketplace).filter(Boolean))).map((v) => ({
        value: v,
        label: v,
      })),
    ],
    [rows]
  );

  const companyOptions = useMemo(
    () => [
      { value: "", label: "Company" },
      ...Array.from(new Set(rows.map((r) => r.companyName).filter(Boolean))).map((v) => ({
        value: v,
        label: v,
      })),
    ],
    [rows]
  );

  const brandOptions = useMemo(
    () => [
      { value: "", label: "Brand" },
      ...Array.from(new Set(rows.map((r) => r.brand).filter(Boolean))).map((v) => ({
        value: v,
        label: v,
      })),
    ],
    [rows]
  );

  const filtered = useMemo(() => {
    const s = skuFilter.trim().toLowerCase();
    return rows.filter((r) => {
      if (s && !r.productSku.toLowerCase().includes(s) && !r.size.toLowerCase().includes(s)) return false;
      if (marketplaceFilter && r.marketplace !== marketplaceFilter) return false;
      if (companyFilter && r.companyName !== companyFilter) return false;
      if (brandFilter && r.brand !== brandFilter) return false;
      return true;
    });
  }, [rows, skuFilter, marketplaceFilter, companyFilter, brandFilter]);

  const totalSetQty = useMemo(() => filtered.reduce((s, r) => s + Number(r.setQty || 0), 0), [filtered]);
  const totalPreStockIn = useMemo(() => filtered.reduce((s, r) => s + Number(r.preStockInQty || 0), 0), [filtered]);
  const totalPending = useMemo(() => filtered.reduce((s, r) => s + Number(r.pendingQty || 0), 0), [filtered]);
  const totalEntered = useMemo(
    () => filtered.reduce((s, r) => s + Number(inputQtyMap[r.key] || 0), 0),
    [filtered, inputQtyMap]
  );

  const handleScanSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = scanValue.trim().toLowerCase();
    if (!q) return;
    const match = rows.find(
      (r) =>
        r.productSku.toLowerCase() === q ||
        `${r.productSku}-${r.size}`.toLowerCase() === q ||
        r.productSku.toLowerCase().includes(q)
    );
    if (!match) {
      toast.error(`No matching Set SKU found for "${scanValue.trim()}".`);
      return;
    }
    setInputQtyMap((prev) => {
      const cur = Number(prev[match.key] || 0);
      const maxAllowed = scanMode === "Accept" ? match.pendingQty : match.preStockInQty;
      const next = Math.min(maxAllowed, cur + 1);
      if (next === cur) {
        toast.info(`Maximum ${scanMode === "Accept" ? "pending" : "stocked-in"} qty reached for ${match.productSku} (${match.size}).`);
      } else {
        toast.success(`${scanMode === "Accept" ? "+1" : "Remove 1"} ${match.productSku} (${match.size})`);
      }
      return { ...prev, [match.key]: next };
    });
    setScanValue("");
  };

  const handleSubmit = async () => {
    const entries = rows
      .filter((r) => Number(inputQtyMap[r.key] || 0) > 0)
      .map((r) => ({
        productSku: r.productSku,
        size: r.size,
        qty: Number(inputQtyMap[r.key] || 0),
      }));

    if (!entries.length) {
      toast.error("Enter at least one Stock In quantity before submitting.");
      return;
    }

    setSubmitting(true);
    try {
      const data = await setMakingService.submitStockIn(scanMode, entries);
      setRows(Array.isArray(data.stockInRows) ? data.stockInRows : []);
      setInputQtyMap({});
      toast.success(
        scanMode === "Accept"
          ? "Stock In updated (FIFO applied)."
          : "Stock removed successfully."
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to submit Stock In.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout title="Set Making [ Stock In ]">
      <div className="space-y-4 font-sans min-w-0 w-full">
        {/* Top Header */}
        <section className={`${panel} p-3.5 sm:p-5`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div>
                <h1 className="text-lg sm:text-xl font-black tracking-tight text-[#0A0E1A] dark:text-white">
                  Set Making [ Stock In ]
                </h1>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => router.push("/dashboard/production/in-house/finishing/set-making")}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-[#E8C16D] dark:border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] px-2.5 sm:px-3.5 text-[11px] sm:text-xs font-bold text-[#0A0E1A] dark:text-[#E8C16D] hover:bg-[#FFF3D6] dark:hover:bg-[#262014] cursor-pointer shrink-0 transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to List</span>
              </button>
              <form onSubmit={handleScanSubmit}>
                <div className="flex h-9 w-56 items-center gap-2 rounded-full border border-[#E7E0D2] bg-white px-3.5 focus-within:border-[#E8C16D] dark:border-white/[0.1] dark:bg-[#080B11]">
                  <ScanLine className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <input
                    value={scanValue}
                    onChange={(e) => setScanValue(e.target.value)}
                    placeholder="Scan barcode..."
                    className="w-full bg-transparent text-xs outline-none placeholder:text-slate-400 text-[#0A0E1A] dark:text-white"
                  />
                </div>
              </form>

              <div className="inline-flex items-center rounded-full border border-[#E7E0D2] bg-[#FAF8F4] p-0.5 dark:border-white/[0.1] dark:bg-[#080B11]">
                <button
                  type="button"
                  onClick={() => setScanMode("Accept")}
                  className={`h-8 rounded-full px-3.5 text-xs font-bold transition-all cursor-pointer ${
                    scanMode === "Accept"
                      ? "bg-[#E8C16D] text-[#0A0E1A]"
                      : "text-slate-500 hover:text-[#0A0E1A] dark:text-slate-400 dark:hover:text-white"
                  }`}
                >
                  Accept
                </button>
                <button
                  type="button"
                  onClick={() => setScanMode("Remove")}
                  className={`h-8 rounded-full px-3.5 text-xs font-bold transition-all cursor-pointer ${
                    scanMode === "Remove"
                      ? "bg-rose-500 text-white"
                      : "text-slate-500 hover:text-[#0A0E1A] dark:text-slate-400 dark:hover:text-white"
                  }`}
                >
                  Remove
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Filter Bar */}
        <section className={`${panel} p-3 sm:p-3.5`}>
          <div className="flex flex-wrap items-center gap-2">
            <div className="hidden h-9 w-9 shrink-0 place-items-center rounded-full border border-[#E7E0D2] bg-[#FFF9EC] text-[#B88728] dark:border-white/[0.08] dark:bg-[#1A160E] dark:text-[#E8C16D] xl:grid">
              <Filter className="h-4 w-4" />
            </div>
            <label className="relative min-w-[140px] flex-1 sm:flex-none sm:w-44">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                value={skuFilter}
                onChange={(e) => setSkuFilter(e.target.value)}
                placeholder="Product SKU"
                className="h-9 w-full rounded-full border border-[#E7E0D2] bg-white pl-8 pr-3 text-xs outline-none focus:border-[#E8C16D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white"
              />
            </label>
            <ThemeSelectDropdown
              value={marketplaceFilter}
              onChange={setMarketplaceFilter}
              options={marketplaceOptions}
              usePortal
              className="w-36"
              buttonClassName="h-9 sm:h-9 w-full justify-between rounded-full border-[#E7E0D2] bg-white px-3 text-xs font-semibold dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white"
            />
            <ThemeSelectDropdown
              value={companyFilter}
              onChange={setCompanyFilter}
              options={companyOptions}
              usePortal
              className="w-40"
              buttonClassName="h-9 sm:h-9 w-full justify-between rounded-full border-[#E7E0D2] bg-white px-3 text-xs font-semibold dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white"
            />
            <ThemeSelectDropdown
              value={brandFilter}
              onChange={setBrandFilter}
              options={brandOptions}
              usePortal
              className="w-36"
              buttonClassName="h-9 sm:h-9 w-full justify-between rounded-full border-[#E7E0D2] bg-white px-3 text-xs font-semibold dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white"
            />
          </div>
        </section>

        {/* Table */}
        <section className={`${panel} overflow-hidden`}>
          <div className="custom-scrollbar overflow-x-auto">
            <table className="w-full min-w-[1060px] border-collapse text-left text-xs">
              <thead>
                <tr className="whitespace-nowrap border-b border-[#F5E6BE] bg-[#FEFAEE] text-[11px] font-bold text-[#6A4D1D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-[#E8C16D]">
                  <th className="w-12 px-3 py-3 text-center">No.</th>
                  <th className="px-3 py-3">Marketplace.</th>
                  <th className="px-3 py-3">Company.</th>
                  <th className="px-3 py-3">Brand.</th>
                  <th className="px-3 py-3">Product SKU.</th>
                  <th className="w-20 px-3 py-3">Size.</th>
                  <th className="w-28 px-3 py-3 text-right">Set Qty.</th>
                  <th className="w-32 px-3 py-3 text-right">Pre. Stock In Qty.</th>
                  <th className="w-28 px-3 py-3 text-right">Pending Qty.</th>
                  <th className="w-32 px-3 py-3 text-right">Stock In Qty.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                {loading ? (
                  <tr>
                    <td colSpan={10} className="py-16 text-center text-slate-400">
                      Loading set making stock-in summary…
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-16 text-center text-slate-400">
                      No Set Making records found
                    </td>
                  </tr>
                ) : (
                  filtered.map((row, idx) => {
                    const maxAllowed = scanMode === "Accept" ? row.pendingQty : row.preStockInQty;
                    return (
                      <tr key={row.key} className="hover:bg-[#FFF9EC]/45 dark:hover:bg-white/[0.02]">
                        <td className="px-3 py-2.5 text-center font-mono text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="px-3 py-2.5">{row.marketplace}</td>
                        <td className="px-3 py-2.5 font-medium">{row.companyName}</td>
                        <td className="px-3 py-2.5">{row.brand}</td>
                        <td className="px-3 py-2.5 font-bold text-[#0A0E1A] dark:text-white">
                          {row.productSku}
                        </td>
                        <td className="px-3 py-2.5 font-bold">{row.size}</td>
                        <td className="px-3 py-2.5 text-right font-mono font-semibold">
                          {Number(row.setQty).toLocaleString("en-IN")}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-emerald-700 dark:text-emerald-300">
                          {Number(row.preStockInQty).toLocaleString("en-IN")}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold text-amber-600 dark:text-amber-300">
                          {Number(row.pendingQty).toLocaleString("en-IN")}
                        </td>
                        <td className="px-3 py-2 text-right">
                          <input
                            type="number"
                            min={0}
                            max={maxAllowed}
                            value={inputQtyMap[row.key] ?? 0}
                            onChange={(e) => {
                              const val = Math.max(
                                0,
                                Math.min(maxAllowed, Number(e.target.value) || 0)
                              );
                              setInputQtyMap((prev) => ({ ...prev, [row.key]: val }));
                            }}
                            className="h-8 w-24 rounded-full border border-[#E7E0D2] bg-white px-3 text-right font-mono text-xs font-semibold outline-none focus:border-[#E8C16D] dark:border-white/[0.12] dark:bg-[#080B11] dark:text-white"
                          />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              <tfoot>
                <tr className="border-t border-[#E7E0D2] bg-[#FEFAEE]/70 text-xs font-bold dark:border-white/[0.08] dark:bg-[#080B11]">
                  <td colSpan={6} className="px-3 py-3">
                    Total. {filtered.length}
                  </td>
                  <td className="px-3 py-3 text-right font-mono">
                    <span className="mr-1 font-sans text-slate-400">Sum.</span>
                    {fmtQty(totalSetQty)}
                  </td>
                  <td className="px-3 py-3 text-right font-mono">
                    <span className="mr-1 font-sans text-slate-400">Sum.</span>
                    {fmtQty(totalPreStockIn)}
                  </td>
                  <td className="px-3 py-3 text-right font-mono">
                    <span className="mr-1 font-sans text-slate-400">Sum.</span>
                    {fmtQty(totalPending)}
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-[#B88728] dark:text-[#E8C16D]">
                    {fmtQty(totalEntered)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        {/* Bottom FIFO Notice + Submit */}
        <section className={`${panel} flex flex-wrap items-center justify-between gap-3 px-4 py-3`}>
          <div className="flex items-center gap-2 text-xs font-bold text-rose-500">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>In multi batch set making, system will Stock In FIFO base.</span>
          </div>
          <button
            type="button"
            disabled={submitting || totalEntered <= 0}
            onClick={() => void handleSubmit()}
            className="inline-flex h-10 items-center gap-2 rounded-2xl bg-[#E8C16D] px-6 text-xs sm:text-sm font-bold text-[#0A0E1A] shadow-sm hover:bg-[#d4af5a] disabled:opacity-50 cursor-pointer"
          >
            <Send className="h-4 w-4" />
            <span>{submitting ? "Submitting..." : "Submit"}</span>
          </button>
        </section>
      </div>
    </DashboardLayout>
  );
}
