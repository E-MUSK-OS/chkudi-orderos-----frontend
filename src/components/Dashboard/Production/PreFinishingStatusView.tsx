"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ExcelJS from "exceljs";
import {
  ArrowUpDown,
  Check,
  ClipboardList,
  Columns3,
  Download,
  Filter,
  LayoutGrid,
  List,
  Megaphone,
  Package,
  Pin,
  PinOff,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Table2,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import {
  preFinishingStatusService,
  type PreFinishingLotStatusRecord,
} from "./services/preFinishingStatus.service";

type ViewMode = "lot" | "party";

type ColKey =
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
  image: "Image",
  sku: "Product SKU",
  lotNo: "Lot No.",
  issueDate: "Issue Date.",
  lastReturnDate: "Last Return Date.",
  issueQty: "Issue Qty.",
  returnedQty: "Returned Qty.",
  shortQty: "Short Qty.",
  pendingQty: "Pending Qty.",
  readyForFinishing: "Ready for Finishing.",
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

function calcPct(part: number, total: number): number {
  if (!total || total <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((part / total) * 100)));
}

interface PartyGroupRow {
  partyName: string;
  lotCount: number;
  issueQty: number;
  returnedQty: number;
  shortQty: number;
  pendingQty: number;
  readyForFinishing: number;
  issuedInFinishing: number;
}

