"use client";

import React, { useEffect, useMemo, useState } from "react";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import DateRangePicker from "@/components/ui/DateRangePicker";
import { API_BASE_URL } from "@/lib/config";
import {
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Layers,
  Loader2,
  Package,
  RotateCcw,
  Ruler,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import {
  productionReportService,
  type ProductionReportItem,
  type ProductionReportOptions,
  type ProductionReportSummary,
} from "./services/productionReport.service";

type SortKey =
  | "lotsCount"
  | "targetQty"
  | "cuttingQty"
  | "shortQty"
  | "shortPct"
  | "stockInQty"
  | "pendingQty";

function resolveImageUrl(url?: string) {
  if (!url) return "";
  if (url.startsWith("http://") || url.startsWith("https://") || url.startsWith("data:")) {
    return url;
  }
  const origin = API_BASE_URL.replace(/\/api\/v1\/?$/, "");
  return url.startsWith("/") ? `${origin}${url}` : `${origin}/${url}`;
}

function SkuThumb({ src, alt }: { src?: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  const resolved = resolveImageUrl(src);
  if (!resolved || failed) {
    return (
      <div className="w-11 h-11 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] flex items-center justify-center text-slate-400 shrink-0">
        <Package className="w-4 h-4" />
      </div>
    );
  }
  return (
    <img
      src={resolved}
      alt={alt}
      onError={() => setFailed(true)}
      className="w-11 h-11 rounded-full object-cover border border-[#E7E0D2] dark:border-white/[0.1] shrink-0 bg-white"
    />
  );
}

function toIsoDate(d?: Date) {
  if (!d) return "";
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export default function ProductionReportView() {
  const [options, setOptions] = useState<ProductionReportOptions>({
    categories: [],
    masterSkus: [],
    productSkus: [],
    skuMeta: [],
  });
  const [items, setItems] = useState<ProductionReportItem[]>([]);
  const [summary, setSummary] = useState<ProductionReportSummary | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [hasSearched, setHasSearched] = useState<boolean>(false);

  // Filters
  const [fromDateObj, setFromDateObj] = useState<Date | undefined>(undefined);
  const [toDateObj, setToDateObj] = useState<Date | undefined>(undefined);
  const [category, setCategory] = useState<string>("");
  const [masterSku, setMasterSku] = useState<string>("");
  const [productSku, setProductSku] = useState<string>("");
  const [includeAllCompany, setIncludeAllCompany] = useState<boolean>(true);

  // Table state
  const [sortKey, setSortKey] = useState<SortKey | null>(null);
  const [sortAsc, setSortAsc] = useState<boolean>(false);
  const [expandedSkus, setExpandedSkus] = useState<Record<string, boolean>>({});
  const [expandModeBySku, setExpandModeBySku] = useState<Record<string, "lot" | "size">>({});
  const [copiedText, setCopiedText] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    productionReportService
      .getOptions(includeAllCompany)
      .then((res) => {
        if (active) setOptions(res);
      })
      .catch((err) => {
        if (active) {
          toast.error(err instanceof Error ? err.message : "Failed to load options.");
        }
      });
    return () => {
      active = false;
    };
  }, [includeAllCompany]);

  const filteredMasterSkus = useMemo(() => {
    if (!category) return options.masterSkus;
    return Array.from(
      new Set(
        options.skuMeta
          .filter((m) => m.category === category && m.masterSku)
          .map((m) => m.masterSku)
      )
    ).sort();
  }, [options, category]);

  const filteredProductSkus = useMemo(() => {
    return options.skuMeta
      .filter((m) => {
        if (category && m.category !== category) return false;
        if (masterSku && m.masterSku !== masterSku) return false;
        return true;
      })
      .map((m) => m.sku)
      .sort();
  }, [options, category, masterSku]);

  const sortedItems = useMemo(() => {
    if (!sortKey) return items;
    return [...items].sort((a, b) => {
      const diff = a[sortKey] - b[sortKey];
      return sortAsc ? diff : -diff;
    });
  }, [items, sortKey, sortAsc]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc((v) => !v);
    } else {
      setSortKey(key);
      setSortAsc(false);
    }
  };

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!fromDateObj && !toDateObj) {
      toast.error("Please select a date range.");
      return;
    }
    setHasSearched(true);
    setItems([]);
    setSummary(null);
    setExpandedSkus({});
    setLoading(true);
    try {
      const res = await productionReportService.getReport({
        fromDate: toIsoDate(fromDateObj),
        toDate: toIsoDate(toDateObj),
        category,
        masterSku,
        productSku,
        includeAllCompany,
      });
      setItems(res.items || []);
      setSummary(res.summary || null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load production report.");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setHasSearched(false);
    setLoading(false);
    setItems([]);
    setSummary(null);
    setExpandedSkus({});
    setFromDateObj(undefined);
    setToDateObj(undefined);
    setCategory("");
    setMasterSku("");
    setProductSku("");
  };

  const handleCopy = async (val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedText(val);
      toast.success(`Copied ${val}`);
      setTimeout(() => setCopiedText((p) => (p === val ? null : p)), 1200);
    } catch {
      toast.error("Unable to copy");
    }
  };

  return (
    <DashboardLayout title="Production Report">
      <div className="h-[calc(100vh-140px)] flex flex-col gap-3 overflow-hidden w-full">
        {/* Top Header + Filter Card */}
        <section className="shrink-0 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] px-4 py-3 shadow-sm space-y-2.5">
          <div>
            <h1 className="text-lg sm:text-xl font-black text-[#0A0E1A] dark:text-white tracking-tight">
              Production Report
            </h1>
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mt-0.5">
              Production Report
            </p>
          </div>

          <form
            onSubmit={handleSearch}
            className="flex flex-wrap items-end gap-3 pt-2 border-t border-[#E7E0D2]/70 dark:border-white/[0.06] w-full"
          >
            <div className="flex-1 min-w-[230px]">
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                Date Range <span className="text-rose-500">*</span>
              </label>
              <DateRangePicker
                from={fromDateObj}
                to={toDateObj}
                onChange={(r) => {
                  setFromDateObj(r.from);
                  setToDateObj(r.to);
                }}
                onClear={() => {
                  setFromDateObj(undefined);
                  setToDateObj(undefined);
                }}
                placeholder="Select date range"
                className="w-full"
                triggerClassName="h-11 w-full sm:w-full rounded-xl border-[#E7E0D2] bg-[#FAF8F3] text-xs font-bold text-[#0A0E1A] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
              />
            </div>

            <div className="flex-1 min-w-[180px]">
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                Category
              </label>
              <ThemeSelectDropdown
                value={category}
                onChange={(v) => {
                  setCategory(v);
                  setMasterSku("");
                  setProductSku("");
                }}
                options={[
                  { value: "", label: "Select category" },
                  ...options.categories.map((c) => ({ value: c, label: c })),
                ]}
                placeholder="Select category"
                searchable
                usePortal
                className="w-full"
                buttonClassName="h-11 w-full justify-between rounded-xl border-[#E7E0D2] bg-[#FAF8F3] px-3 text-xs font-bold text-[#0A0E1A] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
              />
            </div>

            <div className="flex-1 min-w-[210px]">
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                Master SKU
              </label>
              <ThemeSelectDropdown
                value={masterSku}
                onChange={(v) => {
                  setMasterSku(v);
                  setProductSku("");
                }}
                options={[
                  { value: "", label: "Select master SKU" },
                  ...filteredMasterSkus.map((m) => ({ value: m, label: m })),
                ]}
                placeholder="Select master SKU"
                searchable
                usePortal
                className="w-full"
                buttonClassName="h-11 w-full justify-between rounded-xl border-[#E7E0D2] bg-[#FAF8F3] px-3 text-xs font-bold text-[#0A0E1A] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
              />
            </div>

            <div className="flex-1 min-w-[230px]">
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                Product SKU
              </label>
              <ThemeSelectDropdown
                value={productSku}
                onChange={setProductSku}
                options={[
                  { value: "", label: "Select product SKU" },
                  ...filteredProductSkus.map((s) => ({ value: s, label: s })),
                ]}
                placeholder="Select product SKU"
                searchable
                usePortal
                className="w-full"
                buttonClassName="h-11 w-full justify-between rounded-xl border-[#E7E0D2] bg-[#FAF8F3] px-3 text-xs font-bold text-[#0A0E1A] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
              />
            </div>

            <label className="shrink-0 h-11 px-3.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] inline-flex items-center gap-2 text-xs font-bold text-[#0A0E1A] dark:text-white cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeAllCompany}
                onChange={(e) => setIncludeAllCompany(e.target.checked)}
                className="accent-[#E8C16D] cursor-pointer"
              />
              <span>Include All Company</span>
            </label>

            <button
              type="submit"
              className="shrink-0 h-11 px-5 rounded-xl bg-[#E8C16D] text-[#0A0E1A] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:brightness-95 transition-all shadow-xs"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Search</span>
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="shrink-0 h-11 px-4 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white inline-flex items-center gap-1.5 cursor-pointer hover:border-[#E8C16D]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          </form>
        </section>

        {/* Main Content Card */}
        <section className="flex-1 min-h-0 flex flex-col rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden">
          {!hasSearched ? (
            <div className="flex-1 flex flex-col items-center justify-center text-slate-700 dark:text-slate-400 gap-2 p-8 text-center">
              <Search className="w-7 h-7 opacity-70 mb-1" />
              <p className="text-sm font-bold text-[#0A0E1A] dark:text-slate-200">
                Select date range and click Search to load data.
              </p>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Apply filters and search to view the production report
              </p>
            </div>
          ) : (
            <div className="flex-1 min-h-0 overflow-auto dark:[color-scheme:dark]">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 z-20">
                  <tr className="border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] text-xs sm:text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap">
                    <th className="py-3 px-4 w-16">#</th>
                    <th className="py-3 px-4 min-w-[270px]">SKUs & Category.</th>
                    {(
                      [
                        { key: "lotsCount", label: "Lots." },
                        { key: "targetQty", label: "Target Qty." },
                        { key: "cuttingQty", label: "Cutting Qty." },
                        { key: "shortQty", label: "Short Qty." },
                        { key: "shortPct", label: "Short %." },
                        { key: "stockInQty", label: "Stock In Qty." },
                        { key: "pendingQty", label: "Pending Qty." },
                      ] as { key: SortKey; label: string }[]
                    ).map((col) => (
                      <th key={col.key} className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleSort(col.key)}
                          className="inline-flex items-center gap-1 cursor-pointer hover:opacity-80"
                        >
                          <span>{col.label}</span>
                        </button>
                      </th>
                    ))}
                    <th className="py-3 px-4 text-right">CAD Programs.</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#E7E0D2]/70 dark:divide-white/[0.06] text-xs">
                  {loading ? (
                    <tr>
                      <td
                        colSpan={10}
                        className="py-20 text-center text-slate-600 dark:text-slate-400"
                      >
                        <div className="inline-flex items-center gap-2 font-bold">
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Loading production report...</span>
                        </div>
                      </td>
                    </tr>
                  ) : sortedItems.length === 0 ? (
                    <tr>
                      <td
                        colSpan={10}
                        className="py-20 text-center font-bold text-slate-600 dark:text-slate-400"
                      >
                        No production records found for the selected filters.
                      </td>
                    </tr>
                  ) : (
                    sortedItems.map((item, idx) => {
                      const isExpanded = !!expandedSkus[item.sku];
                      const mode = expandModeBySku[item.sku] || "lot";
                      return (
                        <React.Fragment key={item.sku}>
                          <tr className="hover:bg-[#FAF8F3]/70 dark:hover:bg-white/[0.02] transition-colors">
                            <td className="py-3.5 px-4 font-bold text-slate-500 dark:text-slate-400">
                              <div className="flex items-center gap-2">
                                <span>{idx + 1}</span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedSkus((prev) => ({
                                      ...prev,
                                      [item.sku]: !prev[item.sku],
                                    }))
                                  }
                                  className="p-1 rounded-md hover:bg-slate-200/60 dark:hover:bg-white/[0.08] text-slate-500 dark:text-slate-300 cursor-pointer"
                                  title={isExpanded ? "Collapse" : "Expand"}
                                >
                                  {isExpanded ? (
                                    <ChevronDown className="w-4 h-4" />
                                  ) : (
                                    <ChevronRight className="w-4 h-4" />
                                  )}
                                </button>
                              </div>
                            </td>

                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-3">
                                <SkuThumb src={item.imageUrl} alt={item.sku} />
                                <div className="space-y-0.5 min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                                      SKU.
                                    </span>
                                    <span className="font-bold text-[#0A0E1A] dark:text-white truncate">
                                      {item.sku}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => handleCopy(item.sku)}
                                      className="text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white cursor-pointer"
                                    >
                                      {copiedText === item.sku ? (
                                        <Check className="w-3 h-3 text-emerald-500" />
                                      ) : (
                                        <Copy className="w-3 h-3" />
                                      )}
                                    </button>
                                  </div>

                                  <div className="flex items-center gap-1.5">
                                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                                      Master SKU.
                                    </span>
                                    <span className="font-bold text-[#0A0E1A] dark:text-slate-200 truncate">
                                      {item.masterSku}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => handleCopy(item.masterSku)}
                                      className="text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white cursor-pointer"
                                    >
                                      {copiedText === item.masterSku ? (
                                        <Check className="w-3 h-3 text-emerald-500" />
                                      ) : (
                                        <Copy className="w-3 h-3" />
                                      )}
                                    </button>
                                  </div>

                                  <div className="flex items-center gap-1.5 pt-0.5">
                                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                                      Category.
                                    </span>
                                    <span className="px-2 py-0.5 rounded-md border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F3] dark:bg-white/[0.04] text-[10px] font-bold text-[#0A0E1A] dark:text-slate-200">
                                      {item.category}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            </td>

                            <td className="py-3.5 px-4 text-right font-bold text-[#0A0E1A] dark:text-white">
                              {item.lotsCount.toLocaleString()}
                            </td>
                            <td className="py-3.5 px-4 text-right font-bold text-[#0A0E1A] dark:text-white">
                              {item.targetQty.toLocaleString()}
                            </td>
                            <td className="py-3.5 px-4 text-right font-bold text-[#0A0E1A] dark:text-white">
                              {item.cuttingQty.toLocaleString()}
                            </td>
                            <td className="py-3.5 px-4 text-right font-bold text-[#0A0E1A] dark:text-white">
                              {item.shortQty.toLocaleString()}
                            </td>
                            <td className="py-3.5 px-4 text-right font-semibold text-slate-600 dark:text-slate-300">
                              {item.shortPct}%
                            </td>
                            <td className="py-3.5 px-4 text-right font-bold text-emerald-600 dark:text-emerald-400">
                              {item.stockInQty.toLocaleString()}
                            </td>
                            <td className="py-3.5 px-4 text-right font-bold text-amber-600 dark:text-amber-400">
                              {item.pendingQty.toLocaleString()}
                            </td>
                            <td className="py-3.5 px-4 text-right font-bold text-[#0A0E1A] dark:text-white">
                              {item.cadPrograms.toLocaleString()}
                            </td>
                          </tr>

                          {/* Expanded Sub-Table (Lot / Size) */}
                          {isExpanded && (
                            <tr className="bg-[#FAF8F3]/60 dark:bg-[#080B11]/60">
                              <td colSpan={10} className="px-6 py-4">
                                <div className="flex items-center justify-end gap-2 mb-3">
                                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                                    Show:
                                  </span>
                                  <div className="inline-flex rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] p-0.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setExpandModeBySku((prev) => ({
                                          ...prev,
                                          [item.sku]: "lot",
                                        }))
                                      }
                                      className={`h-7 px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                                        mode === "lot"
                                          ? "bg-[#E8C16D] text-[#0A0E1A]"
                                          : "text-slate-600 dark:text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white"
                                      }`}
                                    >
                                      <Layers className="w-3.5 h-3.5" />
                                      <span>Lot</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setExpandModeBySku((prev) => ({
                                          ...prev,
                                          [item.sku]: "size",
                                        }))
                                      }
                                      className={`h-7 px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                                        mode === "size"
                                          ? "bg-[#E8C16D] text-[#0A0E1A]"
                                          : "text-slate-600 dark:text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white"
                                      }`}
                                    >
                                      <Ruler className="w-3.5 h-3.5" />
                                      <span>Size</span>
                                    </button>
                                  </div>
                                </div>

                                <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] overflow-hidden">
                                  {mode === "lot" ? (
                                    <table className="w-full text-left border-collapse text-xs">
                                      <thead>
                                        <tr className="border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] text-xs font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                                          <th className="py-2.5 px-4">Lot No.</th>
                                          <th className="py-2.5 px-4 text-right">Target Qty.</th>
                                          <th className="py-2.5 px-4 text-right">Cutting Qty.</th>
                                          <th className="py-2.5 px-4 text-right">Short Qty.</th>
                                          <th className="py-2.5 px-4 text-right">Short %.</th>
                                          <th className="py-2.5 px-4 text-right">Stock In Qty.</th>
                                          <th className="py-2.5 px-4 text-right">Pending Qty.</th>
                                          <th className="py-2.5 px-4">Status.</th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-[#E7E0D2]/60 dark:divide-white/[0.05]">
                                        {item.lots.map((l, lIdx) => (
                                          <tr key={`${item.sku}-${l.lotNo}-${lIdx}`}>
                                            <td className="py-2.5 px-4">
                                              <span className="px-2.5 py-0.5 rounded-full border border-[#E7E0D2] dark:border-white/[0.15] font-bold text-[#0A0E1A] dark:text-white">
                                                {l.lotNo}
                                              </span>
                                            </td>
                                            <td className="py-2.5 px-4 text-right font-semibold text-[#0A0E1A] dark:text-slate-200">
                                              {l.targetQty.toLocaleString()}
                                            </td>
                                            <td className="py-2.5 px-4 text-right font-semibold text-[#0A0E1A] dark:text-slate-200">
                                              {l.cuttingQty.toLocaleString()}
                                            </td>
                                            <td className="py-2.5 px-4 text-right font-semibold text-[#0A0E1A] dark:text-slate-200">
                                              {l.shortQty.toLocaleString()}
                                            </td>
                                            <td className="py-2.5 px-4 text-right text-slate-600 dark:text-slate-300">
                                              {l.shortPct}%
                                            </td>
                                            <td className="py-2.5 px-4 text-right font-bold text-emerald-600 dark:text-emerald-400">
                                              {l.stockInQty.toLocaleString()}
                                            </td>
                                            <td className="py-2.5 px-4 text-right font-bold text-amber-600 dark:text-amber-400">
                                              {l.pendingQty.toLocaleString()}
                                            </td>
                                            <td className="py-2.5 px-4">
                                              <span
                                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                                  l.status === "Completed"
                                                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30"
                                                    : l.status === "In Progress"
                                                      ? "bg-[#E8C16D]/25 text-[#6A4D1D] dark:bg-[#E8C16D]/15 dark:text-[#E8C16D] border border-[#E8C16D]/40"
                                                      : "bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30"
                                                }`}
                                              >
                                                {l.status}
                                              </span>
                                            </td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  ) : (
                                    <table className="w-full text-left border-collapse text-xs">
                                      <thead>
                                        <tr className="border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] text-xs font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                                          <th className="py-2.5 px-4">Size.</th>
                                          <th className="py-2.5 px-4 text-right">Target Qty.</th>
                                          <th className="py-2.5 px-4 text-right">Cutting Qty.</th>
                                          <th className="py-2.5 px-4 text-right">Short Qty.</th>
                                          <th className="py-2.5 px-4 text-right">Short %.</th>
                                          <th className="py-2.5 px-4 text-right">Stock In Qty.</th>
                                          <th className="py-2.5 px-4 text-right">Pending Qty.</th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-[#E7E0D2]/60 dark:divide-white/[0.05]">
                                        {item.sizes.length === 0 ? (
                                          <tr>
                                            <td
                                              colSpan={7}
                                              className="py-6 text-center text-slate-500 dark:text-slate-400"
                                            >
                                              No size breakdown available.
                                            </td>
                                          </tr>
                                        ) : (
                                          item.sizes.map((sz, szIdx) => (
                                            <tr key={`${item.sku}-${sz.size}-${szIdx}`}>
                                              <td className="py-2.5 px-4">
                                                <span className="px-2.5 py-0.5 rounded-full border border-[#E7E0D2] dark:border-white/[0.15] font-bold text-[#0A0E1A] dark:text-white">
                                                  {sz.size}
                                                </span>
                                              </td>
                                              <td className="py-2.5 px-4 text-right font-semibold text-[#0A0E1A] dark:text-slate-200">
                                                {sz.targetQty.toLocaleString()}
                                              </td>
                                              <td className="py-2.5 px-4 text-right font-semibold text-[#0A0E1A] dark:text-slate-200">
                                                {sz.cuttingQty.toLocaleString()}
                                              </td>
                                              <td className="py-2.5 px-4 text-right font-semibold text-[#0A0E1A] dark:text-slate-200">
                                                {sz.shortQty.toLocaleString()}
                                              </td>
                                              <td className="py-2.5 px-4 text-right text-slate-600 dark:text-slate-300">
                                                {sz.shortPct}%
                                              </td>
                                              <td className="py-2.5 px-4 text-right font-bold text-emerald-600 dark:text-emerald-400">
                                                {sz.stockInQty.toLocaleString()}
                                              </td>
                                              <td className="py-2.5 px-4 text-right font-bold text-amber-600 dark:text-amber-400">
                                                {sz.pendingQty.toLocaleString()}
                                              </td>
                                            </tr>
                                          ))
                                        )}
                                      </tbody>
                                    </table>
                                  )}
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })
                  )}
                </tbody>

                {summary && sortedItems.length > 0 && (
                  <tfoot className="sticky bottom-0 z-20">
                    <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-t-2 border-[#E7E0D2] dark:border-white/[0.12] text-xs font-black">
                      <td className="py-3 px-4" />
                      <td className="py-3 px-4 text-[#0A0E1A] dark:text-white">
                        {summary.totalItems} {summary.totalItems === 1 ? "item" : "items"}
                      </td>
                      <td className="py-3 px-4 text-right text-[#0A0E1A] dark:text-white">
                        {summary.lotsCount.toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-right text-[#0A0E1A] dark:text-white">
                        {summary.targetQty.toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-right text-[#0A0E1A] dark:text-white">
                        {summary.cuttingQty.toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-right text-[#0A0E1A] dark:text-white">
                        {summary.shortQty.toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-right text-slate-600 dark:text-slate-300">
                        {summary.shortPct}%
                      </td>
                      <td className="py-3 px-4 text-right text-emerald-600 dark:text-emerald-400">
                        {summary.stockInQty.toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-right text-amber-600 dark:text-amber-400">
                        {summary.pendingQty.toLocaleString()}
                      </td>
                      <td className="py-3 px-4" />
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          )}
        </section>
      </div>
    </DashboardLayout>
  );
}
