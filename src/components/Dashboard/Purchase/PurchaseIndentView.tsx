"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import ExcelJS from "exceljs";
import {
  Check,
  Download,
  FileText,
  Filter,
  History,
  Loader2,
  RotateCcw,
  Search,
  ShieldCheck,
  ShoppingCart,
  X,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import Pagination from "@/components/ui/Pagination";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import {
  PurchaseIndentHistoryRow,
  PurchaseIndentItem,
  purchaseIndentService,
} from "./services/purchaseIndent.service";

function fmtDate(val?: string | null): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val).slice(0, 10);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${dd}-${mm}-${d.getFullYear()}`;
}

function fmtMoney(n: number): string {
  return `₹ ${Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function PurchaseIndentView() {
  const router = useRouter();
  const [items, setItems] = useState<PurchaseIndentItem[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const [skuFilter, setSkuFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [allProducts, setAllProducts] = useState(false);
  const [globalSearch, setGlobalSearch] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  const [historySku, setHistorySku] = useState<string | null>(null);
  const [historyRows, setHistoryRows] = useState<PurchaseIndentHistoryRow[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const data = await purchaseIndentService.getAll();
      setItems(Array.isArray(data.items) ? data.items : []);
      setCategories(Array.isArray(data.categories) ? data.categories : []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load indent items");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const categoryOptions = useMemo(
    () => [
      { value: "", label: "All Categories" },
      ...categories.map((c) => ({ value: c, label: c })),
    ],
    [categories]
  );

  const filtered = useMemo(() => {
    const skuQ = skuFilter.trim().toLowerCase();
    const gQ = globalSearch.trim().toLowerCase();

    return items.filter((it) => {
      if (!allProducts) {
        const needsReorder =
          it.currentStock < it.roStock || it.currentStock < 0;
        if (!needsReorder) return false;
      }
      if (skuQ && !it.productSku.toLowerCase().includes(skuQ)) return false;
      if (categoryFilter && it.category !== categoryFilter) return false;
      if (gQ) {
        const hay = `${it.productSku} ${it.productName} ${it.category}`.toLowerCase();
        if (!hay.includes(gQ)) return false;
      }
      return true;
    });
  }, [items, allProducts, skuFilter, categoryFilter, globalSearch]);

  useEffect(() => {
    setPage(1);
  }, [allProducts, skuFilter, categoryFilter, globalSearch]);

  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  const selectedList = useMemo(
    () => Object.keys(selectedIds).filter((id) => selectedIds[id]),
    [selectedIds]
  );

  const allPageSelected =
    pageRows.length > 0 && pageRows.every((r) => Boolean(selectedIds[r.id]));

  const toggleAllOnPage = () => {
    const nextVal = !allPageSelected;
    setSelectedIds((prev) => {
      const next = { ...prev };
      for (const r of pageRows) next[r.id] = nextVal;
      return next;
    });
  };

  const handleOpenHistory = async (sku: string) => {
    setHistorySku(sku);
    setHistoryRows([]);
    setHistoryLoading(true);
    try {
      const rows = await purchaseIndentService.getHistory(sku);
      setHistoryRows(Array.isArray(rows) ? rows : []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load history");
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleDownloadExcel = async () => {
    const exportRows =
      selectedList.length > 0
        ? filtered.filter((r) => Boolean(selectedIds[r.id]))
        : filtered;

    if (exportRows.length === 0) {
      toast.error("No records to download.");
      return;
    }

    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Indent");

    ws.columns = [
      { header: "Sr.No", key: "srNo", width: 8 },
      { header: "Product SKU", key: "productSku", width: 32 },
      { header: "Product Name", key: "productName", width: 34 },
      { header: "CurrentStock", key: "currentStock", width: 15 },
      { header: "Re-Order Level Stock", key: "roStock", width: 22 },
    ];

    const headerRow = ws.getRow(1);
    headerRow.eachCell((cell) => {
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF4F81BD" },
      };
      cell.font = {
        bold: true,
        color: { argb: "FFFFFFFF" },
        size: 11,
      };
      cell.alignment = { vertical: "middle" };
    });

    exportRows.forEach((r, i) => {
      ws.addRow({
        srNo: i + 1,
        productSku: r.productSku,
        productName: r.productName,
        currentStock: r.currentStock,
        roStock: r.roStock,
      });
    });

    const buf = await wb.xlsx.writeBuffer();
    const blob = new Blob([buf], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `purchase-indent-${new Date().toISOString().slice(0, 10)}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Downloaded ${exportRows.length} indent record(s).`);
  };

  const resetFilters = () => {
    setSkuFilter("");
    setCategoryFilter("");
    setAllProducts(false);
    setGlobalSearch("");
    setSelectedIds({});
    void loadData();
  };

  return (
    <DashboardLayout fitViewport title="Indent">
      <div className="h-full min-h-0 flex flex-col gap-3 overflow-hidden font-sans min-w-0 w-full">
        {/* Header Card */}
        <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 sm:p-5 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="grid h-10 w-10 sm:h-11 sm:w-11 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/40 shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h1 className="text-base sm:text-xl font-black text-[#0A0E1A] dark:text-white tracking-tight truncate">
                  Indent
                </h1>
                <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 truncate">
                  Purchase / Indent • Reorder &amp; low stock overview
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleDownloadExcel}
              className="inline-flex items-center gap-1.5 h-9 sm:h-10 px-3 sm:px-4 rounded-xl bg-[#E8C16D] hover:bg-[#d4af5a] dark:bg-[#F5C451] dark:hover:bg-[#e5b33d] text-[#0A0E1A] text-xs sm:text-sm font-bold shadow-sm transition cursor-pointer shrink-0"
            >
              <Download className="w-4 h-4" />
              <span>Download</span>
            </button>
          </div>
        </section>

        {/* Filter Bar */}
        <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3 sm:p-3.5 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2">
            <div
              className={`${
                filtersOpen ? "flex flex-col gap-2" : "hidden"
              } sm:flex sm:flex-row sm:flex-wrap sm:items-center sm:gap-2`}
            >
              <div className="hidden xl:grid h-10 w-10 shrink-0 place-items-center rounded-full border border-[#E8C16D]/60 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]">
                <Filter className="h-4 w-4" />
              </div>

              <label className="relative w-full sm:w-48">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  value={skuFilter}
                  onChange={(e) => setSkuFilter(e.target.value)}
                  placeholder="Product SKU"
                  className="h-10 w-full pl-8 pr-3 rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-xs text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                />
              </label>

              <div className="w-full sm:w-48">
                <ThemeSelectDropdown
                  value={categoryFilter}
                  onChange={setCategoryFilter}
                  options={categoryOptions}
                  searchable
                  searchPlaceholder="Search category..."
                  usePortal
                  className="w-full"
                  buttonClassName="h-10 w-full justify-between rounded-full border-[#E7E0D2] bg-white px-3 text-xs font-semibold text-[#0A0E1A] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white"
                />
              </div>

              <button
                type="button"
                onClick={() => setAllProducts((prev) => !prev)}
                className="inline-flex items-center gap-2 h-10 px-3.5 rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-xs font-semibold text-[#0A0E1A] dark:text-white cursor-pointer select-none w-full sm:w-auto"
              >
                <span
                  className={`h-4 w-4 rounded flex items-center justify-center border ${
                    allProducts
                      ? "bg-[#E8C16D] border-[#E8C16D] text-[#0A0E1A]"
                      : "border-slate-300 dark:border-white/25 bg-white dark:bg-transparent"
                  }`}
                >
                  {allProducts && <Check className="w-3 h-3 stroke-[3]" />}
                </span>
                <span>All Products</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:ml-auto w-full sm:w-auto justify-end">
              <label className="relative w-full sm:w-44">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  placeholder="Global search..."
                  className="h-9 sm:h-10 w-full pl-8 pr-3 rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-xs text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                />
              </label>

              <button
                type="button"
                onClick={() => setFiltersOpen((o) => !o)}
                className="inline-flex sm:hidden h-9 flex-1 items-center justify-center gap-1.5 rounded-full border border-[#E8C16D] bg-[#E8C16D] px-3 text-xs font-bold text-[#0A0E1A] cursor-pointer"
              >
                <Filter className="h-3.5 w-3.5" />
                <span>Filters</span>
              </button>

              <div className="h-9 sm:h-10 px-3 sm:px-3.5 rounded-full border border-[#E8C16D]/50 bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] text-[11px] sm:text-xs font-bold flex items-center whitespace-nowrap">
                Total Records : {filtered.length}
              </div>

              <button
                type="button"
                onClick={resetFilters}
                title="Reset & Refresh"
                className="grid h-9 w-9 sm:h-10 sm:w-10 shrink-0 place-items-center rounded-full border border-rose-200 bg-rose-50 text-rose-500 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:hover:bg-rose-500/20 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>
          </div>
        </section>

        {/* Table + Pagination */}
        <section className="flex-1 min-h-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden flex flex-col">
          <div className="flex-1 min-h-0 overflow-auto custom-scrollbar">
            <table className="w-full text-left border-collapse min-w-[780px] text-xs sm:text-sm">
              <thead className="sticky top-0 z-10">
                <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-[11px] sm:text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap">
                  <th className="py-3 px-3 w-12 text-center">No.</th>
                  <th className="py-3 px-3">Product SKU.</th>
                  <th className="py-3 px-3 text-right">Current Stock</th>
                  <th className="py-3 px-3 text-right">RO Stock</th>
                  <th className="py-3 px-3 text-center">Purchase History</th>
                  <th className="py-3 px-4 w-24 text-center">
                    <button
                      type="button"
                      onClick={toggleAllOnPage}
                      className="inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span
                        className={`h-4 w-4 rounded flex items-center justify-center border ${
                          allPageSelected
                            ? "bg-[#E8C16D] border-[#E8C16D] text-[#0A0E1A]"
                            : "border-slate-300 dark:border-white/25 bg-white dark:bg-transparent"
                        }`}
                      >
                        {allPageSelected && <Check className="w-3 h-3 stroke-[3]" />}
                      </span>
                      <span>Select</span>
                    </button>
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="py-16 text-center text-slate-400">
                      Loading indent items...
                    </td>
                  </tr>
                ) : pageRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-16 text-center">
                      <div className="flex flex-col items-center justify-center gap-2 text-slate-400">
                        <div className="grid h-11 w-11 place-items-center rounded-2xl border border-[#E8C16D]/30 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]">
                          <FileText className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-semibold">No data available</span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  pageRows.map((row, idx) => {
                    const checked = Boolean(selectedIds[row.id]);
                    const isLow = row.currentStock < row.roStock || row.currentStock < 0;
                    return (
                      <tr
                        key={row.id}
                        className="hover:bg-[#FFF9EC]/40 dark:hover:bg-white/[0.02]"
                      >
                        <td className="py-3 px-3 text-center text-slate-500">
                          {(page - 1) * pageSize + idx + 1}
                        </td>
                        <td className="py-3 px-3">
                          <div className="text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-white">
                            <span className="text-slate-400 font-semibold mr-1">
                              Product SKU.
                            </span>
                            {row.productSku}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            <span className="font-semibold mr-1">Product Name.</span>
                            {row.productName}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            <span className="font-semibold mr-1">Category.</span>
                            {row.category || "-"}
                          </div>
                        </td>
                        <td
                          className={`py-3 px-3 text-right font-mono font-bold tabular-nums ${
                            isLow
                              ? "text-rose-500"
                              : "text-emerald-600 dark:text-emerald-400"
                          }`}
                        >
                          {Number(row.currentStock || 0).toFixed(3)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums text-[#0A0E1A] dark:text-slate-200">
                          {row.roStock}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => void handleOpenHistory(row.productSku)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#B88728] dark:text-[#E8C16D] hover:underline cursor-pointer"
                          >
                            <History className="w-3.5 h-3.5" />
                            <span>Purchase History</span>
                          </button>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedIds((prev) => ({
                                ...prev,
                                [row.id]: !prev[row.id],
                              }))
                            }
                            className={`mx-auto h-4 w-4 rounded flex items-center justify-center border cursor-pointer ${
                              checked
                                ? "bg-[#E8C16D] border-[#E8C16D] text-[#0A0E1A]"
                                : "border-slate-300 dark:border-white/25"
                            }`}
                          >
                            {checked && <Check className="w-3 h-3 stroke-[3]" />}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <Pagination
            page={page}
            totalPages={Math.max(1, Math.ceil(filtered.length / pageSize))}
            totalRecords={filtered.length}
            pageSize={pageSize}
            itemName="entries"
            variant="theme"
            onPageChange={setPage}
            onPageSizeChange={(size: number) => {
              setPageSize(size);
              setPage(1);
            }}
            className="shrink-0 border-t border-[#E7E0D2]/70 bg-[#FEFAEE]/40 px-3 py-3 dark:border-white/[0.08] dark:bg-[#080B11]/40 sm:px-6"
          />
        </section>
      </div>

      {/* Floating Selection Bar */}
      {selectedList.length > 0 && (
        <div className="pointer-events-none fixed inset-x-0 bottom-5 z-40 flex justify-center px-4">
          <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-[#E7E0D2] bg-white/95 px-4 py-2 shadow-2xl backdrop-blur-md dark:border-white/[0.12] dark:bg-[#121620]/95">
            <span className="text-xs font-bold text-[#0A0E1A] dark:text-white">
              {selectedList.length} selected
            </span>
            <button
              type="button"
              onClick={() => setSelectedIds({})}
              className="grid h-5 w-5 place-items-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-[#0A0E1A] dark:hover:bg-white/[0.08] dark:hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
            <div className="h-5 w-px bg-[#E7E0D2] dark:bg-white/[0.1]" />
            <button
              type="button"
              onClick={() => router.push("/dashboard/purchase/finish-goods/order")}
              className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-[#E8C16D] hover:bg-[#d4af5a] px-3 text-xs font-bold text-[#0A0E1A] cursor-pointer"
            >
              <ShoppingCart className="h-3.5 w-3.5" />
              <span>Create Purchase Order</span>
            </button>
          </div>
        </div>
      )}

      {/* Purchase History Modal */}
      {historySku && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
          onClick={() => setHistorySku(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-[#E7E0D2] dark:border-white/[0.08] flex items-center justify-between">
              <div>
                <h2 className="text-sm sm:text-base font-black text-[#0A0E1A] dark:text-white">
                  Purchase History
                </h2>
                <p className="text-xs font-mono text-[#B88728] dark:text-[#E8C16D]">
                  {historySku}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistorySku(null)}
                className="grid h-8 w-8 place-items-center rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-[65vh] overflow-auto p-4">
              {historyLoading ? (
                <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-400">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Loading purchase history...</span>
                </div>
              ) : historyRows.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  No purchase history found for {historySku}.
                </div>
              ) : (
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#E7E0D2] dark:border-white/[0.08] text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                      <th className="py-2 px-3">Order No.</th>
                      <th className="py-2 px-3">Date.</th>
                      <th className="py-2 px-3">Party.</th>
                      <th className="py-2 px-3 text-right">Qty.</th>
                      <th className="py-2 px-3 text-right">Rate.</th>
                      <th className="py-2 px-3 text-right">Amount.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                    {historyRows.map((h, i) => (
                      <tr key={i}>
                        <td className="py-2 px-3 font-mono font-bold">{h.docNo}</td>
                        <td className="py-2 px-3">{fmtDate(h.docDate)}</td>
                        <td className="py-2 px-3 font-semibold">{h.partyName}</td>
                        <td className="py-2 px-3 text-right font-mono">{h.qty}</td>
                        <td className="py-2 px-3 text-right font-mono">
                          {fmtMoney(h.rate)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold">
                          {fmtMoney(h.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
