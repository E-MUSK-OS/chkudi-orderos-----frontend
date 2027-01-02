"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  Download,
  RotateCcw,
  Columns3,
  Copy,
  Check,
  LayoutGrid,
  Table2,
  Loader2,
  Package,
  ClipboardList,
  X,
  Filter,
} from "lucide-react";
import ExcelJS from "exceljs";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import Pagination from "@/components/ui/Pagination";
import { API_BASE_URL } from "@/lib/config";
import { downloadWorkbook } from "./components/departmentStatus/departmentStatusUtils";
import {
  getMaterialFreshStock,
  getMaterialRollDetails,
  type MaterialFreshStockItem,
  type MaterialFreshStockTotals,
  type MaterialRollDetailsResponse,
} from "./services/materialFreshStock.service";

const MEDIA_BASE_URL = API_BASE_URL.replace(/\/api\/v1\/?$/, "");

function resolveImageUrl(url?: string | null) {
  const clean = String(url || "").trim();
  if (!clean) return "";
  if (clean.startsWith("http://") || clean.startsWith("https://") || clean.startsWith("data:")) {
    return clean;
  }
  return `${MEDIA_BASE_URL}${clean.startsWith("/") ? "" : "/"}${clean}`;
}

function fmtNum(v: number | undefined | null, decimals = 2) {
  const n = Number(v || 0);
  return Number.isInteger(n)
    ? n.toLocaleString("en-IN")
    : n.toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: decimals });
}

