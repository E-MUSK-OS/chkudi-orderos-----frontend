"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import {
  Box,
  CheckCircle2,
  Columns3,
  Download,
  FileText,
  Layers,
  LayoutGrid,
  List,
  Loader2,
  Package,
  RefreshCw,
  RotateCcw,
  Scissors,
  Sparkles,
  Tag,
  Wrench,
} from "lucide-react";
import { toast } from "sonner";
import {
  departmentStatusService,
  type DepartmentBucket,
  type DepartmentLotItem,
  type DepartmentStatusResponse,
  type DeptStageMetrics,
} from "./services/departmentStatus.service";

type ViewMode = "board" | "table" | "pipeline";

function getDeptIcon(name: string) {
  switch (name) {
    case "Production":
      return <Sparkles className="w-4 h-4 text-emerald-500 shrink-0" />;
    case "Cutting":
      return <Scissors className="w-4 h-4 text-rose-500 shrink-0" />;
    case "Pre Stitching":
      return <Layers className="w-4 h-4 text-cyan-500 shrink-0" />;
    case "Stitching":
      return <Package className="w-4 h-4 text-indigo-500 shrink-0" />;
    case "Pre Finishing":
      return <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />;
    case "Finishing":
      return <CheckCircle2 className="w-4 h-4 text-teal-500 shrink-0" />;
    case "Repairing":
      return <Wrench className="w-4 h-4 text-orange-500 shrink-0" />;
    default:
      return <Box className="w-4 h-4 text-slate-400 shrink-0" />;
  }
}

function getNextDeptName(dept: string) {
  switch (dept) {
    case "Cutting":
      return "Stitching";
    case "Pre Stitching":
      return "Stitching";
    case "Stitching":
      return "Finishing";
    case "Pre Finishing":
      return "Finishing";
    case "Finishing":
      return "Stock-In";
    default:
      return "Next";
  }
}

function ProgressRing({ pct }: { pct: number }) {
  const size = 54;
  const stroke = 5;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const clamped = Math.min(100, Math.max(0, pct));
  const offset = circ - (clamped / 100) * circ;
  const strokeColor =
    clamped >= 95 ? "#10b981" : clamped >= 50 ? "#3b82f6" : clamped > 0 ? "#60a5fa" : "#64748b";

  return (
    <div className="relative flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          className="text-slate-200 dark:text-white/10"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={strokeColor}
          strokeWidth={stroke}
          strokeDasharray={circ}
          strokeDashoffset={offset}
          strokeLinecap="round"
        />
      </svg>
      <span className="absolute text-[11px] font-black text-[#0A0E1A] dark:text-white">
        {clamped}%
      </span>
    </div>
  );
}

function LotThumb({ src, alt }: { src: string; alt: string }) {
  const [err, setErr] = useState(false);
  return (
    <div className="w-11 h-11 rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] overflow-hidden shrink-0 flex items-center justify-center">
      {src && !err ? (
        <img src={src} alt={alt} onError={() => setErr(true)} className="w-full h-full object-cover" />
      ) : (
        <FileText className="w-4 h-4 text-slate-400" />
      )}
    </div>
  );
}

