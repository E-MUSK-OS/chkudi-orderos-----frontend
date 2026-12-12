"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Download,
  Search,
  TrendingUp,
  X,
} from "lucide-react";
import { format, differenceInCalendarDays } from "date-fns";
import * as XLSX from "xlsx";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import ForecastDateRangePicker from "./ForecastDateRangePicker";
import ThemeSelectDropdown, { ThemeSelectOption } from "@/components/ui/ThemeSelectDropdown";
import Pagination from "@/components/ui/Pagination";
import { productCategoryOptions } from "@/components/Dashboard/Products/ManageProducts/constants/product.constants";
import {
  ForecastingProductRow,
  reportService,
} from "../services/report.service";

const HORIZONS = [15, 30, 45, 60, 90, 120] as const;

export default function SalesStockForecastingView() {
  const [startDate, setStartDate] = useState<Date | undefined>(undefined);
  const [endDate, setEndDate] = useState<Date | undefined>(undefined);
  const [category, setCategory] = useState("All");
  const [masterSku, setMasterSku] = useState("All");
  const [productSku, setProductSku] = useState("All");
  const [includeAllCompany, setIncludeAllCompany] = useState(false);

  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<ForecastingProductRow[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [masterSkus, setMasterSkus] = useState<string[]>([]);
  const [productSkus, setProductSkus] = useState<string[]>([]);
  const [expandedRows, setExpandedRows] = useState<Record<string, boolean>>({});

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const selectedDaysCount = useMemo(() => {
    if (startDate && endDate) {
      return Math.max(1, differenceInCalendarDays(endDate, startDate) + 1);
    }
    if (startDate) return 1;
    return 0;
  }, [startDate, endDate]);

  const fetchReport = useCallback(
    async (overrides?: {
      start?: Date;
      end?: Date;
      cat?: string;
      master?: string;
      prod?: string;
      allComp?: boolean;
      requireDate?: boolean;
    }) => {
      const s = overrides && "start" in overrides ? overrides.start : startDate;
      const e = overrides && "end" in overrides ? overrides.end : endDate;
      const cat = overrides?.cat ?? category;
      const master = overrides?.master ?? masterSku;
      const prod = overrides?.prod ?? productSku;
      const allComp = overrides?.allComp ?? includeAllCompany;

      if (overrides?.requireDate && (!s || !e)) {
        toast.error("Please select a valid Date Range");
        return;
      }

      try {
        setLoading(true);
        const data = await reportService.getSalesStockForecastingReport({
          startDate: s ? format(s, "yyyy-MM-dd") : undefined,
          endDate: e ? format(e, "yyyy-MM-dd") : undefined,
          category: cat,
          masterSku: master,
          productSku: prod,
          includeAllCompany: allComp,
        });
        setRows(data.rows || []);
        setCategories(data.filterOptions?.categories || []);
        setMasterSkus(data.filterOptions?.masterSkus || []);
        setProductSkus(data.filterOptions?.productSkus || []);
        setPage(1);
      } catch (err: any) {
        toast.error(err?.message || "Failed to load Sales & Stock Forecasting Report");
      } finally {
        setLoading(false);
      }
    },
    [startDate, endDate, category, masterSku, productSku, includeAllCompany]
  );

  useEffect(() => {
    fetchReport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleReset = () => {
    setStartDate(undefined);
    setEndDate(undefined);
    setCategory("All");
    setMasterSku("All");
    setProductSku("All");
    setIncludeAllCompany(false);
    setExpandedRows({});
    fetchReport({
      start: undefined,
      end: undefined,
      cat: "All",
      master: "All",
      prod: "All",
      allComp: false,
    });
  };

  const toggleExpand = (id: string) => {
    setExpandedRows((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const categoryOptions: ThemeSelectOption[] = useMemo(() => {
    const unique = new Map<string, ThemeSelectOption>();
    [...productCategoryOptions.map((option) => option.value), ...categories].forEach((value) => {
      const normalized = value.trim().toLowerCase();
      if (normalized && !unique.has(normalized)) {
        unique.set(normalized, { value, label: value });
      }
    });
    return [{ value: "All", label: "All Categories" }, ...unique.values()];
  }, [categories]);

  const masterSkuOptions: ThemeSelectOption[] = useMemo(
    () => [{ value: "All", label: "All Master SKUs" }, ...masterSkus.map((m) => ({ value: m, label: m }))],
    [masterSkus]
  );

  const productSkuOptions: ThemeSelectOption[] = useMemo(
    () => [{ value: "All", label: "All Product SKUs" }, ...productSkus.map((p) => ({ value: p, label: p }))],
    [productSkus]
  );

  const totalRecords = rows.length;
  const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));
  const paginatedRows = useMemo(() => {
    const startIdx = (page - 1) * pageSize;
    return rows.slice(startIdx, startIdx + pageSize);
  }, [rows, page, pageSize]);

  const handleExportExcel = () => {
    if (rows.length === 0) {
      toast.error("No forecasting data to export");
      return;
    }
    const exportRows: Record<string, string | number>[] = [];
    for (const r of rows) {
      exportRows.push({
        Type: "Product",
        "Product SKU": r.productSku,
        "Master SKU": r.masterSku,
        Size: "All",
        Category: r.category,
        "Total Sale": r.totalSale,
        "Avg Sale/Day": r.avgSalePerDay,
        Stock: r.stock,
        "In Prod.": r.inProd,
        "Stock Days": `${r.stockDays} days`,
        "Required 15D": r.requiredIn[15],
        "Required 30D": r.requiredIn[30],
        "Required 45D": r.requiredIn[45],
        "Required 60D": r.requiredIn[60],
        "Required 90D": r.requiredIn[90],
        "Required 120D": r.requiredIn[120],
        "Prod. Day": `${r.prodDay} days`,
      });
      for (const s of r.sizes) {
        exportRows.push({
          Type: "Size",
          "Product SKU": r.productSku,
          "Master SKU": r.masterSku,
          Size: s.size,
          Category: r.category,
          "Total Sale": s.sale,
          "Avg Sale/Day": s.avgPerDay,
          Stock: s.stock,
          "In Prod.": s.inProd,
          "Stock Days": `${s.stockDays} days`,
          "Required 15D": s.requiredIn[15],
          "Required 30D": s.requiredIn[30],
          "Required 45D": s.requiredIn[45],
          "Required 60D": s.requiredIn[60],
          "Required 90D": s.requiredIn[90],
          "Required 120D": s.requiredIn[120],
          "Prod. Day": "",
        });
      }
    }
    const ws = XLSX.utils.json_to_sheet(exportRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Stock Forecasting");
    XLSX.writeFile(wb, `Sales_Stock_Forecasting_${format(new Date(), "yyyy-MM-dd")}.xlsx`);
    toast.success("Forecasting report exported");
  };

  return (
    <DashboardLayout title="Sales & Stock Forecasting Report">
      <div className="flex flex-col gap-3 sm:gap-4 font-sans w-full lg:h-[calc(100dvh-135px)] lg:min-h-[540px] lg:overflow-hidden">
        {/* Page Header Card */}
        <div className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-3 sm:gap-4">
          <div className="flex items-center gap-3.5 sm:gap-4 min-w-0 flex-1">
            <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
              <TrendingUp className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
            </div>
            <div className="min-w-0 flex-1 space-y-1.5">
              <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black tracking-tight text-[#0A0E1A] dark:text-white truncate">
                Sales &amp; Stock Forecasting Report
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                Sales Forecasting Report
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center justify-center gap-2 px-4 h-10 sm:h-11 rounded-2xl border border-[#E8C16D]/60 dark:border-white/[0.15] bg-[#FEFAEE] dark:bg-[#080B11] text-[#6A4D1D] dark:text-[#E8C16D] hover:bg-[#FDF2D1] dark:hover:bg-[#E8C16D] dark:hover:text-[#0A0E1A] text-xs font-bold transition-colors cursor-pointer w-full md:w-auto shrink-0 whitespace-nowrap"
          >
            <Download size={15} />
            Export Excel
          </button>
        </div>

        {/* Filter Bar Card */}
        <div className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 sm:p-5 shadow-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:flex xl:flex-nowrap gap-3 items-end">
            {/* Date Range + Days Pill */}
            <div className="sm:col-span-2 lg:col-span-1 xl:w-[270px] xl:shrink-0 space-y-1.5 min-w-0">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Date Range <span className="text-red-500">*</span>
              </label>
              <div className="flex items-center gap-1.5">
                <ForecastDateRangePicker
                  from={startDate}
                  to={endDate}
                  onChange={(range) => {
                    setStartDate(range.from);
                    setEndDate(range.to);
                  }}
                  className="flex-1 min-w-0"
                  triggerClassName="h-10 sm:h-11 rounded-2xl text-xs px-2.5"
                />
                {selectedDaysCount > 0 && (
                  <span className="shrink-0 inline-flex items-center px-2 h-10 sm:h-11 rounded-2xl bg-[#FEFAEE] dark:bg-white/[0.06] border border-[#E7E0D2] dark:border-white/[0.08] text-[11px] font-bold text-[#6A4D1D] dark:text-slate-200">
                    {selectedDaysCount} day
                  </span>
                )}
              </div>
            </div>

            {/* Category */}
            <div className="xl:flex-1 min-w-0 space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Category
              </label>
              <ThemeSelectDropdown
                value={category}
                onChange={setCategory}
                options={categoryOptions}
                searchable
                usePortal
                placeholder="All Categories"
                className="w-full"
                buttonClassName="w-full h-10 sm:h-11 rounded-2xl text-xs"
              />
            </div>

            {/* Master Product SKU */}
            <div className="xl:flex-1 min-w-0 space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Master Product SKU
              </label>
              <ThemeSelectDropdown
                value={masterSku}
                onChange={setMasterSku}
                options={masterSkuOptions}
                searchable
                usePortal
                placeholder="All Master SKUs"
                className="w-full"
                buttonClassName="w-full h-10 sm:h-11 rounded-2xl text-xs"
              />
            </div>

            {/* Product SKU */}
            <div className="xl:flex-1 min-w-0 space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Product SKU
              </label>
              <ThemeSelectDropdown
                value={productSku}
                onChange={setProductSku}
                options={productSkuOptions}
                searchable
                usePortal
                placeholder="All Product SKUs"
                className="w-full"
                buttonClassName="w-full h-10 sm:h-11 rounded-2xl text-xs"
              />
            </div>

            {/* Include All Company + Search / Reset */}
            <div className="sm:col-span-2 lg:col-span-4 lg:justify-end xl:col-span-1 xl:shrink-0 flex flex-wrap items-center gap-2 pt-1 xl:pt-0">
              <label className="inline-flex items-center gap-2 h-10 sm:h-11 px-3 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#F7F5F0]/60 dark:bg-[#080B11] text-xs font-semibold text-[#0A0E1A] dark:text-slate-200 cursor-pointer select-none flex-1 sm:flex-initial justify-center sm:justify-start">
                <input
                  type="checkbox"
                  checked={includeAllCompany}
                  onChange={(e) => setIncludeAllCompany(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#0A0E1A] dark:accent-[#F5C451] cursor-pointer"
                />
                <span className="whitespace-nowrap">Include All Company</span>
              </label>

              <button
                type="button"
                onClick={() => fetchReport({ requireDate: true })}
                disabled={loading}
                className="inline-flex items-center justify-center gap-1.5 h-10 sm:h-11 px-4 rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] text-[#0A0E1A] text-xs font-bold shadow-sm transition-colors cursor-pointer disabled:opacity-60 flex-1 sm:flex-initial"
              >
                <Search size={14} />
                {loading ? "Searching..." : "Search"}
              </button>

              <button
                type="button"
                onClick={handleReset}
                disabled={loading}
                className="inline-flex items-center justify-center gap-1.5 h-10 sm:h-11 px-3.5 rounded-2xl border border-[#E2E5EA] dark:border-white/[0.1] bg-white dark:bg-white/[0.04] text-[#0A0E1A] dark:text-slate-200 hover:bg-[#F8F8F8] dark:hover:bg-white/[0.08] text-xs font-semibold transition-colors cursor-pointer flex-1 sm:flex-initial"
              >
                <X size={14} />
                Reset
              </button>
            </div>
          </div>
        </div>

        {/* Forecasting Table Card */}
        <div className="flex-1 min-h-0 flex flex-col rounded-2xl sm:rounded-3xl bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.08] shadow-sm overflow-hidden">
          <div className="flex-1 min-h-0 max-h-[65dvh] lg:max-h-none w-full overflow-auto custom-scrollbar">
            <table className="w-full min-w-[1180px] border-collapse text-left font-sans">
              <thead className="sticky top-0 z-10 bg-[#FEFAEE] dark:bg-[#080B11] text-xs sm:text-sm font-bold tracking-wider text-[#6A4D1D] dark:text-[#E8C16D] border-b border-[#F5E6BE] dark:border-white/[0.08]">
 <tr>
 <th rowSpan={2} className="py-2.5 sm:py-3 px-4 border-r border-[#F0EAE0] dark:border-white/[0.06] text-left">
 Product SKU
 </th>
 <th rowSpan={2} className="py-2.5 sm:py-3 px-3 border-r border-[#F0EAE0] dark:border-white/[0.06] text-left">
 Category
 </th>
 <th rowSpan={2} className="py-2.5 sm:py-3 px-3 text-left border-r border-[#F0EAE0] dark:border-white/[0.06]">
 Total Sale
 </th>
 <th rowSpan={2} className="py-2.5 sm:py-3 px-3 text-left border-r border-[#F0EAE0] dark:border-white/[0.06]">
 Avg Sale/Day
 </th>
 <th rowSpan={2} className="py-2.5 sm:py-3 px-3 text-left border-r border-[#F0EAE0] dark:border-white/[0.06]">
 Stock
 </th>
 <th rowSpan={2} className="py-2.5 sm:py-3 px-3 text-left border-r border-[#F0EAE0] dark:border-white/[0.06]">
 In Prod.
 </th>
 <th rowSpan={2} className="py-2.5 sm:py-3 px-3 text-left border-r border-[#F0EAE0] dark:border-white/[0.06]">
 Stock Days
 </th>
 <th colSpan={6} className="py-2.5 sm:py-3 px-3 text-left border-b border-r border-[#F0EAE0] dark:border-white/[0.06]">
 Required In &hellip;
 </th>
 <th rowSpan={2} className="py-2.5 sm:py-3 px-3 text-left">
 Prod. Day
 </th>
 </tr>
 <tr className="text-xs sm:text-sm">
 {HORIZONS.map((h) => (
 <th
 key={h}
 className="py-2.5 sm:py-3 px-2.5 text-left border-r border-[#F0EAE0] dark:border-white/[0.06]"
 >
 {h} Days
 </th>
 ))}
 </tr>
 </thead>

              <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06] text-xs sm:text-sm sm:text-[13px] bg-white dark:bg-[#0F1626]">
                {loading ? (
                  <tr>
                    <td colSpan={14} className="py-12 text-center text-slate-400">
                      Loading Sales &amp; Stock Forecasting Report...
                    </td>
                  </tr>
                ) : paginatedRows.length === 0 ? (
                  <tr>
                    <td colSpan={14} className="py-12 text-center text-slate-500 dark:text-slate-400">
                      No products matched the selected filters.
                    </td>
                  </tr>
                ) : (
                  paginatedRows.map((row) => {
                    const isExpanded = Boolean(expandedRows[row.id]);
                    return (
                      <React.Fragment key={row.id}>
                        {/* Parent Product SKU Row */}
                        <tr
                          onClick={() => toggleExpand(row.id)}
                          className="hover:bg-[#FEFAEE]/60 dark:hover:bg-white/[0.03] transition-colors cursor-pointer"
                        >
                          <td className="py-3 px-4 border-r border-[#F0EAE0] dark:border-white/[0.06] text-left">
                            <div className="flex items-start gap-2.5">
                              <span className="mt-0.5 text-slate-400 dark:text-slate-500">
                                {isExpanded ? (
                                  <ChevronDown size={15} />
                                ) : (
                                  <ChevronRight size={15} />
                                )}
                              </span>
                              <div>
                                <div className="text-xs sm:text-[13px] text-[#0A0E1A] dark:text-white">
                                  <span className="text-slate-400 font-normal">SKU - </span>
                                  <span className="font-bold">{row.productSku}</span>
                                </div>
                                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                  Master SKU - {row.masterSku}
                                </div>
                              </div>
                            </div>
                          </td>

                          <td className="py-3 px-3 border-r border-[#F0EAE0] dark:border-white/[0.06] text-left">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#FEFAEE] dark:bg-white/[0.06] text-[#6A4D1D] dark:text-slate-200 border border-[#E7E0D2] dark:border-white/[0.08]">
                              {row.category}
                            </span>
                          </td>

                          <td className="py-3 px-3 text-left font-bold text-[#0A0E1A] dark:text-white border-r border-[#F0EAE0] dark:border-white/[0.06]">
                            {row.totalSale}
                          </td>

                          <td className="py-3 px-3 text-left font-medium text-slate-700 dark:text-slate-300 border-r border-[#F0EAE0] dark:border-white/[0.06]">
                            {row.avgSalePerDay.toFixed(2)}
                          </td>

                          <td className="py-3 px-3 text-left font-bold text-[#0A0E1A] dark:text-white border-r border-[#F0EAE0] dark:border-white/[0.06]">
                            {row.stock}
                          </td>

                          <td className="py-3 px-3 text-left font-medium text-slate-700 dark:text-slate-300 border-r border-[#F0EAE0] dark:border-white/[0.06]">
                            {row.inProd}
                          </td>

                          <td className="py-3 px-3 text-left font-semibold border-r border-[#F0EAE0] dark:border-white/[0.06]">
                            <span
                              className={
                                row.stockDays <= 0
                                  ? "text-rose-600 dark:text-rose-400"
                                  : row.stockDays < 15
                                    ? "text-amber-600 dark:text-amber-400"
                                    : "text-emerald-600 dark:text-emerald-400"
                              }
                            >
                              {row.stockDays} days
                            </span>
                          </td>

                          {HORIZONS.map((h) => {
                            const val = row.requiredIn[h] ?? 0;
                            return (
                              <td
                                key={h}
                                className="py-3 px-2.5 text-left font-bold border-r border-[#F0EAE0] dark:border-white/[0.06]"
                              >
                                <span
                                  className={
                                    val > 0
                                      ? "text-rose-600 dark:text-rose-400"
                                      : "text-emerald-600 dark:text-emerald-400"
                                  }
                                >
                                  {val}
                                </span>
                              </td>
                            );
                          })}

                          <td className="py-3 px-3 text-left text-slate-500 dark:text-slate-400 font-medium">
                            {row.prodDay} days
                          </td>
                        </tr>

                        {/* Expanded Size-wise Details Sub-rows */}
                        {isExpanded && (
                          <>
                            <tr className="bg-[#F7F5F0]/80 dark:bg-[#080B11]/70 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                              <td className="py-2 px-4 pl-10 border-r border-[#F0EAE0] dark:border-white/[0.06] text-left" />
                              <td className="py-2 px-3 border-r border-[#F0EAE0] dark:border-white/[0.06] text-left">
                                <div className="inline-flex items-center gap-1.5">
                                  <TrendingUp size={12} className="text-[#B88728] dark:text-[#E8C16D]" />
                                  <span>Size-wise Details</span>
                                  <span className="px-2 py-0.5 rounded-full text-[10px] bg-white dark:bg-white/[0.08] border border-[#E7E0D2] dark:border-white/[0.08] text-[#0A0E1A] dark:text-white">
                                    {row.sizesCount} {row.sizesCount === 1 ? "size" : "sizes"}
                                  </span>
                                </div>
                              </td>
                              <td className="py-2 px-3 text-left border-r border-[#F0EAE0] dark:border-white/[0.06]">
                                Sale
                              </td>
                              <td className="py-2 px-3 text-left border-r border-[#F0EAE0] dark:border-white/[0.06]">
                                Avg/Day
                              </td>
                              <td className="py-2 px-3 text-left border-r border-[#F0EAE0] dark:border-white/[0.06]">
                                Stock
                              </td>
                              <td className="py-2 px-3 text-left border-r border-[#F0EAE0] dark:border-white/[0.06]">
                                In Prod.
                              </td>
                              <td className="py-2 px-3 text-left border-r border-[#F0EAE0] dark:border-white/[0.06]">
                                Stock Days
                              </td>
                              {HORIZONS.map((h) => (
                                <td
                                  key={h}
                                  className="py-2 px-2.5 text-left border-r border-[#F0EAE0] dark:border-white/[0.06]"
                                >
                                  {h} D
                                </td>
                              ))}
                              <td className="py-2 px-3 text-left" />
                            </tr>

                            {row.sizes.map((s) => (
                              <tr
                                key={s.id}
                                className="bg-[#FCFBF9] dark:bg-[#0B101C]/80 hover:bg-[#FEFAEE]/40 dark:hover:bg-white/[0.02]"
                              >
                                <td className="py-2.5 px-4 border-r border-[#F0EAE0] dark:border-white/[0.06] text-left" />
                                <td className="py-2.5 px-3 border-r border-[#F0EAE0] dark:border-white/[0.06] text-left">
                                  <div className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                                    <span>Size.</span>
                                    <span className="inline-flex items-center justify-center min-w-[22px] h-[22px] px-1.5 rounded-full text-[11px] font-bold border border-[#E7E0D2] dark:border-white/[0.15] bg-white dark:bg-white/[0.06] text-[#0A0E1A] dark:text-white">
                                      {s.size}
                                    </span>
                                  </div>
                                </td>
                                <td className="py-2.5 px-3 text-left font-semibold text-[#0A0E1A] dark:text-slate-200 border-r border-[#F0EAE0] dark:border-white/[0.06]">
                                  {s.sale}
                                </td>
                                <td className="py-2.5 px-3 text-left text-slate-600 dark:text-slate-300 border-r border-[#F0EAE0] dark:border-white/[0.06]">
                                  {s.avgPerDay.toFixed(2)}
                                </td>
                                <td className="py-2.5 px-3 text-left font-semibold text-[#0A0E1A] dark:text-slate-200 border-r border-[#F0EAE0] dark:border-white/[0.06]">
                                  {s.stock}
                                </td>
                                <td className="py-2.5 px-3 text-left text-slate-600 dark:text-slate-300 border-r border-[#F0EAE0] dark:border-white/[0.06]">
                                  {s.inProd}
                                </td>
                                <td className="py-2.5 px-3 text-left font-medium border-r border-[#F0EAE0] dark:border-white/[0.06]">
                                  <span
                                    className={
                                      s.stockDays <= 0
                                        ? "text-rose-600 dark:text-rose-400"
                                        : s.stockDays < 15
                                          ? "text-amber-600 dark:text-amber-400"
                                          : "text-emerald-600 dark:text-emerald-400"
                                    }
                                  >
                                    {s.stockDays} days
                                  </span>
                                </td>
                                {HORIZONS.map((h) => {
                                  const val = s.requiredIn[h] ?? 0;
                                  return (
                                    <td
                                      key={h}
                                      className="py-2.5 px-2.5 text-left font-semibold border-r border-[#F0EAE0] dark:border-white/[0.06]"
                                    >
                                      <span
                                        className={
                                          val > 0
                                            ? "text-rose-600 dark:text-rose-400"
                                            : "text-emerald-600 dark:text-emerald-400"
                                        }
                                      >
                                        {val}
                                      </span>
                                    </td>
                                  );
                                })}
                                <td className="py-2.5 px-3 text-left" />
                              </tr>
                            ))}
                          </>
                        )}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="shrink-0 border-t border-[#F1E8D0] bg-[#FEFAEE] dark:bg-[#080B11] px-4 sm:px-6 py-3 sm:py-3.5 dark:border-white/[0.08]">
            <Pagination
              page={page}
              totalPages={totalPages}
              totalRecords={totalRecords}
              pageSize={pageSize}
              itemName="products"
              variant="dark"
              className="mt-0 border-0 bg-transparent p-0 shadow-none dark:bg-transparent"
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPage(1);
              }}
            />
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
