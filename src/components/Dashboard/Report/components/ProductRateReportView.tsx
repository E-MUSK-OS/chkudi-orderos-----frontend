"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CheckCircle2,
  Database,
  Download,
  Filter,
  Grid3X3,
  SlidersHorizontal,
  Table2,
  X,
} from "lucide-react";
import { format } from "date-fns";
import * as XLSX from "xlsx";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import Pagination from "@/components/ui/Pagination";
import ThemeSelectDropdown, { ThemeSelectOption } from "@/components/ui/ThemeSelectDropdown";
import {
  ProductRateMasterRow,
  reportService,
} from "../services/report.service";

type ViewMode = "table" | "matrix";
type SortField = "masterSku" | "avgDealerRate" | "avgRetailRate";
type SortDirection = "asc" | "desc";

function fmtRate(val?: number): string {
  const num = Number(val || 0);
  if (!num) return "-";
  return `₹ ${num.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function ProductRateReportView() {
  const [viewMode, setViewMode] = useState<ViewMode>("table");
  const [masterSku, setMasterSku] = useState("All");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsRef = useRef<HTMLDivElement | null>(null);

  const [sortField, setSortField] = useState<SortField | null>(null);
  const [sortDir, setSortDir] = useState<SortDirection>("asc");

  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<ProductRateMasterRow[]>([]);
  const [allSizes, setAllSizes] = useState<string[]>([]);
  const [masterSkus, setMasterSkus] = useState<string[]>([]);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Set Sales Rate Modal state
  const [rateModalRow, setRateModalRow] = useState<ProductRateMasterRow | null>(null);
  const [sizeRatesDraft, setSizeRatesDraft] = useState<
    { size: string; dealerRate: string; retailRate: string; isDefault: boolean }[]
  >([]);
  const [savingRate, setSavingRate] = useState(false);

  const fetchReport = useCallback(
    async (overrides?: { master?: string }) => {
      try {
        setLoading(true);
        const data = await reportService.getProductRateReport({
          masterSku: overrides?.master ?? masterSku,
        });
        setRows(data.rows || []);
        setAllSizes(data.allSizes || []);
        setMasterSkus(data.filterOptions?.masterSkus || []);
        setPage(1);
      } catch (err: any) {
        toast.error(err?.message || "Failed to load Product Rate Report");
      } finally {
        setLoading(false);
      }
    },
    [masterSku]
  );

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  useEffect(() => {
    if (!settingsOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [settingsOpen]);

  const masterSkuOptions: ThemeSelectOption[] = useMemo(
    () => [
      { value: "All", label: "All master SKUs" },
      ...masterSkus.map((m) => ({ value: m, label: m })),
    ],
    [masterSkus]
  );

  const sortedRows = useMemo(() => {
    if (!sortField) return rows;
    const copy = [...rows];
    copy.sort((a, b) => {
      let cmp = 0;
      if (sortField === "masterSku") {
        cmp = a.masterSku.localeCompare(b.masterSku, undefined, {
          numeric: true,
          sensitivity: "base",
        });
      } else if (sortField === "avgDealerRate") {
        cmp = (a.avgDealerRate || 0) - (b.avgDealerRate || 0);
      } else if (sortField === "avgRetailRate") {
        cmp = (a.avgRetailRate || 0) - (b.avgRetailRate || 0);
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
    return copy;
  }, [rows, sortField, sortDir]);

  const totalRecords = sortedRows.length;
  const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));
  const paginatedRows = useMemo(() => {
    const startIdx = (page - 1) * pageSize;
    return sortedRows.slice(startIdx, startIdx + pageSize);
  }, [sortedRows, page, pageSize]);

  const handleToggleSort = (field: SortField) => {
    if (sortField !== field) {
      setSortField(field);
      setSortDir("asc");
    } else if (sortDir === "asc") {
      setSortDir("desc");
    } else {
      setSortField(null);
      setSortDir("asc");
    }
    setPage(1);
  };

  const hasActiveSorting = sortField !== null;
  const hasActiveFilters = masterSku !== "All";

  const handleClearSorting = () => {
    setSortField(null);
    setSortDir("asc");
    setSettingsOpen(false);
  };

  const handleClearFilters = () => {
    setMasterSku("All");
    setSettingsOpen(false);
  };

  const openRateModal = (row: ProductRateMasterRow) => {
    setRateModalRow(row);
    const sizesList = row.sizes && row.sizes.length > 0 ? row.sizes : ["Standard"];
    setSizeRatesDraft(
      sizesList.map((sz, idx) => {
        const cell = row.rateBySize?.[sz];
        return {
          size: sz,
          dealerRate: String(cell?.dealerRate ?? row.avgDealerRate ?? 0),
          retailRate: String(cell?.retailRate ?? row.avgRetailRate ?? 0),
          isDefault: idx === 0,
        };
      })
    );
  };

  const handleSizeRateChange = (
    idx: number,
    field: "dealerRate" | "retailRate",
    value: string
  ) => {
    setSizeRatesDraft((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item))
    );
  };

  const handleSelectDefaultSize = (idx: number) => {
    setSizeRatesDraft((prev) =>
      prev.map((item, i) => ({ ...item, isDefault: i === idx }))
    );
  };

  const handleSaveSalesRate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rateModalRow || savingRate || sizeRatesDraft.length === 0) return;

    for (const item of sizeRatesDraft) {
      const d = Number(item.dealerRate || 0);
      const r = Number(item.retailRate || 0);
      if (Number.isNaN(d) || d < 0 || Number.isNaN(r) || r < 0) {
        toast.error(`Please enter valid non-negative rates for size ${item.size}`);
        return;
      }
    }

    const defaultRow =
      sizeRatesDraft.find((item) => item.isDefault) || sizeRatesDraft[0];
    const dealer = Number(defaultRow.dealerRate || 0);
    const retail = Number(defaultRow.retailRate || 0);

    try {
      setSavingRate(true);
      await reportService.setProductSalesRates({
        productId: rateModalRow.id,
        dealerRate: dealer,
        retailRate: retail,
      });
      toast.success(`Updated sales rates for ${rateModalRow.masterSku}`);
      setRateModalRow(null);
      await fetchReport();
    } catch (err: any) {
      toast.error(err?.message || "Failed to update sales rates");
    } finally {
      setSavingRate(false);
    }
  };

  const handleExportExcel = () => {
    if (rows.length === 0) {
      toast.error("No product rate data to export");
      return;
    }
    const exportRows = rows.map((r, idx) => {
      const base: Record<string, string | number> = {
        "No.": idx + 1,
        "Master SKU": r.masterSku,
        Sizes: r.sizes.join(", "),
        "Avg Dealer Rate": r.avgDealerRate || 0,
        "Avg Retail Rate": r.avgRetailRate || 0,
      };
      if (viewMode === "matrix") {
        for (const s of allSizes) {
          const cell = r.rateBySize?.[s];
          base[`${s} - Dealer Rate`] = cell?.dealerRate || 0;
          base[`${s} - Retail Rate`] = cell?.retailRate || 0;
        }
      }
      return base;
    });
    const ws = XLSX.utils.json_to_sheet(exportRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Product Sales Rate");
    XLSX.writeFile(wb, `Product_Sales_Rate_${format(new Date(), "yyyy-MM-dd")}.xlsx`);
    toast.success("Product Sales Rate exported");
  };

  return (
    <DashboardLayout title="Product Sales Rate">
      <div className="flex flex-col gap-3 sm:gap-4 font-sans w-full lg:h-[calc(100dvh-135px)] lg:min-h-[520px] lg:overflow-hidden">
        {/* Header Card */}
        <div className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
          <div className="space-y-1 min-w-0">
            <h1 className="text-xl sm:text-2xl md:text-[26px] font-black tracking-tight text-[#0A0E1A] dark:text-white">
              Product Sales Rate
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium">
              Products Dealer &amp; Retailer Rates
            </p>
          </div>

          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center justify-center gap-2 px-4 h-10 rounded-xl sm:rounded-2xl border border-[#E8C16D]/60 dark:border-white/[0.15] bg-[#FEFAEE] dark:bg-[#080B11] text-[#6A4D1D] dark:text-[#E8C16D] hover:bg-[#FDF2D1] dark:hover:bg-[#E8C16D] dark:hover:text-[#0A0E1A] text-xs font-bold transition-colors cursor-pointer w-full sm:w-auto sm:self-center"
          >
            <Download size={15} />
            Export Excel
          </button>
        </div>

        {/* Main Report Card */}
        <div className="flex-1 min-h-0 flex flex-col rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden">
          {/* Controls Bar */}
          <div className="shrink-0 p-3.5 sm:p-5 border-b border-[#F0EAE0] dark:border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3 w-full sm:w-auto">
              <div className="w-full sm:w-fit sm:min-w-[155px] sm:max-w-[260px]">
                <ThemeSelectDropdown
                  value={masterSku}
                  onChange={setMasterSku}
                  options={masterSkuOptions}
                  searchable
                  usePortal
                  placeholder="All master SKUs"
                  className="w-full"
                  buttonClassName="w-full h-10 rounded-xl text-xs whitespace-nowrap"
                />
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                {/* Segmented Table / Matrix Toggle */}
                <div className="flex-1 sm:flex-initial inline-flex items-center p-1 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#F7F5F0] dark:bg-[#080B11]">
                  <button
                    type="button"
                    onClick={() => setViewMode("table")}
                    className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      viewMode === "table"
                        ? "bg-[#E8C16D] text-[#0A0E1A] shadow-xs dark:bg-[#F5C451]"
                        : "text-slate-600 dark:text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white"
                    }`}
                  >
                    <Table2 size={14} />
                    Table
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("matrix")}
                    className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      viewMode === "matrix"
                        ? "bg-[#E8C16D] text-[#0A0E1A] shadow-xs dark:bg-[#F5C451]"
                        : "text-slate-600 dark:text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white"
                    }`}
                  >
                    <Grid3X3 size={14} />
                    Matrix
                  </button>
                </div>

                {/* Table Settings Popover Button (mobile: right of Table/Matrix; desktop: pushed right via justify-between) */}
                <div className="sm:hidden relative shrink-0" ref={settingsRef}>
                  <button
                    type="button"
                    onClick={() => setSettingsOpen((prev) => !prev)}
                    title="Table Settings"
                    aria-label="Table Settings"
                    className={`inline-flex items-center justify-center h-10 w-10 rounded-xl border transition-colors cursor-pointer ${
                      settingsOpen || hasActiveSorting || hasActiveFilters
                        ? "border-[#E8C16D] bg-[#FEFAEE] text-[#6A4D1D] dark:border-[#F5C451]/40 dark:bg-[#F5C451]/10 dark:text-[#F5C451]"
                        : "border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-slate-600 dark:text-slate-300 hover:bg-[#FEFAEE]/60 dark:hover:bg-white/[0.05]"
                    }`}
                  >
                    <SlidersHorizontal size={15} />
                  </button>

                  {settingsOpen && (
                    <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] shadow-xl z-50 overflow-hidden">
                      <div className="px-4 py-2.5 border-b border-[#F0EAE0] dark:border-white/[0.08] bg-[#FEFAEE]/70 dark:bg-[#080B11]/60">
                        <p className="text-xs font-bold text-[#0A0E1A] dark:text-white">
                          Table Settings
                        </p>
                      </div>

                      <div className="p-1.5 space-y-0.5">
                        <button
                          type="button"
                          disabled={!hasActiveSorting}
                          onClick={handleClearSorting}
                          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors text-left ${
                            hasActiveSorting
                              ? "text-[#0A0E1A] dark:text-slate-100 hover:bg-[#FEFAEE] dark:hover:bg-[#131B2E] cursor-pointer"
                              : "text-slate-400 dark:text-slate-500 cursor-not-allowed"
                          }`}
                        >
                          <ArrowUpDown size={14} />
                          <span>Clear All Sorting</span>
                        </button>

                        <button
                          type="button"
                          disabled={!hasActiveFilters}
                          onClick={handleClearFilters}
                          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors text-left ${
                            hasActiveFilters
                              ? "text-[#0A0E1A] dark:text-slate-100 hover:bg-[#FEFAEE] dark:hover:bg-[#131B2E] cursor-pointer"
                              : "text-slate-400 dark:text-slate-500 cursor-not-allowed"
                          }`}
                        >
                          <Filter size={14} />
                          <span>Clear All Filters</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="hidden sm:flex items-center justify-end gap-2">
              {/* Table Settings Popover Button (desktop) */}
              <div className="relative" ref={settingsRef}>
                <button
                  type="button"
                  onClick={() => setSettingsOpen((prev) => !prev)}
                  title="Table Settings"
                  aria-label="Table Settings"
                  className={`inline-flex items-center justify-center h-10 w-10 rounded-xl border transition-colors cursor-pointer ${
                    settingsOpen || hasActiveSorting || hasActiveFilters
                      ? "border-[#E8C16D] bg-[#FEFAEE] text-[#6A4D1D] dark:border-[#F5C451]/40 dark:bg-[#F5C451]/10 dark:text-[#F5C451]"
                      : "border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-slate-600 dark:text-slate-300 hover:bg-[#FEFAEE]/60 dark:hover:bg-white/[0.05]"
                  }`}
                >
                  <SlidersHorizontal size={15} />
                </button>

                {settingsOpen && (
                  <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] shadow-xl z-50 overflow-hidden">
                    <div className="px-4 py-2.5 border-b border-[#F0EAE0] dark:border-white/[0.08] bg-[#FEFAEE]/70 dark:bg-[#080B11]/60">
                      <p className="text-xs font-bold text-[#0A0E1A] dark:text-white">
                        Table Settings
                      </p>
                    </div>

                    <div className="p-1.5 space-y-0.5">
                      <button
                        type="button"
                        disabled={!hasActiveSorting}
                        onClick={handleClearSorting}
                        className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors text-left ${
                          hasActiveSorting
                            ? "text-[#0A0E1A] dark:text-slate-100 hover:bg-[#FEFAEE] dark:hover:bg-[#131B2E] cursor-pointer"
                            : "text-slate-400 dark:text-slate-500 cursor-not-allowed"
                        }`}
                      >
                        <ArrowUpDown size={14} />
                        <span>Clear All Sorting</span>
                      </button>

                      <button
                        type="button"
                        disabled={!hasActiveFilters}
                        onClick={handleClearFilters}
                        className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors text-left ${
                          hasActiveFilters
                            ? "text-[#0A0E1A] dark:text-slate-100 hover:bg-[#FEFAEE] dark:hover:bg-[#131B2E] cursor-pointer"
                            : "text-slate-400 dark:text-slate-500 cursor-not-allowed"
                        }`}
                      >
                        <Filter size={14} />
                        <span>Clear All Filters</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Table View */}
          {viewMode === "table" ? (
            <div className="flex-1 min-h-0 max-h-[65dvh] lg:max-h-none w-full overflow-auto custom-scrollbar">
              <table className="w-full min-w-[780px] border-collapse text-left">
                <thead className="sticky top-0 z-10 bg-[#FEFAEE] dark:bg-[#080B11] text-xs font-bold tracking-wider text-[#6A4D1D] dark:text-[#E8C16D] border-b border-[#F5E6BE] dark:border-white/[0.08]">
                  <tr>
                    <th className="py-3 px-4 w-16 text-center border-r border-[#F0EAE0] dark:border-white/[0.06]">
                      No.
                    </th>
                    <th className="py-3 px-4 border-r border-[#F0EAE0] dark:border-white/[0.06]">
                      <button
                        type="button"
                        onClick={() => handleToggleSort("masterSku")}
                        className="inline-flex items-center gap-1.5 hover:text-[#0A0E1A] dark:hover:text-white cursor-pointer"
                      >
                        <span>Master SKU.</span>
                        {sortField === "masterSku" ? (
                          sortDir === "asc" ? (
                            <ArrowUp size={13} />
                          ) : (
                            <ArrowDown size={13} />
                          )
                        ) : (
                          <ArrowUpDown size={12} className="opacity-50" />
                        )}
                      </button>
                    </th>
                    <th className="py-3 px-4 border-r border-[#F0EAE0] dark:border-white/[0.06]">
                      Sizes.
                    </th>
                    <th className="py-3 px-4 text-right border-r border-[#F0EAE0] dark:border-white/[0.06]">
                      <button
                        type="button"
                        onClick={() => handleToggleSort("avgDealerRate")}
                        className="inline-flex items-center gap-1.5 ml-auto hover:text-[#0A0E1A] dark:hover:text-white cursor-pointer"
                      >
                        <span>Avg Dealer Rate.</span>
                        {sortField === "avgDealerRate" ? (
                          sortDir === "asc" ? (
                            <ArrowUp size={13} />
                          ) : (
                            <ArrowDown size={13} />
                          )
                        ) : (
                          <ArrowUpDown size={12} className="opacity-50" />
                        )}
                      </button>
                    </th>
                    <th className="py-3 px-4 text-right border-r border-[#F0EAE0] dark:border-white/[0.06]">
                      <button
                        type="button"
                        onClick={() => handleToggleSort("avgRetailRate")}
                        className="inline-flex items-center gap-1.5 ml-auto hover:text-[#0A0E1A] dark:hover:text-white cursor-pointer"
                      >
                        <span>Avg Retail Rate.</span>
                        {sortField === "avgRetailRate" ? (
                          sortDir === "asc" ? (
                            <ArrowUp size={13} />
                          ) : (
                            <ArrowDown size={13} />
                          )
                        ) : (
                          <ArrowUpDown size={12} className="opacity-50" />
                        )}
                      </button>
                    </th>
                    <th className="py-3 px-4 w-40 text-center" />
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#F0EAE0] dark:divide-white/[0.06] text-xs sm:text-[13px]">
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-slate-400">
                        Loading Product Rate Report...
                      </td>
                    </tr>
                  ) : paginatedRows.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-slate-500 dark:text-slate-400">
                        No products found.
                      </td>
                    </tr>
                  ) : (
                    paginatedRows.map((row, idx) => (
                      <tr
                        key={row.id}
                        className="hover:bg-[#FEFAEE]/60 dark:hover:bg-white/[0.03] transition-colors"
                      >
                        <td className="py-3 px-4 text-center text-slate-500 dark:text-slate-400 border-r border-[#F0EAE0] dark:border-white/[0.06]">
                          {(page - 1) * pageSize + idx + 1}
                        </td>
                        <td className="py-3 px-4 font-bold text-[#0A0E1A] dark:text-white border-r border-[#F0EAE0] dark:border-white/[0.06]">
                          {row.masterSku}
                        </td>
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-300 border-r border-[#F0EAE0] dark:border-white/[0.06]">
                          {row.sizes.join(", ")}
                        </td>
                        <td className="py-3 px-4 text-right font-semibold text-[#0A0E1A] dark:text-slate-100 border-r border-[#F0EAE0] dark:border-white/[0.06]">
                          {fmtRate(row.avgDealerRate)}
                        </td>
                        <td className="py-3 px-4 text-right font-semibold text-slate-500 dark:text-slate-300 border-r border-[#F0EAE0] dark:border-white/[0.06]">
                          {fmtRate(row.avgRetailRate)}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => openRateModal(row)}
                            className="inline-flex items-center justify-center px-3.5 py-1.5 rounded-full text-xs font-bold border border-[#E8C16D]/60 dark:border-white/[0.15] bg-[#FEFAEE] dark:bg-white/[0.05] text-[#6A4D1D] dark:text-slate-200 hover:bg-[#E8C16D] hover:text-[#0A0E1A] dark:hover:bg-[#F5C451] dark:hover:text-[#080B11] transition-colors cursor-pointer"
                          >
                            Set Sales Rate
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            /* Matrix View */
            <div className="flex-1 min-h-0 max-h-[65dvh] lg:max-h-none w-full overflow-auto custom-scrollbar">
              <table className="w-full min-w-[860px] border-collapse text-left">
                <thead className="sticky top-0 z-10 bg-[#FEFAEE] dark:bg-[#080B11] text-xs font-bold tracking-wider text-[#6A4D1D] dark:text-[#E8C16D] border-b border-[#F5E6BE] dark:border-white/[0.08]">
                  <tr>
                    <th
                      rowSpan={2}
                      className="py-3 px-4 w-14 text-center border-r border-[#F0EAE0] dark:border-white/[0.06]"
                    >
                      No.
                    </th>
                    <th
                      rowSpan={2}
                      className="py-3 px-4 min-w-[280px] border-r border-[#F0EAE0] dark:border-white/[0.06]"
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleSort("masterSku")}
                        className="inline-flex items-center gap-1.5 hover:text-[#0A0E1A] dark:hover:text-white cursor-pointer"
                      >
                        <span>Product SKU.</span>
                        {sortField === "masterSku" ? (
                          sortDir === "asc" ? (
                            <ArrowUp size={13} />
                          ) : (
                            <ArrowDown size={13} />
                          )
                        ) : (
                          <ArrowUpDown size={12} className="opacity-50" />
                        )}
                      </button>
                    </th>
                    {allSizes.map((sz) => (
                      <th
                        key={sz}
                        colSpan={2}
                        className="py-2 px-3 text-center border-b border-r border-[#F0EAE0] dark:border-white/[0.06]"
                      >
                        {sz}
                      </th>
                    ))}
                  </tr>
                  <tr className="text-[11px]">
                    {allSizes.map((sz) => (
                      <React.Fragment key={sz}>
                        <th className="py-2 px-3 text-right whitespace-nowrap border-r border-[#F0EAE0] dark:border-white/[0.06]">
                          Dealer Rate.
                        </th>
                        <th className="py-2 px-3 text-right whitespace-nowrap border-r border-[#F0EAE0] dark:border-white/[0.06]">
                          Retail Rate.
                        </th>
                      </React.Fragment>
                    ))}
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#F0EAE0] dark:divide-white/[0.06] text-xs sm:text-[13px]">
                  {loading ? (
                    <tr>
                      <td
                        colSpan={2 + allSizes.length * 2}
                        className="py-12 text-center text-slate-400"
                      >
                        Loading Product Rate Matrix...
                      </td>
                    </tr>
                  ) : paginatedRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={2 + allSizes.length * 2}
                        className="py-12 text-center text-slate-500 dark:text-slate-400"
                      >
                        No products found.
                      </td>
                    </tr>
                  ) : (
                    paginatedRows.map((row, idx) => (
                      <React.Fragment key={row.id}>
                        {/* Parent Master SKU Row */}
                        <tr className="bg-[#FEFAEE]/45 dark:bg-white/[0.03] hover:bg-[#FEFAEE]/80 dark:hover:bg-white/[0.05] transition-colors">
                          <td className="py-3 px-4 text-center text-slate-500 dark:text-slate-400 border-r border-[#F0EAE0] dark:border-white/[0.06]">
                            {(page - 1) * pageSize + idx + 1}
                          </td>
                          <td className="py-3 px-4 border-r border-[#F0EAE0] dark:border-white/[0.06]">
                            <div className="flex items-center justify-between gap-3">
                              <span className="font-bold text-[#0A0E1A] dark:text-white">
                                {row.masterSku}
                              </span>
                              <button
                                type="button"
                                onClick={() => openRateModal(row)}
                                className="shrink-0 inline-flex items-center px-3 py-1 rounded-full text-[11px] font-bold border border-[#E8C16D]/60 dark:border-white/[0.15] bg-white dark:bg-white/[0.06] text-[#6A4D1D] dark:text-slate-200 hover:bg-[#E8C16D] hover:text-[#0A0E1A] dark:hover:bg-[#F5C451] dark:hover:text-[#080B11] transition-colors cursor-pointer"
                              >
                                Set Sales Rate
                              </button>
                            </div>
                          </td>
                          {allSizes.map((sz) => {
                            const cell = row.rateBySize?.[sz];
                            return (
                              <React.Fragment key={sz}>
                                <td className="py-3 px-3 text-right font-semibold text-[#0A0E1A] dark:text-slate-100 whitespace-nowrap border-r border-[#F0EAE0] dark:border-white/[0.06]">
                                  {cell ? fmtRate(cell.dealerRate) : "-"}
                                </td>
                                <td className="py-3 px-3 text-right font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap border-r border-[#F0EAE0] dark:border-white/[0.06]">
                                  {cell ? fmtRate(cell.retailRate) : "-"}
                                </td>
                              </React.Fragment>
                            );
                          })}
                        </tr>

                        {/* Child Product SKU Rows */}
                        {row.children.map((child) => (
                          <tr
                            key={child.id}
                            className="hover:bg-[#FEFAEE]/30 dark:hover:bg-white/[0.02] transition-colors"
                          >
                            <td className="py-2.5 px-4 border-r border-[#F0EAE0] dark:border-white/[0.06]" />
                            <td className="py-2.5 px-4 pl-7 text-xs text-slate-600 dark:text-slate-400 border-r border-[#F0EAE0] dark:border-white/[0.06]">
                              {child.productSku}
                            </td>
                            {allSizes.map((sz) => {
                              const cell = child.rateBySize?.[sz];
                              return (
                                <React.Fragment key={sz}>
                                  <td className="py-2.5 px-3 text-right text-xs text-slate-700 dark:text-slate-200 whitespace-nowrap border-r border-[#F0EAE0] dark:border-white/[0.06]">
                                    {cell ? fmtRate(cell.dealerRate) : "-"}
                                  </td>
                                  <td className="py-2.5 px-3 text-right text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap border-r border-[#F0EAE0] dark:border-white/[0.06]">
                                    {cell ? fmtRate(cell.retailRate) : "-"}
                                  </td>
                                </React.Fragment>
                              );
                            })}
                          </tr>
                        ))}
                      </React.Fragment>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          <div className="shrink-0 border-t border-[#F1E8D0] bg-[#FEFAEE] dark:bg-[#080B11] px-4 sm:px-6 py-3 sm:py-3.5 dark:border-white/[0.08]">
            <Pagination
              page={page}
              totalPages={totalPages}
              totalRecords={totalRecords}
              pageSize={pageSize}
              itemName="master SKUs"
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

      {/* Set Sales Rates Modal (matches Product Gallery Cash modal dimensions on mobile) */}
      {rateModalRow && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-2 sm:p-5 font-sans"
          onClick={() => setRateModalRow(null)}
        >
          <div
            className="w-full max-w-2xl h-[82dvh] max-h-[620px] sm:h-auto sm:max-h-[84vh] rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] text-[#0A0E1A] dark:text-white shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="shrink-0 flex items-start justify-between gap-3 border-b border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] px-4 sm:px-6 py-3.5 sm:py-5">
              <div>
                <h2 className="text-base sm:text-xl font-bold text-[#0A0E1A] dark:text-[#F5C451]">
                  ₹ Set Sales Rates
                </h2>
                <p className="mt-0.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  Configure dealer and retail rates for this master SKU -{" "}
                  <span className="font-semibold text-[#0A0E1A] dark:text-white">
                    {rateModalRow.masterSku}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRateModalRow(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/[0.08] transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form name="product-rate-report-view-form"
              onSubmit={handleSaveSalesRate}
              className="flex-1 min-h-0 flex flex-col overflow-hidden"
            >
              {/* Scrollable Modal Body */}
              <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-4 sm:p-6 space-y-4">
                {/* Product Details */}
                <div className="space-y-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#B88728] dark:text-[#E8C16D]">
                    Product Details
                  </h3>
                  <div className="space-y-2 text-xs sm:text-sm">
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-slate-500 dark:text-slate-400">Master SKU</span>
                      <span className="font-bold text-[#0A0E1A] dark:text-white">
                        {rateModalRow.masterSku}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-slate-500 dark:text-slate-400">Sizes</span>
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#FEFAEE] dark:bg-white/[0.06] text-[#6A4D1D] dark:text-slate-200 border border-[#E7E0D2] dark:border-white/[0.1]">
                        {sizeRatesDraft.length}{" "}
                        {sizeRatesDraft.length === 1 ? "size" : "sizes"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Info Notice */}
                <div className="flex items-start gap-3 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/70 dark:bg-[#080B11] p-3.5 text-xs text-slate-600 dark:text-slate-300">
                  <Database
                    size={16}
                    className="mt-0.5 shrink-0 text-[#B88728] dark:text-[#E8C16D]"
                  />
                  <ul className="list-disc pl-4 space-y-1">
                    <li>
                      Changes will affect all sub-products of this master sku -{" "}
                      <span className="font-semibold text-[#0A0E1A] dark:text-white">
                        {rateModalRow.masterSku}
                      </span>
                    </li>
                    <li>Select one size as the default using the checkbox</li>
                  </ul>
                </div>

                {/* Size-wise Rates Table */}
                <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] overflow-hidden">
                  <div className="w-full h-[220px] sm:h-[260px] overflow-auto custom-scrollbar">
                    <table className="w-full min-w-[480px] border-collapse text-left">
                      <thead className="sticky top-0 z-10 bg-[#FEFAEE] dark:bg-[#080B11] text-xs font-bold text-[#6A4D1D] dark:text-[#E8C16D] border-b border-[#F5E6BE] dark:border-white/[0.08]">
                        <tr>
                          <th className="py-2.5 px-3 w-12 text-center border-r border-[#F0EAE0] dark:border-white/[0.06]">
                            No.
                          </th>
                          <th className="py-2.5 px-3 border-r border-[#F0EAE0] dark:border-white/[0.06]">
                            Size
                          </th>
                          <th className="py-2.5 px-3 text-right border-r border-[#F0EAE0] dark:border-white/[0.06]">
                            Dealer Rate (₹)
                          </th>
                          <th className="py-2.5 px-3 text-right border-r border-[#F0EAE0] dark:border-white/[0.06]">
                            Retail Rate (₹)
                          </th>
                          <th className="py-2.5 px-3 text-center w-24">Is Default</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F0EAE0] dark:divide-white/[0.06] text-xs">
                        {sizeRatesDraft.map((item, idx) => (
                          <tr
                            key={item.size}
                            className="bg-white dark:bg-[#0F1626] hover:bg-[#FEFAEE]/40 dark:hover:bg-white/[0.02]"
                          >
                            <td className="py-2.5 px-3 text-center text-slate-500 dark:text-slate-400 border-r border-[#F0EAE0] dark:border-white/[0.06]">
                              {idx + 1}
                            </td>
                            <td className="py-2.5 px-3 font-bold text-[#0A0E1A] dark:text-white border-r border-[#F0EAE0] dark:border-white/[0.06]">
                              {item.size}
                            </td>
                            <td className="py-2 px-3 border-r border-[#F0EAE0] dark:border-white/[0.06]">
                              <input aria-label="Enter number"
                                type="number"
                                step="0.01"
                                min="0"
                                value={item.dealerRate}
                                onChange={(e) =>
                                  handleSizeRateChange(idx, "dealerRate", e.target.value)
                                }
                                className="w-full min-w-[90px] h-9 px-3 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-right text-xs font-semibold text-[#0A0E1A] dark:text-white outline-none focus:ring-2 focus:ring-[#E8C16D]/40 focus:border-[#E8C16D]"
                              />
                            </td>
                            <td className="py-2 px-3 border-r border-[#F0EAE0] dark:border-white/[0.06]">
                              <input aria-label="Enter number"
                                type="number"
                                step="0.01"
                                min="0"
                                value={item.retailRate}
                                onChange={(e) =>
                                  handleSizeRateChange(idx, "retailRate", e.target.value)
                                }
                                className="w-full min-w-[90px] h-9 px-3 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-right text-xs font-semibold text-[#0A0E1A] dark:text-white outline-none focus:ring-2 focus:ring-[#E8C16D]/40 focus:border-[#E8C16D]"
                              />
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <input aria-label="Select item"
                                type="checkbox"
                                checked={item.isDefault}
                                onChange={() => handleSelectDefaultSize(idx)}
                                className="h-4 w-4 rounded accent-[#0A0E1A] dark:accent-[#F5C451] cursor-pointer"
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* Sticky Modal Footer */}
              <div className="shrink-0 flex items-center justify-end gap-2.5 border-t border-[#E7E0D2] dark:border-white/[0.08] bg-white/95 dark:bg-[#0F1626]/95 px-4 sm:px-6 py-3 sm:py-4">
                <button
                  type="button"
                  onClick={() => setRateModalRow(null)}
                  className="px-4 h-10 rounded-xl border border-[#E2E5EA] dark:border-white/[0.1] bg-white dark:bg-white/[0.04] text-xs font-bold text-[#0A0E1A] dark:text-slate-200 hover:bg-[#F8F8F8] dark:hover:bg-white/[0.08] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingRate}
                  className="inline-flex items-center gap-1.5 px-5 h-10 rounded-xl bg-[#E8C16D] hover:bg-[#d8b05c] dark:bg-[#F5C451] dark:hover:bg-[#e5b540] text-[#0A0E1A] text-xs font-bold shadow-sm transition-colors cursor-pointer disabled:opacity-60"
                >
                  <CheckCircle2 size={14} />
                  {savingRate ? "Saving..." : "Save Rates"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