function exportDepartmentCsv(dept: DepartmentBucket) {
  const headers =
    dept.name === "Production"
      ? [
          "Lot No",
          "Product SKU",
          "Master SKU",
          "Date",
          "Exp Date",
          "Status",
          "Target Qty",
          "Order Qty",
          "Cut Qty",
          "Ord Pending Qty",
          "Short Qty",
          "Stock In Qty",
          "Pending Stock In",
        ]
      : [
          "Lot No",
          "Product SKU",
          "Master SKU",
          "Worksite",
          "Issue Date",
          "Last Return Date",
          "Issue Qty",
          "Completed Qty",
          "Short Qty",
          "Pending Qty",
          `Ready for ${getNextDeptName(dept.name)}`,
          `Issued In ${getNextDeptName(dept.name)}`,
        ];

  const rows = dept.items.map((it) =>
    dept.name === "Production"
      ? [
          it.lotNo,
          it.productSku,
          it.masterSku,
          it.date,
          it.expDate,
          it.worksiteType,
          it.targetQty,
          it.orderQty,
          it.cutQty,
          it.orderPendingQty,
          it.shortQty,
          it.stockInQty,
          it.pendingStockInQty,
        ]
      : [
          it.lotNo,
          it.productSku,
          it.masterSku,
          it.worksiteType,
          it.issueDate,
          it.lastReturnDate,
          it.issued,
          it.completed,
          it.short,
          it.inProcess,
          it.readyForNext,
          it.issuedInNext,
        ]
  );

  const csv = [headers, ...rows]
    .map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(","))
    .join("\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${dept.name.toLowerCase().replace(/\s+/g, "-")}-status.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function DepartmentStatusView() {
  const [viewMode, setViewMode] = useState<ViewMode>("board");
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<DepartmentStatusResponse | null>(null);

  const [department, setDepartment] = useState("");
  const [masterSku, setMasterSku] = useState("");
  const [productSku, setProductSku] = useState("");
  const [lotNo, setLotNo] = useState("");
  const [maxPendingQty, setMaxPendingQty] = useState("");

  const fetchStatus = useCallback(async () => {
    setLoading(true);
    try {
      const res = await departmentStatusService.getStatus({
        department,
        masterSku,
        productSku,
        lotNo,
        maxPendingQty,
      });
      setData(res);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load department status.");
    } finally {
      setLoading(false);
    }
  }, [department, masterSku, productSku, lotNo, maxPendingQty]);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  const handleReset = () => {
    setDepartment("");
    setMasterSku("");
    setProductSku("");
    setLotNo("");
    setMaxPendingQty("");
  };

  const handleDownloadAll = () => {
    const depts = data?.departments || [];
    if (depts.length === 0) {
      toast.error("No data to download.");
      return;
    }
    const headers = [
      "Department",
      "Lot No",
      "Product SKU",
      "Master SKU",
      "Worksite",
      "Issue Date",
      "Last Return Date",
      "Issued",
      "In Process",
      "Completed",
      "Short",
      "Ready For Next",
      "Issued In Next",
    ];
    const rows: Array<Array<string | number>> = [];
    for (const d of depts) {
      for (const it of d.items) {
        rows.push([
          d.name,
          it.lotNo,
          it.productSku,
          it.masterSku,
          it.worksiteType,
          it.issueDate,
          it.lastReturnDate,
          it.issued,
          it.inProcess,
          it.completed,
          it.short,
          it.readyForNext,
          it.issuedInNext,
        ]);
      }
    }
    const csv = [headers, ...rows]
      .map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "department-status-report.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredProductSkus = useMemo(() => {
    const all = data?.filterOptions.productSkus || [];
    if (!masterSku) return all;
    const prefix = masterSku.toLowerCase();
    return all.filter((s) => s.toLowerCase().startsWith(prefix));
  }, [data, masterSku]);

  const departments = data?.departments || [];
  const pipelineLots = data?.pipelineLots || [];
  const pipelineStages = ["Cutting", "Pre Stitching", "Stitching", "Pre Finishing", "Finishing"];

  return (
    <DashboardLayout title="Department Status">
      <div className="h-[calc(100vh-140px)] flex flex-col gap-3 overflow-hidden">
        {/* Top Header + Filter Bar (OrderOS Card Style) */}
        <section className="shrink-0 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] px-4 py-2.5 shadow-sm">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            <div>
              <h1 className="text-lg sm:text-xl font-black text-[#0A0E1A] dark:text-white tracking-tight">
                Department Status
              </h1>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                Detailed department status reports.
              </p>
            </div>

            <div className="flex flex-wrap items-end gap-2">
              {/* Department */}
              <div className="w-[190px]">
                <label className="flex items-center gap-1 text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                  <Layers className="w-3 h-3" />
                  <span>Department</span>
                </label>
                <ThemeSelectDropdown
                  value={department}
                  onChange={setDepartment}
                  options={[
                    { value: "", label: "All Departments" },
                    ...(data?.filterOptions.departments || []).map((d) => ({ value: d, label: d })),
                  ]}
                  usePortal
                  className="w-full"
                  buttonClassName="h-9 w-full justify-between rounded-xl border-[#E7E0D2] bg-[#FAF8F3] px-3 text-xs font-bold text-[#0A0E1A] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                />
              </div>

              {/* Master SKU */}
              <div className="w-[215px]">
                <label className="flex items-center gap-1 text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                  <Tag className="w-3 h-3" />
                  <span>Master SKU</span>
                </label>
                <ThemeSelectDropdown
                  value={masterSku}
                  onChange={(v) => {
                    setMasterSku(v);
                    setProductSku("");
                  }}
                  options={[
                    { value: "", label: "All Master SKUs" },
                    ...(data?.filterOptions.masterSkus || []).map((m) => ({ value: m, label: m })),
                  ]}
                  searchable
                  searchPlaceholder="Search master SKU..."
                  usePortal
                  className="w-full"
                  buttonClassName="h-9 w-full justify-between rounded-xl border-[#E7E0D2] bg-[#FAF8F3] px-3 text-xs font-bold text-[#0A0E1A] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                />
              </div>

              {/* Product SKU */}
              <div className="w-[235px]">
                <label className="flex items-center gap-1 text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                  <Package className="w-3 h-3" />
                  <span>Product SKU</span>
                </label>
                <ThemeSelectDropdown
                  value={productSku}
                  onChange={setProductSku}
                  options={[
                    { value: "", label: "All Product SKUs" },
                    ...filteredProductSkus.map((s) => ({ value: s, label: s })),
                  ]}
                  searchable
                  searchPlaceholder="Search product SKU..."
                  usePortal
                  className="w-full"
                  buttonClassName="h-9 w-full justify-between rounded-xl border-[#E7E0D2] bg-[#FAF8F3] px-3 text-xs font-bold text-[#0A0E1A] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                />
              </div>

              {/* Lot No */}
              <div className="w-[190px]">
                <label className="flex items-center gap-1 text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                  <Box className="w-3 h-3" />
                  <span>Lot No</span>
                </label>
                <ThemeSelectDropdown
                  value={lotNo}
                  onChange={setLotNo}
                  options={[
                    { value: "", label: "All Lot Numbers" },
                    ...(data?.filterOptions.lotNos || []).map((l) => ({ value: l, label: l })),
                  ]}
                  searchable
                  searchPlaceholder="Search lot No..."
                  usePortal
                  className="w-full"
                  buttonClassName="h-9 w-full justify-between rounded-xl border-[#E7E0D2] bg-[#FAF8F3] px-3 text-xs font-bold text-[#0A0E1A] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
                />
              </div>

              {/* Pending Qty (<=) */}
              <div className="w-[140px]">
                <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                  Pending Qty (≤)
                </label>
                <input
                  type="number"
                  min={0}
                  value={maxPendingQty}
                  onChange={(e) => setMaxPendingQty(e.target.value)}
                  placeholder="Max qty"
                  className="w-full h-11 px-3 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white focus:outline-none focus:border-[#E8C16D]"
                />
              </div>

              {/* Refresh */}
              <button
                type="button"
                onClick={fetchStatus}
                title="Refresh"
                className="grid h-11 w-11 place-items-center rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] text-slate-600 dark:text-slate-300 hover:border-[#E8C16D] cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              </button>

              {/* Reset */}
              <button
                type="button"
                onClick={handleReset}
                className="h-11 px-3.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>

              {/* Download */}
              <button
                type="button"
                onClick={handleDownloadAll}
                className="h-11 px-3.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download</span>
              </button>
            </div>
          </div>
        </section>

        {/* Main Content */}
        {loading && !data ? (
          <div className="py-24 flex items-center justify-center gap-2 text-xs text-slate-400">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading department status...</span>
          </div>
        ) : departments.length === 0 ? (
          <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] py-20 text-center text-xs text-slate-400">
            No department records found for the selected filters.
          </div>
        ) : viewMode === "board" ? (
          /* ================= VIEW 1: BOARD / KANBAN VIEW ================= */
          <div className="flex-1 min-h-0 flex gap-4 overflow-x-auto pb-1 items-stretch custom-scrollbar">
            {departments.map((dept) => (
              <div
                key={dept.name}
                className="w-[500px] shrink-0 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] flex flex-col h-full max-h-full"
              >
                {/* Column Header */}
                <div className="p-3.5 border-b border-[#E7E0D2] dark:border-white/[0.08] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {getDeptIcon(dept.name)}
                      <h2 className="text-sm font-black text-[#0A0E1A] dark:text-white">
                        {dept.name}
                      </h2>
                    </div>
                    <span className="px-2 py-0.5 rounded-md border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F3] dark:bg-[#14171F] text-[11px] font-bold text-[#0A0E1A] dark:text-slate-200">
                      {dept.lotCount} Lots
                    </span>
                  </div>

                  {dept.name !== "Production" && (
                    <>
                      <div className="grid grid-cols-4 gap-2 text-center text-[11px]">
                        <div>
                          <div className="text-slate-600 dark:text-slate-400 font-bold">Issue</div>
                          <div className="font-black text-[#0A0E1A] dark:text-white">
                            {dept.summary.issued}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-600 dark:text-slate-400 font-bold">In-Process</div>
                          <div className="font-black text-[#0A0E1A] dark:text-white">
                            {dept.summary.inProcess}
                          </div>
                        </div>
                        <div>
                          <div className="text-emerald-600 dark:text-emerald-500 font-bold">Completed</div>
                          <div className="font-black text-emerald-600 dark:text-emerald-500">
                            {dept.summary.completed}
                          </div>
                        </div>
                        <div>
                          <div className="text-rose-600 dark:text-rose-500 font-bold">Short</div>
                          <div className="font-black text-rose-600 dark:text-rose-500">
                            {dept.summary.short} ({dept.summary.shortPct}%)
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 rounded-full"
                            style={{ width: `${Math.min(100, dept.summary.completionPct)}%` }}
                          />
                        </div>
                        <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                          {dept.summary.completionPct}%
                        </span>
                      </div>
                    </>
                  )}
                </div>

                {/* Cards List */}
                <div className="p-2.5 space-y-2.5 overflow-y-auto flex-1 custom-scrollbar">
                  {dept.items.length === 0 ? (
                    <div className="py-10 text-center text-xs text-slate-400">No lots in this stage</div>
                  ) : (
                    dept.items.map((item) => (
                      <BoardLotCard key={`${dept.name}-${item.lotNo}`} deptName={dept.name} item={item} />
                    ))
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : viewMode === "table" ? (
          /* ================= VIEW 2: TABLE / LIST VIEW ================= */
          <div className="flex-1 min-h-0 overflow-y-auto space-y-4 pr-1 pb-12 custom-scrollbar">
            {departments.map((dept) => (
              <div
                key={dept.name}
                className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] overflow-hidden"
              >
                <div className="px-4 py-3 border-b border-[#E7E0D2] dark:border-white/[0.08] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    {getDeptIcon(dept.name)}
                    <h2 className="text-sm font-black text-[#0A0E1A] dark:text-white">
                      {dept.name}
                    </h2>
                    <span className="px-2 py-0.5 rounded-md border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F3] dark:bg-[#14171F] text-[11px] font-bold text-[#0A0E1A] dark:text-slate-200">
                      {dept.lotCount} Lots
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => exportDepartmentCsv(dept)}
                    className="h-8 px-3 rounded-lg border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F3] dark:bg-[#14171F] text-xs font-bold text-[#0A0E1A] dark:text-white hover:bg-slate-100 dark:hover:bg-white/10 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </button>
                </div>

                <div className="overflow-auto max-h-[360px] custom-scrollbar">
                  {dept.name === "Production" ? (
                    <ProductionTable items={dept.items} />
                  ) : dept.name === "Cutting" ? (
                    <CuttingTable items={dept.items} />
                  ) : (
                    <StageTable deptName={dept.name} items={dept.items} />
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          /* ================= VIEW 3: PIPELINE / MATRIX VIEW ================= */
          <div className="flex-1 min-h-0 flex flex-col rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] overflow-hidden">
            <div className="shrink-0 px-4 py-2.5 border-b border-[#E7E0D2] dark:border-white/[0.08] flex flex-wrap items-center gap-4 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              <span className="font-bold text-slate-400">Legend:</span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-sky-500" />
                Ready to send
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-teal-400" />
                Sent to next
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-rose-500" />
                Short / damaged
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-amber-400" />
                In process
              </span>
            </div>

            <div className="flex-1 min-h-0 overflow-auto custom-scrollbar">
              <table className="w-full text-left border-collapse text-xs min-w-[1150px]">
                <thead className="sticky top-0 z-10 bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-[#6A4D1D] dark:text-[#E8C16D] font-bold">
                  <tr>
                    <th className="py-2.5 px-3 w-[230px] border-r border-[#E7E0D2] dark:border-white/[0.06]">
                      Production detail
                    </th>
                    {pipelineStages.map((st) => (
                      <th
                        key={st}
                        className="py-2.5 px-3 border-r border-[#E7E0D2] dark:border-white/[0.06] last:border-r-0"
                      >
                        {st}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06]">
                  {pipelineLots.map((lot) => (
                    <tr key={lot.lotNo} className="align-top">
                      <td className="p-3 border-r border-[#E7E0D2] dark:border-white/[0.06] space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <LotThumb src={lot.imageUrl} alt={lot.productSku} />
                            <div className="min-w-0">
                              <div className="font-black text-[#0A0E1A] dark:text-white">
                                {lot.lotNo}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {lot.productSku}
                              </div>
                            </div>
                          </div>
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/10 text-[10px] font-bold text-slate-600 dark:text-slate-300 shrink-0">
                            {lot.worksiteType}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-1.5 text-center">
                          <div className="rounded-lg bg-[#FAF8F3] dark:bg-[#14171F] border border-[#E7E0D2]/70 dark:border-white/[0.06] py-1 px-1.5">
                            <div className="font-black text-[#0A0E1A] dark:text-white">{lot.targetQty}</div>
                            <div className="text-[10px] text-slate-400">Target qty</div>
                          </div>
                          <div className="rounded-lg bg-[#FAF8F3] dark:bg-[#14171F] border border-[#E7E0D2]/70 dark:border-white/[0.06] py-1 px-1.5">
                            <div className="font-black text-[#0A0E1A] dark:text-white">{lot.orderQty}</div>
                            <div className="text-[10px] text-slate-400">Order qty</div>
                          </div>
                          <div className="rounded-lg bg-[#FAF8F3] dark:bg-[#14171F] border border-[#E7E0D2]/70 dark:border-white/[0.06] py-1 px-1.5">
                            <div className="font-black text-teal-500">{lot.stockInQty}</div>
                            <div className="text-[10px] text-slate-400">Stock in</div>
                          </div>
                          <div className="rounded-lg bg-[#FAF8F3] dark:bg-[#14171F] border border-[#E7E0D2]/70 dark:border-white/[0.06] py-1 px-1.5">
                            <div className="font-black text-rose-500">{lot.pendingStockInQty}</div>
                            <div className="text-[10px] text-slate-400">Pend. stock in</div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-[10px] text-slate-400">
                          <span>Date: <strong className="text-[#0A0E1A] dark:text-white">{lot.date}</strong></span>
                          <span>Exp: <strong className="text-[#0A0E1A] dark:text-white">{lot.expDate}</strong></span>
                        </div>
                      </td>

                      {pipelineStages.map((st) => {
                        const s: DeptStageMetrics | undefined = lot.stages?.[st];
                        const active = s && s.active;
                        const total = Math.max(1, s?.issued || 0);
                        const sentPct = active ? Math.min(100, (s.completed / total) * 100) : 0;
                        const procPct = active ? Math.min(100 - sentPct, (s.inProcess / total) * 100) : 0;
                        const shortPct = active ? Math.min(100 - sentPct - procPct, (s.short / total) * 100) : 0;
                        return (
                          <td
                            key={st}
                            className="p-3 border-r border-[#E7E0D2] dark:border-white/[0.06] last:border-r-0"
                          >
                            {active ? (
                              <div className="space-y-2.5">
                                <div className="flex items-center justify-between text-[10px] text-slate-400">
                                  <span>In. <strong className="text-[#0A0E1A] dark:text-white">{s.issueDate}</strong></span>
                                  <span>Out. <strong className="text-[#0A0E1A] dark:text-white">{s.lastReturnDate}</strong></span>
                                </div>

                                <div className="flex items-center justify-between">
                                  <div>
                                    <div className="text-[10px] text-slate-400 uppercase font-bold">Issued</div>
                                    <div className="text-sm font-black text-[#0A0E1A] dark:text-white">{s.issued}</div>
                                  </div>
                                  <span className="text-slate-400">→</span>
                                  <div className="text-right">
                                    <div className="text-[10px] text-slate-400 uppercase font-bold">Completed</div>
                                    <div className="text-sm font-black text-[#0A0E1A] dark:text-white">{s.completed}</div>
                                  </div>
                                </div>

                                <div className="h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden flex">
                                  <div className="h-full bg-teal-400" style={{ width: `${sentPct}%` }} />
                                  <div className="h-full bg-amber-400" style={{ width: `${procPct}%` }} />
                                  <div className="h-full bg-rose-500" style={{ width: `${shortPct}%` }} />
                                </div>

                                <div className="space-y-1 text-[11px]">
                                  <div className="flex items-center justify-between">
                                    <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                                      <span className="w-2 h-2 rounded-xs bg-amber-400" /> In process
                                    </span>
                                    <strong className="text-[#0A0E1A] dark:text-white">{s.inProcess}</strong>
                                  </div>
                                  <div className="flex items-center justify-between">
                                    <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                                      <span className="w-2 h-2 rounded-xs bg-sky-500" /> Ready for {getNextDeptName(st)}
                                    </span>
                                    <strong className="text-[#0A0E1A] dark:text-white">{s.readyForNext}</strong>
                                  </div>
                                  <div className="flex items-center justify-between">
                                    <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                                      <span className="w-2 h-2 rounded-xs bg-rose-500" /> Short
                                    </span>
                                    <strong className="text-[#0A0E1A] dark:text-white">{s.short}</strong>
                                  </div>
                                </div>
                              </div>
                            ) : (
                              <div className="h-24" />
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Bottom-right Floating 3-Mode View Switcher */}
        <div className="fixed bottom-5 right-6 z-40 inline-flex items-center gap-1 p-1 rounded-xl border border-[#E7E0D2] dark:border-white/[0.14] bg-white/95 dark:bg-[#14171F]/95 shadow-xl backdrop-blur-sm">
          <button
            type="button"
            onClick={() => setViewMode("board")}
            title="Board View"
            className={`p-2 rounded-lg cursor-pointer transition-colors ${
              viewMode === "board"
                ? "bg-[#E8C16D] text-[#0A0E1A]"
                : "text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
            }`}
          >
            <LayoutGrid className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode("table")}
            title="Table View"
            className={`p-2 rounded-lg cursor-pointer transition-colors ${
              viewMode === "table"
                ? "bg-[#E8C16D] text-[#0A0E1A]"
                : "text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
            }`}
          >
            <List className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode("pipeline")}
            title="Pipeline View"
            className={`p-2 rounded-lg cursor-pointer transition-colors ${
              viewMode === "pipeline"
                ? "bg-[#E8C16D] text-[#0A0E1A]"
                : "text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
            }`}
          >
            <Columns3 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </DashboardLayout>
  );
}

function BoardLotCard({ deptName, item }: { deptName: string; item: DepartmentLotItem }) {
  const isProd = deptName === "Production";
  const badge = item.worksiteType?.toLowerCase().includes("out") ? "O" : "I";
  const shortPct = item.issued > 0 ? Math.round((item.short / item.issued) * 100) : 0;

  return (
    <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3]/60 dark:bg-[#14171F] p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-black text-[#0A0E1A] dark:text-white">{item.lotNo}</span>
        <span className="text-xs font-bold text-[#0A0E1A] dark:text-white truncate">
          SKU. {item.productSku}
        </span>
      </div>

      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-col items-center gap-1">
          <LotThumb src={item.imageUrl} alt={item.productSku} />
          {!isProd && (
            <span className="w-5 h-5 rounded-full border border-[#E7E0D2] dark:border-white/20 bg-white dark:bg-[#080B11] text-[10px] font-black text-[#0A0E1A] dark:text-white flex items-center justify-center">
              {badge}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 flex-1 text-[11px]">
          <div>
            <div className="text-slate-600 dark:text-slate-400 font-semibold">
              {isProd ? "Date" : "Issue Date"}
            </div>
            <div className="font-extrabold text-[#0A0E1A] dark:text-white">{item.issueDate}</div>
          </div>
          <div>
            <div className="text-slate-600 dark:text-slate-400 font-semibold">
              {isProd ? "Exp. Date" : "Last Return"}
            </div>
            <div className="font-extrabold text-[#0A0E1A] dark:text-white">{item.lastReturnDate}</div>
          </div>
        </div>

        <ProgressRing pct={item.progressPct} />
      </div>

      {isProd ? (
        <div className="grid grid-cols-3 gap-1.5 text-center text-[11px]">
          <div className="rounded-lg bg-white dark:bg-[#1B202C] border border-[#E7E0D2]/70 dark:border-white/[0.06] py-1.5">
            <div className="text-slate-600 dark:text-slate-400 font-semibold">Total</div>
            <div className="font-black text-sky-600 dark:text-sky-500">{item.issued}</div>
          </div>
          <div className="rounded-lg bg-white dark:bg-[#1B202C] border border-[#E7E0D2]/70 dark:border-white/[0.06] py-1.5">
            <div className="text-slate-600 dark:text-slate-400 font-semibold">Production</div>
            <div className="font-black text-orange-600 dark:text-orange-500">{item.completed}</div>
          </div>
          <div className="rounded-lg bg-white dark:bg-[#1B202C] border border-[#E7E0D2]/70 dark:border-white/[0.06] py-1.5">
            <div className="text-slate-600 dark:text-slate-400 font-semibold">Pending</div>
            <div className="font-black text-rose-600 dark:text-rose-500">{item.inProcess}</div>
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-4 gap-1.5 text-center text-[11px]">
            <div className="rounded-lg bg-white dark:bg-[#1B202C] border border-[#E7E0D2]/70 dark:border-white/[0.06] py-1">
              <div className="text-slate-600 dark:text-slate-400 font-semibold">Issue</div>
              <div className="font-black text-sky-600 dark:text-sky-500">{item.issued}</div>
            </div>
            <div className="rounded-lg bg-white dark:bg-[#1B202C] border border-[#E7E0D2]/70 dark:border-white/[0.06] py-1">
              <div className="text-slate-600 dark:text-slate-400 font-semibold">In-Process</div>
              <div className="font-black text-orange-600 dark:text-orange-500">{item.inProcess}</div>
            </div>
            <div className="rounded-lg bg-white dark:bg-[#1B202C] border border-[#E7E0D2]/70 dark:border-white/[0.06] py-1">
              <div className="text-slate-600 dark:text-slate-400 font-semibold">Completed</div>
              <div className="font-black text-emerald-600 dark:text-emerald-500">{item.completed}</div>
            </div>
            <div className="rounded-lg bg-white dark:bg-[#1B202C] border border-[#E7E0D2]/70 dark:border-white/[0.06] py-1">
              <div className="text-slate-600 dark:text-slate-400 font-semibold">Short</div>
              <div className="font-black text-rose-600 dark:text-rose-500">
                {item.short} ({shortPct}%)
              </div>
            </div>
          </div>

          <div className={`grid ${deptName === "Cutting" ? "grid-cols-3" : "grid-cols-2"} gap-1.5 text-center text-[10px]`}>
            <div className="rounded-lg bg-white dark:bg-[#1B202C] border border-[#E7E0D2]/70 dark:border-white/[0.06] py-1 px-1">
              <div className="text-slate-600 dark:text-slate-400 font-semibold">Ready for issue</div>
              <div className="font-black text-[#0A0E1A] dark:text-white">{item.readyForNext}</div>
            </div>
            <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/20 py-1 px-1">
              <div className="text-emerald-600 dark:text-emerald-400">Issued in next</div>
              <div className="font-black text-emerald-600 dark:text-emerald-400">{item.issuedInNext}</div>
            </div>
            {deptName === "Cutting" && (
              <div className="rounded-lg bg-amber-500/10 border border-amber-500/20 py-1 px-1">
                <div className="text-amber-600 dark:text-amber-400">In job work</div>
                <div className="font-black text-amber-600 dark:text-amber-400">{item.inJobWork}</div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function ProductionTable({ items }: { items: DepartmentLotItem[] }) {
  const sum = (k: keyof DepartmentLotItem) => items.reduce((s, r) => s + Number(r[k] || 0), 0);
  return (
    <table className="w-full text-left border-collapse text-xs min-w-[1050px]">
      <thead className="sticky top-0 z-10 bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-[#6A4D1D] dark:text-[#E8C16D] font-bold">
        <tr>
          <th className="py-2.5 px-3">No.</th>
          <th className="py-2.5 px-2"></th>
          <th className="py-2.5 px-3">Product SKU</th>
          <th className="py-2.5 px-3">Lot No.</th>
          <th className="py-2.5 px-3">Date.</th>
          <th className="py-2.5 px-3">Exp. Date.</th>
          <th className="py-2.5 px-3">Status.</th>
          <th className="py-2.5 px-3 text-right">Target Qty.</th>
          <th className="py-2.5 px-3 text-right">Order Qty.</th>
          <th className="py-2.5 px-3 text-right">Cut Qty.</th>
          <th className="py-2.5 px-3 text-right">Ord. Pending Qty.</th>
          <th className="py-2.5 px-3 text-right">Short Qty.</th>
          <th className="py-2.5 px-3 text-right">Stock In Qty.</th>
          <th className="py-2.5 px-3 text-right">Pending Stock In.</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-[#E7E0D2]/60 dark:divide-white/[0.05]">
        {items.map((it, idx) => (
          <tr key={it.lotNo} className="hover:bg-[#FAF8F3]/60 dark:hover:bg-white/[0.02]">
            <td className="py-2 px-3 text-slate-400 font-semibold">{idx + 1}</td>
            <td className="py-2 px-2"><LotThumb src={it.imageUrl} alt={it.productSku} /></td>
            <td className="py-2 px-3 font-bold text-[#0A0E1A] dark:text-white">{it.productSku}</td>
            <td className="py-2 px-3 font-bold text-[#0A0E1A] dark:text-white">{it.lotNo}</td>
            <td className="py-2 px-3 text-slate-600 dark:text-slate-300">{it.date}</td>
            <td className="py-2 px-3 text-slate-600 dark:text-slate-300">{it.expDate}</td>
            <td className="py-2 px-3 font-bold text-amber-500">{it.worksiteType}</td>
            <td className="py-2 px-3 text-right font-bold">{it.targetQty}</td>
            <td className="py-2 px-3 text-right font-bold">{it.orderQty}</td>
            <td className="py-2 px-3 text-right font-bold">{it.cutQty}</td>
            <td className="py-2 px-3 text-right font-bold text-amber-500">{it.orderPendingQty}</td>
            <td className="py-2 px-3 text-right font-bold text-rose-500">{it.shortQty}</td>
            <td className="py-2 px-3 text-right font-bold text-emerald-500">{it.stockInQty}</td>
            <td className="py-2 px-3 text-right font-bold">{it.pendingStockInQty}</td>
          </tr>
        ))}
      </tbody>
      <tfoot className="sticky bottom-0 z-10 bg-[#FAF8F3] dark:bg-[#14171F] border-t border-[#E7E0D2] dark:border-white/[0.08] font-black text-[#0A0E1A] dark:text-white">
        <tr>
          <td colSpan={7} className="py-2.5 px-3">Total. {items.length}</td>
          <td className="py-2.5 px-3 text-right">{sum("targetQty")}</td>
          <td className="py-2.5 px-3 text-right">{sum("orderQty")}</td>
          <td className="py-2.5 px-3 text-right">{sum("cutQty")}</td>
          <td className="py-2.5 px-3 text-right text-amber-500">{sum("orderPendingQty")}</td>
          <td className="py-2.5 px-3 text-right text-rose-500">{sum("shortQty")}</td>
          <td className="py-2.5 px-3 text-right text-emerald-500">{sum("stockInQty")}</td>
          <td className="py-2.5 px-3 text-right">{sum("pendingStockInQty")}</td>
        </tr>
      </tfoot>
    </table>
  );
}

function CuttingTable({ items }: { items: DepartmentLotItem[] }) {
  const sum = (k: keyof DepartmentLotItem) => items.reduce((s, r) => s + Number(r[k] || 0), 0);
  return (
    <table className="w-full text-left border-collapse text-xs min-w-[1050px]">
      <thead className="sticky top-0 z-10 bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-[#6A4D1D] dark:text-[#E8C16D] font-bold">
        <tr>
          <th className="py-2.5 px-3">No.</th>
          <th className="py-2.5 px-2"></th>
          <th className="py-2.5 px-3">Product SKU</th>
          <th className="py-2.5 px-3">Lot No.</th>
          <th className="py-2.5 px-3">Status</th>
          <th className="py-2.5 px-3">Issue Date.</th>
          <th className="py-2.5 px-3">Last Return Date.</th>
          <th className="py-2.5 px-3 text-right">Order Qty.</th>
          <th className="py-2.5 px-3 text-right">Cut Qty.</th>
          <th className="py-2.5 px-3 text-right">Return Qty.</th>
          <th className="py-2.5 px-3 text-right">Short Qty.</th>
          <th className="py-2.5 px-3 text-right">Pending Qty.</th>
          <th className="py-2.5 px-3 text-right">Ready for Stitching.</th>
          <th className="py-2.5 px-3 text-right">Issued In Stitching.</th>
          <th className="py-2.5 px-3 text-right">Issued In Job Work.</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-[#E7E0D2]/60 dark:divide-white/[0.05]">
        {items.map((it, idx) => (
          <tr key={it.lotNo} className="hover:bg-[#FAF8F3]/60 dark:hover:bg-white/[0.02]">
            <td className="py-2 px-3 text-slate-400 font-semibold">{idx + 1}</td>
            <td className="py-2 px-2"><LotThumb src={it.imageUrl} alt={it.productSku} /></td>
            <td className="py-2 px-3 font-bold text-[#0A0E1A] dark:text-white">{it.productSku}</td>
            <td className="py-2 px-3 font-bold text-[#0A0E1A] dark:text-white">{it.lotNo}</td>
            <td className="py-2 px-3">
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 text-[10px] font-bold">
                {it.status || "Open"}
              </span>
            </td>
            <td className="py-2 px-3 text-slate-600 dark:text-slate-300">{it.issueDate}</td>
            <td className="py-2 px-3 text-slate-600 dark:text-slate-300">{it.lastReturnDate}</td>
            <td className="py-2 px-3 text-right font-bold">{it.issued}</td>
            <td className="py-2 px-3 text-right font-bold">{it.cutQty}</td>
            <td className="py-2 px-3 text-right font-bold text-emerald-500">{it.completed}</td>
            <td className="py-2 px-3 text-right font-bold text-rose-500">{it.short}</td>
            <td className="py-2 px-3 text-right font-bold text-amber-500">{it.inProcess}</td>
            <td className="py-2 px-3 text-right font-bold text-sky-500">{it.readyForNext}</td>
            <td className="py-2 px-3 text-right font-bold">{it.issuedInNext}</td>
            <td className="py-2 px-3 text-right font-bold">{it.inJobWork}</td>
          </tr>
        ))}
      </tbody>
      <tfoot className="sticky bottom-0 z-10 bg-[#FAF8F3] dark:bg-[#14171F] border-t border-[#E7E0D2] dark:border-white/[0.08] font-black text-[#0A0E1A] dark:text-white">
        <tr>
          <td colSpan={7} className="py-2.5 px-3">Total. {items.length}</td>
          <td className="py-2.5 px-3 text-right">{sum("issued")}</td>
          <td className="py-2.5 px-3 text-right">{sum("cutQty")}</td>
          <td className="py-2.5 px-3 text-right text-emerald-500">{sum("completed")}</td>
          <td className="py-2.5 px-3 text-right text-rose-500">{sum("short")}</td>
          <td className="py-2.5 px-3 text-right text-amber-500">{sum("inProcess")}</td>
          <td className="py-2.5 px-3 text-right text-sky-500">{sum("readyForNext")}</td>
          <td className="py-2.5 px-3 text-right">{sum("issuedInNext")}</td>
          <td className="py-2.5 px-3 text-right">{sum("inJobWork")}</td>
        </tr>
      </tfoot>
    </table>
  );
}

function StageTable({ deptName, items }: { deptName: string; items: DepartmentLotItem[] }) {
  const sum = (k: keyof DepartmentLotItem) => items.reduce((s, r) => s + Number(r[k] || 0), 0);
  const nextDept = getNextDeptName(deptName);
  return (
    <table className="w-full text-left border-collapse text-xs min-w-[950px]">
      <thead className="sticky top-0 z-10 bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-[#6A4D1D] dark:text-[#E8C16D] font-bold">
        <tr>
          <th className="py-2.5 px-3">No.</th>
          <th className="py-2.5 px-2"></th>
          <th className="py-2.5 px-3">Product SKU</th>
          <th className="py-2.5 px-3">Lot No.</th>
          <th className="py-2.5 px-3">Issue Date.</th>
          <th className="py-2.5 px-3">Last Return Date.</th>
          <th className="py-2.5 px-3 text-right">Issue Qty.</th>
          <th className="py-2.5 px-3 text-right">Completed Qty.</th>
          <th className="py-2.5 px-3 text-right">Short Qty.</th>
          <th className="py-2.5 px-3 text-right">Pending Qty.</th>
          <th className="py-2.5 px-3 text-right">Ready for {nextDept}.</th>
          <th className="py-2.5 px-3 text-right">Issued In {nextDept}.</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-[#E7E0D2]/60 dark:divide-white/[0.05]">
        {items.map((it, idx) => (
          <tr key={it.lotNo} className="hover:bg-[#FAF8F3]/60 dark:hover:bg-white/[0.02]">
            <td className="py-2 px-3 text-slate-400 font-semibold">{idx + 1}</td>
            <td className="py-2 px-2"><LotThumb src={it.imageUrl} alt={it.productSku} /></td>
            <td className="py-2 px-3 font-bold text-[#0A0E1A] dark:text-white">{it.productSku}</td>
            <td className="py-2 px-3 font-bold text-[#0A0E1A] dark:text-white">{it.lotNo}</td>
            <td className="py-2 px-3 text-slate-600 dark:text-slate-300">{it.issueDate}</td>
            <td className="py-2 px-3 text-slate-600 dark:text-slate-300">{it.lastReturnDate}</td>
            <td className="py-2 px-3 text-right font-bold">{it.issued}</td>
            <td className="py-2 px-3 text-right font-bold text-emerald-500">{it.completed}</td>
            <td className="py-2 px-3 text-right font-bold text-rose-500">{it.short}</td>
            <td className="py-2 px-3 text-right font-bold text-amber-500">{it.inProcess}</td>
            <td className="py-2 px-3 text-right font-bold text-sky-500">{it.readyForNext}</td>
            <td className="py-2 px-3 text-right font-bold">{it.issuedInNext}</td>
          </tr>
        ))}
      </tbody>
      <tfoot className="sticky bottom-0 z-10 bg-[#FAF8F3] dark:bg-[#14171F] border-t border-[#E7E0D2] dark:border-white/[0.08] font-black text-[#0A0E1A] dark:text-white">
        <tr>
          <td colSpan={6} className="py-2.5 px-3">Total. {items.length}</td>
          <td className="py-2.5 px-3 text-right">{sum("issued")}</td>
          <td className="py-2.5 px-3 text-right text-emerald-500">{sum("completed")}</td>
          <td className="py-2.5 px-3 text-right text-rose-500">{sum("short")}</td>
          <td className="py-2.5 px-3 text-right text-amber-500">{sum("inProcess")}</td>
          <td className="py-2.5 px-3 text-right text-sky-500">{sum("readyForNext")}</td>
          <td className="py-2.5 px-3 text-right">{sum("issuedInNext")}</td>
        </tr>
      </tfoot>
    </table>
  );
}
