"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  Search,
  TrendingUp,
  X,
} from "lucide-react";
import { format } from "date-fns";
import ExcelJS from "exceljs";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import ThemeSelectDropdown, {
  ThemeSelectOption,
} from "@/components/ui/ThemeSelectDropdown";
import DateRangePicker from "@/components/ui/DateRangePicker";
import Pagination from "@/components/ui/Pagination";
import { ProfitLossResponse, reportService } from "../services/report.service";
import { productCategoryOptions } from "@/components/Dashboard/Products/ManageProducts/constants/product.constants";

const MISSING_COST_OPTIONS: ThemeSelectOption[] = [
  { value: "All", label: "All" },
  { value: "Yes", label: "Yes" },
  { value: "No", label: "No" },
];

const LIMIT_OPTIONS: ThemeSelectOption[] = [
  { value: "20", label: "20" },
  { value: "50", label: "50" },
  { value: "100", label: "100" },
];

function parseFilterDate(dateStr?: string): Date | undefined {
  if (!dateStr) return undefined;
  const parts = dateStr.split("-");
  if (parts.length !== 3) return undefined;
  const [y, m, d] = parts.map(Number);
  if (isNaN(y) || isNaN(m) || isNaN(d)) return undefined;
  return new Date(y, m - 1, d);
}

function fmtMoney(val: number): string {
  const num = Number(val || 0);
  const abs = Math.abs(num).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return num < 0 ? `- ₹ ${abs}` : `₹ ${abs}`;
}

