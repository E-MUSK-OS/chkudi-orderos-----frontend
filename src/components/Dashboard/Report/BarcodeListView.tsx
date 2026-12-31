"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import ExcelJS from "exceljs";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import Pagination from "@/components/ui/Pagination";
import {
  Check,
  Columns3,
  Copy,
  Download,
  Loader2,
  RotateCcw,
  ScanBarcode,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import {
  barcodeListService,
  type BarcodeListFilterOptions,
  type BarcodeListItem,
} from "./services/barcodeList.service";
import { downloadWorkbook } from "./components/departmentStatus/departmentStatusUtils";
import MissingBarcodeModal from "./components/barcodeList/MissingBarcodeModal";

type ColumnKey =
  | "lotNo"
  | "productSku"
  | "bundleNo"
  | "bundleQty"
  | "bundleBarcode"
  | "productBarcode"
  | "printStatus"
  | "status";

const ALL_COLUMNS: { key: ColumnKey; label: string }[] = [
  { key: "lotNo", label: "Lot No." },
  { key: "productSku", label: "Product SKU." },
  { key: "bundleNo", label: "Bundle No." },
  { key: "bundleQty", label: "Bundle Qty." },
  { key: "bundleBarcode", label: "Bundle Barcode." },
  { key: "productBarcode", label: "Product Barcode." },
  { key: "printStatus", label: "Print Status." },
  { key: "status", label: "Status." },
];

export default function BarcodeListView() {
  const [items, setItems] = useState<BarcodeListItem[]>([]);
  const [filterOptions, setFilterOptions] = useState<BarcodeListFilterOptions>({
    lotNumbers: [],
    productSkus: [],
    lotSkuMap: {},
  });
  const [loading, setLoading] = useState<boolean>(false);
  const [exporting, setExporting] = useState<boolean>(false);

  // Filter inputs
  const [lotNo, setLotNo] = useState<string>("");
  const [productSku, setProductSku] = useState<string>("");
  const [bundleScan, setBundleScan] = useState<string>("");
  const [productScan, setProductScan] = useState<string>("");

  // Applied filters
  const [appliedFilters, setAppliedFilters] = useState({
    lotNo: "",
    productSku: "",
    bundleBarcode: "",
    productBarcode: "",
  });

  // Table UI state
  const [visibleCols, setVisibleCols] = useState<Record<ColumnKey, boolean>>({
    lotNo: true,
    productSku: true,
    bundleNo: true,
    bundleQty: true,
    bundleBarcode: true,
    productBarcode: true,
    printStatus: true,
    status: true,
  });
  const [colsOpen, setColsOpen] = useState<boolean>(false);
  const colsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!colsOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (colsRef.current && !colsRef.current.contains(e.target as Node)) {
        setColsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [colsOpen]);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(20);
  const [missingModalOpen, setMissingModalOpen] = useState<boolean>(false);
  const [hasSearched, setHasSearched] = useState<boolean>(false);

  // Initial load: fetch only dropdown filterOptions without showing table rows
  useEffect(() => {
    let active = true;
    barcodeListService
      .getList()
      .then((res) => {
        if (active && res?.filterOptions) {
          setFilterOptions(res.filterOptions);
        }
      })
      .catch((err) => {
        if (active) {
          toast.error(err instanceof Error ? err.message : "Failed to load filter options.");
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const skuOptions = useMemo(() => {
    if (lotNo && filterOptions.lotSkuMap?.[lotNo]) {
      return filterOptions.lotSkuMap[lotNo];
    }
    return filterOptions.productSkus || [];
  }, [filterOptions, lotNo]);

  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedItems = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return items.slice(start, start + pageSize);
  }, [items, safePage, pageSize]);

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const nextFilters = {
      lotNo,
      productSku,
      bundleBarcode: bundleScan.trim(),
      productBarcode: productScan.trim(),
    };
    setAppliedFilters(nextFilters);
    setHasSearched(true);
    setItems([]);
    setLoading(true);
    setPage(1);
    try {
      const res = await barcodeListService.getList(nextFilters);
      setItems(res.items || []);
      if (res.filterOptions) {
        setFilterOptions(res.filterOptions);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load barcode list.");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setHasSearched(false);
    setLoading(false);
    setItems([]);
    setPage(1);
    setLotNo("");
    setProductSku("");
    setBundleScan("");
    setProductScan("");
    setAppliedFilters({
      lotNo: "",
      productSku: "",
      bundleBarcode: "",
      productBarcode: "",
    });
  };

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      toast.success(`Copied ${text}`);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1400);
    } catch {
      toast.error("Unable to copy to clipboard");
    }
  };

  const handleTogglePrintStatus = async (row: BarcodeListItem) => {
    const nextStatus = row.printStatus === "Printed" ? "Not Printed" : "Printed";
    try {
      await barcodeListService.updatePrintStatus(row.id, nextStatus);
      setItems((prev) =>
        prev.map((i) =>
          i.id === row.id ? { ...i, printStatus: nextStatus } : i
        )
      );
      toast.success(`Updated print status to ${nextStatus}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update print status");
    }
  };

  const handleModalItemUpdated = (
    targetLot: string,
    targetBundle: string,
    scannedBarcodes: string[]
  ) => {
    setItems((prev) =>
      prev.map((i) =>
        i.lotNo === targetLot && i.bundleNo === targetBundle
          ? { ...i, scannedBarcodes }
          : i
      )
    );
  };

  const handleDownloadExcel = async () => {
    if (!items.length) {
      toast.error("No barcode rows to export.");
      return;
    }
    setExporting(true);
    try {
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet("Barcode List");

      const headers = [
        "Lot No",
        "Product SKU",
        "Bundle No",
        "Bundle Qty",
        "Bundle Barcode",
        "Product Barcode",
        "Is Printed",
        "Is Returned",
        "Current Stage",
      ];

      const headerRow = ws.addRow(headers);
      headerRow.eachCell((cell) => {
        cell.font = { bold: true, color: { argb: "FF000000" }, size: 11 };
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FF9BC2E6" },
        };
        cell.border = {
          top: { style: "thin", color: { argb: "FFD1D5DB" } },
          bottom: { style: "thin", color: { argb: "FFD1D5DB" } },
          left: { style: "thin", color: { argb: "FFD1D5DB" } },
          right: { style: "thin", color: { argb: "FFD1D5DB" } },
        };
        cell.alignment = { vertical: "middle", horizontal: "left" };
      });
      headerRow.height = 22;

      let totalBundleQty = 0;
      items.forEach((row, idx) => {
        const prev = idx > 0 ? items[idx - 1] : null;
        const showGroupInfo =
          !prev || prev.lotNo !== row.lotNo || prev.productSku !== row.productSku;
        const qty = Number(row.bundleQty || 0);
        totalBundleQty += qty;
        const isPrinted = row.printStatus === "Printed" ? "TRUE" : "FALSE";
        const isReturned = /returned|stock in|completed/i.test(row.status || "")
          ? "TRUE"
          : "FALSE";

        const r = ws.addRow([
          showGroupInfo ? row.lotNo : "",
          showGroupInfo ? row.productSku : "",
          row.bundleNo,
          qty,
          row.bundleBarcode,
          row.productBarcode,
          isPrinted,
          isReturned,
          row.status,
        ]);
        r.eachCell((cell, colNumber) => {
          cell.font = { color: { argb: "FF000000" }, size: 11 };
          cell.border = {
            top: { style: "thin", color: { argb: "FFE5E7EB" } },
            bottom: { style: "thin", color: { argb: "FFE5E7EB" } },
            left: { style: "thin", color: { argb: "FFE5E7EB" } },
            right: { style: "thin", color: { argb: "FFE5E7EB" } },
          };
          cell.alignment = {
            vertical: "middle",
            horizontal: colNumber === 4 ? "right" : "left",
          };
        });
      });

      const totalRow = ws.addRow([
        "TOTAL",
        "",
        "",
        totalBundleQty,
        "",
        "",
        "",
        "",
        "",
      ]);
      totalRow.eachCell((cell, colNumber) => {
        cell.font = { bold: true, color: { argb: "FF000000" }, size: 11 };
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFD9D9D9" },
        };
        cell.border = {
          top: { style: "thin", color: { argb: "FF000000" } },
          bottom: { style: "double", color: { argb: "FF000000" } },
        };
        cell.alignment = {
          vertical: "middle",
          horizontal: colNumber === 4 ? "right" : "left",
        };
      });
      totalRow.height = 22;

      ws.columns = [
        { width: 14 },
        { width: 26 },
        { width: 14 },
        { width: 13 },
        { width: 18 },
        { width: 18 },
        { width: 12 },
        { width: 13 },
        { width: 24 },
      ];

      await downloadWorkbook(wb, "barcode-list-report.xlsx");
      toast.success("Excel downloaded.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to export Excel.");
    } finally {
      setExporting(false);
    }
  };

  const startEntry = items.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endEntry = Math.min(items.length, safePage * pageSize);

  return (
    <DashboardLayout title="Barcode List">
      <div className="h-[calc(100vh-140px)] flex flex-col gap-3 overflow-hidden w-full">
        {/* Top Header + Filter Bar (OrderOS Card Style) */}
        <section className="shrink-0 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] px-4 py-3 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-lg sm:text-xl font-black text-[#0A0E1A] dark:text-white tracking-tight">
                Barcode List
              </h1>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                Lot Bundle Barcode Details
              </p>
            </div>

            {hasSearched && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMissingModalOpen(true)}
                  className="h-9 px-3.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white inline-flex items-center gap-2 cursor-pointer hover:border-[#E8C16D] transition-colors"
                >
                  <ScanBarcode className="w-3.5 h-3.5 text-[#B45309] dark:text-[#E8C16D]" />
                  <span>Missing Barcode</span>
                </button>

                <button
                  type="button"
                  disabled={exporting || items.length === 0}
                  onClick={handleDownloadExcel}
                  className="h-9 px-4 rounded-xl bg-[#E8C16D] text-[#0A0E1A] text-xs font-bold inline-flex items-center gap-2 cursor-pointer hover:brightness-95 disabled:opacity-50 transition-all"
                >
                  {exporting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  <span>Download Excel</span>
                </button>
              </div>
            )}
          </div>

          <form
            onSubmit={handleSearch}
            className="flex flex-wrap items-center gap-2.5 pt-2.5 border-t border-[#E7E0D2]/70 dark:border-white/[0.06]"
          >
            <div className="w-48">
              <ThemeSelectDropdown
                value={lotNo}
                onChange={(v) => {
                  setLotNo(v);
                  setProductSku("");
                }}
                options={[
                  { value: "", label: "Select Lot No..." },
                  ...(filterOptions.lotNumbers || []).map((l) => ({
                    value: l,
                    label: l,
                  })),
                ]}
                placeholder="Select Lot No..."
                searchable
                usePortal
                className="w-full"
                buttonClassName="h-9 w-full justify-between rounded-xl border-[#E7E0D2] bg-[#FAF8F3] px-3 text-xs font-bold text-[#0A0E1A] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
              />
            </div>

            <div className="w-56">
              <ThemeSelectDropdown
                value={productSku}
                onChange={setProductSku}
                options={[
                  { value: "", label: "Select SKU..." },
                  ...skuOptions.map((s) => ({ value: s, label: s })),
                ]}
                placeholder="Select SKU..."
                searchable
                usePortal
                className="w-full"
                buttonClassName="h-9 w-full justify-between rounded-xl border-[#E7E0D2] bg-[#FAF8F3] px-3 text-xs font-bold text-[#0A0E1A] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
              />
            </div>

            <div className="relative w-44">
              <ScanBarcode className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={bundleScan}
                onChange={(e) => setBundleScan(e.target.value)}
                placeholder="Scan bundle..."
                className="h-9 w-full rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] pl-8 pr-3 text-xs font-bold text-[#0A0E1A] dark:text-white placeholder:font-bold placeholder:text-slate-600 dark:placeholder:text-slate-400 outline-none focus:border-[#E8C16D]"
              />
            </div>

            <div className="relative w-44">
              <ScanBarcode className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={productScan}
                onChange={(e) => setProductScan(e.target.value)}
                placeholder="Scan product..."
                className="h-9 w-full rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] pl-8 pr-3 text-xs font-bold text-[#0A0E1A] dark:text-white placeholder:font-bold placeholder:text-slate-600 dark:placeholder:text-slate-400 outline-none focus:border-[#E8C16D]"
              />
            </div>

            <button
              type="submit"
              className="h-9 px-4 rounded-xl bg-[#E8C16D] text-[#0A0E1A] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:brightness-95 transition-all"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Search</span>
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="h-9 px-3.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white inline-flex items-center gap-1.5 cursor-pointer hover:border-[#E8C16D]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>

            {hasSearched && (
              <div ref={colsRef} className="relative ml-auto">
                <button
                  type="button"
                  onClick={() => setColsOpen((v) => !v)}
                  className="h-9 px-3 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white inline-flex items-center gap-1.5 cursor-pointer hover:border-[#E8C16D]"
                >
                  <Columns3 className="w-3.5 h-3.5" />
                  <span>Columns</span>
                </button>

                {colsOpen && (
                  <div className="absolute right-0 mt-1.5 w-48 rounded-xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#0F1626] shadow-xl p-2 z-30">
                    {ALL_COLUMNS.map((c) => (
                      <label
                        key={c.key}
                        className="flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs text-[#0A0E1A] dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={visibleCols[c.key]}
                          onChange={(e) =>
                            setVisibleCols((prev) => ({
                              ...prev,
                              [c.key]: e.target.checked,
                            }))
                          }
                          className="accent-[#E8C16D]"
                        />
                        <span>{c.label}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            )}
          </form>
        </section>

        {/* Main Table Card */}
        <section className="flex-1 min-h-0 flex flex-col rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden">
          {!hasSearched ? (
            <div className="flex-1 flex flex-col items-center justify-center text-slate-700 dark:text-slate-400 gap-3 p-8">
              <Search className="w-7 h-7 opacity-75" />
              <p className="text-xs font-bold">
                Use the filters above and click Search to load data.
              </p>
            </div>
          ) : (
          <>
          <div className="flex-1 min-h-0 overflow-auto dark:[color-scheme:dark]">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 z-10">
                <tr className="border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] text-xs sm:text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                  <th className="py-3 px-4 w-14">
                    No.
                  </th>
                  {visibleCols.lotNo && (
                    <th className="py-3 px-4">
                      Lot No.
                    </th>
                  )}
                  {visibleCols.productSku && (
                    <th className="py-3 px-4">
                      Product SKU.
                    </th>
                  )}
                  {visibleCols.bundleNo && (
                    <th className="py-3 px-4">
                      Bundle No.
                    </th>
                  )}
                  {visibleCols.bundleQty && (
                    <th className="py-3 px-4">
                      Bundle Qty.
                    </th>
                  )}
                  {visibleCols.bundleBarcode && (
                    <th className="py-3 px-4">
                      Bundle Barcode.
                    </th>
                  )}
                  {visibleCols.productBarcode && (
                    <th className="py-3 px-4">
                      Product Barcode.
                    </th>
                  )}
                  {visibleCols.printStatus && (
                    <th className="py-3 px-4">
                      Print Status.
                    </th>
                  )}
                  {visibleCols.status && (
                    <th className="py-3 px-4">
                      Status.
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E0D2]/70 dark:divide-white/[0.06] text-[13px]">
                {loading ? (
                  <tr>
                    <td
                      colSpan={9}
                      className="py-16 text-center text-slate-500 dark:text-slate-400"
                    >
                      <div className="inline-flex items-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Loading barcode list...</span>
                      </div>
                    </td>
                  </tr>
                ) : pagedItems.length === 0 ? (
                  <tr>
                    <td
                      colSpan={9}
                      className="py-16 text-center text-slate-500 dark:text-slate-400"
                    >
                      No bundle barcode records found.
                    </td>
                  </tr>
                ) : (
                  pagedItems.map((row, idx) => {
                    const prev = idx > 0 ? pagedItems[idx - 1] : null;
                    const showGroupInfo =
                      !prev ||
                      prev.lotNo !== row.lotNo ||
                      prev.productSku !== row.productSku;
                    const rowNumber = (safePage - 1) * pageSize + idx + 1;

                    return (
                      <tr
                        key={row.id}
                        className="hover:bg-[#FAF8F3]/80 dark:hover:bg-white/[0.02] transition-colors"
                      >
                        <td className="py-3 px-4 font-semibold text-slate-500 dark:text-slate-400">
                          {rowNumber}
                        </td>

                        {visibleCols.lotNo && (
                          <td className="py-3 px-4 font-bold text-[#0A0E1A] dark:text-white">
                            {showGroupInfo ? row.lotNo : ""}
                          </td>
                        )}

                        {visibleCols.productSku && (
                          <td className="py-3 px-4 font-bold text-[#0A0E1A] dark:text-white">
                            {showGroupInfo ? row.productSku : ""}
                          </td>
                        )}

                        {visibleCols.bundleNo && (
                          <td className="py-3 px-4 font-semibold text-[#0A0E1A] dark:text-slate-200">
                            {row.bundleNo}
                          </td>
                        )}

                        {visibleCols.bundleQty && (
                          <td className="py-3 px-4 font-semibold text-[#0A0E1A] dark:text-slate-200">
                            {row.bundleQty}
                          </td>
                        )}

                        {visibleCols.bundleBarcode && (
                          <td className="py-3 px-4">
                            <div className="inline-flex items-center gap-2 font-mono text-xs font-semibold text-[#0A0E1A] dark:text-slate-200">
                              <span>{row.bundleBarcode}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopy(row.bundleBarcode, `b-${row.id}`)
                                }
                                className="text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white cursor-pointer"
                                title="Copy bundle barcode"
                              >
                                {copiedKey === `b-${row.id}` ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                          </td>
                        )}

                        {visibleCols.productBarcode && (
                          <td className="py-3 px-4">
                            <div className="inline-flex items-center gap-2 font-mono text-xs font-semibold text-[#0A0E1A] dark:text-slate-200">
                              <span>{row.productBarcode}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopy(row.productBarcode, `p-${row.id}`)
                                }
                                className="text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white cursor-pointer"
                                title="Copy product barcode"
                              >
                                {copiedKey === `p-${row.id}` ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                          </td>
                        )}

                        {visibleCols.printStatus && (
                          <td className="py-3 px-4">
                            <button
                              type="button"
                              onClick={() => handleTogglePrintStatus(row)}
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold cursor-pointer transition-opacity hover:opacity-85 ${
                                row.printStatus === "Printed"
                                  ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25"
                                  : "bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25"
                              }`}
                              title="Click to toggle print status"
                            >
                              {row.printStatus}
                            </button>
                          </td>
                        )}

                        {visibleCols.status && (
                          <td className="py-3 px-4">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border border-[#E8C16D]/30 bg-[#E8C16D]/10 text-[#B45309] dark:text-[#E8C16D]">
                              {row.status}
                            </span>
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <Pagination
            page={safePage}
            totalPages={totalPages}
            totalRecords={items.length}
            total={items.length}
            pageSize={pageSize}
            limit={pageSize}
            itemName="entries"
            variant="dark"
            options={[10, 20, 50, 100]}
            className="shrink-0 border-t border-[#F1E8D0] bg-[#FEFAEE] dark:bg-none px-4 sm:px-6 py-3 sm:py-3.5 dark:border-white/[0.08] dark:bg-[#080B11] rounded-b-2xl"
            onPageChange={(nextPage) => setPage(nextPage)}
            onLimitChange={(val) => {
              setPageSize(val);
              setPage(1);
            }}
          />
          </>
          )}
        </section>
      </div>

      <MissingBarcodeModal
        open={missingModalOpen}
        onClose={() => setMissingModalOpen(false)}
        items={items}
        defaultLotNo={lotNo || appliedFilters.lotNo}
        onItemUpdated={handleModalItemUpdated}
      />
    </DashboardLayout>
  );
}