function fmtMoney(v: number | undefined | null) {
  const n = Number(v || 0);
  return `₹ ${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function ImgThumb({ src, alt }: { src?: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  const resolved = resolveImageUrl(src);
  if (!resolved || failed) {
    return (
      <div className="w-9 h-9 rounded-full border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F3] dark:bg-[#080B11] flex items-center justify-center text-[10px] font-black font-medium text-slate-700 dark:text-slate-400 shrink-0">
        IMG
      </div>
    );
  }
  return (
    <img
      src={resolved}
      alt={alt}
      onError={() => setFailed(true)}
      className="w-9 h-9 rounded-full object-cover border border-[#E7E0D2] dark:border-white/[0.12] shrink-0"
    />
  );
}

const DETAILED_COLS = [
  { key: "image", label: "ImageUrls" },
  { key: "sku", label: "MaterialSKU" },
  { key: "opStock", label: "OpeningStock" },
  { key: "purchase", label: "Purchase & Debit." },
  { key: "issueReturn", label: "Material Issue & Return" },
  { key: "stn", label: "Stock Transfter" },
  { key: "outside", label: "Pre job work & Mill Process" },
  { key: "cutting", label: "CuttingRetQty" },
  { key: "sales", label: "Sales & Credit" },
  { key: "stock", label: "Stock" },
  { key: "rateAmt", label: "Rate & Amount" },
] as const;

const COMPACT_COLS = [
  { key: "color", label: "Color" },
  { key: "stock", label: "Current Stock" },
  { key: "rate", label: "Rate" },
  { key: "amount", label: "Amount" },
  { key: "details", label: "Details" },
  { key: "planning", label: "Planning" },
] as const;

export default function MaterialStockFreshView() {
  const router = useRouter();
  const [viewMode, setViewMode] = useState<"detailed" | "compact">("detailed");
  const [materialSku, setMaterialSku] = useState("");
  const [masterSku, setMasterSku] = useState("");
  const [category, setCategory] = useState("");
  const [manufacturingGroup, setManufacturingGroup] = useState("");
  const [purchaseType, setPurchaseType] = useState("");
  const [stockFilter, setStockFilter] = useState("");
  const [mainMaterial, setMainMaterial] = useState("");
  const [globalSearch, setGlobalSearch] = useState("");

  const [items, setItems] = useState<MaterialFreshStockItem[]>([]);
  const [totals, setTotals] = useState<MaterialFreshStockTotals | null>(null);
  const [filterOptions, setFilterOptions] = useState({
    categories: [] as string[],
    manufacturingGroups: [] as string[],
    purchaseTypes: [] as string[],
    mainMaterials: [] as string[],
  });

  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [copiedSku, setCopiedSku] = useState<string | null>(null);
  const [detailItem, setDetailItem] = useState<MaterialFreshStockItem | null>(null);
  const [rollDetails, setRollDetails] = useState<MaterialRollDetailsResponse | null>(null);
  const [rollLoading, setRollLoading] = useState(false);

  const handleOpenRollDetails = async (row: MaterialFreshStockItem) => {
    setDetailItem(row);
    setRollDetails(null);
    setRollLoading(true);
    try {
      const res = await getMaterialRollDetails(row.sku);
      setRollDetails(res);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load roll details");
    } finally {
      setRollLoading(false);
    }
  };

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const [colsOpen, setColsOpen] = useState(false);
  const colsRef = useRef<HTMLDivElement>(null);
  const [visibleDetailedCols, setVisibleDetailedCols] = useState<Record<string, boolean>>({
    image: true,
    sku: true,
    opStock: true,
    purchase: true,
    issueReturn: true,
    stn: true,
    outside: true,
    cutting: true,
    sales: true,
    stock: true,
    rateAmt: true,
  });
  const [visibleCols, setVisibleCols] = useState<Record<string, boolean>>({
    color: true,
    stock: true,
    rate: true,
    amount: true,
    details: true,
    planning: true,
  });

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (colsRef.current && !colsRef.current.contains(e.target as Node)) {
        setColsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const loadData = useCallback(
    async (sync = false) => {
      if (sync) setIsSyncing(true);
      else setIsLoading(true);

      try {
        const res = await getMaterialFreshStock({
          materialSku: materialSku || undefined,
          masterSku: masterSku || undefined,
          category: category || undefined,
          manufacturingGroup: manufacturingGroup || undefined,
          purchaseType: purchaseType || undefined,
          stock: stockFilter || undefined,
          mainMaterial: mainMaterial || undefined,
          globalSearch: globalSearch || undefined,
          sync,
        });
        setItems(res.items || []);
        setTotals(res.totals || null);
        if (res.filterOptions) {
          setFilterOptions(res.filterOptions);
        }
        setPage(1);
        if (sync) {
          toast.success("Material fresh stock synced from database.");
        }
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Failed to load material stock");
      } finally {
        setIsLoading(false);
        setIsSyncing(false);
      }
    },
    [
      materialSku,
      masterSku,
      category,
      manufacturingGroup,
      purchaseType,
      stockFilter,
      mainMaterial,
      globalSearch,
    ]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      loadData(false);
    }, 200);
    return () => clearTimeout(timer);
  }, [loadData]);

  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedItems = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return items.slice(start, start + pageSize);
  }, [items, safePage, pageSize]);

  const handleCopy = (text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedSku(text);
    setTimeout(() => setCopiedSku(null), 1200);
  };

  const handleReset = () => {
    setMaterialSku("");
    setMasterSku("");
    setCategory("");
    setManufacturingGroup("");
    setPurchaseType("");
    setStockFilter("");
    setMainMaterial("");
    setGlobalSearch("");
    setPage(1);
  };

  const handleDownload = async () => {
    if (!items.length || isExporting) return;
    setIsExporting(true);
    try {
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet("Material Stock Fresh");
      ws.views = [{ state: "frozen", ySplit: 1 }];

      ws.columns = [
        { header: "Master SKU.", key: "masterSku", width: 24 },
        { header: "SKU", key: "sku", width: 32 },
        { header: "Unit", key: "unit", width: 10 },
        { header: "Manufacturing Group", key: "manufacturingGroup", width: 20 },
        { header: "Category", key: "category", width: 18 },
        { header: "OP Stock", key: "opStock", width: 12 },
        { header: "Pur. Qty", key: "purQty", width: 14 },
        { header: "GRN Qty", key: "grnQty", width: 12 },
        { header: "DN Qty", key: "dnQty", width: 12 },
        { header: "Issue Qty.", key: "issueQty", width: 12 },
        { header: "STN Qty", key: "stnQty", width: 12 },
        { header: "RSTN Qty", key: "rstnQty", width: 12 },
        { header: "PJW Qty.", key: "pjwQty", width: 12 },
        { header: "MP Qty.", key: "mpQty", width: 12 },
        { header: "Cutting Return Qty", key: "cuttingReturnQty", width: 18 },
        { header: "Sales Qty", key: "salesQty", width: 12 },
        { header: "CN Qty", key: "cnQty", width: 12 },
        { header: "Current Stock", key: "currentStock", width: 14 },
        { header: "Rate (₹)", key: "rate", width: 14 },
      ];

      const thinBorder = {
        top: { style: "thin" as const, color: { argb: "FFD9D9D9" } },
        left: { style: "thin" as const, color: { argb: "FFD9D9D9" } },
        bottom: { style: "thin" as const, color: { argb: "FFD9D9D9" } },
        right: { style: "thin" as const, color: { argb: "FFD9D9D9" } },
      };

      const headerRow = ws.getRow(1);
      headerRow.height = 22;
      headerRow.eachCell((cell) => {
        cell.font = { bold: true, color: { argb: "FF000000" }, size: 11 };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF9BC2E6" } };
        cell.border = thinBorder;
        cell.alignment = { vertical: "middle", horizontal: "left" };
      });

      const numericCols = new Set([
        "opStock",
        "purQty",
        "grnQty",
        "dnQty",
        "issueQty",
        "stnQty",
        "rstnQty",
        "pjwQty",
        "mpQty",
        "cuttingReturnQty",
        "salesQty",
        "cnQty",
        "currentStock",
        "rate",
      ]);

      items.forEach((it) => {
        const r = ws.addRow({
          masterSku: it.masterSku || "",
          sku: it.sku || "",
          unit: it.unit || "",
          manufacturingGroup: it.manufacturingGroup || "",
          category: it.category || "",
          opStock: Number(it.opStock || 0),
          purQty: Number(it.purQty || 0),
          grnQty: Number(it.grnQty || 0),
          dnQty: Number(it.dnQty || 0),
          issueQty: Number(it.issueQty || 0),
          stnQty: Number(it.stnQty || 0),
          rstnQty: Number(it.rstnQty || 0),
          pjwQty: Number(it.pjwQty || 0),
          mpQty: Number(it.mpQty || 0),
          cuttingReturnQty: Number(it.cuttingReturnQty || 0),
          salesQty: Number(it.salesQty || 0),
          cnQty: Number(it.cnQty || 0),
          currentStock: Number(it.currentStock || 0),
          rate: Number(it.rate || 0),
        });

        r.eachCell({ includeEmpty: true }, (cell, colNumber) => {
          const key = ws.columns[colNumber - 1]?.key as string;
          cell.border = thinBorder;
          cell.font = { color: { argb: "FF000000" }, size: 11 };
          if (key === "rate") {
            cell.alignment = { vertical: "middle", horizontal: "right" };
            cell.numFmt = '"₹"#,##0.00';
          } else if (numericCols.has(key)) {
            cell.alignment = { vertical: "middle", horizontal: "right" };
          } else {
            cell.alignment = { vertical: "middle", horizontal: "left" };
          }
        });
      });

      if (totals) {
        const totRow = ws.addRow({
          masterSku: "TOTAL",
          sku: "",
          unit: "",
          manufacturingGroup: "",
          category: "",
          opStock: Number(totals.opStock || 0),
          purQty: Number(totals.purQty || 0),
          grnQty: Number(totals.grnQty || 0),
          dnQty: Number(totals.dnQty || 0),
          issueQty: Number(totals.issueQty || 0),
          stnQty: Number(totals.stnQty || 0),
          rstnQty: Number(totals.rstnQty || 0),
          pjwQty: Number(totals.pjwQty || 0),
          mpQty: Number(totals.mpQty || 0),
          cuttingReturnQty: Number(totals.cuttingReturnQty || 0),
          salesQty: Number(totals.salesQty || 0),
          cnQty: Number(totals.cnQty || 0),
          currentStock: Number(totals.currentStock || 0),
          rate: "",
        });

        totRow.height = 20;
        totRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
          cell.font = { bold: true, color: { argb: "FF000000" }, size: 11 };
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD9D9D9" } };
          cell.border = {
            top: { style: "thin", color: { argb: "FF000000" } },
            bottom: { style: "double", color: { argb: "FF000000" } },
          };
          if (colNumber >= 6 && colNumber <= 18) {
            cell.alignment = { vertical: "middle", horizontal: "right" };
          } else {
            cell.alignment = { vertical: "middle", horizontal: "left" };
          }
        });
      }

      const dateStr = new Date().toISOString().slice(0, 10);
      await downloadWorkbook(wb, `material-stock-fresh-${dateStr}.xlsx`);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <DashboardLayout title="Material Stock - [ Fresh ]">
      <div className="h-[calc(100vh-140px)] flex flex-col gap-3 overflow-hidden w-full">
        {/* Top Header Card */}
        <section className="shrink-0 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] px-4 sm:px-5 py-3.5 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-xl font-black text-[#0A0E1A] dark:text-white tracking-tight">
              Material Stock - [ Fresh ]
            </h1>
            <p className="text-xs font-medium font-medium text-slate-700 dark:text-slate-400 mt-0.5">
              Material Stock Report - [ Fresh ]
            </p>
          </div>

          <div className="flex items-center gap-2">
            {/* View Mode Toggle */}
            <div className="inline-flex rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("detailed")}
                title="Detailed Ledger View"
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  viewMode === "detailed"
                    ? "bg-[#E8C16D] text-[#0A0E1A]"
                    : "font-medium text-slate-700 dark:text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white"
                }`}
              >
                <Table2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("compact")}
                title="Compact Stock View"
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  viewMode === "compact"
                    ? "bg-[#E8C16D] text-[#0A0E1A]"
                    : "font-medium text-slate-700 dark:text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white"
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleDownload}
              disabled={isLoading || isExporting || items.length === 0}
              className="h-9 px-4 rounded-xl bg-[#E8C16D] text-[#0A0E1A] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:brightness-95 disabled:opacity-50 transition-all shadow-xs"
            >
              {isExporting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>Download</span>
            </button>
          </div>
        </section>

        {/* Filter Bar Card */}
        <section className="shrink-0 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] px-3 py-2.5 shadow-sm flex flex-wrap xl:flex-nowrap items-center gap-1.5">
          <div className="w-8 h-8 rounded-full border border-[#E8C16D]/40 bg-[#FEFAEE] dark:bg-[#E8C16D]/10 flex items-center justify-center text-[#6A4D1D] dark:text-[#E8C16D] shrink-0">
            <Filter className="w-3.5 h-3.5" />
          </div>

          <div className="relative w-32 2xl:w-36 shrink-0">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={materialSku}
              onChange={(e) => setMaterialSku(e.target.value)}
              placeholder="Material SKU"
              className="h-10 w-full rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] pl-8 pr-2.5 text-xs font-bold text-[#0A0E1A] dark:text-white placeholder:text-slate-500 outline-none focus:border-[#E8C16D]"
            />
          </div>

          <div className="relative w-32 2xl:w-36 shrink-0">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={masterSku}
              onChange={(e) => setMasterSku(e.target.value)}
              placeholder="Master SKU"
              className="h-10 w-full rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] pl-8 pr-2.5 text-xs font-bold text-[#0A0E1A] dark:text-white placeholder:text-slate-500 outline-none focus:border-[#E8C16D]"
            />
          </div>

          <div className="w-28 2xl:w-32 shrink-0">
            <ThemeSelectDropdown
              value={category}
              onChange={setCategory}
              options={[
                { value: "", label: "Category" },
                ...filterOptions.categories.map((c) => ({ value: c, label: c })),
              ]}
              placeholder="Category"
              searchable
              usePortal
              className="w-full"
              buttonClassName="h-10 w-full justify-between rounded-full border-[#E7E0D2] bg-[#FAF8F3] px-3 text-xs font-bold text-[#0A0E1A] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
            />
          </div>

          <div className="w-40 2xl:w-44 shrink-0">  
            <ThemeSelectDropdown
              value={manufacturingGroup}
              onChange={setManufacturingGroup}
              options={[
                { value: "", label: "Manufacturing Group" },
                ...filterOptions.manufacturingGroups.map((g) => ({ value: g, label: g })),
              ]}
              placeholder="Manufacturing Group"
              searchable
              usePortal
              className="w-full"
              buttonClassName="h-10 w-full justify-between rounded-full border-[#E7E0D2] bg-[#FAF8F3] px-3 text-xs font-bold text-[#0A0E1A] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
            />
          </div>

          <div className="w-36 2xl:w-40 shrink-0">
            <ThemeSelectDropdown
              value={purchaseType}
              onChange={setPurchaseType}
              options={[
                { value: "", label: "Purchase Type" },
                ...filterOptions.purchaseTypes.map((p) => ({ value: p, label: p })),
              ]}
              placeholder="Purchase Type"
              searchable
              usePortal
              className="w-full"
              buttonClassName="h-10 w-full justify-between rounded-full border-[#E7E0D2] bg-[#FAF8F3] px-3 text-xs font-bold text-[#0A0E1A] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
            />
          </div>

          <div className="w-28 2xl:w-32 shrink-0">
            <ThemeSelectDropdown
              value={stockFilter}
              onChange={setStockFilter}
              options={[
                { value: "", label: "All" },
                { value: "in_stock", label: "Stock In" },
                { value: "reorder_level", label: "Re-order Level Stock" },
                { value: "out_of_stock", label: "Out of Stock" },
              ]}
              placeholder="Stock"
              searchable
              usePortal
              className="w-full"
              buttonClassName="h-10 w-full justify-between rounded-full border-[#E7E0D2] bg-[#FAF8F3] px-3 text-xs font-bold text-[#0A0E1A] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
            />
          </div>

          <div className="w-36 2xl:w-40 shrink-0">
            <ThemeSelectDropdown
              value={mainMaterial}
              onChange={setMainMaterial}
              options={[
                { value: "", label: "All" },
                { value: "yes", label: "Yes" },
                { value: "no", label: "No" },
              ]}
              placeholder="Main Material"
              searchable
              usePortal
              className="w-full"
              buttonClassName="h-10 w-full justify-between rounded-full border-[#E7E0D2] bg-[#FAF8F3] px-3 text-xs font-bold text-[#0A0E1A] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
            />
          </div>

          <div className="ml-auto flex items-center gap-1.5 shrink-0">
            <div className="relative w-32 2xl:w-36">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Global search..."
                className="h-10 w-full rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] pl-8 pr-2.5 text-xs font-bold text-[#0A0E1A] dark:text-white placeholder:text-slate-500 outline-none focus:border-[#E8C16D]"
              />
            </div>

            <div ref={colsRef} className="relative">
              <button
                type="button"
                onClick={() => setColsOpen((v) => !v)}
                className="h-10 px-3.5 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white inline-flex items-center gap-1.5 cursor-pointer hover:border-[#E8C16D]"
              >
                <Columns3 className="w-3.5 h-3.5" />
                <span>Columns</span>
              </button>
              {colsOpen && (
                <div className="absolute right-0 mt-1.5 w-56 rounded-xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#0F1626] shadow-2xl p-2 z-30">
                  <div className="px-2 py-1.5 text-xs font-black text-[#0A0E1A] dark:text-white border-b border-[#E7E0D2]/70 dark:border-white/[0.08] mb-1">
                    Toggle Columns
                  </div>
                  <div className="px-2 py-1 text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                    General
                  </div>
                  <div className="max-h-96 overflow-y-auto space-y-0.5 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
                    {(viewMode === "detailed" ? DETAILED_COLS : COMPACT_COLS).map((c) => {
                      const isChecked =
                        viewMode === "detailed"
                          ? visibleDetailedCols[c.key]
                          : visibleCols[c.key];
                      return (
                        <button
                          key={c.key}
                          type="button"
                          onClick={() => {
                            if (viewMode === "detailed") {
                              setVisibleDetailedCols((prev) => ({
                                ...prev,
                                [c.key]: !prev[c.key],
                              }));
                            } else {
                              setVisibleCols((prev) => ({
                                ...prev,
                                [c.key]: !prev[c.key],
                              }));
                            }
                          }}
                          className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-lg text-left text-xs font-semibold text-[#0A0E1A] dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
                        >
                          <span className="w-4 h-4 flex items-center justify-center text-[#6A4D1D] dark:text-[#E8C16D]">
                            {isChecked ? <Check className="w-3.5 h-3.5" /> : null}
                          </span>
                          <span className="truncate">{c.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleReset}
              title="Reset filters"
              className="w-10 h-10 rounded-full border border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-400 inline-flex items-center justify-center cursor-pointer hover:bg-rose-500/20"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>

        {/* Main Table Card */}
        <section className="flex-1 min-h-0 flex flex-col rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden">
          <div className="flex-1 min-h-0 overflow-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
            {viewMode === "detailed" ? (
              <table className="w-full min-w-[1550px] border-collapse text-left">
                <thead className="sticky top-0 z-10 border-b border-[#F5E6BE] bg-[#FEFAEE] text-[11px] sm:text-xs font-bold uppercase tracking-wider text-[#6A4D1D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-[#E8C16D] whitespace-nowrap">
                  <tr>
                    <th className="w-12 px-3 py-3 text-center">No.</th>
                    {visibleDetailedCols.image && <th className="w-14 px-2 py-3 text-center" />}
                    {visibleDetailedCols.sku && <th className="min-w-[230px] px-3 py-3">SKU.</th>}
                    {visibleDetailedCols.opStock && <th className="w-24 px-3 py-3 text-right">OP. STOCK.</th>}
                    {visibleDetailedCols.purchase && <th className="w-36 px-3 py-3 text-left">PUR., GRN &amp; DN.</th>}
                    {visibleDetailedCols.issueReturn && <th className="w-36 px-3 py-3 text-left">ISSUE &amp; RETURN.</th>}
                    {visibleDetailedCols.stn && <th className="w-32 px-3 py-3 text-left">STN.</th>}
                    {visibleDetailedCols.outside && <th className="w-32 px-3 py-3 text-left">OUTSIDE.</th>}
                    {visibleDetailedCols.cutting && <th className="w-28 px-3 py-3 text-left">CUTTING.</th>}
                    {visibleDetailedCols.sales && <th className="w-32 px-3 py-3 text-left">SALES &amp; CN.</th>}
                    {visibleDetailedCols.stock && <th className="w-32 px-3 py-3 text-right">STOCK.</th>}
                    {visibleDetailedCols.rateAmt && <th className="w-32 px-3 py-3 text-right">RATE &amp; AMT.</th>}
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#F0EAE0] text-xs text-[#0A0E1A] dark:divide-white/[0.06] dark:text-slate-100">
                  {isLoading ? (
                    <tr>
                      <td colSpan={12} className="py-16 text-center">
                        <div className="inline-flex items-center gap-2 font-semibold text-slate-600 dark:text-slate-300">
                          <Loader2 className="h-5 w-5 animate-spin text-[#B88728] dark:text-[#E8C16D]" />
                          <span>Loading material fresh stock...</span>
                        </div>
                      </td>
                    </tr>
                  ) : pagedItems.length === 0 ? (
                    <tr>
                      <td colSpan={12} className="py-16 text-center font-medium text-slate-700 dark:text-slate-400">
                        <Package className="w-8 h-8 mx-auto opacity-40 mb-2" />
                        <p className="font-semibold">No material fresh stock records found</p>
                      </td>
                    </tr>
                  ) : (
                    pagedItems.map((row, idx) => (
                      <tr
                        key={row.id}
                        className="hover:bg-[#FAF8F3]/70 dark:hover:bg-white/[0.02] transition-colors"
                      >
                        <td className="px-3 py-2.5 text-center font-bold">
                          {(safePage - 1) * pageSize + idx + 1}
                        </td>
                        {visibleDetailedCols.image && (
                          <td className="px-2 py-2.5 text-center">
                            <div className="flex justify-center">
                              <ImgThumb src={row.imageUrl} alt={row.sku} />
                            </div>
                          </td>
                        )}
                        {visibleDetailedCols.sku && (
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[11px] font-medium text-slate-700 dark:text-slate-400">SKU.</span>
                              <span className="font-bold text-[#0A0E1A] dark:text-white">{row.sku}</span>
                              <button
                                type="button"
                                onClick={() => handleCopy(row.sku)}
                                className="text-slate-400 hover:text-[#E8C16D] cursor-pointer"
                              >
                                {copiedSku === row.sku ? (
                                  <Check className="w-3 h-3 text-emerald-500" />
                                ) : (
                                  <Copy className="w-3 h-3" />
                                )}
                              </button>
                            </div>
                            <div className="flex items-center gap-1.5 mt-0.5 text-[11px]">
                              <span className="font-medium text-slate-700 dark:text-slate-400">Master SKU.</span>
                              <span className="font-bold text-[#0A0E1A] dark:text-slate-200">
                                {row.masterSku}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 mt-0.5 text-[11px]">
                              <span className="font-medium text-slate-700 dark:text-slate-400">Category.</span>
                              <span className="font-bold text-[#0A0E1A] dark:text-slate-300">
                                {row.category}
                              </span>
                              {row.subCategory && (
                                <span className="rounded-full border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F3] dark:bg-[#080B11] px-2 py-0.5 text-[10px] font-bold">
                                  {row.subCategory}
                                </span>
                              )}
                            </div>
                          </td>
                        )}
                        {visibleDetailedCols.opStock && (
                          <td className="px-3 py-2.5 text-right font-bold text-emerald-600 dark:text-emerald-400">
                            {fmtNum(row.opStock)}
                          </td>
                        )}
                        {visibleDetailedCols.purchase && (
                          <td className="px-3 py-2.5 text-right text-[11px] space-y-0.5">
                            <div className="flex justify-between gap-2">
                              <span className="font-medium text-slate-700 dark:text-slate-400">Pur. Qty.</span>
                              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                                {fmtNum(row.purQty)}
                              </span>
                            </div>
                            <div className="flex justify-between gap-2">
                              <span className="font-medium text-slate-700 dark:text-slate-400">GRN Qty.</span>
                              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                                {fmtNum(row.grnQty)}
                              </span>
                            </div>
                            <div className="flex justify-between gap-2">
                              <span className="font-medium text-slate-700 dark:text-slate-400">DN Qty.</span>
                              <span className="font-bold text-rose-600 dark:text-rose-400">
                                {fmtNum(row.dnQty)}
                              </span>
                            </div>
                          </td>
                        )}
                        {visibleDetailedCols.issueReturn && (
                          <td className="px-3 py-2.5 text-right text-[11px] space-y-0.5">
                            <div className="flex justify-between gap-2">
                              <span className="font-medium text-slate-700 dark:text-slate-400">Issue Qty.</span>
                              <span className="font-bold text-rose-600 dark:text-rose-400">
                                {fmtNum(row.issueQty)}
                              </span>
                            </div>
                            <div className="flex justify-between gap-2">
                              <span className="font-medium text-slate-700 dark:text-slate-400">Return Qty.</span>
                              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                                {fmtNum(row.returnQty)}
                              </span>
                            </div>
                          </td>
                        )}
                        {visibleDetailedCols.stn && (
                          <td className="px-3 py-2.5 text-right text-[11px] space-y-0.5">
                            <div className="flex justify-between gap-2">
                              <span className="font-medium text-slate-700 dark:text-slate-400">STN Qty.</span>
                              <span className="font-bold text-rose-600 dark:text-rose-400">
                                {fmtNum(row.stnQty)}
                              </span>
                            </div>
                            <div className="flex justify-between gap-2">
                              <span className="font-medium text-slate-700 dark:text-slate-400">RSTN Qty.</span>
                              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                                {fmtNum(row.rstnQty)}
                              </span>
                            </div>
                          </td>
                        )}
                        {visibleDetailedCols.outside && (
                          <td className="px-3 py-2.5 text-right text-[11px] space-y-0.5">
                            <div className="flex justify-between gap-2">
                              <span className="font-medium text-slate-700 dark:text-slate-400">PJW Qty.</span>
                              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                                {fmtNum(row.pjwQty)}
                              </span>
                            </div>
                            <div className="flex justify-between gap-2">
                              <span className="font-medium text-slate-700 dark:text-slate-400">MP Qty.</span>
                              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                                {fmtNum(row.mpQty)}
                              </span>
                            </div>
                          </td>
                        )}
                        {visibleDetailedCols.cutting && (
                          <td className="px-3 py-2.5 text-right text-[11px]">
                            <div className="flex justify-between gap-2">
                              <span className="font-medium text-slate-700 dark:text-slate-400">Return Qty.</span>
                              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                                {fmtNum(row.cuttingReturnQty)}
                              </span>
                            </div>
                          </td>
                        )}
                        {visibleDetailedCols.sales && (
                          <td className="px-3 py-2.5 text-right text-[11px] space-y-0.5">
                            <div className="flex justify-between gap-2">
                              <span className="font-medium text-slate-700 dark:text-slate-400">Sales Qty.</span>
                              <span className="font-bold text-rose-600 dark:text-rose-400">
                                {fmtNum(row.salesQty)}
                              </span>
                            </div>
                            <div className="flex justify-between gap-2">
                              <span className="font-medium text-slate-700 dark:text-slate-400">CN Qty.</span>
                              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                                {fmtNum(row.cnQty)}
                              </span>
                            </div>
                          </td>
                        )}
                        {visibleDetailedCols.stock && (
                          <td className="px-3 py-2.5 text-right">
                            <div className="font-black text-emerald-600 dark:text-emerald-400">
                              {fmtNum(row.currentStock)} {row.unit}
                            </div>
                            <button
                              type="button"
                              onClick={() => handleOpenRollDetails(row)}
                              className="mt-0.5 text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D] underline decoration-dotted cursor-pointer"
                            >
                              Detail
                            </button>
                          </td>
                        )}
                        {visibleDetailedCols.rateAmt && (
                          <td className="px-3 py-2.5 text-right text-[11px] space-y-0.5">
                            <div className="font-bold text-[#0A0E1A] dark:text-slate-200">
                              {fmtMoney(row.rate)}
                            </div>
                            <div className="font-bold text-slate-600 dark:text-slate-400">
                              {fmtMoney(row.amount)}
                            </div>
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>

                {totals && !isLoading && (
                  <tfoot className="sticky bottom-0 z-10 border-t border-[#E7E0D2] bg-[#FEFAEE] text-xs font-bold text-[#0A0E1A] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white">
                    <tr>
                      <td
                        colSpan={
                          1 +
                          (visibleDetailedCols.image ? 1 : 0) +
                          (visibleDetailedCols.sku ? 1 : 0)
                        }
                        className="px-4 py-3 font-black text-[#6A4D1D] dark:text-[#E8C16D]"
                      >
                        Total. {totals.count}
                      </td>
                      {visibleDetailedCols.opStock && (
                        <td className="px-3 py-2.5 text-right text-[#0A0E1A] dark:text-white">
                          {fmtNum(totals.opStock)}
                        </td>
                      )}
                      {visibleDetailedCols.purchase && (
                        <td className="px-3 py-2.5 text-right text-[11px] space-y-0.5">
                          <div>
                            <span className="text-slate-600 dark:text-slate-400 mr-1">Pur.</span>
                            <span>{fmtNum(totals.purQty)}</span>
                          </div>
                          <div>
                            <span className="text-slate-600 dark:text-slate-400 mr-1">GRN.</span>
                            <span>{fmtNum(totals.grnQty)}</span>
                          </div>
                          <div>
                            <span className="text-slate-600 dark:text-slate-400 mr-1">DN.</span>
                            <span>{fmtNum(totals.dnQty)}</span>
                          </div>
                        </td>
                      )}
                      {visibleDetailedCols.issueReturn && (
                        <td className="px-3 py-2.5 text-right text-[11px] space-y-0.5">
                          <div>
                            <span className="text-slate-600 dark:text-slate-400 mr-1">Issue.</span>
                            <span>{fmtNum(totals.issueQty)}</span>
                          </div>
                          <div>
                            <span className="text-slate-600 dark:text-slate-400 mr-1">Return.</span>
                            <span>{fmtNum(totals.returnQty)}</span>
                          </div>
                        </td>
                      )}
                      {visibleDetailedCols.stn && (
                        <td className="px-3 py-2.5 text-right text-[11px] space-y-0.5">
                          <div>
                            <span className="text-slate-600 dark:text-slate-400 mr-1">STN.</span>
                            <span>{fmtNum(totals.stnQty)}</span>
                          </div>
                          <div>
                            <span className="text-slate-600 dark:text-slate-400 mr-1">RSTN.</span>
                            <span>{fmtNum(totals.rstnQty)}</span>
                          </div>
                        </td>
                      )}
                      {visibleDetailedCols.outside && (
                        <td className="px-3 py-2.5 text-right text-[11px] space-y-0.5">
                          <div>
                            <span className="text-slate-600 dark:text-slate-400 mr-1">PJW.</span>
                            <span>{fmtNum(totals.pjwQty)}</span>
                          </div>
                          <div>
                            <span className="text-slate-600 dark:text-slate-400 mr-1">MP.</span>
                            <span>{fmtNum(totals.mpQty)}</span>
                          </div>
                        </td>
                      )}
                      {visibleDetailedCols.cutting && (
                        <td className="px-3 py-2.5 text-right text-[11px]">
                          <span className="text-slate-600 dark:text-slate-400 mr-1">Return.</span>
                          <span>{fmtNum(totals.cuttingReturnQty)}</span>
                        </td>
                      )}
                      {visibleDetailedCols.sales && (
                        <td className="px-3 py-2.5 text-right text-[11px] space-y-0.5">
                          <div>
                            <span className="text-slate-600 dark:text-slate-400 mr-1">Sales.</span>
                            <span>{fmtNum(totals.salesQty)}</span>
                          </div>
                          <div>
                            <span className="text-slate-600 dark:text-slate-400 mr-1">CN.</span>
                            <span>{fmtNum(totals.cnQty)}</span>
                          </div>
                        </td>
                      )}
                      {visibleDetailedCols.stock && (
                        <td className="px-3 py-2.5 text-right text-[#0A0E1A] dark:text-white">
                          {fmtNum(totals.currentStock)}
                        </td>
                      )}
                      {visibleDetailedCols.rateAmt && (
                        <td className="px-3 py-2.5 text-right text-[11px]">
                          {fmtMoney(totals.amount)}
                        </td>
                      )}
                    </tr>
                  </tfoot>
                )}
              </table>
            ) : (
              <table className="w-full min-w-[900px] border-collapse text-left">
                <thead className="sticky top-0 z-10 border-b border-[#F5E6BE] bg-[#FEFAEE] text-[11px] sm:text-xs font-bold uppercase tracking-wider text-[#6A4D1D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-[#E8C16D] whitespace-nowrap">
                  <tr>
                    <th className="w-12 px-3 py-3 text-center">No.</th>
                    <th className="w-14 px-2 py-3 text-center" />
                    <th className="min-w-[230px] px-3 py-3">SKU.</th>
                    {visibleCols.color && <th className="w-28 px-3 py-3">Color.</th>}
                    {visibleCols.stock && <th className="w-36 px-3 py-3 text-right">Current Stock.</th>}
                    {visibleCols.rate && <th className="w-28 px-3 py-3 text-right">Rate.</th>}
                    {visibleCols.amount && <th className="w-36 px-3 py-3 text-right">Amount.</th>}
                    {visibleCols.details && <th className="w-24 px-3 py-3 text-center">Details.</th>}
                    {visibleCols.planning && <th className="w-24 px-3 py-3 text-center">Planning.</th>}
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#F0EAE0] text-xs text-[#0A0E1A] dark:divide-white/[0.06] dark:text-slate-100">
                  {isLoading ? (
                    <tr>
                      <td colSpan={9} className="py-16 text-center">
                        <Loader2 className="h-5 w-5 animate-spin inline text-[#B88728] dark:text-[#E8C16D]" />
                      </td>
                    </tr>
                  ) : pagedItems.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-16 text-center font-medium text-slate-700 dark:text-slate-400">
                        No material fresh stock records found
                      </td>
                    </tr>
                  ) : (
                    pagedItems.map((row, idx) => (
                      <tr
                        key={row.id}
                        className="hover:bg-[#FAF8F3]/70 dark:hover:bg-white/[0.02] transition-colors"
                      >
                        <td className="px-3 py-2.5 text-center font-bold">
                          {(safePage - 1) * pageSize + idx + 1}
                        </td>
                        <td className="px-2 py-2.5 text-center">
                          <div className="flex justify-center">
                            <ImgThumb src={row.imageUrl} alt={row.sku} />
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-[#0A0E1A] dark:text-white">{row.sku}</span>
                            <button
                              type="button"
                              onClick={() => handleCopy(row.sku)}
                              className="text-slate-400 hover:text-[#E8C16D] cursor-pointer"
                            >
                              {copiedSku === row.sku ? (
                                <Check className="w-3 h-3 text-emerald-500" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                            </button>
                          </div>
                        </td>
                        {visibleCols.color && (
                          <td className="px-3 py-2.5 font-semibold text-slate-600 dark:text-slate-300">
                            {row.color || "N/A"}
                          </td>
                        )}
                        {visibleCols.stock && (
                          <td className="px-3 py-2.5 text-right">
                            <div className="font-black text-emerald-600 dark:text-emerald-400">
                              {fmtNum(row.currentStock)}
                            </div>
                            <div className="text-[10px] font-semibold font-medium text-slate-700 dark:text-slate-400">
                              {row.unit}
                            </div>
                          </td>
                        )}
                        {visibleCols.rate && (
                          <td className="px-3 py-2.5 text-right font-bold">{fmtMoney(row.rate)}</td>
                        )}
                        {visibleCols.amount && (
                          <td className="px-3 py-2.5 text-right font-bold">{fmtMoney(row.amount)}</td>
                        )}
                        {visibleCols.details && (
                          <td className="px-3 py-2.5 text-center">
                            <button
                              type="button"
                              onClick={() => handleOpenRollDetails(row)}
                              className="text-xs font-bold text-[#6A4D1D] dark:text-[#E8C16D] underline decoration-dotted cursor-pointer"
                            >
                              Detail
                            </button>
                          </td>
                        )}
                        {visibleCols.planning && (
                          <td className="px-3 py-2.5 text-center">
                            {row.hasPlanning ? (
                              <button
                                type="button"
                                onClick={() =>
                                  router.push(
                                    `/dashboard/report/inventory/material-stock/fresh/planning/${encodeURIComponent(
                                      row.sku
                                    )}`
                                  )
                                }
                                title="Open Material Planning"
                                className="inline-flex w-7 h-7 rounded-full border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F3] dark:bg-[#080B11] items-center justify-center text-[#6A4D1D] dark:text-[#E8C16D] hover:border-[#E8C16D] cursor-pointer transition-colors"
                              >
                                <ClipboardList className="w-3.5 h-3.5" />
                              </button>
                            ) : (
                              <span className="text-slate-400">-</span>
                            )}
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>

                {totals && !isLoading && (
                  <tfoot className="sticky bottom-0 z-10 border-t border-[#E7E0D2] bg-[#FEFAEE] text-xs font-bold text-[#0A0E1A] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white">
                    <tr>
                      <td colSpan={3} className="px-4 py-3 font-black text-[#6A4D1D] dark:text-[#E8C16D]">
                        Total. {totals.count}
                      </td>
                      {visibleCols.color && <td />}
                      {visibleCols.stock && (
                        <td className="px-3 py-2.5 text-right">
                          <span className="text-[10px] font-semibold text-slate-500 mr-1">Sum.</span>
                          {fmtNum(totals.currentStock)}
                        </td>
                      )}
                      {visibleCols.rate && (
                        <td className="px-3 py-2.5 text-right">
                          <span className="text-[10px] font-semibold text-slate-500 mr-1">Average.</span>
                          {fmtNum(totals.avgRate)}
                        </td>
                      )}
                      {visibleCols.amount && (
                        <td className="px-3 py-2.5 text-right">
                          <span className="text-[10px] font-semibold text-slate-500 mr-1">Sum.</span>
                          {fmtMoney(totals.amount)}
                        </td>
                      )}
                      {visibleCols.details && <td />}
                      {visibleCols.planning && <td />}
                    </tr>
                  </tfoot>
                )}
              </table>
            )}
          </div>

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
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
            onLimitChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
          />
        </section>
      </div>

      {/* Available Roll Details Modal */}
      {detailItem && (
        <div
          onClick={() => setDetailItem(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#0F1626] shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11]">
              <h3 className="text-sm font-black text-[#0A0E1A] dark:text-white">
                Available Roll Details.
              </h3>
              <button
                type="button"
                onClick={() => setDetailItem(null)}
                className="p-1 rounded-lg text-slate-500 hover:text-[#0A0E1A] dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4">
              <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] overflow-hidden">
                <table className="w-full text-xs border-collapse">
                  <thead className="bg-[#FEFAEE] dark:bg-[#080B11] text-[#6A4D1D] dark:text-[#E8C16D] border-b border-[#E7E0D2] dark:border-white/[0.08]">
                    <tr>
                      <th className="py-2.5 px-3 text-left font-bold">No.</th>
                      <th className="py-2.5 px-3 text-center font-bold">Roll Size</th>
                      <th className="py-2.5 px-3 text-right font-bold">Total Roll</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7E0D2]/60 dark:divide-white/[0.06] text-[#0A0E1A] dark:text-white">
                    {rollLoading ? (
                      <tr>
                        <td colSpan={3} className="py-8 text-center">
                          <Loader2 className="w-4 h-4 animate-spin inline text-[#B88728] dark:text-[#E8C16D]" />
                        </td>
                      </tr>
                    ) : !rollDetails || rollDetails.rolls.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="py-6 text-center text-slate-500 dark:text-slate-400">
                          No roll details available
                        </td>
                      </tr>
                    ) : (
                      rollDetails.rolls.map((r) => (
                        <tr key={r.no}>
                          <td className="py-2.5 px-3 font-bold">{r.no}</td>
                          <td className="py-2.5 px-3 text-center font-bold">{r.rollSize}</td>
                          <td className="py-2.5 px-3 text-right font-bold">{r.totalRoll}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