export default function ProfitLossAnalysisView() {
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [category, setCategory] = useState("");
  const [masterSku, setMasterSku] = useState("");
  const [productSku, setProductSku] = useState("");
  const [missingCost, setMissingCost] = useState("All");
  const [includeAllCompany, setIncludeAllCompany] = useState(true);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  const [hasSearched, setHasSearched] = useState(false);
  const [downloadBarOpen, setDownloadBarOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<ProfitLossResponse | null>(null);

  // Load filter dropdown options on mount
  useEffect(() => {
    reportService
      .getAccountReport("profit-loss", { page: 1, limit: 1 })
      .then((res) => {
        setData((prev) => ({
          ...(prev || { kpis: {}, rows: [], total: 0, page: 1, limit: 20 }),
          filterOptions: res.filterOptions,
        }));
      })
      .catch(() => {});
  }, []);

  const runSearch = useCallback(
    async (targetPage = 1, targetLimit = limit) => {
      try {
        setLoading(true);
        const res = await reportService.getAccountReport("profit-loss", {
          startDate,
          endDate,
          category: category || "All",
          masterSku: masterSku || "All",
          productSku: productSku || "All",
          missingCost,
          includeAllCompany,
          page: targetPage,
          limit: targetLimit,
        });
        setData(res);
        setHasSearched(true);
      } catch (err: any) {
        toast.error(err?.message || "Failed to load Profit & Loss Analysis");
      } finally {
        setLoading(false);
      }
    },
    [startDate, endDate, category, masterSku, productSku, missingCost, includeAllCompany, limit]
  );

  const handleSearchClick = () => {
    setPage(1);
    runSearch(1, limit);
  };

  const handleReset = () => {
    setStartDate("");
    setEndDate("");
    setCategory("");
    setMasterSku("");
    setProductSku("");
    setMissingCost("All");
    setIncludeAllCompany(true);
    setPage(1);
    setHasSearched(false);
    setDownloadBarOpen(false);
  };

  const handleDownloadClick = () => {
    const currentRows = data?.rows || [];
    if (!hasSearched || currentRows.length === 0) {
      toast.info("Search and load data first before downloading.");
      return;
    }
    setDownloadBarOpen((prev) => !prev);
  };

  const handleExportProfitLossExcel = async (mode: "profit-loss" | "missing-cost") => {
    const currentRows = data?.rows || [];
    if (!hasSearched || currentRows.length === 0) {
      toast.info("Search and load data first before downloading.");
      return;
    }
    const targetRows =
      mode === "missing-cost"
        ? currentRows.filter((r) => r.missingCost || Number(r.avgCost || 0) <= 0)
        : currentRows;

    if (targetRows.length === 0) {
      toast.info("No missing cost records found in the current results.");
      return;
    }

    try {
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet(
        mode === "missing-cost" ? "Missing Cost" : "Profit And Loss Analysis"
      );
      const headers = [
        "Product SKU",
        "Master Product SKU",
        "Category",
        "Qty",
        "Units",
        "Avg Rate",
        "Sales Amount",
        "Avg Cost",
        "Cost Amount",
        "Net Profit",
        "Profit %",
      ];
      const currencyFmt = '"₹"#,##,##0.00;-"₹"#,##,##0.00;"₹"0.00';
      const qtyFmt = "#,##0.##";

      const headerRow = ws.addRow(headers);
      headerRow.font = { bold: true, size: 11, color: { argb: "FF0F172A" } };
      headerRow.height = 22;
      headerRow.eachCell((cell, colNumber) => {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFBFDBFE" },
        };
        cell.border = {
          top: { style: "thin", color: { argb: "FF94A3B8" } },
          bottom: { style: "thin", color: { argb: "FF64748B" } },
          left: { style: "thin", color: { argb: "FFCBD5E1" } },
          right: { style: "thin", color: { argb: "FFCBD5E1" } },
        };
        cell.alignment = {
          vertical: "middle",
          horizontal: colNumber === 4 || colNumber >= 6 ? "right" : "left",
        };
      });

      targetRows.forEach((r) => {
        const row = ws.addRow([
          r.productSku || "",
          r.masterSku || "",
          r.category || "Uncategorized",
          Number(r.units || 0),
          "Pcs",
          Number(r.avgSalesRate || 0),
          Number(r.salesAmount || 0),
          Number(r.avgCost || 0),
          Number(r.costAmount || 0),
          Number(r.plAmount || 0),
          Number(r.plPercent || 0) / 100,
        ]);
        row.eachCell((cell, colNumber) => {
          cell.border = {
            top: { style: "thin", color: { argb: "FFE2E8F0" } },
            bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
            left: { style: "thin", color: { argb: "FFE2E8F0" } },
            right: { style: "thin", color: { argb: "FFE2E8F0" } },
          };
          if (colNumber === 4) {
            cell.numFmt = qtyFmt;
            cell.alignment = { vertical: "middle", horizontal: "right" };
          } else if (colNumber >= 6 && colNumber <= 10) {
            cell.numFmt = currencyFmt;
            cell.alignment = { vertical: "middle", horizontal: "right" };
          } else if (colNumber === 11) {
            cell.numFmt = "0.00%";
            cell.alignment = { vertical: "middle", horizontal: "right" };
          } else {
            cell.alignment = { vertical: "middle", horizontal: "left" };
          }
        });
      });

      const widths = [28, 24, 18, 10, 8, 13, 16, 13, 16, 16, 12];
      ws.columns.forEach((col, i) => {
        col.width = widths[i] || 15;
      });

      const buffer = await wb.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${
        mode === "missing-cost" ? "missing-cost" : "profit-loss-analysis"
      }-${format(new Date(), "yyyy-MM-dd")}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(
        mode === "missing-cost"
          ? "Missing Cost Excel downloaded."
          : "Profit & Loss Excel downloaded."
      );
    } catch (err: any) {
      toast.error(err?.message || "Failed to export Excel");
    }
  };

  const handleCopy = (txt: string) => {
    navigator.clipboard?.writeText(txt);
    toast.success(`Copied ${txt}`);
  };

  const categoryOptions: ThemeSelectOption[] = useMemo(() => {
    const unique = new Map<string, ThemeSelectOption>();
    [
      ...productCategoryOptions.map((option) => option.value),
      ...(data?.filterOptions?.categories || []),
    ].forEach((value) => {
      const normalized = value.trim().toLowerCase();
      if (normalized && !unique.has(normalized)) {
        unique.set(normalized, { value, label: value });
      }
    });
    return [{ value: "All", label: "All" }, ...unique.values()];
  }, [data?.filterOptions?.categories]);

  const masterSkuOptions: ThemeSelectOption[] = useMemo(
    () => [
      { value: "All", label: "All" },
      ...(data?.filterOptions?.masterSkus || []).map((m) => ({ value: m, label: m })),
    ],
    [data?.filterOptions?.masterSkus]
  );

  const productSkuOptions: ThemeSelectOption[] = useMemo(
    () => [
      { value: "All", label: "All" },
      ...(data?.filterOptions?.productSkus || []).map((p) => ({ value: p, label: p })),
    ],
    [data?.filterOptions?.productSkus]
  );

  const rows = data?.rows || [];
  const total = data?.total || 0;
  const summary = data?.summary;
  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <DashboardLayout title="Profit & Loss Analysis [ Offline Sales ]">
      <div className="flex flex-col gap-3 sm:gap-4 font-sans w-full lg:h-[calc(100dvh-165px)] lg:min-h-0 lg:overflow-hidden">
        {/* Top Page Header Card matching Bank Voucher */}
        <div className="shrink-0">
          <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm">
            <div className="flex flex-col gap-3.5 md:flex-row md:items-center md:justify-between">
              <div className="flex items-center gap-3.5 sm:gap-4 min-w-0 flex-1">
                <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
                  <TrendingUp className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
                </div>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black font-heading tracking-tight text-[#0A0E1A] dark:text-white truncate">
                    Profit &amp; Loss Analysis [ Offline Sales ]
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                    Product wise profit and loss analysis of offline sales.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleDownloadClick}
                className={`inline-flex w-full md:w-auto min-h-[40px] min-[425px]:h-11 items-center justify-center gap-2 rounded-2xl border px-3 sm:px-5 py-1.5 sm:py-2.5 text-xs sm:text-sm font-bold transition-all cursor-pointer shadow-xs shrink-0 whitespace-nowrap ${
                  downloadBarOpen
                    ? "border-[#E8C16D] bg-[#FDF2D1] dark:bg-[#E8C16D] text-[#4A3514] dark:text-[#0A0E1A]"
                    : "border-[#E8C16D]/60 dark:border-white/[0.15] bg-[#FEFAEE] dark:bg-[#080B11] text-[#6A4D1D] dark:text-[#E8C16D] hover:bg-[#FDF2D1] hover:border-[#E8C16D] hover:text-[#4A3514] dark:hover:bg-[#E8C16D] dark:hover:text-[#0A0E1A] ring-1 ring-[#E8C16D]/20 dark:ring-0"
                }`}
              >
                <Download className="h-4 w-4 shrink-0" />
                <span>Download</span>
              </button>
            </div>
          </section>
        </div>

        {/* Separate Filter Card matching BankVoucherFilters */}
        <div className="shrink-0 relative rounded-2xl sm:rounded-3xl bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.08] p-3 sm:p-4 shadow-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:flex xl:items-end gap-2.5">
            {/* Date Range */}
            <div className="flex flex-col gap-1 min-w-0 xl:flex-1">
              <label className="block text-[11px] font-semibold leading-none text-slate-600 dark:text-slate-400">
                Date Range <span className="text-rose-500">*</span>
              </label>
              <DateRangePicker
                align="start"
                from={parseFilterDate(startDate)}
                to={parseFilterDate(endDate)}
                onChange={(range) => {
                  setStartDate(range.from ? format(range.from, "yyyy-MM-dd") : "");
                  setEndDate(range.to ? format(range.to, "yyyy-MM-dd") : "");
                }}
                onClear={() => {
                  setStartDate("");
                  setEndDate("");
                }}
                placeholder="Select date range"
                className="w-full"
                triggerClassName="w-full sm:w-full min-w-0 sm:min-w-0 h-10 sm:h-11 py-0 px-2.5 xl:px-3 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11]"
              />
            </div>

            {/* Category */}
            <div className="flex flex-col gap-1 min-w-0 xl:flex-1">
              <label className="block text-[11px] font-semibold leading-none text-slate-600 dark:text-slate-400">
                Category
              </label>
              <ThemeSelectDropdown
                value={category}
                onChange={setCategory}
                options={categoryOptions}
                placeholder="Select category"
                showAllLabel
                className="w-full"
                buttonClassName={`w-full justify-between h-10 sm:h-11 px-2.5 xl:px-3 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] ${
                  !category
                    ? "font-normal text-slate-400"
                    : "font-semibold text-[#0A0E1A] dark:text-white"
                }`}
              />
            </div>

            {/* Master Product SKU */}
            <div className="flex flex-col gap-1 min-w-0 xl:flex-1">
              <label className="block text-[11px] font-semibold leading-none text-slate-600 dark:text-slate-400">
                Master Product SKU
              </label>
              <ThemeSelectDropdown
                value={masterSku}
                onChange={setMasterSku}
                options={masterSkuOptions}
                placeholder="Select master SKU"
                showAllLabel
                className="w-full"
                buttonClassName={`w-full justify-between h-10 sm:h-11 px-2.5 xl:px-3 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] ${
                  !masterSku
                    ? "font-normal text-slate-400"
                    : "font-semibold text-[#0A0E1A] dark:text-white"
                }`}
              />
            </div>

            {/* Product SKU */}
            <div className="flex flex-col gap-1 min-w-0 xl:flex-1">
              <label className="block text-[11px] font-semibold leading-none text-slate-600 dark:text-slate-400">
                Product SKU
              </label>
              <ThemeSelectDropdown
                value={productSku}
                onChange={setProductSku}
                options={productSkuOptions}
                placeholder="Select product SKU"
                showAllLabel
                className="w-full"
                buttonClassName={`w-full justify-between h-10 sm:h-11 px-2.5 xl:px-3 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] ${
                  !productSku
                    ? "font-normal text-slate-400"
                    : "font-semibold text-[#0A0E1A] dark:text-white"
                }`}
              />
            </div>

            {/* Missing Cost */}
            <div className="flex flex-col gap-1 min-w-0 xl:w-36 xl:shrink-0">
              <label className="block text-[11px] font-semibold leading-none text-slate-600 dark:text-slate-400">
                Missing Cost
              </label>
              <ThemeSelectDropdown
                value={missingCost}
                onChange={setMissingCost}
                options={MISSING_COST_OPTIONS}
                showAllLabel
                className="w-full"
                buttonClassName="w-full justify-between h-10 sm:h-11 px-2.5 xl:px-3 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] font-semibold text-[#0A0E1A] dark:text-white"
              />
            </div>

            {/* Include All Company + Search + Reset */}
            <div className="sm:col-span-2 lg:col-span-3 xl:col-span-1 flex flex-wrap xl:flex-nowrap items-center justify-end gap-2 xl:shrink-0">
              <button
                type="button"
                onClick={() => setIncludeAllCompany((p) => !p)}
                className="inline-flex items-center gap-2 h-10 sm:h-11 px-3 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-xs font-semibold text-[#0A0E1A] dark:text-white cursor-pointer shrink-0"
              >
                <span
                  className={`grid h-4 w-4 place-items-center rounded border transition ${
                    includeAllCompany
                      ? "bg-[#E8C16D] border-[#E8C16D] text-[#0A0E1A]"
                      : "border-slate-300 dark:border-white/[0.2]"
                  }`}
                >
                  {includeAllCompany && <Check className="w-3 h-3 stroke-[3]" />}
                </span>
                <span className="whitespace-nowrap">Include All Company</span>
              </button>

              <button
                type="button"
                onClick={handleSearchClick}
                disabled={loading}
                className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-4 rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] active:scale-[0.97] text-xs font-bold text-[#0A0E1A] shadow-sm cursor-pointer transition shrink-0"
              >
                <Search className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>{loading ? "Loading..." : "Search"}</span>
              </button>

              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-3.5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.15] bg-white dark:bg-[#080B11] text-xs font-bold text-rose-600 dark:text-rose-400 hover:border-rose-400/60 hover:bg-rose-50/50 dark:hover:bg-rose-500/10 cursor-pointer transition shrink-0"
              >
                <X className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            </div>
          </div>
        </div>

        {/* Separate Table Card matching BankVoucherTable */}
        <div className="flex-1 min-h-0 flex flex-col max-h-[65dvh] lg:max-h-none">
          <div className="flex-1 flex flex-col min-h-0 max-h-full overflow-hidden w-full rounded-2xl sm:rounded-3xl bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.08] shadow-sm font-sans">
            {!hasSearched ? (
              <div className="flex-1 grid place-items-center p-10 text-center">
                <div className="flex flex-col items-center gap-2 text-slate-400">
                  <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/30">
                    <Search className="h-5 w-5" />
                  </div>
                  <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                    Select date range and click Search to load data.
                  </p>
                  <p className="text-xs text-slate-400">
                    Apply filters and search to view the report
                  </p>
                </div>
              </div>
            ) : (
              <>
                <div
                  className="w-full min-h-0 flex-1 overflow-x-auto overflow-y-auto custom-scrollbar overscroll-contain"
                  style={{ WebkitOverflowScrolling: "touch" }}
                >
                  <table className={`w-full text-left border-collapse min-w-[1050px] font-sans ${!loading && rows.length > 0 ? "h-full" : ""}`}>
                    <thead className="sticky top-0 z-20 bg-[#FEFAEE] dark:bg-[#080B11] text-xs sm:text-sm font-bold tracking-wider text-[#6A4D1D] dark:text-[#E8C16D] border-b border-[#F5E6BE] dark:border-white/[0.08] select-none">
                      <tr className="divide-x divide-[#E7E0D2]/70 dark:divide-white/[0.06]">
                        <th className="py-2.5 sm:py-3 px-3 w-12 text-left">No.</th>
                        <th className="py-2.5 sm:py-3 px-3 min-w-[260px] text-left">SKUs &amp; Category.</th>
                        <th className="py-2.5 sm:py-3 px-3 text-left">Units.</th>
                        <th className="py-2.5 sm:py-3 px-3 text-left">Avg Sales Rate.</th>
                        <th className="py-2.5 sm:py-3 px-3 text-left">Sales Amount.</th>
                        <th className="py-2.5 sm:py-3 px-3 text-left">Avg Cost.</th>
                        <th className="py-2.5 sm:py-3 px-3 text-left">Cost Amount.</th>
                        <th className="py-2.5 sm:py-3 px-3 text-left">P/L Amount.</th>
                        <th className="py-2.5 sm:py-3 px-3 text-left">P/L %.</th>
                        <th className="py-2.5 sm:py-3 px-3 text-left">P/L Amount / Pcs.</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06] text-xs sm:text-[13px] text-[#0A0E1A] dark:text-slate-200 bg-white dark:bg-[#0F1626]">
                      {loading ? (
                        <tr>
                          <td colSpan={10} className="py-16 text-center text-slate-400">
                            Calculating product-wise profit &amp; loss...
                          </td>
                        </tr>
                      ) : rows.length === 0 ? (
                        <tr>
                          <td colSpan={10} className="py-16 text-center text-slate-400">
                            No offline sales records found for the selected filters.
                          </td>
                        </tr>
                      ) : (
                        rows.map((r, idx) => {
                          const isProfit = Number(r.plAmount || 0) >= 0;
                          const plColor = isProfit
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400";
                          const monogram = String(r.productSku || "PR")
                            .replace(/[^A-Za-z0-9]/g, "")
                            .slice(0, 2)
                            .toUpperCase() || "PR";

                          return (
                            <tr
                              key={r.id || idx}
                              className="hover:bg-[#FFFDF7] dark:hover:bg-white/[0.02] transition-colors divide-x divide-[#E7E0D2]/50 dark:divide-white/[0.06]"
                            >
                              <td className="py-2.5 px-3 text-left font-mono text-slate-500">
                                {(page - 1) * limit + idx + 1}
                              </td>
                              <td className="py-2.5 px-3 text-left">
                                <div className="flex items-center gap-3 min-w-0">
                                  {r.imageUrl ? (
                                    <img
                                      src={r.imageUrl}
                                      alt={r.productSku}
                                      className="h-10 w-10 sm:h-11 sm:w-11 rounded-2xl object-cover border border-[#E8C16D]/30 shrink-0"
                                    />
                                  ) : (
                                    <div className="grid h-10 w-10 sm:h-11 sm:w-11 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/30 font-bold text-[11px] shrink-0">
                                      {monogram}
                                    </div>
                                  )}
                                  <div className="min-w-0 space-y-0.5">
                                    <div className="flex items-center gap-1.5">
                                      <span className="font-bold text-[#0A0E1A] dark:text-white truncate">
                                        SKU. {r.productSku}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => handleCopy(r.productSku)}
                                        className="text-slate-400 hover:text-[#B88728] cursor-pointer"
                                        title="Copy Product SKU"
                                      >
                                        <Copy className="w-3 h-3" />
                                      </button>
                                    </div>
                                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                                      <span className="truncate">Master SKU. {r.masterSku}</span>
                                      <button
                                        type="button"
                                        onClick={() => handleCopy(r.masterSku)}
                                        className="text-slate-400 hover:text-[#B88728] cursor-pointer"
                                        title="Copy Master SKU"
                                      >
                                        <Copy className="w-3 h-3" />
                                      </button>
                                    </div>
                                    <p className="text-[11px] text-slate-400 truncate">
                                      Category: {r.category}
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-left font-mono font-bold text-[#0A0E1A] dark:text-white">
                                {r.units}
                              </td>
                              <td className="py-2.5 px-3 text-left font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                                {fmtMoney(r.avgSalesRate)}
                              </td>
                              <td className="py-2.5 px-3 text-left font-mono font-bold text-[#0A0E1A] dark:text-white whitespace-nowrap">
                                {fmtMoney(r.salesAmount)}
                              </td>
                              <td className="py-2.5 px-3 text-left font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                                {fmtMoney(r.avgCost)}
                              </td>
                              <td className="py-2.5 px-3 text-left font-mono font-bold text-[#0A0E1A] dark:text-white whitespace-nowrap">
                                {fmtMoney(r.costAmount)}
                              </td>
                              <td className={`py-2.5 px-3 text-left font-mono font-bold whitespace-nowrap ${plColor}`}>
                                {fmtMoney(r.plAmount)}
                              </td>
                              <td className={`py-2.5 px-3 text-left font-mono font-bold whitespace-nowrap ${plColor}`}>
                                {Number(r.plPercent || 0).toFixed(2)}%
                              </td>
                              <td className={`py-2.5 px-3 text-left font-mono font-bold whitespace-nowrap ${plColor}`}>
                                {fmtMoney(r.plPerPcs)}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                    {summary && rows.length > 0 && (
                      <tfoot className="sticky bottom-0 z-20 bg-[#FEFAEE] dark:bg-[#080B11] border-t border-[#F5E6BE] dark:border-white/[0.08]">
                        <tr className="text-xs sm:text-sm font-bold divide-x divide-[#E7E0D2]/70 dark:divide-white/[0.06]">
                          <td colSpan={2} className="py-3 px-3 text-[#0A0E1A] dark:text-white">
                            Total. {total}
                          </td>
                          <td className="py-3 px-3 text-left font-mono text-[#0A0E1A] dark:text-white">
                            {summary.totalUnits}
                          </td>
                          <td className="py-3 px-3 text-left" />
                          <td className="py-3 px-3 text-left font-mono text-[#0A0E1A] dark:text-white whitespace-nowrap">
                            {fmtMoney(summary.totalSalesAmount)}
                          </td>
                          <td className="py-3 px-3 text-left" />
                          <td className="py-3 px-3 text-left font-mono text-[#0A0E1A] dark:text-white whitespace-nowrap">
                            {fmtMoney(summary.totalCostAmount)}
                          </td>
                          <td
                            className={`py-3 px-3 text-left font-mono whitespace-nowrap ${
                              summary.totalPlAmount >= 0
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-rose-600 dark:text-rose-400"
                            }`}
                          >
                            {fmtMoney(summary.totalPlAmount)}
                          </td>
                          <td
                            className={`py-3 px-3 text-left font-mono whitespace-nowrap ${
                              summary.totalPlPercent >= 0
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-rose-600 dark:text-rose-400"
                            }`}
                          >
                            {summary.totalPlPercent.toFixed(2)}%
                          </td>
                          <td
                            className={`py-3 px-3 text-left font-mono whitespace-nowrap ${
                              summary.totalPlPerPcs >= 0
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-rose-600 dark:text-rose-400"
                            }`}
                          >
                            {fmtMoney(summary.totalPlPerPcs)}
                          </td>
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>

                {/* Global Pagination matching BankVoucherTable */}
                <div className="shrink-0">
                  <Pagination
                    page={page}
                    totalPages={Math.max(1, totalPages)}
                    totalRecords={total}
                    total={total}
                    pageSize={limit}
                    limit={limit}
                    itemName="entries"
                    variant="dark"
                    options={[20, 50, 100]}
                    className="border-t border-[#F1E8D0] bg-[#FEFAEE] dark:bg-none px-4 sm:px-6 py-3 sm:py-3.5 dark:border-white/[0.08] dark:bg-[#080B11] rounded-b-2xl sm:rounded-b-3xl"
                    isLoading={loading}
                    onPageChange={(nextPage) => {
                      setPage(nextPage);
                      runSearch(nextPage, limit);
                    }}
                    onLimitChange={(val) => {
                      setLimit(val);
                      setPage(1);
                      runSearch(1, val);
                    }}
                    onPageSizeChange={(val) => {
                      setLimit(val);
                      setPage(1);
                      runSearch(1, val);
                    }}
                  />
                </div>
              </>
            )}
          </div>
        </div>

        {/* Floating Download Bar */}
        {downloadBarOpen && hasSearched && rows.length > 0 && (
          <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 flex items-center gap-1.5 px-2.5 py-2 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white/95 dark:bg-[#0F1626]/95 backdrop-blur-md shadow-xl">
            <button
              type="button"
              onClick={() => handleExportProfitLossExcel("profit-loss")}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer transition"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Excel (Profit &amp; Loss)</span>
            </button>

            <button
              type="button"
              onClick={() => handleExportProfitLossExcel("missing-cost")}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer transition"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-amber-500" />
              <span>Excel (Missing Cost)</span>
            </button>

            <button
              type="button"
              onClick={() => setDownloadBarOpen(false)}
              className="inline-flex items-center justify-center w-8 h-8 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FEFAEE]/60 dark:bg-[#080B11] text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white hover:border-[#E8C16D] cursor-pointer transition"
              title="Close export bar"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
