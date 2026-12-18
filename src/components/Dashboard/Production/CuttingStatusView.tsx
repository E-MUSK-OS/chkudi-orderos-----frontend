"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ExcelJS from "exceljs";
import {
  Check,
  CheckCircle2,
  ClipboardList,
  Columns3,
  Download,
  FileText,
  Filter,
  Layers,
  LayoutGrid,
  List,
  Megaphone,
  RefreshCw,
  Search,
  Shirt,
  Table2,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import ThemeSelectDropdown, {
  ThemeSelectOption,
} from "@/components/ui/ThemeSelectDropdown";
import {
  CuttingLotStatusRecord,
  cuttingStatusService,
} from "./services/cuttingStatus.service";

type ViewMode = "lot" | "master";

type ColKey =
  | "sku"
  | "lotNo"
  | "status"
  | "issueDate"
  | "lastReturnDate"
  | "orderQty"
  | "returnedQty"
  | "shortQty"
  | "pendingQty"
  | "readyForStitching"
  | "issuedInStitching"
  | "issuedInJobWork";

const COLS_LIST: ColKey[] = [
  "sku",
  "lotNo",
  "status",
  "issueDate",
  "lastReturnDate",
  "orderQty",
  "returnedQty",
  "shortQty",
  "pendingQty",
  "readyForStitching",
  "issuedInStitching",
  "issuedInJobWork",
];

const COL_LABELS: Record<ColKey, string> = {
  sku: "Product SKU",
  lotNo: "Lot No.",
  status: "Status",
  issueDate: "Issue Date.",
  lastReturnDate: "Last Return Date.",
  orderQty: "Order Qty.",
  returnedQty: "Returned Qty.",
  shortQty: "Short Qty.",
  pendingQty: "Pending Qty.",
  readyForStitching: "Ready for Stitching.",
  issuedInStitching: "Issued In Stitching.",
  issuedInJobWork: "Issued In Job Work.",
};

const STATUS_FILTER_OPTIONS: ThemeSelectOption[] = [
  { value: "", label: "All Status" },
  { value: "Open", label: "Open" },
  { value: "Paused", label: "Paused" },
  { value: "Closed", label: "Closed" },
  { value: "Completed", label: "Completed" },
];

const LOT_STATUS_CYCLE = ["Open", "Paused", "Closed", "Completed"];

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

function statusBadgeClass(status: string): string {
  switch (status) {
    case "Open":
      return "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400";
    case "Paused":
      return "border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400";
    case "Closed":
      return "border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-400";
    case "Completed":
      return "border-sky-500/40 bg-sky-500/10 text-sky-600 dark:text-sky-400";
    default:
      return "border-slate-300 dark:border-white/[0.12] bg-slate-100 dark:bg-white/[0.05] text-slate-600 dark:text-slate-300";
  }
}

interface MasterGroupRow {
  partyName: string;
  lotCount: number;
  orderQty: number;
  returnedQty: number;
  shortQty: number;
  pendingQty: number;
  readyForStitching: number;
  issuedInStitching: number;
  issuedInJobWork: number;
}

export default function CuttingStatusView() {
  const [loading, setLoading] = useState(true);
  const [records, setRecords] = useState<CuttingLotStatusRecord[]>([]);
  const [viewMode, setViewMode] = useState<ViewMode>("lot");
  const [displayMode, setDisplayMode] = useState<"table" | "grid">("table");

  const [skuSearch, setSkuSearch] = useState("");
  const [lotSearch, setLotSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [globalSearch, setGlobalSearch] = useState("");

  const [colsMenuOpen, setColsMenuOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const colsRef = useRef<HTMLDivElement>(null);
  const [visibleCols, setVisibleCols] = useState<Record<ColKey, boolean>>({
    sku: true,
    lotNo: true,
    status: true,
    issueDate: true,
    lastReturnDate: true,
    orderQty: true,
    returnedQty: true,
    shortQty: true,
    pendingQty: true,
    readyForStitching: true,
    issuedInStitching: true,
    issuedInJobWork: true,
  });

  const loadStatus = useCallback(async () => {
    try {
      setLoading(true);
      const data = await cuttingStatusService.getAll();
      setRecords(data.records || []);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load Cutting Status");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && !target.closest("[data-cs-cols]")) {
        setColsMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const filteredRecords = useMemo(() => {
    const skuQ = skuSearch.trim().toLowerCase();
    const lotQ = lotSearch.trim().toLowerCase();
    const gQ = globalSearch.trim().toLowerCase();

    return records.filter((r) => {
      if (skuQ && !(r.productSku || "").toLowerCase().includes(skuQ))
        return false;
      if (lotQ && !(r.lotNo || "").toLowerCase().includes(lotQ)) return false;
      if (statusFilter && r.status !== statusFilter) return false;
      if (gQ) {
        const hay = [
          r.productSku,
          r.lotNo,
          r.partyName,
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
  }, [records, skuSearch, lotSearch, statusFilter, globalSearch]);

  const masterRows = useMemo<MasterGroupRow[]>(() => {
    const map = new Map<string, MasterGroupRow>();
    for (const r of filteredRecords) {
      const key = (r.partyName || "").trim() || "Unassigned Master";
      if (!map.has(key)) {
        map.set(key, {
          partyName: key,
          lotCount: 0,
          orderQty: 0,
          returnedQty: 0,
          shortQty: 0,
          pendingQty: 0,
          readyForStitching: 0,
          issuedInStitching: 0,
          issuedInJobWork: 0,
        });
      }
      const g = map.get(key)!;
      g.lotCount += 1;
      g.orderQty += Number(r.orderQty || 0);
      g.returnedQty += Number(r.returnedQty || 0);
      g.shortQty += Number(r.shortQty || 0);
      g.pendingQty += Number(r.pendingQty || 0);
      g.readyForStitching += Number(r.readyForStitching || 0);
      g.issuedInStitching += Number(r.issuedInStitching || 0);
      g.issuedInJobWork += Number(r.issuedInJobWork || 0);
    }
    return Array.from(map.values()).sort((a, b) =>
      a.partyName.localeCompare(b.partyName)
    );
  }, [filteredRecords]);

  const totals = useMemo(() => {
    return filteredRecords.reduce(
      (acc, r) => ({
        orderQty: acc.orderQty + Number(r.orderQty || 0),
        returnedQty: acc.returnedQty + Number(r.returnedQty || 0),
        shortQty: acc.shortQty + Number(r.shortQty || 0),
        pendingQty: acc.pendingQty + Number(r.pendingQty || 0),
        readyForStitching:
          acc.readyForStitching + Number(r.readyForStitching || 0),
        issuedInStitching:
          acc.issuedInStitching + Number(r.issuedInStitching || 0),
        issuedInJobWork: acc.issuedInJobWork + Number(r.issuedInJobWork || 0),
      }),
      {
        orderQty: 0,
        returnedQty: 0,
        shortQty: 0,
        pendingQty: 0,
        readyForStitching: 0,
        issuedInStitching: 0,
        issuedInJobWork: 0,
      }
    );
  }, [filteredRecords]);

  const shortPct =
    totals.orderQty > 0
      ? Math.round((totals.shortQty / totals.orderQty) * 100)
      : 0;

  const handleCycleStatus = async (r: CuttingLotStatusRecord) => {
    const idx = LOT_STATUS_CYCLE.indexOf(r.status);
    const nextStatus =
      LOT_STATUS_CYCLE[(idx + 1) % LOT_STATUS_CYCLE.length] || "Open";
    try {
      await cuttingStatusService.updateStatus(r.lotNo, nextStatus);
      setRecords((prev) =>
        prev.map((item) =>
          item.lotNo === r.lotNo ? { ...item, status: nextStatus } : item
        )
      );
      toast.success(`Lot ${r.lotNo} status updated to ${nextStatus}`);
    } catch (err: any) {
      toast.error(err?.message || "Failed to update status");
    }
  };

  const handleDownloadExcel = async () => {
    try {
      const workbook = new ExcelJS.Workbook();
      const sheetName =
        viewMode === "lot" ? "Cutting Status" : "Master Wise Status";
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
        if (filteredRecords.length === 0) {
          toast.error("No records to download.");
          return;
        }

        const columns = [
          { header: "Product SKU", key: "productSku", width: 28 },
          { header: "Lot No.", key: "lotNo", width: 12 },
          { header: "Cutting Status", key: "status", width: 14 },
          { header: "Material", key: "material", width: 11 },
          { header: "Layer", key: "layer", width: 11 },
          { header: "Issue Date", key: "issueDate", width: 14 },
          { header: "Last Return Date", key: "lastReturnDate", width: 16 },
          { header: "Order Qty.", key: "orderQty", width: 13 },
          { header: "Returned Qty.", key: "returnedQty", width: 14 },
          { header: "Short Qty.", key: "shortQty", width: 12 },
          { header: "Pending Qty.", key: "pendingQty", width: 13 },
          { header: "Ready for Stitching.", key: "readyForStitching", width: 18 },
          { header: "Issued In Stitching.", key: "issuedInStitching", width: 18 },
        ];
        ws.columns = columns;
        styleHeaderRow(ws.getRow(1), columns.length);
        ws.autoFilter = { from: "A1", to: "M1" };

        filteredRecords.forEach((r) => {
          const orderQty = Number(r.orderQty || 0);
          const returnedQty = Number(r.returnedQty || 0);
          const shortQty = Number(r.shortQty || 0);
          const pendingQty = Number(
            (orderQty - returnedQty - shortQty).toFixed(2)
          );
          const row = ws.addRow({
            productSku: r.productSku || "-",
            lotNo: r.lotNo,
            status: r.status || "Open",
            material: r.hasCuttingOrder ? "Issued" : "Pending",
            layer: r.hasLayerReturn ? "Done" : "Pending",
            issueDate: r.issueDate ? fmtDate(r.issueDate) : "",
            lastReturnDate: r.lastReturnDate ? fmtDate(r.lastReturnDate) : "",
            orderQty,
            returnedQty,
            shortQty,
            pendingQty,
            readyForStitching: Number(r.readyForStitching || 0),
            issuedInStitching: Number(r.issuedInStitching || 0),
          });
          row.height = 19;
          row.eachCell((cell, colNumber) => {
            cell.font = { size: 10, color: { argb: "FF0F172A" } };
            if (colNumber >= 8) {
              cell.numFmt = "#,##0.00";
              cell.alignment = { vertical: "middle", horizontal: "right" };
            } else {
              cell.alignment = { vertical: "middle", horizontal: "left" };
            }
          });
        });
      } else {
        if (masterRows.length === 0) {
          toast.error("No master records to download.");
          return;
        }

        const columns = [
          { header: "Master / Party Name", key: "partyName", width: 28 },
          { header: "Total Lots", key: "lotCount", width: 12 },
          { header: "Order Qty.", key: "orderQty", width: 14 },
          { header: "Returned Qty.", key: "returnedQty", width: 14 },
          { header: "Short Qty.", key: "shortQty", width: 12 },
          { header: "Pending Qty.", key: "pendingQty", width: 13 },
          { header: "Ready for Stitching.", key: "readyForStitching", width: 18 },
          { header: "Issued In Stitching.", key: "issuedInStitching", width: 18 },
          { header: "Issued In Job Work.", key: "issuedInJobWork", width: 18 },
        ];
        ws.columns = columns;
        styleHeaderRow(ws.getRow(1), columns.length);
        ws.autoFilter = { from: "A1", to: "I1" };

        masterRows.forEach((m) => {
          const row = ws.addRow({
            partyName: m.partyName,
            lotCount: m.lotCount,
            orderQty: Number(m.orderQty || 0),
            returnedQty: Number(m.returnedQty || 0),
            shortQty: Number(m.shortQty || 0),
            pendingQty: Number(m.pendingQty || 0),
            readyForStitching: Number(m.readyForStitching || 0),
            issuedInStitching: Number(m.issuedInStitching || 0),
            issuedInJobWork: Number(m.issuedInJobWork || 0),
          });
          row.height = 19;
          row.eachCell((cell, colNumber) => {
            cell.font = { size: 10, color: { argb: "FF0F172A" } };
            if (colNumber >= 3) {
              cell.numFmt = colNumber === 2 ? "#,##0" : "#,##0.00";
              cell.alignment = { vertical: "middle", horizontal: "right" };
            } else {
              cell.alignment = { vertical: "middle", horizontal: "left" };
            }
          });
        });
      }

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download =
        viewMode === "lot"
          ? "cutting-status-lot-wise.xlsx"
          : "cutting-status-master-wise.xlsx";
      a.click();
      URL.revokeObjectURL(url);
      toast.success(
        `Downloaded ${viewMode === "lot" ? "Lot Wise" : "Master Wise"} Excel sheet.`
      );
    } catch (err: any) {
      toast.error(err?.message || "Failed to export Excel");
    }
  };

  return (
    <DashboardLayout fitViewport title="Status [ Cutting - In House ]">
      <div className="h-full min-h-0 flex flex-col gap-3 overflow-hidden font-sans min-w-0 w-full">
        {/* Header */}
        <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0 md:flex-1">
              <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-12 md:w-12 xl:h-14 xl:w-14 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/40 shrink-0">
                <ClipboardList className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-5 md:w-5 xl:h-7 xl:w-7" />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] truncate font-black tracking-tight text-[#0A0E1A] dark:text-white">
                  Status [ Cutting - In House ]
                </h1>
                <p className="text-xs xl:text-sm text-slate-500 dark:text-slate-400">
                  Live lot-wise and master-wise progress in the Cutting
                  department.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 md:flex md:flex-nowrap items-center gap-1.5 lg:gap-2 w-full md:w-auto md:ml-auto shrink-0">
              <button
                type="button"
                onClick={handleDownloadExcel}
                className="col-span-2 md:col-span-1 inline-flex items-center justify-center gap-1.5 h-10 md:h-10 lg:h-10 xl:h-11 px-2.5 lg:px-3 xl:px-4 rounded-2xl border border-[#E8C16D] dark:border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] text-xs xl:text-sm font-bold text-[#0A0E1A] dark:text-[#E8C16D] transition-all shadow-xs hover:bg-[#FFF3D6] dark:hover:bg-[#251F14] ring-2 ring-[#E8C16D]/30 active:scale-[0.98] cursor-pointer whitespace-nowrap w-full md:w-auto shrink-0"
              >
                <Download className="h-3.5 w-3.5 xl:h-4 xl:w-4 text-[#B88728] dark:text-[#E8C16D] shrink-0" />
                <span>Download</span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode("lot")}
                className={`inline-flex items-center justify-center gap-1.5 h-10 md:h-10 lg:h-10 xl:h-11 px-2.5 lg:px-3 xl:px-3.5 rounded-2xl border text-xs font-bold cursor-pointer transition-all whitespace-nowrap w-full md:w-auto shrink-0 ${
                  viewMode === "lot"
                    ? "bg-[#E8C16D] border-[#E8C16D] text-[#0A0E1A] shadow-xs"
                    : "border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-slate-600 dark:text-slate-300 hover:border-[#E8C16D]"
                }`}
              >
                <List className="w-3.5 h-3.5 shrink-0" />
                <span>Lot Wise</span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode("master")}
                className={`inline-flex items-center justify-center gap-1.5 h-10 md:h-10 lg:h-10 xl:h-11 px-2.5 lg:px-3 xl:px-3.5 rounded-2xl border text-xs font-bold cursor-pointer transition-all whitespace-nowrap w-full md:w-auto shrink-0 ${
                  viewMode === "master"
                    ? "bg-[#E8C16D] border-[#E8C16D] text-[#0A0E1A] shadow-xs"
                    : "border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] text-slate-600 dark:text-slate-300 hover:border-[#E8C16D]"
                }`}
              >
                <Users className="w-3.5 h-3.5 shrink-0" />
                <span>Master Wise</span>
              </button>
            </div>
          </div>
        </section>

        {/* Filter Bar */}
        <section className="relative rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3 sm:p-3.5 shadow-sm">
          {/* Mobile, Tablet & Laptop (< 1280px) */}
          <div className="xl:hidden space-y-2.5">
            <div className="relative flex flex-wrap items-center gap-2">
              {/* Global Search */}
              <div className="relative order-1 w-full min-[375px]:flex-1 min-[375px]:w-auto min-[425px]:min-w-[110px] md:order-2">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  placeholder="Global search.."
                  className="h-10 sm:h-11 w-full pl-8 pr-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                />
              </div>

              {/* Filters Toggle */}
              <button
                type="button"
                onClick={() => setFiltersOpen((o) => !o)}
                aria-expanded={filtersOpen}
                title="Filters"
                className={`order-2 flex-1 min-[375px]:flex-none min-[375px]:w-10 min-[425px]:order-3 md:order-1 md:w-11 inline-flex h-10 sm:h-11 items-center justify-center gap-1.5 px-3 min-[375px]:px-0 rounded-2xl border text-xs font-bold transition-all cursor-pointer shrink-0 ${
                  filtersOpen || Boolean(skuSearch || lotSearch || statusFilter)
                    ? "border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D]"
                    : "border-[#E7E0D2] dark:border-white/[0.08] bg-[#FFF9EC]/60 dark:bg-[#1A160E]/60 text-[#B88728] dark:text-[#E8C16D]"
                }`}
              >
                <Filter className="w-4 h-4 shrink-0" />
                <span className="inline min-[375px]:hidden">Filters</span>
              </button>

              {/* Columns + Refresh */}
              <div className="order-3 shrink-0 min-[375px]:w-full min-[425px]:order-2 min-[425px]:w-auto md:order-3 flex items-center gap-2">
                {viewMode === "lot" && (
                  <div className="static sm:relative flex-1 min-[425px]:flex-none" data-cs-cols>
                    <button
                      type="button"
                      onClick={() => setColsMenuOpen((o) => !o)}
                      title="Columns"
                      className="w-full min-[425px]:w-auto inline-flex items-center justify-center gap-1.5 h-10 sm:h-11 px-2.5 min-[375px]:px-3.5 min-[425px]:px-3 md:px-3.5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-xs font-semibold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer"
                    >
                      <Columns3 className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D] shrink-0" />
                      <span className="hidden min-[375px]:inline">Columns</span>
                    </button>

                    {colsMenuOpen && (
                      <div className="absolute left-0 right-0 top-full sm:left-auto sm:right-0 sm:top-auto mt-1.5 w-auto sm:w-52 max-h-72 overflow-y-auto rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] shadow-xl p-1.5 z-30">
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
                            className="w-full flex items-center justify-between px-3 py-1.5 rounded-xl text-xs text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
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

                <button
                  type="button"
                  onClick={loadStatus}
                  title="Refresh"
                  className="grid h-10 w-10 sm:h-11 sm:w-11 shrink-0 place-items-center rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-rose-500 hover:bg-rose-100 dark:hover:bg-rose-500/20 cursor-pointer"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}
                  />
                </button>
              </div>
            </div>

            {filtersOpen && (
              <div className="pt-2.5 border-t border-[#E7E0D2]/60 dark:border-white/[0.06] grid grid-cols-2 md:grid-cols-3 gap-2">
                <div className="relative min-w-0">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={skuSearch}
                    onChange={(e) => setSkuSearch(e.target.value)}
                    placeholder="SKU."
                    className="h-10 sm:h-11 w-full pl-8 pr-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                  />
                </div>

                <div className="relative min-w-0">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={lotSearch}
                    onChange={(e) => setLotSearch(e.target.value)}
                    placeholder="Lot No."
                    className="h-10 sm:h-11 w-full pl-8 pr-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                  />
                </div>

                <div className="col-span-2 md:col-span-1 min-w-0">
                  <ThemeSelectDropdown
                    value={statusFilter}
                    onChange={setStatusFilter}
                    options={STATUS_FILTER_OPTIONS}
                    placeholder="Status."
                    usePortal
                    className="w-full"
                    buttonClassName="w-full justify-between h-10 sm:h-11 px-3.5 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Desktop (>= 1280px): Original Bar */}
          <div className="hidden xl:flex flex-wrap items-center gap-2">
            <div className="grid h-10 w-10 sm:h-11 sm:w-11 place-items-center rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] shrink-0">
              <Filter className="w-4 h-4" />
            </div>

            <div className="relative flex-1 min-w-[115px] sm:min-w-[95px] xl:flex-none">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={skuSearch}
                onChange={(e) => setSkuSearch(e.target.value)}
                placeholder="SKU."
                className="h-10 sm:h-11 w-full xl:w-36 pl-8 pr-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
              />
            </div>

            <div className="relative flex-1 min-w-[100px] sm:min-w-[85px] xl:flex-none">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={lotSearch}
                onChange={(e) => setLotSearch(e.target.value)}
                placeholder="Lot No."
                className="h-10 sm:h-11 w-full xl:w-32 pl-8 pr-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
              />
            </div>

            <div className="flex-1 min-w-[120px] sm:min-w-[105px] xl:flex-none xl:w-36">
              <ThemeSelectDropdown
                value={statusFilter}
                onChange={setStatusFilter}
                options={STATUS_FILTER_OPTIONS}
                placeholder="Status."
                usePortal
                className="w-full"
                buttonClassName="w-full justify-between h-10 sm:h-11 px-3.5 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
              />
            </div>

            <div className="contents xl:flex xl:items-center xl:gap-2 xl:ml-auto">
              <div className="relative flex-1 min-w-[160px] sm:min-w-[110px] xl:flex-none">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  placeholder="Global search.."
                  className="h-10 sm:h-11 w-full xl:w-48 pl-8 pr-3 text-xs rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                />
              </div>

              {viewMode === "lot" && (
                <div className="relative" data-cs-cols>
                  <button
                    type="button"
                    onClick={() => setColsMenuOpen((o) => !o)}
                    className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-3.5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-xs font-semibold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer"
                  >
                    <Columns3 className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                    <span>Columns</span>
                  </button>

                  {colsMenuOpen && (
                    <div className="absolute left-0 sm:left-auto sm:right-0 mt-1.5 w-52 max-h-72 overflow-y-auto rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] shadow-xl p-1.5 z-30">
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
                          className="w-full flex items-center justify-between px-3 py-1.5 rounded-xl text-xs text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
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

              <button
                type="button"
                onClick={loadStatus}
                title="Refresh"
                className="grid h-10 w-10 sm:h-11 sm:w-11 place-items-center rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-rose-500 hover:bg-rose-100 dark:hover:bg-rose-500/20 cursor-pointer shrink-0"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}
                />
              </button>
            </div>
          </div>
        </section>

        {/* Table */}
        <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 overflow-auto">
            {displayMode === "grid" ? (
              <div className="p-4">
                {loading ? (
                  <div className="py-12 text-center text-xs text-slate-400">
                    Loading Cutting Status...
                  </div>
                ) : viewMode === "lot" ? (
                  filteredRecords.length === 0 ? (
                    <div className="py-12 text-center text-xs text-slate-400">
                      No lots currently in the Cutting department.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                      {filteredRecords.map((r) => {
                        const orderQty = Number(r.orderQty || 0);
                        const returnedQty = Number(r.returnedQty || 0);
                        const pendingQty = Number(r.pendingQty || 0);
                        const shortQty = Number(r.shortQty || 0);
                        const completedPct =
                          orderQty > 0
                            ? Math.min(100, Math.round((returnedQty / orderQty) * 100))
                            : 0;
                        const pendingBarPct =
                          orderQty > 0
                            ? Math.min(100 - completedPct, Math.round((pendingQty / orderQty) * 100))
                            : 0;
                        const pendingPct =
                          orderQty > 0 ? Math.round((pendingQty / orderQty) * 100) : 0;
                        const rowShortPct =
                          orderQty > 0 ? Math.round((shortQty / orderQty) * 100) : 0;
                        const daysElapsed = r.issueDate
                          ? Math.max(
                              0,
                              Math.floor(
                                (Date.now() - new Date(r.issueDate).getTime()) /
                                  (1000 * 60 * 60 * 24)
                              )
                            )
                          : 0;

                        return (
                          <div
                            key={r.id || r.lotNo}
                            className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F4]/70 dark:bg-[#0B0F17] p-3.5 space-y-3 text-xs shadow-xs"
                          >
                            {/* Card Header */}
                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 pb-2.5 border-b border-[#E7E0D2]/70 dark:border-white/[0.06]">
                              <div className="flex items-center justify-between gap-2 min-w-0 sm:flex-1">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  {r.imageUrl ? (
                                    <img
                                      src={r.imageUrl}
                                      alt={r.productSku || r.lotNo}
                                      className="w-10 h-10 sm:h-11 rounded-2xl object-cover border border-[#E7E0D2] dark:border-white/[0.12] bg-white shrink-0"
                                    />
                                  ) : (
                                    <div className="w-10 h-10 sm:h-11 rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] border border-[#E8C16D]/40 flex items-center justify-center text-[#B88728] dark:text-[#E8C16D] shrink-0">
                                      <Shirt className="w-5 h-5" />
                                    </div>
                                  )}
                                  <div className="min-w-0">
                                    <div className="font-mono font-bold text-xs text-[#0A0E1A] dark:text-white">
                                      {r.lotNo}
                                    </div>
                                    <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 break-words sm:truncate">
                                      {r.productSku || "-"}
                                    </div>
                                  </div>
                                </div>

                                <div className="sm:hidden px-2 py-1 rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] text-center leading-none min-w-[38px] shrink-0">
                                  <div className="text-xs font-bold font-mono text-[#0A0E1A] dark:text-white">
                                    {daysElapsed}
                                  </div>
                                  <div className="text-[9px] text-slate-400 mt-0.5">
                                    days
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                                <div className="flex items-center justify-between w-full sm:w-auto sm:block sm:text-right text-[10px] leading-snug text-slate-500 dark:text-slate-400">
                                  <div>
                                    Order:{" "}
                                    <span className="font-mono font-semibold text-[#0A0E1A] dark:text-slate-200">
                                      {fmtDate(r.issueDate)}
                                    </span>
                                  </div>
                                  <div>
                                    Last Ret:{" "}
                                    <span className="font-mono font-semibold text-[#0A0E1A] dark:text-slate-200">
                                      {fmtDate(r.lastReturnDate)}
                                    </span>
                                  </div>
                                </div>

                                <div className="hidden sm:block px-2 py-1 rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] text-center leading-none min-w-[38px]">
                                  <div className="text-xs font-bold font-mono text-[#0A0E1A] dark:text-white">
                                    {daysElapsed}
                                  </div>
                                  <div className="text-[9px] text-slate-400 mt-0.5">
                                    days
                                  </div>
                                </div>
                              </div>
                            </div>

                            {/* Card Body */}
                            <div className="flex flex-col sm:flex-row items-stretch gap-2.5 sm:gap-3">
                              {/* Left: Ordered -> Completed + Progress + Pending/Short */}
                              <div className="flex-1 min-w-0 space-y-2.5 sm:pr-3 sm:border-r border-[#E7E0D2]/70 dark:border-white/[0.06]">
                                <div className="flex items-end justify-between gap-2">
                                  <div>
                                    <div className="text-[10px] text-slate-400">
                                      Ordered
                                    </div>
                                    <div className="text-base font-black font-mono text-[#0A0E1A] dark:text-white leading-tight">
                                      {fmtNum(orderQty)}
                                    </div>
                                  </div>

                                  <span className="text-slate-400 text-xs pb-1">
                                    →
                                  </span>

                                  <div className="text-right">
                                    <div className="text-[10px] text-slate-400">
                                      Completed
                                    </div>
                                    <div className="text-base font-black font-mono text-[#0A0E1A] dark:text-white leading-tight">
                                      {fmtNum(returnedQty)}
                                    </div>
                                  </div>
                                </div>

                                {/* Progress Bar */}
                                <div className="h-1.5 w-full rounded-full overflow-hidden flex bg-slate-200 dark:bg-white/[0.08]">
                                  {completedPct > 0 && (
                                    <div
                                      style={{ width: `${completedPct}%` }}
                                      className="h-full bg-teal-500 dark:bg-teal-400 transition-all"
                                    />
                                  )}
                                  {pendingBarPct > 0 && (
                                    <div
                                      style={{ width: `${pendingBarPct}%` }}
                                      className="h-full bg-[#E8C16D] transition-all"
                                    />
                                  )}
                                </div>

                                {/* Pending & Short boxes */}
                                <div className="grid grid-cols-2 gap-2">
                                  <div className="flex items-center justify-between gap-1 px-2.5 py-1.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#121620] min-w-0">
                                    <span className="text-[10px] text-slate-400">
                                      Pending
                                    </span>
                                    <span className="font-mono font-bold text-[#B88728] dark:text-[#E8C16D] whitespace-nowrap">
                                      {fmtNum(pendingQty)}
                                      <span className="text-[9px] text-slate-400 ml-0.5">
                                        {pendingPct}%
                                      </span>
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between gap-1 px-2.5 py-1.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#121620] min-w-0">
                                    <span className="text-[10px] text-slate-400">
                                      Short
                                    </span>
                                    <span className="font-mono font-bold text-rose-500 whitespace-nowrap">
                                      {fmtNum(shortQty)}
                                      <span className="text-[9px] text-slate-400 ml-0.5">
                                        {rowShortPct}%
                                      </span>
                                    </span>
                                  </div>
                                </div>
                              </div>

                              {/* Right: Ready for Stitching & Issued in Stitching */}
                              <div className="w-full sm:w-24 grid grid-cols-2 sm:flex sm:flex-col justify-between gap-2 text-center shrink-0 pt-2.5 sm:pt-0.5 border-t sm:border-t-0 border-[#E7E0D2]/70 dark:border-white/[0.06]">
                                <div>
                                  <div className="text-[10px] text-slate-400 leading-tight">
                                    Ready for Stitching
                                  </div>
                                  <div className="text-sm font-black font-mono text-[#0A0E1A] dark:text-white mt-0.5">
                                    {fmtNum(r.readyForStitching)}
                                  </div>
                                </div>

                                <div>
                                  <div className="text-[10px] text-slate-400 leading-tight">
                                    Issued in Stitching
                                  </div>
                                  <div className="text-sm font-black font-mono text-[#0A0E1A] dark:text-white mt-0.5">
                                    {fmtNum(r.issuedInStitching)}
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )
                ) : masterRows.length === 0 ? (
                  <div className="py-12 text-center text-xs text-slate-400">
                    No masters found in Cutting department.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                    {masterRows.map((m) => (
                      <div
                        key={m.partyName}
                        className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F4]/70 dark:bg-[#080B11] p-3.5 space-y-3 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="font-bold text-[#0A0E1A] dark:text-white truncate">
                            {m.partyName}
                          </div>
                          <span className="px-2 py-0.5 rounded-full bg-[#FFF9EC] dark:bg-[#1A160E] border border-[#E8C16D]/40 font-mono font-bold text-[10px] text-[#B88728] dark:text-[#E8C16D] shrink-0">
                            {m.lotCount} Lots
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#E7E0D2]/70 dark:border-white/[0.06] text-center">
                          <div>
                            <div className="text-[10px] text-slate-400">
                              Order
                            </div>
                            <div className="font-mono font-bold text-[#0A0E1A] dark:text-white">
                              {fmtNum(m.orderQty)}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-slate-400">
                              Returned
                            </div>
                            <div className="font-mono font-bold text-[#0A0E1A] dark:text-white">
                              {fmtNum(m.returnedQty)}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-slate-400">
                              Pending
                            </div>
                            <div className="font-mono font-bold text-[#B88728] dark:text-[#E8C16D]">
                              {fmtNum(m.pendingQty)}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : viewMode === "lot" ? (
              <table className="w-full text-left border-collapse font-sans text-sm">
                <thead>
 <tr className="bg-[#FEFAEE] dark:bg-[#080B11] text-sm font-bold tracking-wider text-[#6A4D1D] dark:text-[#E8C16D] border-b border-[#F5E6BE] dark:border-white/[0.08] leading-tight text-sm">
 <th className="py-2.5 sm:py-3 px-2 text-left w-10">No.</th>
 {visibleCols.sku && (
 <th className="py-2.5 sm:py-3 px-2 text-left">Product SKU</th>
 )}
 {visibleCols.lotNo && (
 <th className="py-2.5 sm:py-3 px-2 text-left">Lot No.</th>
 )}
 {visibleCols.status && (
 <th className="py-2.5 sm:py-3 px-2 text-left">Status</th>
 )}
 {visibleCols.issueDate && (
 <th className="py-2.5 sm:py-3 px-2 text-left">
 Issue
 <br />
 Date.
 </th>
 )}
 {visibleCols.lastReturnDate && (
 <th className="py-2.5 sm:py-3 px-2 text-left">
 Last Return
 <br />
 Date.
 </th>
 )}
 {visibleCols.orderQty && (
 <th className="py-2.5 sm:py-3 px-2 text-left">
 Order
 <br />
 Qty.
 </th>
 )}
 {visibleCols.returnedQty && (
 <th className="py-2.5 sm:py-3 px-2 text-left">
 Returned
 <br />
 Qty.
 </th>
 )}
 {visibleCols.shortQty && (
 <th className="py-2.5 sm:py-3 px-2 text-left">
 Short
 <br />
 Qty.
 </th>
 )}
 {visibleCols.pendingQty && (
 <th className="py-2.5 sm:py-3 px-2 text-left">
 Pending
 <br />
 Qty.
 </th>
 )}
 {visibleCols.readyForStitching && (
 <th className="py-2.5 sm:py-3 px-2 text-left">
 Ready for
 <br />
 Stitching.
 </th>
 )}
 {visibleCols.issuedInStitching && (
 <th className="py-2.5 sm:py-3 px-2 text-left">
 Issued In
 <br />
 Stitching.
 </th>
 )}
 {visibleCols.issuedInJobWork && (
 <th className="py-2.5 sm:py-3 px-2 text-left">
 Issued In
 <br />
 Job Work.
 </th>
 )}
 </tr>
 </thead>
                <tbody className="divide-y divide-[#E7E0D2]/60 dark:divide-white/[0.06] bg-white dark:bg-[#0F1626] text-sm">
                  {loading ? (
                    <tr>
                      <td
                        colSpan={13}
                        className="py-12 text-center text-slate-400"
                      >
                        Loading Cutting Status...
                      </td>
                    </tr>
                  ) : filteredRecords.length === 0 ? (
                    <tr>
                      <td
                        colSpan={13}
                        className="py-12 text-center text-slate-400"
                      >
                        No lots currently in the Cutting department.
                      </td>
                    </tr>
                  ) : (
                    filteredRecords.map((r, idx) => (
                      <tr
                        key={r.id || r.lotNo}
                        className="hover:bg-[#FFF9EC]/50 dark:hover:bg-white/[0.02] transition-colors whitespace-nowrap"
                      >
                        <td className="py-2.5 px-2 text-left text-slate-500 font-medium">
                          {idx + 1}
                        </td>

                        {visibleCols.sku && (
                          <td className="py-2.5 px-2 text-left">
                            <div className="flex items-center gap-2">
                              {r.imageUrl ? (
                                <img
                                  src={r.imageUrl}
                                  alt={r.productSku || r.lotNo}
                                  className="w-7 h-7 rounded-full object-cover border border-[#E7E0D2] dark:border-white/[0.12] bg-white shrink-0"
                                />
                              ) : (
                                <div className="w-7 h-7 rounded-full bg-[#FFF9EC] dark:bg-[#1A160E] border border-[#E8C16D]/40 flex items-center justify-center text-[#B88728] dark:text-[#E8C16D] shrink-0">
                                  <Shirt className="w-3.5 h-3.5" />
                                </div>
                              )}
                              <span className="font-semibold text-[#0A0E1A] dark:text-white">
                                {r.productSku || "-"}
                              </span>
                            </div>
                          </td>
                        )}

                        {visibleCols.lotNo && (
                          <td className="py-2.5 px-2 font-mono font-bold text-[#0A0E1A] dark:text-white text-left">
                            {r.lotNo}
                          </td>
                        )}

                        {visibleCols.status && (
                          <td className="py-2.5 px-2 text-left">
                            <div className="flex items-center gap-1.5">
                              <span
                                title={
                                  r.hasCuttingOrder
                                    ? "Cutting Order Created"
                                    : "Cutting Order Pending"
                                }
                                className={
                                  r.hasCuttingOrder
                                    ? "text-emerald-500"
                                    : "text-slate-300 dark:text-slate-600"
                                }
                              >
                                <FileText className="w-3.5 h-3.5" />
                              </span>
                              <span
                                title={
                                  r.hasCuttingOrder
                                    ? "Order Issued"
                                    : "Order Not Issued"
                                }
                                className={
                                  r.hasCuttingOrder
                                    ? "text-emerald-500"
                                    : "text-slate-300 dark:text-slate-600"
                                }
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              </span>
                              <span
                                title={
                                  r.hasLayerReturn
                                    ? "Layer & Return Done"
                                    : "Layer & Return Pending"
                                }
                                className={
                                  r.hasLayerReturn
                                    ? "text-emerald-500"
                                    : "text-slate-300 dark:text-slate-600"
                                }
                              >
                                <Layers className="w-3.5 h-3.5" />
                              </span>
                              <span
                                title={
                                  r.hasCuttingReturn
                                    ? "Cutting Return Received"
                                    : "Cutting Return Pending"
                                }
                                className={
                                  r.hasCuttingReturn
                                    ? "text-emerald-500"
                                    : "text-slate-300 dark:text-slate-600"
                                }
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              </span>

                              <button
                                type="button"
                                onClick={() => handleCycleStatus(r)}
                                title="Click to change status"
                                className={`ml-1 px-2 py-0.5 rounded-full border text-[10px] font-bold cursor-pointer transition-all hover:opacity-80 ${statusBadgeClass(
                                  r.status
                                )}`}
                              >
                                {r.status || "Open"}
                              </button>
                            </div>
                          </td>
                        )}

                        {visibleCols.issueDate && (
                          <td className="py-2.5 px-2 font-mono text-slate-600 dark:text-slate-300 text-left">
                            {fmtDate(r.issueDate)}
                          </td>
                        )}

                        {visibleCols.lastReturnDate && (
                          <td className="py-2.5 px-2 font-mono text-slate-600 dark:text-slate-300 text-left">
                            {fmtDate(r.lastReturnDate)}
                          </td>
                        )}

                        {visibleCols.orderQty && (
                          <td className="py-2.5 px-2 text-left font-mono font-bold text-[#0A0E1A] dark:text-white">
                            {fmtNum(r.orderQty)}
                          </td>
                        )}

                        {visibleCols.returnedQty && (
                          <td className="py-2.5 px-2 text-left font-mono font-bold text-[#0A0E1A] dark:text-white">
                            {fmtNum(r.returnedQty)}
                          </td>
                        )}

                        {visibleCols.shortQty && (
                          <td className="py-2.5 px-2 text-left font-mono text-slate-600 dark:text-slate-300">
                            {fmtNum(r.shortQty)}
                          </td>
                        )}

                        {visibleCols.pendingQty && (
                          <td
                            className={`py-2.5 px-2 text-left font-mono font-bold ${
                              Number(r.pendingQty || 0) > 0
                                ? "text-[#B88728] dark:text-[#E8C16D]"
                                : "text-slate-500 dark:text-slate-400"
                            }`}
                          >
                            {fmtNum(r.pendingQty)}
                          </td>
                        )}

                        {visibleCols.readyForStitching && (
                          <td
                            className={`py-2.5 px-2 text-left font-mono font-bold ${
                              Number(r.readyForStitching || 0) > 0
                                ? "text-[#B88728] dark:text-[#E8C16D]"
                                : "text-slate-500 dark:text-slate-400"
                            }`}
                          >
                            {fmtNum(r.readyForStitching)}
                          </td>
                        )}

                        {visibleCols.issuedInStitching && (
                          <td className="py-2.5 px-2 text-left font-mono font-semibold text-slate-700 dark:text-slate-200">
                            {fmtNum(r.issuedInStitching)}
                          </td>
                        )}

                        {visibleCols.issuedInJobWork && (
                          <td className="py-2.5 px-2 text-left font-mono font-semibold text-slate-700 dark:text-slate-200">
                            {fmtNum(r.issuedInJobWork)}
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
                {filteredRecords.length > 0 && (
                  <tfoot>
                    <tr className="bg-[#FEFAEE]/70 dark:bg-[#080B11] border-t border-[#E7E0D2] dark:border-white/[0.08] font-bold text-xs sm:text-sm whitespace-nowrap">
                      <td
                        colSpan={
                          1 +
                          (visibleCols.sku ? 1 : 0) +
                          (visibleCols.lotNo ? 1 : 0) +
                          (visibleCols.status ? 1 : 0) +
                          (visibleCols.issueDate ? 1 : 0) +
                          (visibleCols.lastReturnDate ? 1 : 0)
                        }
                        className="py-3 px-2 text-[#0A0E1A] dark:text-white"
                      >
                        Total. {filteredRecords.length}
                      </td>
                      {visibleCols.orderQty && (
                        <td className="py-3 px-2 text-left font-mono text-[#0A0E1A] dark:text-white">
                          <span className="text-xs sm:text-sm font-sans font-semibold text-slate-400 mr-1">
                            Total:
                          </span>
                          {fmtNum(totals.orderQty)}
                        </td>
                      )}
                      {visibleCols.returnedQty && (
                        <td className="py-3 px-2 text-left font-mono text-[#0A0E1A] dark:text-white">
                          <span className="text-xs sm:text-sm font-sans font-semibold text-slate-400 mr-1">
                            Total:
                          </span>
                          {fmtNum(totals.returnedQty)}
                        </td>
                      )}
                      {visibleCols.shortQty && (
                        <td className="py-3 px-2 text-left font-mono text-[#B88728] dark:text-[#E8C16D]">
                          <span className="text-xs sm:text-sm font-sans font-semibold text-slate-400 mr-1">
                            Total:
                          </span>
                          {fmtNum(totals.shortQty)}({shortPct}%)
                        </td>
                      )}
                      {visibleCols.pendingQty && (
                        <td className="py-3 px-2 text-left font-mono text-[#B88728] dark:text-[#E8C16D]">
                          <span className="text-xs sm:text-sm font-sans font-semibold text-slate-400 mr-1">
                            Total:
                          </span>
                          {fmtNum(totals.pendingQty)}
                        </td>
                      )}
                      {visibleCols.readyForStitching && (
                        <td className="py-3 px-2 text-left font-mono text-[#B88728] dark:text-[#E8C16D]">
                          <span className="text-xs sm:text-sm font-sans font-semibold text-slate-400 mr-1">
                            Total:
                          </span>
                          {fmtNum(totals.readyForStitching)}
                        </td>
                      )}
                      {visibleCols.issuedInStitching && (
                        <td className="py-3 px-2 text-left font-mono text-[#0A0E1A] dark:text-white">
                          <span className="text-xs sm:text-sm font-sans font-semibold text-slate-400 mr-1">
                            Total:
                          </span>
                          {fmtNum(totals.issuedInStitching)}
                        </td>
                      )}
                      {visibleCols.issuedInJobWork && (
                        <td className="py-3 px-2 text-left font-mono text-[#0A0E1A] dark:text-white">
                          <span className="text-xs sm:text-sm font-sans font-semibold text-slate-400 mr-1">
                            Total:
                          </span>
                          {fmtNum(totals.issuedInJobWork)}
                        </td>
                      )}
                    </tr>
                  </tfoot>
                )}
              </table>
            ) : (
              /* Master Wise Table */
              <table className="w-full text-left border-collapse font-sans text-sm">
                <thead>
 <tr className="bg-[#FEFAEE] dark:bg-[#080B11] text-sm font-bold tracking-wider text-[#6A4D1D] dark:text-[#E8C16D] border-b border-[#F5E6BE] dark:border-white/[0.08] whitespace-nowrap">
 <th className="py-2.5 sm:py-3 px-3 text-left w-12">No.</th>
 <th className="py-2.5 sm:py-3 px-3 text-left">Master / Party Name</th>
 <th className="py-2.5 sm:py-3 px-3 text-left">Total Lots</th>
 <th className="py-2.5 sm:py-3 px-3 text-left">Order Qty.</th>
 <th className="py-2.5 sm:py-3 px-3 text-left">Returned Qty.</th>
 <th className="py-2.5 sm:py-3 px-3 text-left">Short Qty.</th>
 <th className="py-2.5 sm:py-3 px-3 text-left">Pending Qty.</th>
 <th className="py-2.5 sm:py-3 px-3 text-left">
 Ready for Stitching.
 </th>
 <th className="py-2.5 sm:py-3 px-3 text-left">
 Issued In Stitching.
 </th>
 <th className="py-2.5 sm:py-3 px-3 text-left">
 Issued In Job Work.
 </th>
 </tr>
 </thead>
                <tbody className="divide-y divide-[#E7E0D2]/60 dark:divide-white/[0.06] bg-white dark:bg-[#0F1626] text-sm">
                  {loading ? (
                    <tr>
                      <td
                        colSpan={10}
                        className="py-12 text-center text-slate-400"
                      >
                        Loading Master Wise Status...
                      </td>
                    </tr>
                  ) : masterRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={10}
                        className="py-12 text-center text-slate-400"
                      >
                        No masters found in Cutting department.
                      </td>
                    </tr>
                  ) : (
                    masterRows.map((m, idx) => (
                      <tr
                        key={m.partyName}
                        className="hover:bg-[#FFF9EC]/50 dark:hover:bg-white/[0.02] transition-colors whitespace-nowrap"
                      >
                        <td className="py-2.5 px-3 text-left text-slate-500 font-medium">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-3 font-bold text-[#0A0E1A] dark:text-white text-left">
                          {m.partyName}
                        </td>
                        <td className="py-2.5 px-3 text-left font-mono font-bold text-[#B88728] dark:text-[#E8C16D]">
                          {m.lotCount}
                        </td>
                        <td className="py-2.5 px-3 text-left font-mono font-bold text-[#0A0E1A] dark:text-white">
                          {fmtNum(m.orderQty)}
                        </td>
                        <td className="py-2.5 px-3 text-left font-mono font-bold text-[#0A0E1A] dark:text-white">
                          {fmtNum(m.returnedQty)}
                        </td>
                        <td className="py-2.5 px-3 text-left font-mono text-slate-600 dark:text-slate-300">
                          {fmtNum(m.shortQty)}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-left font-mono font-bold ${
                            m.pendingQty > 0
                              ? "text-[#B88728] dark:text-[#E8C16D]"
                              : "text-slate-500 dark:text-slate-400"
                          }`}
                        >
                          {fmtNum(m.pendingQty)}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-left font-mono font-bold ${
                            m.readyForStitching > 0
                              ? "text-[#B88728] dark:text-[#E8C16D]"
                              : "text-slate-500 dark:text-slate-400"
                          }`}
                        >
                          {fmtNum(m.readyForStitching)}
                        </td>
                        <td className="py-2.5 px-3 text-left font-mono font-semibold text-slate-700 dark:text-slate-200">
                          {fmtNum(m.issuedInStitching)}
                        </td>
                        <td className="py-2.5 px-3 text-left font-mono font-semibold text-slate-700 dark:text-slate-200">
                          {fmtNum(m.issuedInJobWork)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                {masterRows.length > 0 && (
                  <tfoot>
                    <tr className="bg-[#FEFAEE]/70 dark:bg-[#080B11] border-t border-[#E7E0D2] dark:border-white/[0.08] font-bold text-xs sm:text-sm whitespace-nowrap">
                      <td
                        colSpan={2}
                        className="py-3 px-3 text-[#0A0E1A] dark:text-white"
                      >
                        Total. {masterRows.length} Masters
                      </td>
                      <td className="py-3 px-3 text-left font-mono text-[#B88728] dark:text-[#E8C16D]">
                        {filteredRecords.length}
                      </td>
                      <td className="py-3 px-3 text-left font-mono text-[#0A0E1A] dark:text-white">
                        Total: {fmtNum(totals.orderQty)}
                      </td>
                      <td className="py-3 px-3 text-left font-mono text-[#0A0E1A] dark:text-white">
                        <span className="text-xs sm:text-sm font-sans font-semibold text-slate-400 mr-1.5">
                          Total:
                        </span>
                        {fmtNum(totals.returnedQty)}
                      </td>
                      <td className="py-3 px-3 text-left font-mono text-[#B88728] dark:text-[#E8C16D]">
                        <span className="text-xs sm:text-sm font-sans font-semibold text-slate-400 mr-1.5">
                          Total:
                        </span>
                        {fmtNum(totals.shortQty)}({shortPct}%)
                      </td>
                      <td className="py-3 px-3 text-left font-mono text-[#B88728] dark:text-[#E8C16D]">
                        <span className="text-xs sm:text-sm font-sans font-semibold text-slate-400 mr-1.5">
                          Total:
                        </span>
                        {fmtNum(totals.pendingQty)}
                      </td>
                      <td className="py-3 px-3 text-left font-mono text-[#B88728] dark:text-[#E8C16D]">
                        <span className="text-xs sm:text-sm font-sans font-semibold text-slate-400 mr-1.5">
                          Total:
                        </span>
                        {fmtNum(totals.readyForStitching)}
                      </td>
                      <td className="py-3 px-3 text-left font-mono text-[#0A0E1A] dark:text-white">
                        Total: {fmtNum(totals.issuedInStitching)}
                      </td>
                      <td className="py-3 px-3 text-left font-mono text-[#0A0E1A] dark:text-white">
                        Total: {fmtNum(totals.issuedInJobWork)}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            )}
          </div>

          <div className="px-4 py-3 border-t border-[#E7E0D2]/70 dark:border-white/[0.08] bg-[#FEFAEE]/40 dark:bg-[#080B11]/60 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-[11px] font-bold text-rose-500 uppercase tracking-wide">
              <Megaphone className="w-4 h-4 shrink-0" />
              <span>SHOWING LOTS CURRENTLY IN THE CUTTING DEPARTMENT.</span>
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