export default function PreFinishingStatusView() {
  const [loading, setLoading] = useState(true);
  const [records, setRecords] = useState<PreFinishingLotStatusRecord[]>([]);
  const [viewMode, setViewMode] = useState<ViewMode>("lot");
  const [displayMode, setDisplayMode] = useState<"table" | "grid">("table");

  const [skuSearch, setSkuSearch] = useState("");
  const [lotSearch, setLotSearch] = useState("");
  const [globalSearch, setGlobalSearch] = useState("");

  const [colsMenuOpen, setColsMenuOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const colsRef = useRef<HTMLDivElement>(null);
  const [settingsMenuOpen, setSettingsMenuOpen] = useState(false);
  const settingsRef = useRef<HTMLDivElement>(null);
  const [sortConfig, setSortConfig] = useState<{
    key: ColKey | "partyName" | "lotCount";
    dir: "asc" | "desc";
  } | null>(null);
  const [pinnedCols, setPinnedCols] = useState<Partial<Record<ColKey, boolean>>>({});
  const [visibleCols, setVisibleCols] = useState<Record<ColKey, boolean>>({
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

  const loadStatus = useCallback(async () => {
    try {
      setLoading(true);
      const data = await preFinishingStatusService.getAll();
      setRecords(data.records || []);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load Pre Finishing Status");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest("[data-pfs-cols]")) {
        setColsMenuOpen(false);
      }
      if (!target.closest("[data-pfs-settings]")) {
        setSettingsMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const toggleSort = (key: ColKey | "partyName" | "lotCount") => {
    setSortConfig((prev) => {
      if (!prev || prev.key !== key) return { key, dir: "asc" };
      if (prev.dir === "asc") return { key, dir: "desc" };
      return null;
    });
  };

  const hasActiveFilters = Boolean(
    skuSearch.trim() || lotSearch.trim() || globalSearch.trim()
  );
  const hasPinnedCols = Object.values(pinnedCols).some(Boolean);

  const filteredRecords = useMemo(() => {
    const skuQ = skuSearch.trim().toLowerCase();
    const lotQ = lotSearch.trim().toLowerCase();
    const gQ = globalSearch.trim().toLowerCase();

    const base = records.filter((r) => {
      if (skuQ && !(r.productSku || "").toLowerCase().includes(skuQ))
        return false;
      if (lotQ && !(r.lotNo || "").toLowerCase().includes(lotQ)) return false;
      if (gQ) {
        const hay = [
          r.productSku,
          r.lotNo,
          r.partyName,
          r.processName,
          r.status,
          fmtDate(r.issueDate),
          fmtDate(r.lastReturnDate),
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(gQ)) return false;
      }
      return true;
    });

    if (!sortConfig || viewMode !== "lot") return base;
    const { key, dir } = sortConfig;
    const mul = dir === "asc" ? 1 : -1;
    return [...base].sort((a, b) => {
      switch (key) {
        case "sku":
          return (a.productSku || "").localeCompare(b.productSku || "") * mul;
        case "lotNo":
          return (a.lotNo || "").localeCompare(b.lotNo || "") * mul;
        case "issueDate":
          return (
            (new Date(a.issueDate || 0).getTime() -
              new Date(b.issueDate || 0).getTime()) *
            mul
          );
        case "lastReturnDate":
          return (
            (new Date(a.lastReturnDate || 0).getTime() -
              new Date(b.lastReturnDate || 0).getTime()) *
            mul
          );
        case "issueQty":
        case "returnedQty":
        case "shortQty":
        case "pendingQty":
        case "readyForFinishing":
        case "issuedInFinishing":
          return (Number(a[key] || 0) - Number(b[key] || 0)) * mul;
        default:
          return 0;
      }
    });
  }, [records, skuSearch, lotSearch, globalSearch, sortConfig, viewMode]);

  const partyRows = useMemo<PartyGroupRow[]>(() => {
    const map = new Map<string, PartyGroupRow>();
    for (const r of filteredRecords) {
      const key = (r.partyName || "").trim() || "Unassigned Party";
      if (!map.has(key)) {
        map.set(key, {
          partyName: key,
          lotCount: 0,
          issueQty: 0,
          returnedQty: 0,
          shortQty: 0,
          pendingQty: 0,
          readyForFinishing: 0,
          issuedInFinishing: 0,
        });
      }
      const g = map.get(key)!;
      g.lotCount += 1;
      g.issueQty += Number(r.issueQty || 0);
      g.returnedQty += Number(r.returnedQty || 0);
      g.shortQty += Number(r.shortQty || 0);
      g.pendingQty += Number(r.pendingQty || 0);
      g.readyForFinishing += Number(r.readyForFinishing || 0);
      g.issuedInFinishing += Number(r.issuedInFinishing || 0);
    }
    const list = Array.from(map.values()).sort((a, b) =>
      a.partyName.localeCompare(b.partyName)
    );
    if (!sortConfig || viewMode !== "party") return list;
    const { key, dir } = sortConfig;
    const mul = dir === "asc" ? 1 : -1;
    return [...list].sort((a, b) => {
      if (key === "partyName") return a.partyName.localeCompare(b.partyName) * mul;
      if (
        key === "lotCount" ||
        key === "issueQty" ||
        key === "returnedQty" ||
        key === "shortQty" ||
        key === "pendingQty" ||
        key === "readyForFinishing" ||
        key === "issuedInFinishing"
      ) {
        return (Number(a[key] || 0) - Number(b[key] || 0)) * mul;
      }
      return 0;
    });
  }, [filteredRecords, sortConfig, viewMode]);

  const totals = useMemo(() => {
    return filteredRecords.reduce(
      (acc, r) => ({
        issueQty: acc.issueQty + Number(r.issueQty || 0),
        returnedQty: acc.returnedQty + Number(r.returnedQty || 0),
        shortQty: acc.shortQty + Number(r.shortQty || 0),
        pendingQty: acc.pendingQty + Number(r.pendingQty || 0),
        readyForFinishing:
          acc.readyForFinishing + Number(r.readyForFinishing || 0),
        issuedInFinishing:
          acc.issuedInFinishing + Number(r.issuedInFinishing || 0),
      }),
      {
        issueQty: 0,
        returnedQty: 0,
        shortQty: 0,
        pendingQty: 0,
        readyForFinishing: 0,
        issuedInFinishing: 0,
      }
    );
  }, [filteredRecords]);

  const shortPct =
    totals.issueQty > 0
      ? Math.round((totals.shortQty / totals.issueQty) * 100)
      : 0;

  const handleResetFilters = () => {
    setSkuSearch("");
    setLotSearch("");
    setGlobalSearch("");
    loadStatus();
  };

  const handleDownloadExcel = async () => {
    try {
      const workbook = new ExcelJS.Workbook();
      const sheetName =
        viewMode === "lot" ? "Pre Finishing Status" : "Party Wise Status";
      const ws = workbook.addWorksheet(sheetName, {
        views: [{ state: "frozen", ySplit: 1 }],
      });

      const styleHeaderRow = (row: ExcelJS.Row, colCount: number) => {
        row.height = 22;
        row.eachCell((cell, colNumber) => {
          if (colNumber > colCount) return;
          cell.font = { bold: true, size: 10, color: { argb: "FF0F172A" } };
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FFDCE6F1" },
          };
          cell.alignment = { vertical: "middle", horizontal: "left" };
          cell.border = {
            top: { style: "thin", color: { argb: "FFCBD5E1" } },
            bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
            left: { style: "thin", color: { argb: "FFCBD5E1" } },
            right: { style: "thin", color: { argb: "FFCBD5E1" } },
          };
        });
      };

      if (viewMode === "lot") {
        const headers = [
          "No.",
          "Product SKU",
          "Lot No.",
          "Issue Date.",
          "Last Return Date.",
          "Issue Qty.",
          "Returned Qty.",
          "Short Qty.",
          "Pending Qty.",
          "Ready for Finishing.",
          "Issued In Finishing.",
        ];
        const headerRow = ws.addRow(headers);
        styleHeaderRow(headerRow, headers.length);

        filteredRecords.forEach((r, idx) => {
          ws.addRow([
            idx + 1,
            r.productSku || "-",
            r.lotNo,
            fmtDate(r.issueDate),
            fmtDate(r.lastReturnDate),
            Number(r.issueQty || 0),
            Number(r.returnedQty || 0),
            Number(r.shortQty || 0),
            Number(r.pendingQty || 0),
            Number(r.readyForFinishing || 0),
            Number(r.issuedInFinishing || 0),
          ]);
        });

        const totalRow = ws.addRow([
          `Total. ${filteredRecords.length}`,
          "",
          "",
          "",
          "",
          totals.issueQty,
          totals.returnedQty,
          `${fmtNum(totals.shortQty)}(${shortPct}%)`,
          totals.pendingQty,
          totals.readyForFinishing,
          totals.issuedInFinishing,
        ]);
        totalRow.font = { bold: true };
        ws.columns = [
          { width: 8 },
          { width: 26 },
          { width: 14 },
          { width: 14 },
          { width: 16 },
          { width: 14 },
          { width: 15 },
          { width: 14 },
          { width: 14 },
          { width: 20 },
          { width: 20 },
        ];
      } else {
        const headers = [
          "No.",
          "Party Name",
          "Lots",
          "Issue Qty.",
          "Returned Qty.",
          "Short Qty.",
          "Pending Qty.",
          "Ready for Finishing.",
          "Issued In Finishing.",
        ];
        const headerRow = ws.addRow(headers);
        styleHeaderRow(headerRow, headers.length);

        partyRows.forEach((p, idx) => {
          ws.addRow([
            idx + 1,
            p.partyName,
            p.lotCount,
            p.issueQty,
            p.returnedQty,
            p.shortQty,
            p.pendingQty,
            p.readyForFinishing,
            p.issuedInFinishing,
          ]);
        });

        const totalRow = ws.addRow([
          `Total. ${partyRows.length}`,
          "",
          filteredRecords.length,
          totals.issueQty,
          totals.returnedQty,
          `${fmtNum(totals.shortQty)}(${shortPct}%)`,
          totals.pendingQty,
          totals.readyForFinishing,
          totals.issuedInFinishing,
        ]);
        totalRow.font = { bold: true };
        ws.columns = [
          { width: 8 },
          { width: 28 },
          { width: 10 },
          { width: 14 },
          { width: 15 },
          { width: 14 },
          { width: 14 },
          { width: 20 },
          { width: 20 },
        ];
      }

      const buf = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buf], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `pre_finishing_status_${viewMode}_${new Date()
        .toISOString()
        .slice(0, 10)}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Pre Finishing Status exported to Excel.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to export Excel");
    }
  };

  return (
    <DashboardLayout title="Status [ Pre Finishing - In House ]" fitViewport>
      <div className="h-full min-h-0 flex flex-col gap-3 font-sans min-w-0 w-full overflow-hidden">
        {/* Header */}
        <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
              <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/40 shrink-0">
                <ClipboardList className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
              </div>
              <div className="space-y-1 min-w-0">
                <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black text-[#0A0E1A] dark:text-white tracking-tight truncate">
                  Status [ Pre Finishing - In House ]
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  Live lot-wise and party-wise progress in the Pre Finishing
                  department.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full lg:w-auto lg:ml-auto shrink-0">
              <button
                type="button"
                onClick={handleDownloadExcel}
                className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 min-h-[40px] min-[425px]:h-11 px-3 sm:px-3.5 rounded-2xl border border-[#E8C16D] dark:border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] text-xs min-[425px]:text-sm font-bold text-[#0A0E1A] dark:text-[#E8C16D] transition-all shadow-xs hover:bg-[#FFF3D6] dark:hover:bg-[#251F14] ring-2 ring-[#E8C16D]/30 active:scale-[0.98] cursor-pointer shrink-0 whitespace-nowrap w-full sm:w-auto"
              >
                <Download className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#B88728] dark:text-[#E8C16D] shrink-0" />
                <span>Download</span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode("lot")}
                className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] min-[425px]:h-11 px-3 sm:px-4 rounded-2xl border text-xs min-[425px]:text-sm font-bold cursor-pointer transition-all whitespace-nowrap w-full sm:w-auto ${
                  viewMode === "lot"
                    ? "bg-[#E8C16D] dark:bg-[#F5C451] border-[#E8C16D] dark:border-[#F5C451] text-[#0A0E1A] dark:text-[#080B11] shadow-xs"
                    : "border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-slate-600 dark:text-slate-300 hover:border-[#E8C16D]"
                }`}
              >
                <List className="w-4 h-4 shrink-0" />
                <span>Lot Wise</span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode("party")}
                className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] min-[425px]:h-11 px-3 sm:px-4 rounded-2xl border text-xs min-[425px]:text-sm font-bold cursor-pointer transition-all whitespace-nowrap w-full sm:w-auto ${
                  viewMode === "party"
                    ? "bg-[#E8C16D] dark:bg-[#F5C451] border-[#E8C16D] dark:border-[#F5C451] text-[#0A0E1A] dark:text-[#080B11] shadow-xs"
                    : "border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-slate-600 dark:text-slate-300 hover:border-[#E8C16D]"
                }`}
              >
                <Users className="w-4 h-4 shrink-0" />
                <span>Party Wise</span>
              </button>
            </div>
          </div>
        </section>

        {/* Filter Bar */}
        <section className="relative shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3 sm:p-3.5 shadow-sm">
          {/* Mobile, Tablet & Laptop (< 1280px) */}
          <div className="xl:hidden space-y-2.5">
            <div className="relative flex flex-wrap items-center gap-2">
              {/* Global Search */}
              <div className={`relative order-1 w-full min-[375px]:flex-1 min-[375px]:w-auto min-[425px]:min-w-[110px] md:order-2 ${displayMode === "grid" ? "hidden" : ""}`}>
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  placeholder="Global search.."
                  className="h-10 sm:h-11 w-full pl-8 pr-3 text-sm rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                />
              </div>

              {/* Filters Toggle */}
              <button
                type="button"
                onClick={() => setFiltersOpen((o) => !o)}
                aria-expanded={filtersOpen}
                title="Filters"
                className={`order-2 flex-1 min-[375px]:flex-none min-[375px]:w-10 min-[425px]:order-3 md:order-1 md:w-11 inline-flex h-10 sm:h-11 items-center justify-center gap-1.5 px-3 min-[375px]:px-0 rounded-2xl border text-sm font-bold transition-all cursor-pointer shrink-0 ${
                  filtersOpen || Boolean(skuSearch || lotSearch)
                    ? "border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D]"
                    : "border-[#E7E0D2] dark:border-white/[0.08] bg-[#FFF9EC]/60 dark:bg-[#1A160E]/60 text-[#B88728] dark:text-[#E8C16D]"
                }`}
              >
                <Filter className="w-4 h-4 shrink-0" />
                <span className="inline min-[375px]:hidden">Filters</span>
              </button>

              {/* Columns + Settings + Reset */}
              <div className={`${displayMode === "grid" ? "hidden" : ""} order-3 shrink-0 min-[375px]:w-full min-[425px]:order-2 min-[425px]:w-auto md:order-3 flex items-center gap-2`}>
                {viewMode === "lot" && (
                  <div className="static sm:relative flex-1 min-[425px]:flex-none" data-pfs-cols>
                    <button
                      type="button"
                      onClick={() => {
                        setColsMenuOpen((o) => !o);
                        setSettingsMenuOpen(false);
                      }}
                      title="Columns"
                      className="w-full min-[425px]:w-auto inline-flex items-center justify-center gap-1.5 h-10 sm:h-11 px-2.5 min-[375px]:px-3.5 min-[425px]:px-3 md:px-3.5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-sm font-semibold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer whitespace-nowrap"
                    >
                      <Columns3 className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D] shrink-0" />
                      <span className="hidden min-[375px]:inline">Columns</span>
                    </button>

                    {colsMenuOpen && (
                      <div className="absolute left-0 right-0 top-full sm:left-auto sm:right-0 sm:top-auto mt-1.5 w-auto sm:w-52 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] shadow-xl p-1.5 z-30">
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
                )}

                <div className="static sm:relative shrink-0" data-pfs-settings>
                  <button
                    type="button"
                    onClick={() => {
                      setSettingsMenuOpen((o) => !o);
                      setColsMenuOpen(false);
                    }}
                    title="Table Settings"
                    className={`grid h-10 w-10 sm:h-11 sm:w-11 place-items-center rounded-2xl border cursor-pointer shrink-0 ${
                      settingsMenuOpen
                        ? "border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D]"
                        : "border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#B88728] dark:text-[#F5C451] hover:border-[#E8C16D]"
                    }`}
                  >
                    <SlidersHorizontal className="w-4 h-4" />
                  </button>

                  {settingsMenuOpen && (
                    <div className="absolute left-0 right-0 top-full sm:left-auto sm:right-0 sm:top-auto mt-1.5 w-auto sm:w-56 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] shadow-xl overflow-hidden z-30">
                      <div className="px-3.5 py-2.5 text-xs font-bold text-[#0A0E1A] dark:text-white border-b border-[#E7E0D2]/70 dark:border-white/[0.08]">
                        Table Settings
                      </div>
                      <div className="p-1.5 space-y-0.5">
                        <button
                          type="button"
                          disabled={!sortConfig}
                          onClick={() => {
                            setSortConfig(null);
                            setSettingsMenuOpen(false);
                          }}
                          className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs transition-colors ${
                            sortConfig
                              ? "text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
                              : "text-slate-400 dark:text-slate-500 cursor-not-allowed"
                          }`}
                        >
                          <ArrowUpDown className="w-3.5 h-3.5 shrink-0" />
                          <span>Clear All Sorting</span>
                        </button>
                        <button
                          type="button"
                          disabled={!hasActiveFilters}
                          onClick={() => {
                            setSkuSearch("");
                            setLotSearch("");
                            setGlobalSearch("");
                            setSettingsMenuOpen(false);
                          }}
                          className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs transition-colors ${
                            hasActiveFilters
                              ? "text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
                              : "text-slate-400 dark:text-slate-500 cursor-not-allowed"
                          }`}
                        >
                          <Filter className="w-3.5 h-3.5 shrink-0" />
                          <span>Clear All Filters</span>
                        </button>
                      </div>
                      <div className="px-3.5 py-2 text-xs font-bold text-[#0A0E1A] dark:text-white border-t border-[#E7E0D2]/70 dark:border-white/[0.08]">
                        Column Pinning
                      </div>
                      <div className="px-1.5 pb-1.5">
                        <button
                          type="button"
                          disabled={!hasPinnedCols}
                          onClick={() => {
                            setPinnedCols({});
                            setSettingsMenuOpen(false);
                          }}
                          className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs transition-colors ${
                            hasPinnedCols
                              ? "text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
                              : "text-slate-400 dark:text-slate-500 cursor-not-allowed"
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
                  onClick={handleResetFilters}
                  title="Refresh / Reset"
                  className="grid h-10 w-10 sm:h-11 sm:w-11 place-items-center rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-rose-500 hover:bg-rose-100 dark:hover:bg-rose-500/20 cursor-pointer shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {filtersOpen && (
              <div className="pt-2.5 border-t border-[#E7E0D2]/60 dark:border-white/[0.06] grid grid-cols-2 gap-2">
                <div className="relative min-w-0">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={skuSearch}
                    onChange={(e) => setSkuSearch(e.target.value)}
                    placeholder="SKU."
                    className="h-10 sm:h-11 w-full pl-8 pr-3 text-sm rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                  />
                </div>

                <div className="relative min-w-0">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={lotSearch}
                    onChange={(e) => setLotSearch(e.target.value)}
                    placeholder="Lot No."
                    className="h-10 sm:h-11 w-full pl-8 pr-3 text-sm rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Desktop (>= 1280px) */}
          <div className="hidden xl:flex flex-wrap items-center gap-2">
            <div className="grid h-10 w-10 place-items-center rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] shrink-0">
              <Filter className="w-4 h-4" />
            </div>

            <div className="relative flex-1 min-w-[115px] sm:min-w-[95px] xl:flex-none">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={skuSearch}
                onChange={(e) => setSkuSearch(e.target.value)}
                placeholder="SKU."
                className="h-10 w-full xl:w-40 pl-8 pr-3 text-sm rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
              />
            </div>

            <div className="relative flex-1 basis-full sm:basis-0 min-w-[100px] sm:min-w-[80px] xl:flex-none xl:basis-auto">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={lotSearch}
                onChange={(e) => setLotSearch(e.target.value)}
                placeholder="Lot No."
                className="h-10 w-full xl:w-36 pl-8 pr-3 text-sm rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
              />
            </div>

            {displayMode === "table" && (
            <div className="contents xl:flex xl:items-center xl:gap-2 xl:ml-auto">
              <div
                className={`relative flex-1 ${
                  viewMode === "lot" ? "basis-full sm:basis-0" : "min-w-[120px] sm:basis-0"
                } sm:min-w-[100px] xl:flex-none xl:basis-auto`}
              >
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  placeholder="Global search.."
                  className="h-10 w-full xl:w-52 pl-8 pr-3 text-sm rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                />
              </div>

              {viewMode === "lot" && (
                <div className="relative flex-1 sm:flex-none shrink-0" ref={colsRef} data-pfs-cols>
                  <button
                    type="button"
                    onClick={() => setColsMenuOpen((o) => !o)}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 h-10 px-3 sm:px-3.5 rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-sm font-semibold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer whitespace-nowrap"
                  >
                    <Columns3 className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D] shrink-0" />
                    <span>Columns</span>
                  </button>

                  {colsMenuOpen && (
                    <div className="absolute left-0 sm:left-auto sm:right-0 mt-1.5 w-52 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] shadow-xl p-1.5 z-30">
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
              )}

              <div className="relative" ref={settingsRef} data-pfs-settings>
                <button
                  type="button"
                  onClick={() => setSettingsMenuOpen((o) => !o)}
                  title="Table Settings"
                  className="grid h-10 w-10 place-items-center rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer shrink-0"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                </button>

                {settingsMenuOpen && (
                  <div className="absolute right-0 mt-1.5 w-56 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] shadow-xl overflow-hidden z-30">
                    <div className="px-3.5 py-2.5 text-xs font-bold text-[#0A0E1A] dark:text-white border-b border-[#E7E0D2]/70 dark:border-white/[0.08]">
                      Table Settings
                    </div>
                    <div className="p-1.5 space-y-0.5">
                      <button
                        type="button"
                        disabled={!sortConfig}
                        onClick={() => {
                          setSortConfig(null);
                          setSettingsMenuOpen(false);
                        }}
                        className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs transition-colors ${
                          sortConfig
                            ? "text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
                            : "text-slate-400 dark:text-slate-500 cursor-not-allowed"
                        }`}
                      >
                        <ArrowUpDown className="w-3.5 h-3.5 shrink-0" />
                        <span>Clear All Sorting</span>
                      </button>
                      <button
                        type="button"
                        disabled={!hasActiveFilters}
                        onClick={() => {
                          setSkuSearch("");
                          setLotSearch("");
                          setGlobalSearch("");
                          setSettingsMenuOpen(false);
                        }}
                        className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs transition-colors ${
                          hasActiveFilters
                            ? "text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
                            : "text-slate-400 dark:text-slate-500 cursor-not-allowed"
                        }`}
                      >
                        <Filter className="w-3.5 h-3.5 shrink-0" />
                        <span>Clear All Filters</span>
                      </button>
                    </div>
                    <div className="px-3.5 py-2 text-xs font-bold text-[#0A0E1A] dark:text-white border-t border-[#E7E0D2]/70 dark:border-white/[0.08]">
                      Column Pinning
                    </div>
                    <div className="px-1.5 pb-1.5">
                      <button
                        type="button"
                        disabled={!hasPinnedCols}
                        onClick={() => {
                          setPinnedCols({});
                          setSettingsMenuOpen(false);
                        }}
                        className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs transition-colors ${
                          hasPinnedCols
                            ? "text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
                            : "text-slate-400 dark:text-slate-500 cursor-not-allowed"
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
                onClick={handleResetFilters}
                title="Refresh / Reset"
                className="grid h-10 w-10 place-items-center rounded-full border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-rose-500 hover:bg-rose-100 dark:hover:bg-rose-500/20 cursor-pointer shrink-0"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}
                />
              </button>
            </div>
            )}
          </div>
        </section>

        {/* Table / Grid */}
        <section className="flex-1 min-h-0 flex flex-col rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden">
          <div className="flex-1 min-h-0 overflow-auto custom-scrollbar">
            {displayMode === "grid" ? (
              <div className="p-2.5 sm:p-4">
                {loading ? (
                  <div className="py-12 text-center text-xs text-slate-400">
                    Loading Pre Finishing Status...
                  </div>
                ) : viewMode === "lot" ? (
                  filteredRecords.length === 0 ? (
                    <div className="py-12 text-center text-xs text-slate-400">
                      No lots found in Pre Finishing department.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                      {filteredRecords.map((r) => {
                        const issueQty = Number(r.issueQty || 0);
                        const returnedQty = Number(r.returnedQty || 0);
                        const pendingQty = Number(r.pendingQty || 0);
                        const shortQty = Number(r.shortQty || 0);
                        const completedPct = calcPct(returnedQty, issueQty);
                        const pendingPct = calcPct(pendingQty, issueQty);
                        const shortRowPct = calcPct(shortQty, issueQty);
                        const days = calcDays(r.issueDate);

                        return (
                          <div
                            key={r.id || r.lotNo}
                            className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/40 dark:bg-[#0B101C] shadow-xs overflow-hidden"
                          >
                            {/* Top header */}
                            <div className="px-3 sm:px-4 py-3 sm:py-3.5 border-b border-[#E7E0D2]/70 dark:border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3">
                              <div className="flex items-center gap-3 min-w-0 w-full sm:w-auto">
                                <div className="h-11 w-11 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] overflow-hidden grid place-items-center shrink-0">
                                  {r.imageUrl ? (
                                    <img
                                      src={r.imageUrl}
                                      alt={r.productSku || r.lotNo}
                                      className="h-full w-full object-cover"
                                    />
                                  ) : (
                                    <Package className="w-4 h-4 text-slate-400" />
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <div className="text-sm font-bold text-[#0A0E1A] dark:text-white truncate">
                                    {r.lotNo}
                                  </div>
                                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                    {r.productSku || "-"}
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0 w-full sm:w-auto">
                                <div className="text-right text-[11px] leading-relaxed">
                                  <div>
                                    <span className="text-slate-400">Issue: </span>
                                    <span className="font-semibold text-[#0A0E1A] dark:text-slate-200 font-mono">
                                      {fmtDate(r.issueDate)}
                                    </span>
                                  </div>
                                  <div>
                                    <span className="text-slate-400">Last Ret: </span>
                                    <span className="font-semibold text-[#0A0E1A] dark:text-slate-200 font-mono">
                                      {fmtDate(r.lastReturnDate)}
                                    </span>
                                  </div>
                                </div>
                                <div className="h-10 min-w-[40px] px-2 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#131B2E] flex flex-col items-center justify-center leading-tight shrink-0">
                                  <span className="text-xs font-extrabold text-[#0A0E1A] dark:text-white font-mono">
                                    {days}
                                  </span>
                                  <span className="text-[10px] text-slate-400">
                                    days
                                  </span>
                                </div>
                              </div>
                            </div>

                            {/* Body */}
                            <div className="p-3 sm:p-4 flex flex-col min-[420px]:flex-row items-stretch gap-3">
                              <div className="w-full min-[420px]:flex-1 min-[420px]:w-auto min-w-0 space-y-3">
                                <div className="flex items-end justify-between gap-2">
                                  <div>
                                    <div className="text-[10px] text-slate-400">
                                      Issued
                                    </div>
                                    <div className="text-sm font-bold text-[#0A0E1A] dark:text-white font-mono">
                                      {fmtNum(issueQty)}
                                    </div>
                                  </div>
                                  <span className="text-slate-400 text-xs pb-1">
                                    →
                                  </span>
                                  <div className="text-right">
                                    <div className="text-[10px] text-slate-400">
                                      Completed
                                    </div>
                                    <div className="text-sm font-bold text-[#0A0E1A] dark:text-white font-mono">
                                      {fmtNum(returnedQty)}
                                    </div>
                                  </div>
                                </div>

                                <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-white/[0.08] overflow-hidden">
                                  <div
                                    className="h-full rounded-full bg-teal-400 transition-all duration-300"
                                    style={{ width: `${completedPct}%` }}
                                  />
                                </div>

                                <div className="grid grid-cols-2 gap-2">
                                  <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] px-2.5 py-1.5 flex flex-col items-start sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-1.5">
                                    <span className="text-[11px] text-slate-400">
                                      Pending
                                    </span>
                                    <span className="text-xs font-bold font-mono text-[#B88728] dark:text-[#E8C16D] whitespace-nowrap">
                                      {fmtNum(pendingQty)}{" "}
                                      <span className="text-[9px] font-normal text-slate-400">
                                        {pendingPct}%
                                      </span>
                                    </span>
                                  </div>
                                  <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] px-2.5 py-1.5 flex flex-col items-start sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-1.5">
                                    <span className="text-[11px] text-slate-400">
                                      Short
                                    </span>
                                    <span className="text-xs font-bold font-mono text-rose-500 whitespace-nowrap">
                                      {fmtNum(shortQty)}{" "}
                                      <span className="text-[9px] font-normal text-slate-400">
                                        {shortRowPct}%
                                      </span>
                                    </span>
                                  </div>
                                </div>
                              </div>

                              <div className="w-full min-[420px]:w-20 sm:w-24 shrink-0 pl-0 min-[420px]:pl-3 pt-3 min-[420px]:pt-0 border-t min-[420px]:border-t-0 min-[420px]:border-l border-[#E7E0D2]/70 dark:border-white/[0.08] flex flex-row min-[420px]:flex-col items-center justify-around min-[420px]:justify-center text-center gap-2.5">
                                <div>
                                  <div className="text-[10px] leading-tight text-slate-400">
                                    Ready for
                                    <br />
                                    Finishing
                                  </div>
                                  <div className="text-sm font-bold text-[#0A0E1A] dark:text-white font-mono mt-0.5">
                                    {fmtNum(r.readyForFinishing)}
                                  </div>
                                </div>
                                <div>
                                  <div className="text-[10px] leading-tight text-slate-400">
                                    Issued in
                                    <br />
                                    Finishing
                                  </div>
                                  <div className="text-sm font-bold text-[#0A0E1A] dark:text-white font-mono mt-0.5">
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
                ) : partyRows.length === 0 ? (
                  <div className="py-12 text-center text-xs text-slate-400">
                    No party-wise records found.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {partyRows.map((p, idx) => {
                      const completedPct = calcPct(p.returnedQty, p.issueQty);
                      const pendingPct = calcPct(p.pendingQty, p.issueQty);
                      const shortRowPct = calcPct(p.shortQty, p.issueQty);

                      return (
                        <div
                          key={p.partyName}
                          className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/40 dark:bg-[#0B101C] shadow-xs overflow-hidden"
                        >
                          <div className="px-3 sm:px-4 py-3 sm:py-3.5 border-b border-[#E7E0D2]/70 dark:border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3">
                            <div className="flex items-center gap-3 min-w-0 w-full sm:w-auto">
                              <div className="h-10 w-10 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] grid place-items-center shrink-0 text-[#B88728] dark:text-[#E8C16D]">
                                <Users className="w-4 h-4" />
                              </div>
                              <div className="min-w-0">
                                <div className="text-sm font-bold text-[#0A0E1A] dark:text-white truncate">
                                  {p.partyName}
                                </div>
                                <div className="text-xs text-slate-500 dark:text-slate-400">
                                  #{idx + 1} · Party Summary
                                </div>
                              </div>
                            </div>
                            <div className="h-10 min-w-[44px] px-2.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#131B2E] flex flex-col items-center justify-center leading-tight shrink-0 self-end sm:self-auto">
                              <span className="text-xs font-extrabold text-[#B88728] dark:text-[#E8C16D] font-mono">
                                {p.lotCount}
                              </span>
                              <span className="text-[10px] text-slate-400">
                                lots
                              </span>
                            </div>
                          </div>

                          <div className="p-3 sm:p-4 flex flex-col min-[420px]:flex-row items-stretch gap-3">
                            <div className="w-full min-[420px]:flex-1 min-[420px]:w-auto min-w-0 space-y-3">
                              <div className="flex items-end justify-between gap-2">
                                <div>
                                  <div className="text-[10px] text-slate-400">
                                    Issued
                                  </div>
                                  <div className="text-sm font-bold text-[#0A0E1A] dark:text-white font-mono">
                                    {fmtNum(p.issueQty)}
                                  </div>
                                </div>
                                <span className="text-slate-400 text-xs pb-1">
                                  →
                                </span>
                                <div className="text-right">
                                  <div className="text-[10px] text-slate-400">
                                    Completed
                                  </div>
                                  <div className="text-sm font-bold text-[#0A0E1A] dark:text-white font-mono">
                                    {fmtNum(p.returnedQty)}
                                  </div>
                                </div>
                              </div>

                              <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-white/[0.08] overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-teal-400 transition-all duration-300"
                                  style={{ width: `${completedPct}%` }}
                                />
                              </div>

                              <div className="grid grid-cols-2 gap-2">
                                <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] px-2.5 py-1.5 flex flex-col items-start sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-1.5">
                                  <span className="text-[11px] text-slate-400">
                                    Pending
                                  </span>
                                  <span className="text-xs font-bold font-mono text-[#B88728] dark:text-[#E8C16D] whitespace-nowrap">
                                    {fmtNum(p.pendingQty)}{" "}
                                    <span className="text-[9px] font-normal text-slate-400">
                                      {pendingPct}%
                                    </span>
                                  </span>
                                </div>
                                <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] px-2.5 py-1.5 flex flex-col items-start sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-1.5">
                                  <span className="text-[11px] text-slate-400">
                                    Short
                                  </span>
                                  <span className="text-xs font-bold font-mono text-rose-500 whitespace-nowrap">
                                    {fmtNum(p.shortQty)}{" "}
                                    <span className="text-[9px] font-normal text-slate-400">
                                      {shortRowPct}%
                                    </span>
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="w-full min-[420px]:w-20 sm:w-24 shrink-0 pl-0 min-[420px]:pl-3 pt-3 min-[420px]:pt-0 border-t min-[420px]:border-t-0 min-[420px]:border-l border-[#E7E0D2]/70 dark:border-white/[0.08] flex flex-row min-[420px]:flex-col items-center justify-around min-[420px]:justify-center text-center gap-2.5">
                              <div>
                                <div className="text-[10px] leading-tight text-slate-400">
                                  Ready for
                                  <br />
                                  Finishing
                                </div>
                                <div className="text-sm font-bold text-[#0A0E1A] dark:text-white font-mono mt-0.5">
                                  {fmtNum(p.readyForFinishing)}
                                </div>
                              </div>
                              <div>
                                <div className="text-[10px] leading-tight text-slate-400">
                                  Issued in
                                  <br />
                                  Finishing
                                </div>
                                <div className="text-sm font-bold text-[#0A0E1A] dark:text-white font-mono mt-0.5">
                                  {fmtNum(p.issuedInFinishing)}
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : viewMode === "lot" ? (
              <table className="w-full text-left border-collapse min-w-[1050px]">
                <thead>
                  <tr className="sticky top-0 z-20 bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] uppercase tracking-wider whitespace-nowrap">
                    <th className="py-3 px-3.5 w-12">No.</th>
                    {visibleCols.image && <th className="py-3 px-2 w-12" />}
                    {visibleCols.sku && (
                      <th
                        onClick={() => toggleSort("sku")}
                        className={`py-3 px-3 cursor-pointer select-none hover:text-[#B88728] dark:hover:text-white ${
                          pinnedCols.sku
                            ? "sticky left-0 z-10 bg-[#FEFAEE] dark:bg-[#080B11]"
                            : ""
                        }`}
                      >
                        Product SKU
                        {sortConfig?.key === "sku" && (
                          <span className="ml-1">
                            {sortConfig.dir === "asc" ? "↑" : "↓"}
                          </span>
                        )}
                      </th>
                    )}
                    {visibleCols.lotNo && (
                      <th
                        onClick={() => toggleSort("lotNo")}
                        className={`py-3 px-3 cursor-pointer select-none hover:text-[#B88728] dark:hover:text-white ${
                          pinnedCols.lotNo
                            ? "sticky left-0 z-10 bg-[#FEFAEE] dark:bg-[#080B11]"
                            : ""
                        }`}
                      >
                        Lot No.
                        {sortConfig?.key === "lotNo" && (
                          <span className="ml-1">
                            {sortConfig.dir === "asc" ? "↑" : "↓"}
                          </span>
                        )}
                      </th>
                    )}
                    {visibleCols.issueDate && (
                      <th
                        onClick={() => toggleSort("issueDate")}
                        className="py-3 px-3 cursor-pointer select-none hover:text-[#B88728] dark:hover:text-white"
                      >
                        Issue Date.
                        {sortConfig?.key === "issueDate" && (
                          <span className="ml-1">
                            {sortConfig.dir === "asc" ? "↑" : "↓"}
                          </span>
                        )}
                      </th>
                    )}
                    {visibleCols.lastReturnDate && (
                      <th
                        onClick={() => toggleSort("lastReturnDate")}
                        className="py-3 px-3 cursor-pointer select-none hover:text-[#B88728] dark:hover:text-white"
                      >
                        Last Return Date.
                        {sortConfig?.key === "lastReturnDate" && (
                          <span className="ml-1">
                            {sortConfig.dir === "asc" ? "↑" : "↓"}
                          </span>
                        )}
                      </th>
                    )}
                    {visibleCols.issueQty && (
                      <th
                        onClick={() => toggleSort("issueQty")}
                        className="py-3 px-3 text-right cursor-pointer select-none hover:text-[#B88728] dark:hover:text-white"
                      >
                        Issue Qty.
                        {sortConfig?.key === "issueQty" && (
                          <span className="ml-1">
                            {sortConfig.dir === "asc" ? "↑" : "↓"}
                          </span>
                        )}
                      </th>
                    )}
                    {visibleCols.returnedQty && (
                      <th
                        onClick={() => toggleSort("returnedQty")}
                        className="py-3 px-3 text-right cursor-pointer select-none hover:text-[#B88728] dark:hover:text-white"
                      >
                        Returned Qty.
                        {sortConfig?.key === "returnedQty" && (
                          <span className="ml-1">
                            {sortConfig.dir === "asc" ? "↑" : "↓"}
                          </span>
                        )}
                      </th>
                    )}
                    {visibleCols.shortQty && (
                      <th
                        onClick={() => toggleSort("shortQty")}
                        className="py-3 px-3 text-right cursor-pointer select-none hover:text-[#B88728] dark:hover:text-white"
                      >
                        Short Qty.
                        {sortConfig?.key === "shortQty" && (
                          <span className="ml-1">
                            {sortConfig.dir === "asc" ? "↑" : "↓"}
                          </span>
                        )}
                      </th>
                    )}
                    {visibleCols.pendingQty && (
                      <th
                        onClick={() => toggleSort("pendingQty")}
                        className="py-3 px-3 text-right cursor-pointer select-none hover:text-[#B88728] dark:hover:text-white"
                      >
                        Pending Qty.
                        {sortConfig?.key === "pendingQty" && (
                          <span className="ml-1">
                            {sortConfig.dir === "asc" ? "↑" : "↓"}
                          </span>
                        )}
                      </th>
                    )}
                    {visibleCols.readyForFinishing && (
                      <th
                        onClick={() => toggleSort("readyForFinishing")}
                        className="py-3 px-3 text-right cursor-pointer select-none hover:text-[#B88728] dark:hover:text-white"
                      >
                        Ready for Finishing.
                        {sortConfig?.key === "readyForFinishing" && (
                          <span className="ml-1">
                            {sortConfig.dir === "asc" ? "↑" : "↓"}
                          </span>
                        )}
                      </th>
                    )}
                    {visibleCols.issuedInFinishing && (
                      <th
                        onClick={() => toggleSort("issuedInFinishing")}
                        className="py-3 px-3 text-right cursor-pointer select-none hover:text-[#B88728] dark:hover:text-white"
                      >
                        Issued In Finishing.
                        {sortConfig?.key === "issuedInFinishing" && (
                          <span className="ml-1">
                            {sortConfig.dir === "asc" ? "↑" : "↓"}
                          </span>
                        )}
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E0D2]/70 dark:divide-white/[0.06] text-xs">
                  {loading ? (
                    <tr>
                      <td
                        colSpan={12}
                        className="py-12 text-center text-slate-400"
                      >
                        Loading Pre Finishing Status...
                      </td>
                    </tr>
                  ) : filteredRecords.length === 0 ? (
                    <tr>
                      <td
                        colSpan={12}
                        className="py-12 text-center text-slate-400"
                      >
                        No lots found in Pre Finishing department.
                      </td>
                    </tr>
                  ) : (
                    filteredRecords.map((r, idx) => (
                      <tr
                        key={r.id || r.lotNo}
                        className="hover:bg-[#FEFAEE]/60 dark:hover:bg-white/[0.02] transition-colors"
                      >
                        <td className="py-2.5 px-3.5 text-slate-400 font-medium">
                          {idx + 1}
                        </td>
                        {visibleCols.image && (
                          <td className="py-2 px-2">
                            <div className="h-8 w-8 rounded-full border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FFF9EC] dark:bg-[#080B11] overflow-hidden grid place-items-center shrink-0">
                              {r.imageUrl ? (
                                <img
                                  src={r.imageUrl}
                                  alt={r.productSku || r.lotNo}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <Package className="w-3.5 h-3.5 text-slate-400" />
                              )}
                            </div>
                          </td>
                        )}
                        {visibleCols.sku && (
                          <td
                            className={`py-2.5 px-3 font-semibold text-[#0A0E1A] dark:text-white whitespace-nowrap ${
                              pinnedCols.sku
                                ? "sticky left-0 z-10 bg-white dark:bg-[#0F1626]"
                                : ""
                            }`}
                          >
                            {r.productSku || "-"}
                          </td>
                        )}
                        {visibleCols.lotNo && (
                          <td
                            className={`py-2.5 px-3 font-mono font-bold text-[#0A0E1A] dark:text-slate-200 whitespace-nowrap ${
                              pinnedCols.lotNo
                                ? "sticky left-0 z-10 bg-white dark:bg-[#0F1626]"
                                : ""
                            }`}
                          >
                            {r.lotNo}
                          </td>
                        )}
                        {visibleCols.issueDate && (
                          <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {fmtDate(r.issueDate)}
                          </td>
                        )}
                        {visibleCols.lastReturnDate && (
                          <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {fmtDate(r.lastReturnDate)}
                          </td>
                        )}
                        {visibleCols.issueQty && (
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-[#0A0E1A] dark:text-white">
                            {fmtNum(r.issueQty)}
                          </td>
                        )}
                        {visibleCols.returnedQty && (
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-[#0A0E1A] dark:text-white">
                            {fmtNum(r.returnedQty)}
                          </td>
                        )}
                        {visibleCols.shortQty && (
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-[#0A0E1A] dark:text-white">
                            {fmtNum(r.shortQty)}
                          </td>
                        )}
                        {visibleCols.pendingQty && (
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-[#0A0E1A] dark:text-white">
                            {fmtNum(r.pendingQty)}
                          </td>
                        )}
                        {visibleCols.readyForFinishing && (
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-sky-500">
                            {fmtNum(r.readyForFinishing)}
                          </td>
                        )}
                        {visibleCols.issuedInFinishing && (
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-[#0A0E1A] dark:text-white">
                            {fmtNum(r.issuedInFinishing)}
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
                {!loading && filteredRecords.length > 0 && (
                  <tfoot>
                    <tr className="border-t border-[#E7E0D2] dark:border-white/[0.1] bg-[#FEFAEE]/70 dark:bg-[#080B11] text-xs font-bold">
                      <td className="py-3 px-3.5 text-[#0A0E1A] dark:text-white whitespace-nowrap">
                        Total. {filteredRecords.length}
                      </td>
                      {visibleCols.image && <td />}
                      {visibleCols.sku && <td />}
                      {visibleCols.lotNo && <td />}
                      {visibleCols.issueDate && <td />}
                      {visibleCols.lastReturnDate && <td />}
                      {visibleCols.issueQty && (
                        <td className="py-3 px-3 text-right font-mono text-[#0A0E1A] dark:text-white whitespace-nowrap">
                          <span className="text-[10px] font-sans font-semibold text-slate-400 mr-1.5">
                            Total:
                          </span>
                          {fmtNum(totals.issueQty)}
                        </td>
                      )}
                      {visibleCols.returnedQty && (
                        <td className="py-3 px-3 text-right font-mono text-emerald-500 whitespace-nowrap">
                          <span className="text-[10px] font-sans font-semibold text-slate-400 mr-1.5">
                            Total:
                          </span>
                          {fmtNum(totals.returnedQty)}
                        </td>
                      )}
                      {visibleCols.shortQty && (
                        <td className="py-3 px-3 text-right font-mono text-rose-500 whitespace-nowrap">
                          <span className="text-[10px] font-sans font-semibold text-slate-400 mr-1.5">
                            Total:
                          </span>
                          {fmtNum(totals.shortQty)}({shortPct}%)
                        </td>
                      )}
                      {visibleCols.pendingQty && (
                        <td className="py-3 px-3 text-right font-mono text-[#B88728] dark:text-[#E8C16D] whitespace-nowrap">
                          <span className="text-[10px] font-sans font-semibold text-slate-400 mr-1.5">
                            Total:
                          </span>
                          {fmtNum(totals.pendingQty)}
                        </td>
                      )}
                      {visibleCols.readyForFinishing && (
                        <td className="py-3 px-3 text-right font-mono text-[#0A0E1A] dark:text-white whitespace-nowrap">
                          <span className="text-[10px] font-sans font-semibold text-slate-400 mr-1.5">
                            Total:
                          </span>
                          {fmtNum(totals.readyForFinishing)}
                        </td>
                      )}
                      {visibleCols.issuedInFinishing && (
                        <td className="py-3 px-3 text-right font-mono text-[#0A0E1A] dark:text-white whitespace-nowrap">
                          <span className="text-[10px] font-sans font-semibold text-slate-400 mr-1.5">
                            Total:
                          </span>
                          {fmtNum(totals.issuedInFinishing)}
                        </td>
                      )}
                    </tr>
                  </tfoot>
                )}
              </table>
            ) : (
              <table className="w-full text-left border-collapse min-w-[900px]">
                <thead>
                  <tr className="sticky top-0 z-20 bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] uppercase tracking-wider whitespace-nowrap">
                    <th className="py-3 px-3.5 w-12">No.</th>
                    <th className="py-3 px-3">Party Name</th>
                    <th className="py-3 px-3 text-right">Lots</th>
                    <th className="py-3 px-3 text-right">Issue Qty.</th>
                    <th className="py-3 px-3 text-right">Returned Qty.</th>
                    <th className="py-3 px-3 text-right">Short Qty.</th>
                    <th className="py-3 px-3 text-right">Pending Qty.</th>
                    <th className="py-3 px-3 text-right">
                      Ready for Finishing.
                    </th>
                    <th className="py-3 px-3 text-right">
                      Issued In Finishing.
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E0D2]/70 dark:divide-white/[0.06] text-xs">
                  {loading ? (
                    <tr>
                      <td
                        colSpan={9}
                        className="py-12 text-center text-slate-400"
                      >
                        Loading Party Wise Status...
                      </td>
                    </tr>
                  ) : partyRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={9}
                        className="py-12 text-center text-slate-400"
                      >
                        No party-wise records found.
                      </td>
                    </tr>
                  ) : (
                    partyRows.map((p, idx) => (
                      <tr
                        key={p.partyName}
                        className="hover:bg-[#FEFAEE]/60 dark:hover:bg-white/[0.02] transition-colors"
                      >
                        <td className="py-2.5 px-3.5 text-slate-400 font-medium">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-[#0A0E1A] dark:text-white">
                          {p.partyName}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-[#B88728] dark:text-[#E8C16D]">
                          {p.lotCount}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-[#0A0E1A] dark:text-white">
                          {fmtNum(p.issueQty)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-500">
                          {fmtNum(p.returnedQty)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-rose-500">
                          {fmtNum(p.shortQty)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-[#B88728] dark:text-[#E8C16D]">
                          {fmtNum(p.pendingQty)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-sky-500">
                          {fmtNum(p.readyForFinishing)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-[#0A0E1A] dark:text-white">
                          {fmtNum(p.issuedInFinishing)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                {!loading && partyRows.length > 0 && (
                  <tfoot>
                    <tr className="border-t border-[#E7E0D2] dark:border-white/[0.1] bg-[#FEFAEE]/70 dark:bg-[#080B11] text-xs font-bold">
                      <td className="py-3 px-3.5 text-[#0A0E1A] dark:text-white">
                        Total. {partyRows.length}
                      </td>
                      <td />
                      <td className="py-3 px-3 text-right font-mono text-[#B88728] dark:text-[#E8C16D]">
                        {filteredRecords.length}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-[#0A0E1A] dark:text-white">
                        Total: {fmtNum(totals.issueQty)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-emerald-500">
                        Total: {fmtNum(totals.returnedQty)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-rose-500">
                        Total: {fmtNum(totals.shortQty)}({shortPct}%)
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-[#B88728] dark:text-[#E8C16D]">
                        Total: {fmtNum(totals.pendingQty)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-sky-500">
                        Total: {fmtNum(totals.readyForFinishing)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-[#0A0E1A] dark:text-white">
                        Total: {fmtNum(totals.issuedInFinishing)}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            )}
          </div>

          <div className="shrink-0 px-4 py-3 border-t border-[#E7E0D2]/70 dark:border-white/[0.08] bg-[#FEFAEE]/40 dark:bg-[#080B11]/60 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-[11px] font-bold text-rose-500 uppercase tracking-wide">
              <Megaphone className="w-4 h-4 shrink-0" />
              <span>SHOWING LOTS CURRENTLY IN THE PRE FINISHING DEPARTMENT.</span>
            </div>

            <div className="inline-flex items-center gap-1 p-0.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shrink-0">
              <button
                type="button"
                onClick={() => setDisplayMode("table")}
                title="Table View"
                className={`h-7 w-7 inline-flex items-center justify-center rounded-lg cursor-pointer transition ${
                  displayMode === "table"
                    ? "bg-[#E8C16D]/20 text-[#B88728] dark:text-[#E8C16D]"
                    : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                }`}
              >
                <Table2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setDisplayMode("grid")}
                title="Grid View"
                className={`h-7 w-7 inline-flex items-center justify-center rounded-lg cursor-pointer transition ${
                  displayMode === "grid"
                    ? "bg-[#E8C16D]/20 text-[#B88728] dark:text-[#E8C16D]"
                    : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </section>
      </div>
    </DashboardLayout>
  );
}
