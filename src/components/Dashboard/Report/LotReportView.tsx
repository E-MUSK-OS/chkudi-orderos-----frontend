"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ExcelJS from "exceljs";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import Pagination from "@/components/ui/Pagination";
import DateRangePicker from "@/components/ui/DateRangePicker";
import { API_BASE_URL } from "@/lib/config";
import {
  Check,
  Columns3,
  Copy,
  Download,
  Loader2,
  Package,
  Search,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  lotReportService,
  type LotReportItem,
  type LotReportResponse,
  type LotReportStage,
  type LotReportStageKey,
} from "./services/lotReport.service";
import {
  departmentStatusService,
  type LotCuttingDetailResponse,
  type LotStageDetailResponse,
} from "./services/departmentStatus.service";
import {
  CuttingDetailModal,
  StageDetailModal,
} from "./components/departmentStatus/DepartmentModals";
import { downloadWorkbook } from "./components/departmentStatus/departmentStatusUtils";

type ToggleColKey = "target" | LotReportStageKey | "stockIn";

const STAGE_COLUMNS: { key: LotReportStageKey; label: string }[] = [
  { key: "cutting", label: "Cutting" },
  { key: "jobWork", label: "Job Work" },
  { key: "preStitching", label: "Pre-Stitching" },
  { key: "stitching", label: "Stitching" },
  { key: "preFinishing", label: "Pre-Finishing" },
  { key: "repairing", label: "Repairing" },
  { key: "finishing", label: "Finishing" },
];

const TOGGLE_COLUMNS: { key: ToggleColKey; label: string }[] = [
  { key: "target", label: "Target" },
  ...STAGE_COLUMNS,
  { key: "stockIn", label: "Stock In" },
];

function resolveImageUrl(url?: string) {
  if (!url) return "";
  if (url.startsWith("http://") || url.startsWith("https://") || url.startsWith("data:")) {
    return url;
  }
  const origin = API_BASE_URL.replace(/\/api\/v1\/?$/, "");
  return url.startsWith("/") ? `${origin}${url}` : `${origin}/${url}`;
}

