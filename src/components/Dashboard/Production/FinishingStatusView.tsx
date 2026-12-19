"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ExcelJS from "exceljs";
import {
  ArrowUpDown,
  Check,
  ChevronDown,
  ClipboardList,
  Columns3,
  Download,
  Filter,
  LayoutGrid,
  List,
  Megaphone,
  Package,
  PinOff,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Table2,
  Users,
  X,
  ZoomIn,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import { API_BASE_URL } from "@/lib/config";
import {
  FinishingLotStatusRecord,
  finishingStatusService,
} from "./services/finishingStatus.service";

type GroupMode = "lot" | "party";
type DisplayMode = "grid" | "table";

type ColKey =
  | "party"
  | "image"
  | "sku"
  | "lotNo"
  | "issueDate"
  | "lastReturnDate"
  | "issueQty"
  | "returnedQty"
  | "shortQty"
  | "pendingQty"
  | "readyForFinishing"
  | "issuedInFinishing";

const COLS_LIST: ColKey[] = [
  "party",
  "image",
  "sku",
  "lotNo",
  "issueDate",
  "lastReturnDate",
  "issueQty",
  "returnedQty",
  "shortQty",
  "pendingQty",
  "readyForFinishing",
  "issuedInFinishing",
];

const COL_LABELS: Record<ColKey, string> = {
  party: "Party",
  image: "Image",
  sku: "Product SKU",
  lotNo: "Lot No.",
  issueDate: "Issue Date.",
  lastReturnDate: "Last Return Date.",
  issueQty: "Issue Qty.",
  returnedQty: "Returned Qty.",
  shortQty: "Short Qty.",
  pendingQty: "Pending Qty.",
  readyForFinishing: "Ready for Stock In.",
  issuedInFinishing: "Issued In Finishing.",
};

function fmtDate(val?: string | null): string {
  if (!val) return "-";
  const str = String(val);
  const ymd = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (ymd) return `${ymd[3]}-${ymd[2]}-${ymd[1]}`;
  const d = new Date(str);
  if (Number.isNaN(d.getTime())) return "-";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`;
}

function fmtNum(n?: number | null): string {
  const v = Number(n || 0);
  return Number.isInteger(v) ? String(v) : v.toFixed(2).replace(/\.?0+$/, "");
}

function calcDays(val?: string | null): number {
  if (!val) return 0;
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return 0;
  const diff = Math.floor((Date.now() - d.getTime()) / (1000 * 60 * 60 * 24));
  return Math.max(0, diff);
}

function resolveImageUrl(url?: string | null): string | null {
  const raw = String(url || "").trim();
  if (!raw) return null;
  if (
    raw.startsWith("http://") ||
    raw.startsWith("https://") ||
    raw.startsWith("data:") ||
    raw.startsWith("blob:")
  ) {
    return raw;
  }
  const origin = API_BASE_URL.replace(/\/api\/v1\/?$/, "").replace(/\/$/, "");
  return `${origin}${raw.startsWith("/") ? raw : `/${raw}`}`;
}

export default function FinishingStatusView() {
  const [loading, setLoading] = useState(true);
  const [records, setRecords] = useState<FinishingLotStatusRecord[]>([]);

  const [groupMode, setGroupMode] = useState<GroupMode>("lot");
  const [displayMode, setDisplayMode] = useState<DisplayMode>("grid");

  const [skuFilter, setSkuFilter] = useState("");
  const [lotFilter, setLotFilter] = useState("");
  const [partyFilter, setPartyFilter] = useState("");
  const [globalSearch, setGlobalSearch] = useState("");

  const [colsOpen, setColsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pinnedCols, setPinnedCols] = useState<Partial<Record<ColKey, boolean>>>({});
  const hasPinnedCols = Object.values(pinnedCols).some(Boolean);
  const [previewImage, setPreviewImage] = useState<{ url: string; sku: string } | null>(null);
  const [failedImageUrls, setFailedImageUrls] = useState<Record<string, boolean>>({});
  const colsRef = useRef<HTMLDivElement>(null);
  const settingsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!previewImage) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPreviewImage(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [previewImage]);

  const handleDownloadPreviewImage = useCallback(async (url: string, sku: string) => {
    const safeName = (sku || "product").replace(/[^a-zA-Z0-9_-]+/g, "_");
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error("Failed to fetch image");
      const blob = await res.blob();
      const ext = blob.type.includes("png") ? "png" : blob.type.includes("webp") ? "webp" : "jpg";
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objUrl;
      a.download = `${safeName}.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objUrl);
    } catch {
      const a = document.createElement("a");
      a.href = url;
      a.download = `${safeName}.jpg`;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
  }, []);

  const [visibleCols, setVisibleCols] = useState<Record<ColKey, boolean>>({
    party: true,
    image: true,
    sku: true,
    lotNo: true,
    issueDate: true,
    lastReturnDate: true,
    issueQty: true,
    returnedQty: true,
    shortQty: true,
    pendingQty: true,
    readyForFinishing: true,
    issuedInFinishing: true,
  });

  const [sortConfig, setSortConfig] = useState<{
    key: "lotNo" | "productSku" | "issueQty" | "returnedQty" | "shortQty" | "pendingQty";
    dir: "asc" | "desc";
  } | null>(null);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    try {
      const res = await finishingStatusService.getAll();
      setRecords(Array.isArray(res?.records) ? res.records : []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load Finishing Status");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Load finishing status from API on mount.
    void loadStatus();
  }, [loadStatus]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (colsRef.current && !colsRef.current.contains(e.target as Node)) {
        setColsOpen(false);
      }
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const hasActiveFilters = Boolean(skuFilter || lotFilter || partyFilter || globalSearch);

  const filteredRecords = useMemo(() => {
    const sq = skuFilter.trim().toLowerCase();
    const lq = lotFilter.trim().toLowerCase();
    const pq = partyFilter.trim().toLowerCase();
    const gq = globalSearch.trim().toLowerCase();

    const list = records.filter((r) => {
      if (sq && !(r.productSku || "").toLowerCase().includes(sq)) return false;
      if (lq && !(r.lotNo || "").toLowerCase().includes(lq)) return false;
      if (pq && !(r.partyName || "").toLowerCase().includes(pq)) return false;
      if (gq) {
        const hay = [r.lotNo, r.productSku, r.partyName, r.status]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(gq)) return false;
      }
      return true;
    });

    if (!sortConfig) {
      if (groupMode === "party") {
        return [...list].sort((a, b) => {
          const pCmp = String(a.partyName || "Unassigned").localeCompare(
            String(b.partyName || "Unassigned")
          );
          if (pCmp !== 0) return pCmp;
          return String(a.lotNo || "").localeCompare(String(b.lotNo || ""));
        });
      }
      return list;
    }
    return [...list].sort((a, b) => {
      const mult = sortConfig.dir === "asc" ? 1 : -1;
      if (
        sortConfig.key === "issueQty" ||
        sortConfig.key === "returnedQty" ||
        sortConfig.key === "shortQty" ||
        sortConfig.key === "pendingQty"
      ) {
        return ((Number(a[sortConfig.key]) || 0) - (Number(b[sortConfig.key]) || 0)) * mult;
      }
      return String(a[sortConfig.key] || "").localeCompare(String(b[sortConfig.key] || "")) * mult;
    });
  }, [records, skuFilter, lotFilter, partyFilter, globalSearch, sortConfig, groupMode]);

  const partyGroups = useMemo(() => {
    const map = new Map<
      string,
      { partyName: string; lots: FinishingLotStatusRecord[]; issueQty: number; returnedQty: number; shortQty: number; pendingQty: number }
    >();
    for (const r of filteredRecords) {
      const pName = r.partyName || "Unassigned";
      const cur = map.get(pName) || {
        partyName: pName,
        lots: [],
        issueQty: 0,
        returnedQty: 0,
        shortQty: 0,
        pendingQty: 0,
      };
      cur.lots.push(r);
      cur.issueQty += Number(r.issueQty || 0);
      cur.returnedQty += Number(r.returnedQty || 0);
      cur.shortQty += Number(r.shortQty || 0);
      cur.pendingQty += Number(r.pendingQty || 0);
      map.set(pName, cur);
    }
    return Array.from(map.values());
  }, [filteredRecords]);

  const totals = useMemo(
    () =>
      filteredRecords.reduce(
        (acc, r) => {
          acc.issue += Number(r.issueQty || 0);
          acc.returned += Number(r.returnedQty || 0);
          acc.short += Number(r.shortQty || 0);
          acc.pending += Number(r.pendingQty || 0);
          acc.ready += Number(r.readyForFinishing || 0);
          acc.issuedFin += Number(r.issuedInFinishing || 0);
          return acc;
        },
        { issue: 0, returned: 0, short: 0, pending: 0, ready: 0, issuedFin: 0 }
      ),
    [filteredRecords]
  );

  const handleDownload = async () => {
    try {
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet("Finishing");

      const headers = [
        "Product SKU",
        "Lot No.",
        "Issue Date",
        "Last Return Date",
        "Issue Qty.",
        "Returned Qty.",
        "Short Qty.",
        "Pending Qty.",
        "Ready for Stock In",
        "Stock In",
      ];
      const headerRow = ws.addRow(headers);
      headerRow.font = { bold: true, size: 11, color: { argb: "FF000000" } };
      headerRow.eachCell((cell) => {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFD9E1F2" },
        };
        cell.border = {
          top: { style: "thin", color: { argb: "FFBFBFBF" } },
          bottom: { style: "thin", color: { argb: "FFBFBFBF" } },
          left: { style: "thin", color: { argb: "FFBFBFBF" } },
          right: { style: "thin", color: { argb: "FFBFBFBF" } },
        };
      });

      const fmtExcelDate = (val?: string | null) => {
        const formatted = fmtDate(val);
        return formatted === "-" ? "" : formatted;
      };

      filteredRecords.forEach((r) => {
        const row = ws.addRow([
          r.productSku || "",
          r.lotNo || "",
          fmtExcelDate(r.issueDate),
          fmtExcelDate(r.lastReturnDate),
          Number(r.issueQty || 0),
          Number(r.returnedQty || 0),
          Number(r.shortQty || 0),
          Number(r.pendingQty || 0),
          Number(r.readyForFinishing || 0),
          Number(r.issuedInFinishing || 0),
        ]);
        for (let col = 3; col <= 4; col += 1) {
          row.getCell(col).alignment = { horizontal: "right" };
        }
        for (let col = 5; col <= 10; col += 1) {
          row.getCell(col).numFmt = "#,##0.00";
        }
      });

      ws.autoFilter = "A1:J1";
      ws.columns = [
        { width: 28 },
        { width: 14 },
        { width: 14 },
        { width: 16 },
        { width: 13 },
        { width: 14 },
        { width: 12 },
        { width: 14 },
        { width: 18 },
        { width: 13 },
      ];

      const buf = await wb.xlsx.writeBuffer();
      const blob = new Blob([buf], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `finishing-status-${new Date().toISOString().slice(0, 10)}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error("Failed to export Excel file");
    }
  };

  return (
    <DashboardLayout title="Status [ Finishing - In House ]" fitViewport>
      <div className="h-full min-h-0 flex flex-col gap-3 overflow-hidden">
        {/* Header */}
        <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-5 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] flex items-center justify-center shrink-0">
              <ClipboardList className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-sm sm:text-lg font-extrabold tracking-tight text-[#0A0E1A] dark:text-white whitespace-nowrap">
                Status [ Finishing - In House ]
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Track lot-wise and party-wise Finishing department status
              </p>
            </div>
          </div>

          <div className="w-full sm:w-auto flex flex-wrap items-center justify-between sm:justify-end gap-1.5 sm:gap-2 sm:ml-auto">
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1 sm:gap-1.5 h-8 sm:h-9 px-2.5 sm:px-3.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF7F2] dark:bg-[#080B11] text-[11px] sm:text-xs font-semibold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3 sm:w-3.5 h-3 sm:h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
              <span>Download</span>
            </button>

            <div className="inline-flex items-center rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF7F2] dark:bg-[#080B11] p-0.5 shrink-0 max-w-full">
              <button
                type="button"
                onClick={() => {
                  setGroupMode("lot");
                  setPartyFilter("");
                }}
                className={`inline-flex items-center gap-1 sm:gap-1.5 h-7 sm:h-8 px-2 sm:px-3 rounded-lg text-[11px] sm:text-xs font-bold cursor-pointer transition-colors whitespace-nowrap ${
                  groupMode === "lot"
                    ? "bg-[#E8C16D] text-[#0A0E1A]"
                    : "text-slate-500 dark:text-slate-400"
                }`}
              >
                <List className="w-3 sm:w-3.5 h-3 sm:h-3.5" />
                <span>Lot Wise</span>
              </button>
              <button
                type="button"
                onClick={() => setGroupMode("party")}
                className={`inline-flex items-center gap-1 sm:gap-1.5 h-7 sm:h-8 px-2 sm:px-3 rounded-lg text-[11px] sm:text-xs font-bold cursor-pointer transition-colors whitespace-nowrap ${
                  groupMode === "party"
                    ? "bg-[#E8C16D] text-[#0A0E1A]"
                    : "text-slate-500 dark:text-slate-400"
                }`}
              >
                <Users className="w-3 sm:w-3.5 h-3 sm:h-3.5" />
                <span>Party Wise</span>
              </button>
            </div>
          </div>
        </section>

        {/* Filter Bar */}
        <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3 sm:p-3.5 shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
            <div className="grid h-10 w-10 place-items-center rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] shrink-0">
              <Filter className="w-4 h-4" />
            </div>

            <div className="relative flex-1 min-w-[120px] xl:flex-none">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={skuFilter}
                onChange={(e) => setSkuFilter(e.target.value)}
                placeholder="SKU."
                className="h-10 w-full xl:w-40 pl-8 pr-3 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
              />
            </div>

            <div className="relative flex-1 min-w-[120px] xl:flex-none">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={lotFilter}
                onChange={(e) => setLotFilter(e.target.value)}
                placeholder="Lot No."
                className="h-10 w-full xl:w-40 pl-8 pr-3 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
              />
            </div>

            {groupMode === "party" && (
              <div className="relative flex-1 min-w-[120px] xl:flex-none">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={partyFilter}
                  onChange={(e) => setPartyFilter(e.target.value)}
                  placeholder="Party."
                  className="h-10 w-full xl:w-44 pl-8 pr-3 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                />
              </div>
            )}

            {displayMode === "table" && (
              <div className="contents xl:flex xl:items-center xl:gap-2 xl:ml-auto">
                <div className="relative flex-1 min-w-[130px] xl:flex-none">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={globalSearch}
                    onChange={(e) => setGlobalSearch(e.target.value)}
                    placeholder="Global search..."
                    className="h-10 w-full xl:w-48 pl-8 pr-3 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                  />
                </div>

                <div className="flex items-center gap-2 ml-auto xl:ml-0">
                  <div className="relative shrink-0" ref={colsRef}>
                  <button
                    type="button"
                    onClick={() => setColsOpen((o) => !o)}
                    className="inline-flex items-center gap-1.5 h-10 px-3 rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-xs font-semibold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer whitespace-nowrap"
                  >
                    <Columns3 className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                    <span>Columns</span>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                  </button>

                  {colsOpen && (
                    <div className="absolute right-0 mt-1.5 w-52 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] shadow-xl p-1.5 z-30">
                      {COLS_LIST.map((key) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() =>
                            setVisibleCols((prev) => ({
                              ...prev,
                              [key]: !prev[key],
                            }))
                          }
                          className="w-full flex items-center justify-between px-3 py-1.5 rounded-xl text-xs font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
                        >
                          <span>{COL_LABELS[key]}</span>
                          {visibleCols[key] && (
                            <Check className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="relative shrink-0" ref={settingsRef}>
                <button
                  type="button"
                  onClick={() => setSettingsOpen((o) => !o)}
                  title="Table Settings"
                  className="grid h-10 w-10 place-items-center rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                </button>

                {settingsOpen && (
                  <div className="absolute right-0 mt-1.5 w-52 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] shadow-xl overflow-hidden z-30">
                    <div className="px-3.5 py-2.5 text-xs font-bold text-[#0A0E1A] dark:text-white border-b border-[#E7E0D2]/70 dark:border-white/[0.08]">
                      Table Settings
                    </div>
                    <div className="p-1.5 space-y-0.5">
                      <button
                        type="button"
                        disabled={!sortConfig}
                        onClick={() => {
                          setSortConfig(null);
                          setSettingsOpen(false);
                        }}
                        className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs ${
                          sortConfig
                            ? "text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
                            : "text-slate-400 cursor-not-allowed"
                        }`}
                      >
                        <ArrowUpDown className="w-3.5 h-3.5 shrink-0" />
                        <span>Clear All Sorting</span>
                      </button>
                      <button
                        type="button"
                        disabled={!hasActiveFilters}
                        onClick={() => {
                          setSkuFilter("");
                          setLotFilter("");
                          setPartyFilter("");
                          setGlobalSearch("");
                          setSettingsOpen(false);
                        }}
                        className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs ${
                          hasActiveFilters
                            ? "text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
                            : "text-slate-400 cursor-not-allowed"
                        }`}
                      >
                        <Filter className="w-3.5 h-3.5 shrink-0" />
                        <span>Clear All Filters</span>
                      </button>
                    </div>
                    <div className="px-3.5 py-2.5 text-xs font-bold text-[#0A0E1A] dark:text-white border-t border-b border-[#E7E0D2]/70 dark:border-white/[0.08]">
                      Column Pinning
                    </div>
                    <div className="p-1.5">
                      <button
                        type="button"
                        disabled={!hasPinnedCols}
                        onClick={() => {
                          setPinnedCols({});
                          setSettingsOpen(false);
                        }}
                        className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs ${
                          hasPinnedCols
                            ? "text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
                            : "text-slate-400 cursor-not-allowed"
                        }`}
                      >
                        <PinOff className="w-3.5 h-3.5 shrink-0" />
                        <span>Reset All Pinning</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={loadStatus}
                title="Refresh"
                className="grid h-10 w-10 place-items-center rounded-full border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-rose-500 hover:bg-rose-100 dark:hover:bg-rose-500/20 cursor-pointer shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              </button>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Content: Card Grid or Table */}
        {loading ? (
          <section className="flex-1 min-h-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-16 text-center text-xs text-slate-400">
            Loading Finishing status...
          </section>
        ) : displayMode === "grid" ? (
          filteredRecords.length === 0 ? (
            <section className="flex-1 min-h-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-16 text-center">
              <div className="flex flex-col items-center gap-2 text-slate-400">
                <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/30 bg-[#FFF9EC] dark:bg-[#1A160E] text-[#E8C16D] flex items-center justify-center">
                  <ClipboardList className="w-5 h-5" />
                </div>
                <span className="text-xs font-medium">No lots found in Finishing</span>
              </div>
            </section>
          ) : groupMode === "party" ? (
            <div className="min-h-0 flex-1 overflow-auto space-y-3.5">
              {partyGroups.map((pg) => {
                const initials = pg.partyName
                  .split(/\s+/)
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((w) => w[0]?.toUpperCase() || "")
                  .join("");
                return (
                  <div
                    key={pg.partyName}
                    className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden flex flex-col lg:flex-row"
                  >
                    {/* Left Party Sidebar */}
                    <div className="lg:w-44 shrink-0 border-b lg:border-b-0 lg:border-r border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF7F2]/60 dark:bg-[#0B101C]/60 p-4 flex flex-col items-center justify-center text-center gap-2">
                      <div className="w-16 h-16 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#141A29] flex items-center justify-center shadow-sm">
                        {initials ? (
                          <span className="text-lg font-extrabold text-[#B88728] dark:text-[#E8C16D]">
                            {initials}
                          </span>
                        ) : (
                          <Users className="w-6 h-6 text-slate-400" />
                        )}
                      </div>
                      <div className="text-sm font-bold text-[#0A0E1A] dark:text-white leading-tight break-words max-w-full">
                        {pg.partyName}
                      </div>
                      <div className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                        {pg.lots.length} {pg.lots.length === 1 ? "lot" : "lots"}
                      </div>
                    </div>

                    {/* Right Horizontal Lot Cards (stacked vertically on mobile) */}
                    <div className="flex-1 min-w-0 p-3.5 flex flex-col sm:flex-row gap-3 sm:overflow-x-auto">
                      {pg.lots.map((r) => {
                        const days = calcDays(r.issueDate);
                        const pendPct = r.issueQty > 0 ? Math.round((r.pendingQty / r.issueQty) * 100) : 0;
                        const shortPct = r.issueQty > 0 ? Math.round((r.shortQty / r.issueQty) * 100) : 0;
                        const compPct = r.issueQty > 0 ? Math.round((r.returnedQty / r.issueQty) * 100) : 0;
                        const imgSrc = resolveImageUrl(r.imageUrl);
                        const showImg = Boolean(imgSrc && !failedImageUrls[imgSrc]);
                        return (
                          <div
                            key={r.id || r.lotNo}
                            className="w-full sm:w-auto sm:min-w-[410px] lg:min-w-[440px] xl:min-w-[450px] sm:shrink-0 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF7F2]/40 dark:bg-[#0B101C]/70 p-4 space-y-4 hover:border-[#E8C16D]/60 transition-colors flex flex-col justify-between"
                          >
                            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2.5">
                              <div className="flex items-center gap-3 min-w-0">
                                {showImg && imgSrc ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPreviewImage({ url: imgSrc, sku: r.productSku || r.lotNo })
                                    }
                                    title="Preview image"
                                    className="group relative w-12 h-12 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF7F2] dark:bg-[#080B11] flex items-center justify-center overflow-hidden shrink-0 cursor-pointer"
                                  >
                                    <img
                                      src={imgSrc}
                                      alt={r.productSku || r.lotNo}
                                      onError={() =>
                                        setFailedImageUrls((prev) => ({ ...prev, [imgSrc]: true }))
                                      }
                                      className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                                    />
                                    <span className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                      <ZoomIn className="w-4 h-4 text-white" />
                                    </span>
                                  </button>
                                ) : (
                                  <div className="w-12 h-12 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF7F2] dark:bg-[#080B11] flex items-center justify-center overflow-hidden shrink-0">
                                    <Package className="w-5 h-5 text-slate-400" />
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <div className="text-sm font-extrabold text-[#0A0E1A] dark:text-white break-words leading-snug" title={r.lotNo}>
                                    {r.lotNo}
                                  </div>
                                  <div className="text-[11px] font-medium text-slate-600 dark:text-slate-400 break-words leading-snug" title={r.productSku || ""}>
                                    {r.productSku || "—"}
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 border-t border-[#E7E0D2]/60 dark:border-white/[0.06] pt-2 sm:border-t-0 sm:pt-0">
                                <div className="text-left sm:text-right text-[11px] font-semibold text-slate-600 dark:text-slate-400 leading-snug">
                                  <div>
                                    Issue:{" "}
                                    <span className="font-bold text-[#0A0E1A] dark:text-slate-200">
                                      {fmtDate(r.issueDate)}
                                    </span>
                                  </div>
                                  <div>
                                    Last Ret:{" "}
                                    <span className="font-bold text-[#0A0E1A] dark:text-slate-200">
                                      {fmtDate(r.lastReturnDate)}
                                    </span>
                                  </div>
                                </div>
                                <div className="px-2.5 py-1.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-center">
                                  <div className="text-sm font-extrabold text-[#0A0E1A] dark:text-white leading-none">
                                    {days}
                                  </div>
                                  <div className="text-[10px] font-semibold text-slate-600 dark:text-slate-400 mt-0.5">
                                    days
                                  </div>
                                </div>
                              </div>
                            </div>

                            <div className="space-y-3">
                              <div className="flex items-center justify-between text-xs">
                                <div>
                                  <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                                    Issued
                                  </div>
                                  <div className="text-base font-extrabold text-[#0A0E1A] dark:text-white">
                                    {fmtNum(r.issueQty)}
                                  </div>
                                </div>
                                <span className="font-bold text-slate-500 dark:text-slate-400">→</span>
                                <div className="text-right">
                                  <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                                    Returned
                                  </div>
                                  <div className="text-base font-extrabold text-[#0A0E1A] dark:text-white">
                                    {fmtNum(r.returnedQty)}
                                  </div>
                                </div>
                              </div>

                              <div className="h-2 w-full rounded-full bg-amber-500/25 overflow-hidden">
                                <div
                                  className="h-full bg-emerald-500 transition-all"
                                  style={{ width: `${Math.min(100, Math.max(0, compPct))}%` }}
                                />
                              </div>

                              <div className="grid grid-cols-2 gap-2.5 text-xs">
                                <div className="rounded-xl border border-[#E7E0D2]/70 dark:border-white/[0.06] bg-white dark:bg-[#080B11] px-3 py-2 flex items-center justify-between">
                                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                                    Pending
                                  </span>
                                  <span className="text-sm font-bold text-[#B88728] dark:text-[#E8C16D]">
                                    {fmtNum(r.pendingQty)}{" "}
                                    <span className="text-[10px] opacity-85">{pendPct}%</span>
                                  </span>
                                </div>
                                <div className="rounded-xl border border-[#E7E0D2]/70 dark:border-white/[0.06] bg-white dark:bg-[#080B11] px-3 py-2 flex items-center justify-between">
                                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                                    Short
                                  </span>
                                  <span className="text-sm font-bold text-rose-500">
                                    {fmtNum(r.shortQty)}{" "}
                                    <span className="text-[10px] opacity-85">{shortPct}%</span>
                                  </span>
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="min-h-0 flex-1 overflow-auto grid content-start items-start grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {filteredRecords.map((r) => {
                const days = calcDays(r.issueDate);
                const pendPct = r.issueQty > 0 ? Math.round((r.pendingQty / r.issueQty) * 100) : 0;
                const shortPct = r.issueQty > 0 ? Math.round((r.shortQty / r.issueQty) * 100) : 0;
                const compPct = r.issueQty > 0 ? Math.round((r.returnedQty / r.issueQty) * 100) : 0;
                const imgSrc = resolveImageUrl(r.imageUrl);
                const showImg = Boolean(imgSrc && !failedImageUrls[imgSrc]);
                return (
                  <div
                    key={r.id || r.lotNo}
                    className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 shadow-sm space-y-4 hover:border-[#E8C16D]/60 transition-colors flex flex-col justify-between"
                  >
                    <div className="flex flex-col xl:flex-row xl:items-start xl:justify-between gap-2.5">
                      <div className="flex items-center gap-3 min-w-0">
                        {showImg && imgSrc ? (
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewImage({ url: imgSrc, sku: r.productSku || r.lotNo })
                            }
                            title="Preview image"
                            className="group relative w-12 h-12 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF7F2] dark:bg-[#080B11] flex items-center justify-center overflow-hidden shrink-0 cursor-pointer"
                          >
                            <img
                              src={imgSrc}
                              alt={r.productSku || r.lotNo}
                              onError={() =>
                                setFailedImageUrls((prev) => ({ ...prev, [imgSrc]: true }))
                              }
                              className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                            />
                            <span className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                              <ZoomIn className="w-4 h-4 text-white" />
                            </span>
                          </button>
                        ) : (
                          <div className="w-12 h-12 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF7F2] dark:bg-[#080B11] flex items-center justify-center overflow-hidden shrink-0">
                            <Package className="w-5 h-5 text-slate-400" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-extrabold text-[#0A0E1A] dark:text-white whitespace-nowrap truncate" title={r.lotNo}>
                            {r.lotNo}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap truncate" title={r.productSku || ""}>
                            {r.productSku || "—"}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between xl:justify-end gap-2 shrink-0 border-t border-[#E7E0D2]/60 dark:border-white/[0.06] pt-2 xl:border-t-0 xl:pt-0">
                        <div className="text-left xl:text-right text-[11px] font-semibold text-slate-600 dark:text-slate-400 leading-snug">
                          <div>
                            Issue:{" "}
                            <span className="font-bold text-[#0A0E1A] dark:text-slate-200">
                              {fmtDate(r.issueDate)}
                            </span>
                          </div>
                          <div>
                            Last Ret:{" "}
                            <span className="font-bold text-[#0A0E1A] dark:text-slate-200">
                              {fmtDate(r.lastReturnDate)}
                            </span>
                          </div>
                        </div>
                        <div className="px-2.5 py-1.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF7F2] dark:bg-[#080B11] text-center">
                          <div className="text-sm font-extrabold text-[#0A0E1A] dark:text-white leading-none">
                            {days}
                          </div>
                          <div className="text-[10px] font-semibold text-slate-600 dark:text-slate-400 mt-0.5">days</div>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-stretch">
                      <div className="sm:col-span-9 flex flex-col justify-between gap-3">
                        <div className="flex items-center justify-between text-xs">
                          <div>
                            <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300">Issued</div>
                            <div className="text-base font-extrabold text-[#0A0E1A] dark:text-white">
                              {fmtNum(r.issueQty)}
                            </div>
                          </div>
                          <span className="font-bold text-slate-500 dark:text-slate-400">→</span>
                          <div className="text-right">
                            <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300">Completed</div>
                            <div className="text-base font-extrabold text-[#0A0E1A] dark:text-white">
                              {fmtNum(r.returnedQty)}
                            </div>
                          </div>
                        </div>

                        <div className="h-2 w-full rounded-full bg-amber-500/25 overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 transition-all"
                            style={{ width: `${Math.min(100, Math.max(0, compPct))}%` }}
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-2.5 text-xs">
                          <div className="rounded-xl border border-[#E7E0D2]/70 dark:border-white/[0.06] bg-[#FAF7F2] dark:bg-[#080B11] px-3 py-2 flex items-center justify-between">
                            <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300">Pending</span>
                            <span className="text-sm font-bold text-[#B88728] dark:text-[#E8C16D]">
                              {fmtNum(r.pendingQty)}{" "}
                              <span className="text-[10px] opacity-85">{pendPct}%</span>
                            </span>
                          </div>
                          <div className="rounded-xl border border-[#E7E0D2]/70 dark:border-white/[0.06] bg-[#FAF7F2] dark:bg-[#080B11] px-3 py-2 flex items-center justify-between">
                            <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300">Short</span>
                            <span className="text-sm font-bold text-rose-500">
                              {fmtNum(r.shortQty)}{" "}
                              <span className="text-[10px] opacity-85">{shortPct}%</span>
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="sm:col-span-3 grid grid-cols-2 sm:flex sm:flex-col sm:justify-between gap-2.5 text-center">
                        <div className="flex-1 rounded-xl border border-[#E7E0D2]/70 dark:border-white/[0.06] bg-[#FAF7F2] dark:bg-[#080B11] p-2 flex flex-col items-center justify-center">
                          <div className="text-[10px] font-bold text-slate-700 dark:text-slate-300 leading-tight">
                            Ready for Stock In
                          </div>
                          <div className="text-sm font-extrabold text-[#0A0E1A] dark:text-white mt-0.5">
                            {fmtNum(r.readyForFinishing)}
                          </div>
                        </div>
                        <div className="flex-1 rounded-xl border border-[#E7E0D2]/70 dark:border-white/[0.06] bg-[#FAF7F2] dark:bg-[#080B11] p-2 flex flex-col items-center justify-center">
                          <div className="text-[10px] font-bold text-slate-700 dark:text-slate-300 leading-tight">
                            Issued in Stock In
                          </div>
                          <div className="text-sm font-extrabold text-[#0A0E1A] dark:text-white mt-0.5">
                            {fmtNum(r.issuedInFinishing)}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : (
          <section className="flex min-h-0 min-w-0 flex-1 flex-col rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden">
            <div className="min-h-0 flex-1 overflow-auto">
              <table className="w-full text-left border-collapse min-w-[1100px]">
                <thead>
                  {groupMode === "party" ? (
                    <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap">
                      <th className="py-3 px-3.5 w-12">No.</th>
                      {visibleCols.party && <th className="py-3 px-3">Party.</th>}
                      {visibleCols.lotNo && <th className="py-3 px-3">Lot No.</th>}
                      {visibleCols.sku && <th className="py-3 px-3">SKU.</th>}
                      {visibleCols.issueDate && <th className="py-3 px-3">Issue Date.</th>}
                      {visibleCols.lastReturnDate && <th className="py-3 px-3">Return Date.</th>}
                      {visibleCols.issueQty && <th className="py-3 px-3 text-right">Order Qty.</th>}
                      {visibleCols.shortQty && <th className="py-3 px-3 text-right">Short Qty.</th>}
                      {visibleCols.returnedQty && <th className="py-3 px-3 text-right">Returned Qty.</th>}
                      {visibleCols.pendingQty && <th className="py-3 px-3 text-right">Pending Qty.</th>}
                      {visibleCols.readyForFinishing && <th className="py-3 px-3 text-right">Ready for Stock In.</th>}
                      {visibleCols.issuedInFinishing && <th className="py-3 px-3 text-right">Issued In Finishing.</th>}
                    </tr>
                  ) : (
                    <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap">
                      <th className="py-3 px-3.5 w-12">No.</th>
                      {visibleCols.image && <th className="py-3 px-2 w-12" />}
                      {visibleCols.sku && <th className="py-3 px-3">Product SKU</th>}
                      {visibleCols.lotNo && <th className="py-3 px-3">Lot No.</th>}
                      {visibleCols.issueDate && <th className="py-3 px-3">Issue Date.</th>}
                      {visibleCols.lastReturnDate && <th className="py-3 px-3">Last Return Date.</th>}
                      {visibleCols.issueQty && <th className="py-3 px-3 text-right">Issue Qty.</th>}
                      {visibleCols.returnedQty && <th className="py-3 px-3 text-right">Returned Qty.</th>}
                      {visibleCols.shortQty && <th className="py-3 px-3 text-right">Short Qty.</th>}
                      {visibleCols.pendingQty && <th className="py-3 px-3 text-right">Pending Qty.</th>}
                      {visibleCols.readyForFinishing && <th className="py-3 px-3 text-right">Ready for Stock In.</th>}
                      {visibleCols.issuedInFinishing && <th className="py-3 px-3 text-right">Issued In Finishing.</th>}
                    </tr>
                  )}
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05] text-xs">
                  {filteredRecords.length === 0 ? (
                    <tr>
                      <td colSpan={12} className="py-16 text-center text-slate-400">
                        No data available
                      </td>
                    </tr>
                  ) : groupMode === "party" ? (
                    filteredRecords.map((r, idx) => (
                      <tr
                        key={r.id || r.lotNo}
                        className="hover:bg-[#FFF9EC]/45 dark:hover:bg-white/[0.02]"
                      >
                        <td className="py-2.5 px-3.5 text-slate-500">{idx + 1}</td>
                        {visibleCols.party && (
                          <td className="py-2.5 px-3 font-medium text-[#0A0E1A] dark:text-white whitespace-nowrap">
                            {r.partyName || "Unassigned"}
                          </td>
                        )}
                        {visibleCols.lotNo && (
                          <td className="py-2.5 px-3 font-bold text-[#0A0E1A] dark:text-white whitespace-nowrap">
                            {r.lotNo}
                          </td>
                        )}
                        {visibleCols.sku && (
                          <td className="py-2.5 px-3 font-medium text-[#0A0E1A] dark:text-white">
                            {r.productSku || "—"}
                          </td>
                        )}
                        {visibleCols.issueDate && (
                          <td className="py-2.5 px-3 whitespace-nowrap">{fmtDate(r.issueDate)}</td>
                        )}
                        {visibleCols.lastReturnDate && (
                          <td className="py-2.5 px-3 whitespace-nowrap">{fmtDate(r.lastReturnDate)}</td>
                        )}
                        {visibleCols.issueQty && (
                          <td className="py-2.5 px-3 text-right font-mono font-bold">
                            {fmtNum(r.issueQty)}
                          </td>
                        )}
                        {visibleCols.shortQty && (
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-rose-500">
                            {fmtNum(r.shortQty)}
                          </td>
                        )}
                        {visibleCols.returnedQty && (
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                            {fmtNum(r.returnedQty)}
                          </td>
                        )}
                        {visibleCols.pendingQty && (
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-[#B88728] dark:text-[#E8C16D]">
                            {fmtNum(r.pendingQty)}
                          </td>
                        )}
                        {visibleCols.readyForFinishing && (
                          <td className="py-2.5 px-3 text-right font-mono">
                            {fmtNum(r.readyForFinishing)}
                          </td>
                        )}
                        {visibleCols.issuedInFinishing && (
                          <td className="py-2.5 px-3 text-right font-mono">
                            {fmtNum(r.issuedInFinishing)}
                          </td>
                        )}
                      </tr>
                    ))
                  ) : (
                    filteredRecords.map((r, idx) => (
                      <tr
                        key={r.id || r.lotNo}
                        className="hover:bg-[#FFF9EC]/45 dark:hover:bg-white/[0.02]"
                      >
                        <td className="py-2.5 px-3.5 text-slate-500">{idx + 1}</td>
                        {visibleCols.image && (() => {
                          const imgSrc = resolveImageUrl(r.imageUrl);
                          const showImg = Boolean(imgSrc && !failedImageUrls[imgSrc]);
                          return (
                            <td className="py-2 px-2">
                              {showImg && imgSrc ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPreviewImage({ url: imgSrc, sku: r.productSku || r.lotNo })
                                  }
                                  title="Preview image"
                                  className="group relative w-8 h-8 rounded-lg border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF7F2] dark:bg-[#080B11] flex items-center justify-center overflow-hidden cursor-pointer"
                                >
                                  <img
                                    src={imgSrc}
                                    alt={r.productSku || r.lotNo}
                                    onError={() =>
                                      setFailedImageUrls((prev) => ({ ...prev, [imgSrc]: true }))
                                    }
                                    className="w-full h-full object-cover"
                                  />
                                  <span className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                    <ZoomIn className="w-3.5 h-3.5 text-white" />
                                  </span>
                                </button>
                              ) : (
                                <div className="w-8 h-8 rounded-lg border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF7F2] dark:bg-[#080B11] flex items-center justify-center overflow-hidden">
                                  <Package className="w-4 h-4 text-slate-400" />
                                </div>
                              )}
                            </td>
                          );
                        })()}
                        {visibleCols.sku && (
                          <td className="py-2.5 px-3 font-medium text-[#0A0E1A] dark:text-white">
                            {r.productSku || "—"}
                          </td>
                        )}
                        {visibleCols.lotNo && (
                          <td className="py-2.5 px-3 font-bold text-[#0A0E1A] dark:text-white">
                            {r.lotNo}
                          </td>
                        )}
                        {visibleCols.issueDate && (
                          <td className="py-2.5 px-3 whitespace-nowrap">{fmtDate(r.issueDate)}</td>
                        )}
                        {visibleCols.lastReturnDate && (
                          <td className="py-2.5 px-3 whitespace-nowrap">{fmtDate(r.lastReturnDate)}</td>
                        )}
                        {visibleCols.issueQty && (
                          <td className="py-2.5 px-3 text-right font-mono font-bold">
                            {fmtNum(r.issueQty)}
                          </td>
                        )}
                        {visibleCols.returnedQty && (
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                            {fmtNum(r.returnedQty)}
                          </td>
                        )}
                        {visibleCols.shortQty && (
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-rose-500">
                            {fmtNum(r.shortQty)}
                          </td>
                        )}
                        {visibleCols.pendingQty && (
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-[#B88728] dark:text-[#E8C16D]">
                            {fmtNum(r.pendingQty)}
                          </td>
                        )}
                        {visibleCols.readyForFinishing && (
                          <td className="py-2.5 px-3 text-right font-mono">
                            {fmtNum(r.readyForFinishing)}
                          </td>
                        )}
                        {visibleCols.issuedInFinishing && (
                          <td className="py-2.5 px-3 text-right font-mono">
                            {fmtNum(r.issuedInFinishing)}
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
                <tfoot>
                  {groupMode === "party" ? (
                    <tr className="border-t border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/60 dark:bg-[#0B101C] text-xs font-bold">
                      <td className="py-3 px-3.5 text-[#0A0E1A] dark:text-white whitespace-nowrap">
                        Total. {filteredRecords.length}
                      </td>
                      {visibleCols.party && <td />}
                      {visibleCols.lotNo && <td />}
                      {visibleCols.sku && <td />}
                      {visibleCols.issueDate && <td />}
                      {visibleCols.lastReturnDate && <td />}
                      {visibleCols.issueQty && (
                        <td className="py-3 px-3 text-right font-mono whitespace-nowrap">
                          <span className="text-[11px] font-sans font-normal text-slate-400 mr-2">
                            Total:
                          </span>
                          {fmtNum(totals.issue)}
                        </td>
                      )}
                      {visibleCols.shortQty && (
                        <td className="py-3 px-3 text-right font-mono text-rose-500 whitespace-nowrap">
                          <span className="text-[11px] font-sans font-normal text-slate-400 mr-2">
                            Total:
                          </span>
                          {fmtNum(totals.short)}(
                          {totals.issue > 0 ? Math.round((totals.short / totals.issue) * 100) : 0}%)
                        </td>
                      )}
                      {visibleCols.returnedQty && (
                        <td className="py-3 px-3 text-right font-mono text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                          <span className="text-[11px] font-sans font-normal text-slate-400 mr-2">
                            Total:
                          </span>
                          {fmtNum(totals.returned)}
                        </td>
                      )}
                      {visibleCols.pendingQty && (
                        <td className="py-3 px-3 text-right font-mono text-[#B88728] dark:text-[#E8C16D] whitespace-nowrap">
                          <span className="text-[11px] font-sans font-normal text-slate-400 mr-2">
                            Total:
                          </span>
                          {fmtNum(totals.pending)}
                        </td>
                      )}
                      {visibleCols.readyForFinishing && (
                        <td className="py-3 px-3 text-right font-mono whitespace-nowrap">
                          <span className="text-[11px] font-sans font-normal text-slate-400 mr-2">
                            Total:
                          </span>
                          {fmtNum(totals.ready)}
                        </td>
                      )}
                      {visibleCols.issuedInFinishing && (
                        <td className="py-3 px-3 text-right font-mono whitespace-nowrap">
                          <span className="text-[11px] font-sans font-normal text-slate-400 mr-2">
                            Total:
                          </span>
                          {fmtNum(totals.issuedFin)}
                        </td>
                      )}
                    </tr>
                  ) : (
                    <tr className="border-t border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/60 dark:bg-[#0B101C] text-xs font-bold">
                      <td className="py-3 px-3.5 text-[#0A0E1A] dark:text-white whitespace-nowrap">
                        Total. {filteredRecords.length}
                      </td>
                      {visibleCols.image && <td />}
                      {visibleCols.sku && <td />}
                      {visibleCols.lotNo && <td />}
                      {visibleCols.issueDate && <td />}
                      {visibleCols.lastReturnDate && <td />}
                      {visibleCols.issueQty && (
                        <td className="py-3 px-3 text-right font-mono whitespace-nowrap">
                          <span className="text-[11px] font-sans font-normal text-slate-400 mr-2">
                            Total:
                          </span>
                          {fmtNum(totals.issue)}
                        </td>
                      )}
                      {visibleCols.returnedQty && (
                        <td className="py-3 px-3 text-right font-mono text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                          <span className="text-[11px] font-sans font-normal text-slate-400 mr-2">
                            Total:
                          </span>
                          {fmtNum(totals.returned)}
                        </td>
                      )}
                      {visibleCols.shortQty && (
                        <td className="py-3 px-3 text-right font-mono text-rose-500 whitespace-nowrap">
                          <span className="text-[11px] font-sans font-normal text-slate-400 mr-2">
                            Total:
                          </span>
                          {fmtNum(totals.short)}
                        </td>
                      )}
                      {visibleCols.pendingQty && (
                        <td className="py-3 px-3 text-right font-mono text-[#B88728] dark:text-[#E8C16D] whitespace-nowrap">
                          <span className="text-[11px] font-sans font-normal text-slate-400 mr-2">
                            Total:
                          </span>
                          {fmtNum(totals.pending)}
                        </td>
                      )}
                      {visibleCols.readyForFinishing && (
                        <td className="py-3 px-3 text-right font-mono whitespace-nowrap">
                          <span className="text-[11px] font-sans font-normal text-slate-400 mr-2">
                            Total:
                          </span>
                          {fmtNum(totals.ready)}
                        </td>
                      )}
                      {visibleCols.issuedInFinishing && (
                        <td className="py-3 px-3 text-right font-mono whitespace-nowrap">
                          <span className="text-[11px] font-sans font-normal text-slate-400 mr-2">
                            Total:
                          </span>
                          {fmtNum(totals.issuedFin)}
                        </td>
                      )}
                    </tr>
                  )}
                </tfoot>
              </table>
            </div>
          </section>
        )}

        {/* Bottom Info & Table / Card View Toggle */}
        <section className="shrink-0 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] px-4 py-2.5 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-rose-500 dark:text-rose-400">
            <Megaphone className="w-3.5 h-3.5 shrink-0" />
            <span>SHOWING LOTS CURRENTLY IN THE FINISHING DEPARTMENT.</span>
          </div>

          <div className="inline-flex items-center rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF7F2] dark:bg-[#080B11] p-0.5 ml-auto">
            <button
              type="button"
              onClick={() => setDisplayMode("table")}
              title="Table View"
              className={`w-8 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                displayMode === "table"
                  ? "bg-[#E8C16D] text-[#0A0E1A]"
                  : "text-slate-500 hover:text-[#0A0E1A] dark:text-slate-400 dark:hover:text-white"
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setDisplayMode("grid")}
              title="Card View"
              className={`w-8 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                displayMode === "grid"
                  ? "bg-[#E8C16D] text-[#0A0E1A]"
                  : "text-slate-500 hover:text-[#0A0E1A] dark:text-slate-400 dark:hover:text-white"
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>
      </div>

      {previewImage && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex flex-col items-center justify-center p-4 gap-4"
          onClick={() => setPreviewImage(null)}
        >
          <div
            className="relative max-w-[90vw] max-h-[78vh] flex items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={previewImage.url}
              alt={previewImage.sku}
              className="max-w-full max-h-[78vh] rounded-2xl object-contain bg-white shadow-2xl"
            />
          </div>
          <div
            className="inline-flex items-center gap-3 rounded-xl bg-[#161922] border border-white/10 px-4 py-2.5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <span className="text-sm font-bold text-white tracking-wide">
              {previewImage.sku}
            </span>
            <span className="h-4 w-px bg-white/20" />
            <button
              type="button"
              onClick={() => handleDownloadPreviewImage(previewImage.url, previewImage.sku)}
              title="Download image"
              className="text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setPreviewImage(null)}
              title="Close"
              className="text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