function LotThumb({ src, alt }: { src?: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  const resolved = resolveImageUrl(src);
  if (!resolved || failed) {
    return (
      <div className="w-12 h-12 rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] flex items-center justify-center text-slate-400 shrink-0">
        <Package className="w-4 h-4" />
      </div>
    );
  }
  return (
    <img
      src={resolved}
      alt={alt}
      onError={() => setFailed(true)}
      className="w-12 h-12 rounded-lg object-cover border border-[#E7E0D2] dark:border-white/[0.1] shrink-0 bg-white"
    />
  );
}

const STAGE_DEPT_MAP: Record<LotReportStageKey, string> = {
  cutting: "Cutting",
  jobWork: "Job Work",
  preStitching: "Pre Stitching",
  stitching: "Stitching",
  preFinishing: "Pre Finishing",
  repairing: "Repairing",
  finishing: "Finishing",
};

function StagePillStack({
  stage,
  onClickAction,
}: {
  stage: LotReportStage;
  onClickAction: (mode: "issued" | "completed") => void;
}) {
  if (!stage || !stage.active) return null;
  return (
    <div className="flex flex-col gap-1 min-w-[172px]">
      <button
        type="button"
        onClick={() => onClickAction("issued")}
        className="w-full rounded-md bg-purple-600 hover:bg-purple-500 active:scale-[0.98] px-2 py-0.5 text-center text-[11px] font-bold text-white shadow-xs whitespace-nowrap cursor-pointer transition-all"
        title="Click to view issued details"
      >
        Iss. {stage.issued.toLocaleString()} pcs
      </button>
      <div className="grid grid-cols-2 gap-1">
        <button
          type="button"
          onClick={() => onClickAction("completed")}
          className="rounded-md bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] px-1.5 py-0.5 text-center text-[10px] font-bold text-white whitespace-nowrap cursor-pointer transition-all"
          title="Click to view completed details"
        >
          Com. {stage.completed.toLocaleString()} pcs
        </button>
        <div className="rounded-md bg-amber-500 px-1.5 py-0.5 text-center text-[10px] font-bold text-white whitespace-nowrap">
          Shrt. {stage.short.toLocaleString()} pcs
        </div>
      </div>
      <div className="w-full rounded-md bg-slate-500 dark:bg-slate-600 px-2 py-0.5 text-center text-[11px] font-bold text-white whitespace-nowrap">
        Pen. {stage.pending.toLocaleString()} pcs
      </div>
    </div>
  );
}

export default function LotReportView() {
  const [data, setData] = useState<LotReportResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [exporting, setExporting] = useState<boolean>(false);

  // Filters
  const [search, setSearch] = useState<string>("");
  const [globalSearch, setGlobalSearch] = useState<string>("");
  const [status, setStatus] = useState<string>("");
  const [site, setSite] = useState<string>("");
  const [fromDateObj, setFromDateObj] = useState<Date | undefined>(undefined);
  const [toDateObj, setToDateObj] = useState<Date | undefined>(undefined);

  // Table UI
  const [selectedLots, setSelectedLots] = useState<Record<string, boolean>>({});
  const [copiedLot, setCopiedLot] = useState<string | null>(null);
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
  const [visibleCols, setVisibleCols] = useState<Record<ToggleColKey, boolean>>({
    target: true,
    cutting: true,
    jobWork: true,
    preStitching: true,
    stitching: true,
    preFinishing: true,
    repairing: true,
    finishing: true,
    stockIn: true,
  });
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(20);

  // Stage detail modal state
  const [cuttingOpen, setCuttingOpen] = useState(false);
  const [cuttingLoading, setCuttingLoading] = useState(false);
  const [cuttingData, setCuttingData] = useState<LotCuttingDetailResponse | null>(null);
  const [stageOpen, setStageOpen] = useState(false);
  const [stageLoading, setStageLoading] = useState(false);
  const [stageTitle, setStageTitle] = useState("");
  const [stageData, setStageData] = useState<LotStageDetailResponse | null>(null);

  const handleOpenStageDetail = async (
    lotNo: string,
    stageKey: LotReportStageKey,
    _mode: "issued" | "completed"
  ) => {
    const deptName = STAGE_DEPT_MAP[stageKey];
    if (stageKey === "cutting") {
      setCuttingData(null);
      setCuttingOpen(true);
      setCuttingLoading(true);
      try {
        const res = await departmentStatusService.getLotCuttingDetail(lotNo);
        setCuttingData(res);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Failed to load cutting details.");
        setCuttingOpen(false);
      } finally {
        setCuttingLoading(false);
      }
      return;
    }

    setStageTitle(deptName);
    setStageData(null);
    setStageOpen(true);
    setStageLoading(true);
    try {
      const res = await departmentStatusService.getLotStageDetail(deptName, lotNo);
      setStageData(res);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : `Failed to load ${deptName} details.`);
      setStageOpen(false);
    } finally {
      setStageLoading(false);
    }
  };

  const toIsoDate = (d?: Date) => {
    if (!d) return "";
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  };

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await lotReportService.getReport({
        search: search.trim(),
        status,
        site,
        fromDate: toIsoDate(fromDateObj),
        toDate: toIsoDate(toDateObj),
      });
      setData(res);
      setPage(1);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load lot report.");
    } finally {
      setLoading(false);
    }
  }, [search, status, site, fromDateObj, toDateObj]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const displayedItems = useMemo(() => {
    const items = data?.items || [];
    const g = globalSearch.trim().toLowerCase();
    if (!g) return items;
    return items.filter(
      (i) =>
        i.lotNo.toLowerCase().includes(g) ||
        i.productSku.toLowerCase().includes(g) ||
        i.status.toLowerCase().includes(g) ||
        i.worksiteType.toLowerCase().includes(g)
    );
  }, [data, globalSearch]);

  const totalPages = Math.max(1, Math.ceil(displayedItems.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedItems = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return displayedItems.slice(start, start + pageSize);
  }, [displayedItems, safePage, pageSize]);

  const allOnPageSelected =
    pagedItems.length > 0 && pagedItems.every((i) => selectedLots[i.lotNo]);

  const selectedItems = useMemo(
    () => displayedItems.filter((i) => selectedLots[i.lotNo]),
    [displayedItems, selectedLots]
  );

  const formatExcelDate = (ddmmyyyy: string) => {
    if (!ddmmyyyy || ddmmyyyy === "-") return "-";
    const [dd, mm, yyyy] = ddmmyyyy.split("-");
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const mIdx = Number(mm) - 1;
    if (!dd || !yyyy || mIdx < 0 || mIdx > 11) return ddmmyyyy;
    return `${dd}-${months[mIdx]}-${yyyy}`;
  };

  const handleDownloadSelected = async () => {
    if (!selectedItems.length) return;
    setExporting(true);
    try {
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet("Lot Report");

      const navyFill: ExcelJS.Fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF111C2D" },
      };
      const headerFont: Partial<ExcelJS.Font> = {
        bold: true,
        color: { argb: "FFFFFFFF" },
        size: 11,
      };
      const thinBorder: Partial<ExcelJS.Borders> = {
        top: { style: "thin", color: { argb: "FFE2E8F0" } },
        bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
        left: { style: "thin", color: { argb: "FFE2E8F0" } },
        right: { style: "thin", color: { argb: "FFE2E8F0" } },
      };

      // Row 1: Group Headers
      const r1 = ws.addRow([
        "Lot Information", "", "", "", "", "", "", "",
        "Process Returns & Shorts", "", "", "", "", "", "",
        "Stock In",
      ]);
      r1.height = 24;
      ws.mergeCells("A1:H1");
      ws.mergeCells("I1:O1");

      // Row 2: Column Headers
      const r2 = ws.addRow([
        "Lot No.",
        "SKU",
        "Master SKU",
        "Site",
        "Status",
        "Target",
        "Start",
        "End",
        "Stage",
        "Process",
        "Issue",
        "Return",
        "Short",
        "Short %",
        "Pending",
        "",
      ]);
      r2.height = 22;
      ws.mergeCells("P1:P2");

      [r1, r2].forEach((row) => {
        row.eachCell({ includeEmpty: true }, (cell) => {
          cell.fill = navyFill;
          cell.font = headerFont;
          cell.alignment = { vertical: "middle", horizontal: "center" };
          cell.border = {
            top: { style: "thin", color: { argb: "FF334155" } },
            bottom: { style: "thin", color: { argb: "FF334155" } },
            left: { style: "thin", color: { argb: "FF334155" } },
            right: { style: "thin", color: { argb: "FF334155" } },
          };
        });
      });

      ws.autoFilter = "A2:P2";

      selectedItems.forEach((item: LotReportItem) => {
        const activeStages = STAGE_COLUMNS.filter((c) => item.stages[c.key]?.active);
        const rowsToEmit = activeStages.length > 0 ? activeStages : [null];
        const startRowIdx = ws.rowCount + 1;
        const masterSku = item.productSku.includes("-")
          ? item.productSku.replace(/-[^-]+$/, "")
          : item.productSku;

        rowsToEmit.forEach((col, sIdx) => {
          const st = col ? item.stages[col.key] : null;
          const shortVal = st && st.short > 0 ? st.short : "";
          const shortPctVal =
            st && st.short > 0 && st.issued > 0
              ? `${((st.short / st.issued) * 100).toFixed(1)}%`
              : "";
          const processLabel = col?.key === "finishing" ? "Finishing" : "—";

          const dataRow = ws.addRow([
            sIdx === 0 ? item.lotNo : "",
            sIdx === 0 ? item.productSku : "",
            sIdx === 0 ? masterSku : "",
            sIdx === 0 ? item.worksiteType : "",
            sIdx === 0 ? item.status : "",
            sIdx === 0 ? item.targetQty : "",
            sIdx === 0 ? formatExcelDate(item.startDate) : "",
            sIdx === 0 ? formatExcelDate(item.expCompletionDate) : "",
            col ? col.label : "—",
            processLabel,
            st ? st.issued : 0,
            st ? st.completed : 0,
            shortVal,
            shortPctVal,
            st ? st.pending : 0,
            sIdx === 0 ? item.stockInQty : "",
          ]);

          dataRow.height = 20;
          dataRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
            cell.border = thinBorder;
            cell.font = {
              size: 10,
              bold: colNumber === 1,
              color: {
                argb:
                  colNumber === 12 || colNumber === 16 ? "FF0D9488" : "FF0F172A",
              },
            };
            if (colNumber === 9) {
              cell.fill = {
                type: "pattern",
                pattern: "solid",
                fgColor: { argb: "FFF1F5F9" },
              };
            }
            const isNumCol =
              colNumber === 6 ||
              colNumber === 11 ||
              colNumber === 12 ||
              colNumber === 13 ||
              colNumber === 14 ||
              colNumber === 15 ||
              colNumber === 16;
            cell.alignment = {
              vertical: "middle",
              horizontal:
                colNumber === 1 || colNumber === 4 || colNumber === 5 || colNumber === 7 || colNumber === 8
                  ? "center"
                  : isNumCol
                    ? "right"
                    : "left",
            };
          });
        });

        const endRowIdx = ws.rowCount;
        if (endRowIdx > startRowIdx) {
          ["A", "B", "C", "D", "E", "F", "G", "H", "P"].forEach((colLetter) => {
            ws.mergeCells(`${colLetter}${startRowIdx}:${colLetter}${endRowIdx}`);
          });
        }
      });

      ws.columns = [
        { width: 12 }, // Lot No.
        { width: 24 }, // SKU
        { width: 18 }, // Master SKU
        { width: 12 }, // Site
        { width: 14 }, // Status
        { width: 10 }, // Target
        { width: 14 }, // Start
        { width: 14 }, // End
        { width: 16 }, // Stage
        { width: 14 }, // Process
        { width: 10 }, // Issue
        { width: 10 }, // Return
        { width: 10 }, // Short
        { width: 10 }, // Short %
        { width: 10 }, // Pending
        { width: 12 }, // Stock In
      ];

      await downloadWorkbook(wb, "lot-report-selected.xlsx");
      toast.success(`Downloaded ${selectedItems.length} selected lot(s).`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to export Excel.");
    } finally {
      setExporting(false);
    }
  };

  const toggleSelectAll = (checked: boolean) => {
    setSelectedLots((prev) => {
      const next = { ...prev };
      for (const item of pagedItems) {
        next[item.lotNo] = checked;
      }
      return next;
    });
  };

  const handleCopyLot = async (lotNo: string) => {
    try {
      await navigator.clipboard.writeText(lotNo);
      setCopiedLot(lotNo);
      toast.success(`Copied ${lotNo}`);
      setTimeout(() => setCopiedLot((p) => (p === lotNo ? null : p)), 1200);
    } catch {
      toast.error("Unable to copy");
    }
  };

  const totals = data?.totals;

  return (
    <DashboardLayout title="Lot Report">
      <div className="h-[calc(100vh-140px)] flex flex-col gap-3 overflow-hidden w-full">
        {/* Top Header + Filter Card */}
        <section className="shrink-0 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] px-4 py-3 shadow-sm space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-lg sm:text-xl font-black text-[#0A0E1A] dark:text-white tracking-tight">
                Lot Report
              </h1>
              <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mt-0.5">
                Lot-wise production stage report
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[#E7E0D2]/70 dark:border-white/[0.06]">
            <div className="relative w-44">
              <Search className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Lot / SKU"
                className="h-11 w-full rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] pl-8 pr-3 text-xs font-bold text-[#0A0E1A] dark:text-white placeholder:font-bold placeholder:text-slate-600 dark:placeholder:text-slate-400 outline-none focus:border-[#E8C16D]"
              />
            </div>

            <div className="w-36">
              <ThemeSelectDropdown
                value={status}
                onChange={setStatus}
                options={[
                  { value: "", label: "All Status" },
                  ...(data?.filterOptions.statuses || []).map((s) => ({
                    value: s,
                    label: s,
                  })),
                ]}
                placeholder="Status"
                usePortal
                className="w-full"
                buttonClassName="h-9 w-full justify-between rounded-xl border-[#E7E0D2] bg-[#FAF8F3] px-3 text-xs font-bold text-[#0A0E1A] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
              />
            </div>

            <div className="w-36">
              <ThemeSelectDropdown
                value={site}
                onChange={setSite}
                options={[
                  { value: "", label: "All Sites" },
                  ...(data?.filterOptions.sites || []).map((s) => ({
                    value: s,
                    label: s,
                  })),
                ]}
                placeholder="Site"
                usePortal
                className="w-full"
                buttonClassName="h-9 w-full justify-between rounded-xl border-[#E7E0D2] bg-[#FAF8F3] px-3 text-xs font-bold text-[#0A0E1A] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
              />
            </div>

            <DateRangePicker
              from={fromDateObj}
              to={toDateObj}
              onChange={(range) => {
                setFromDateObj(range.from);
                setToDateObj(range.to);
              }}
              onClear={() => {
                setFromDateObj(undefined);
                setToDateObj(undefined);
              }}
              placeholder="Select Date Range"
              triggerClassName="h-9 rounded-xl border-[#E7E0D2] bg-[#FAF8F3] text-xs font-bold text-[#0A0E1A] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
            />

            <div className="ml-auto flex items-center gap-2">
              <div className="relative w-44">
                <Search className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={globalSearch}
                  onChange={(e) => {
                    setGlobalSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Global search..."
                  className="h-11 w-full rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] pl-8 pr-3 text-xs font-bold text-[#0A0E1A] dark:text-white placeholder:font-bold placeholder:text-slate-600 dark:placeholder:text-slate-400 outline-none focus:border-[#E8C16D]"
                />
              </div>

              <div ref={colsRef} className="relative">
                <button
                  type="button"
                  onClick={() => setColsOpen((v) => !v)}
                  className="h-11 px-3.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white inline-flex items-center gap-1.5 cursor-pointer hover:border-[#E8C16D]"
                >
                  <Columns3 className="w-3.5 h-3.5" />
                  <span>Columns</span>
                </button>

                {colsOpen && (
                  <div className="absolute right-0 mt-1.5 w-48 rounded-xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#0F1626] shadow-xl p-2 z-30">
                    {TOGGLE_COLUMNS.map((c) => (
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
            </div>
          </div>
        </section>

        {/* Main Table Card */}
        <section className="flex-1 min-h-0 flex flex-col rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden">
          <div className="flex-1 min-h-0 overflow-auto dark:[color-scheme:dark]">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 z-20">
                <tr className="border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] text-xs sm:text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap">
                  <th className="py-3 px-3 w-[48px] min-w-[48px] max-w-[48px] sticky left-0 z-30 bg-[#FEFAEE] dark:bg-[#080B11]">
                    No.
                  </th>
                  <th className="py-3 px-2 w-[40px] min-w-[40px] max-w-[40px] text-center sticky left-[48px] z-30 bg-[#FEFAEE] dark:bg-[#080B11]">
                    <input
                      type="checkbox"
                      checked={allOnPageSelected}
                      onChange={(e) => toggleSelectAll(e.target.checked)}
                      className="accent-[#E8C16D] cursor-pointer"
                    />
                  </th>
                  <th className="py-3 px-3 min-w-[230px] sticky left-[88px] z-30 bg-[#FEFAEE] dark:bg-[#080B11] border-r border-[#E7E0D2]/70 dark:border-white/[0.06]">
                    Lot
                  </th>
                  {visibleCols.target && (
                    <th className="py-3 px-3 text-right min-w-[90px]">Target</th>
                  )}
                  {STAGE_COLUMNS.map(
                    (col) =>
                      visibleCols[col.key] && (
                        <th
                          key={col.key}
                          className="py-3 px-3 text-center min-w-[188px]"
                        >
                          {col.label}
                        </th>
                      )
                  )}
                  {visibleCols.stockIn && (
                    <th className="py-3 px-3 text-right min-w-[125px]">
                      Stock In
                    </th>
                  )}
                </tr>
              </thead>

              <tbody className="divide-y divide-[#E7E0D2]/70 dark:divide-white/[0.06] text-xs">
                {loading ? (
                  <tr>
                    <td
                      colSpan={12}
                      className="py-20 text-center text-slate-600 dark:text-slate-400"
                    >
                      <div className="inline-flex items-center gap-2 font-bold">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Loading lot report...</span>
                      </div>
                    </td>
                  </tr>
                ) : pagedItems.length === 0 ? (
                  <tr>
                    <td
                      colSpan={12}
                      className="py-20 text-center font-bold text-slate-600 dark:text-slate-400"
                    >
                      No lot records found.
                    </td>
                  </tr>
                ) : (
                  pagedItems.map((item, idx) => {
                    const rowNum = (safePage - 1) * pageSize + idx + 1;
                    return (
                      <tr
                        key={item.lotNo}
                        className="hover:bg-[#FAF8F3]/70 dark:hover:bg-white/[0.02] transition-colors"
                      >
                        <td className="py-4 px-3 w-[48px] min-w-[48px] max-w-[48px] font-bold text-slate-500 dark:text-slate-400 sticky left-0 z-10 bg-white dark:bg-[#0F1626]">
                          {rowNum}
                        </td>
                        <td className="py-4 px-2 w-[40px] min-w-[40px] max-w-[40px] text-center sticky left-[48px] z-10 bg-white dark:bg-[#0F1626]">
                          <input
                            type="checkbox"
                            checked={!!selectedLots[item.lotNo]}
                            onChange={(e) =>
                              setSelectedLots((prev) => ({
                                ...prev,
                                [item.lotNo]: e.target.checked,
                              }))
                            }
                            className="accent-[#E8C16D] cursor-pointer"
                          />
                        </td>
                        <td className="py-4 px-3 sticky left-[88px] z-10 bg-white dark:bg-[#0F1626] border-r border-[#E7E0D2]/70 dark:border-white/[0.06]">
                          <div className="flex items-start gap-2.5">
                            <LotThumb src={item.imageUrl} alt={item.productSku} />

                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex items-center gap-1.5">
                                <span className="font-black text-[#0A0E1A] dark:text-white text-xs">
                                  {item.lotNo}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleCopyLot(item.lotNo)}
                                  className="text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white cursor-pointer"
                                  title="Copy Lot No"
                                >
                                  {copiedLot === item.lotNo ? (
                                    <Check className="w-3 h-3 text-emerald-500" />
                                  ) : (
                                    <Copy className="w-3 h-3" />
                                  )}
                                </button>
                              </div>

                              <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300 truncate max-w-[165px]">
                                {item.productSku}
                              </div>

                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="px-1.5 py-0.5 rounded bg-sky-500/10 text-sky-700 dark:text-sky-300 text-[10px] font-bold">
                                  {item.worksiteType}
                                </span>
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                    item.status === "Completed"
                                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                      : item.status === "Pending"
                                        ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                                        : "bg-cyan-500/15 text-cyan-700 dark:text-cyan-300"
                                  }`}
                                >
                                  {item.status}
                                </span>
                              </div>

                              <div className="flex items-center justify-between text-[10px] font-semibold text-slate-500 dark:text-slate-400 pt-0.5">
                                <span>{item.startDate}</span>
                                <span>{item.expCompletionDate}</span>
                              </div>
                            </div>
                          </div>
                        </td>

                        {visibleCols.target && (
                          <td className="py-4 px-3 text-right font-black text-sky-600 dark:text-sky-400 whitespace-nowrap align-top">
                            {item.targetQty.toLocaleString()} pcs
                          </td>
                        )}

                        {STAGE_COLUMNS.map(
                          (col) =>
                            visibleCols[col.key] && (
                              <td
                                key={col.key}
                                className="py-4 px-2.5 align-top border-l border-[#E7E0D2]/40 dark:border-white/[0.04]"
                              >
                                <StagePillStack
                                  stage={item.stages[col.key]}
                                  onClickAction={(mode) =>
                                    void handleOpenStageDetail(item.lotNo, col.key, mode)
                                  }
                                />
                              </td>
                            )
                        )}

                        {visibleCols.stockIn && (
                          <td className="py-4 px-3 text-right font-black text-emerald-600 dark:text-emerald-400 whitespace-nowrap align-top border-l border-[#E7E0D2]/40 dark:border-white/[0.04]">
                            {item.stockInQty.toLocaleString()} pcs ({item.stockInPct}%)
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>

              {/* Total Footer Row */}
              {totals && displayedItems.length > 0 && (
                <tfoot>
                  <tr className="bg-[#FEFAEE] dark:bg-[#0B101B] border-t-2 border-[#E7E0D2] dark:border-white/[0.12] text-xs font-bold">
                    <td
                      colSpan={3}
                      className="py-3 px-4 sticky left-0 z-30 bg-[#FEFAEE] dark:bg-[#0B101B] text-[#0A0E1A] dark:text-white font-black border-r border-[#E7E0D2]/70 dark:border-white/[0.06]"
                    >
                      Total. {displayedItems.length}
                    </td>

                    {visibleCols.target && (
                      <td className="py-3 px-3 text-right font-black text-sky-600 dark:text-sky-400 whitespace-nowrap">
                        {totals.targetQty.toLocaleString()} pcs
                      </td>
                    )}

                    {STAGE_COLUMNS.map(
                      (col) =>
                        visibleCols[col.key] && (
                          <td
                            key={col.key}
                            className="py-2.5 px-2.5 text-center border-l border-[#E7E0D2]/40 dark:border-white/[0.04]"
                          >
                            <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[11px]">
                              <span className="inline-flex items-center gap-1 text-[#0A0E1A] dark:text-slate-200">
                                <span className="w-2 h-2 rounded-full bg-purple-500" />
                                Iss. {totals.stages[col.key].issued.toLocaleString()}
                              </span>
                              <span className="inline-flex items-center gap-1 text-[#0A0E1A] dark:text-slate-200">
                                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                                Com. {totals.stages[col.key].completed.toLocaleString()}
                              </span>
                              <span className="inline-flex items-center gap-1 text-[#0A0E1A] dark:text-slate-200">
                                <span className="w-2 h-2 rounded-full bg-amber-500" />
                                Shrt. {totals.stages[col.key].short.toLocaleString()}
                              </span>
                              <span className="inline-flex items-center gap-1 text-[#0A0E1A] dark:text-slate-200">
                                <span className="w-2 h-2 rounded-full bg-slate-400" />
                                Pen. {totals.stages[col.key].pending.toLocaleString()}
                              </span>
                            </div>
                          </td>
                        )
                    )}

                    {visibleCols.stockIn && (
                      <td className="py-3 px-3 text-right font-black text-emerald-600 dark:text-emerald-400 whitespace-nowrap border-l border-[#E7E0D2]/40 dark:border-white/[0.04]">
                        {totals.stockInQty.toLocaleString()} pcs ({totals.stockInPct}%)
                      </td>
                    )}
                  </tr>
                </tfoot>
              )}
            </table>
          </div>

          <Pagination
            page={safePage}
            totalPages={totalPages}
            totalRecords={displayedItems.length}
            total={displayedItems.length}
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
        </section>
      </div>

      <CuttingDetailModal
        open={cuttingOpen}
        loading={cuttingLoading}
        data={cuttingData}
        onClose={() => setCuttingOpen(false)}
      />

      <StageDetailModal
        open={stageOpen}
        loading={stageLoading}
        stageTitle={stageTitle}
        data={stageData}
        onClose={() => setStageOpen(false)}
      />

      {selectedItems.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 flex items-center gap-3 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.14] bg-white/95 dark:bg-[#141923]/95 backdrop-blur-md px-4 py-2 shadow-2xl animate-in fade-in slide-in-from-bottom-2 duration-150">
          <span className="text-xs font-bold text-[#0A0E1A] dark:text-white">
            {selectedItems.length} selected
          </span>
          <button
            type="button"
            onClick={() => setSelectedLots({})}
            className="p-1 rounded-lg text-slate-500 hover:text-[#0A0E1A] dark:text-slate-400 dark:hover:text-white cursor-pointer transition-colors"
            title="Clear selection"
          >
            <X className="w-3.5 h-3.5" />
          </button>
          <div className="h-4 w-px bg-[#E7E0D2] dark:bg-white/[0.12]" />
          <button
            type="button"
            disabled={exporting}
            onClick={handleDownloadSelected}
            className="h-8 px-3.5 rounded-xl bg-[#E8C16D] text-[#0A0E1A] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:brightness-95 disabled:opacity-50 transition-all"
          >
            {exporting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            <span>Download</span>
          </button>
        </div>
      )}
    </DashboardLayout>
  );
}
