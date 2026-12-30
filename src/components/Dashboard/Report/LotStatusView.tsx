"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Clock,
  FileText,
  Layers,
  Loader2,
  RotateCcw,
  Settings,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import {
  LotListOption,
  ProductionLotStatusDetail,
  productionLotStatusService,
} from "./services/productionLotStatus.service";

function fmtDate(val?: string | null): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val).slice(0, 10);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${dd}-${mm}-${d.getFullYear()}`;
}

function daysBetween(startIso?: string, endIso?: string): number {
  if (!startIso || !endIso) return 1;
  const s = new Date(startIso).getTime();
  const e = new Date(endIso).getTime();
  if (Number.isNaN(s) || Number.isNaN(e)) return 1;
  return Math.max(1, Math.round((e - s) / 86400000));
}

function ArcGauge({
  completed,
  issued,
  accentColor = "#2dd4bf",
}: {
  completed: number;
  issued: number;
  accentColor?: string;
}) {
  const pct = issued > 0 ? Math.min(1, Math.max(0, completed / issued)) : 0;
  const radius = 56;
  const circumference = Math.PI * radius;
  const dashOffset = circumference * (1 - pct);

  return (
    <div className="relative flex flex-col items-center justify-center pt-2 pb-1">
      <style>{`
        @keyframes arcFill {
          from { stroke-dashoffset: var(--arc-from); }
          to { stroke-dashoffset: var(--arc-to); }
        }
      `}</style>
      <svg
        key={`arc-${completed}-${issued}`}
        viewBox="0 0 140 82"
        className="w-48 h-28 overflow-visible"
      >
        <path
          d="M 14 70 A 56 56 0 0 1 126 70"
          fill="none"
          stroke="currentColor"
          className="text-slate-200 dark:text-white/10"
          strokeWidth="10"
          strokeLinecap="round"
        />
        {pct > 0 && (
          <path
            d="M 14 70 A 56 56 0 0 1 126 70"
            fill="none"
            stroke={accentColor}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={
              {
                "--arc-from": `${circumference}`,
                "--arc-to": `${dashOffset}`,
                animation: "arcFill 850ms cubic-bezier(0.22, 1, 0.36, 1) both",
              } as React.CSSProperties
            }
          />
        )}
      </svg>
      <div className="absolute bottom-2.5 text-center">
        <div className="text-3xl font-black text-[#0A0E1A] dark:text-white leading-none tabular-nums">
          {completed}
          <span className="text-sm font-semibold text-slate-400 ml-1">pcs</span>
        </div>
        <div className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
          {issued} Issued
        </div>
      </div>
    </div>
  );
}

export default function LotStatusView() {
  const [lots, setLots] = useState<LotListOption[]>([]);
  const [selectedLot, setSelectedLot] = useState("");
  const [detail, setDetail] = useState<ProductionLotStatusDetail | null>(null);
  const [loadingLots, setLoadingLots] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [activeTab, setActiveTab] = useState<"overview" | "metrics" | "comparison">(
    "overview"
  );

  const loadLots = useCallback(async () => {
    try {
      setLoadingLots(true);
      const data = await productionLotStatusService.getLots();
      setLots(Array.isArray(data.lots) ? data.lots : []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load lots");
    } finally {
      setLoadingLots(false);
    }
  }, []);

  const loadDetail = useCallback(async (lotNo: string) => {
    if (!lotNo) {
      setDetail(null);
      return;
    }
    try {
      setLoadingDetail(true);
      const res = await productionLotStatusService.getLotDetail(lotNo);
      setDetail(res);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load lot status");
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  useEffect(() => {
    void loadLots();
  }, [loadLots]);

  const handleSelectLot = (lotNo: string) => {
    setSelectedLot(lotNo);
    void loadDetail(lotNo);
  };

  const lotOptions = useMemo(
    () => [
      { value: "", label: loadingLots ? "Loading lots..." : "Select Lot No..." },
      ...lots.map((l) => ({ value: l.lotNo, label: l.lotNo })),
    ],
    [lots, loadingLots]
  );

  const overdueDays = useMemo(() => {
    if (!detail?.expCompletionDate) return 0;
    const exp = new Date(detail.expCompletionDate).getTime();
    if (Number.isNaN(exp)) return 0;
    const diff = Math.floor((Date.now() - exp) / 86400000);
    return diff > 0 ? diff : 0;
  }, [detail]);

  const progressPct = useMemo(() => {
    if (!detail || detail.targetQty <= 0) return 0;
    return Math.min(100, Math.round((detail.completedQty / detail.targetQty) * 100));
  }, [detail]);

  const dailyAvg = useMemo(() => {
    if (!detail) return 0;
    const days = daysBetween(detail.startDate, new Date().toISOString().slice(0, 10));
    return Math.round(detail.completedQty / Math.max(1, days));
  }, [detail]);

  const shortPct = useMemo(() => {
    if (!detail || detail.targetQty <= 0) return 0;
    return Math.round((detail.shortQty / detail.targetQty) * 100);
  }, [detail]);

  const flatMetrics = useMemo(() => {
    if (!detail) return [];
    return detail.stages.flatMap((st) =>
      st.processes.map((p) => {
        const displayLabel =
          st.stageKey === "PRE_FINISHING" && p.name !== "Pre Finishing"
            ? `Pre Finishing - ${p.name}`
            : p.name;
        const eff =
          p.issued > 0
            ? Number(((p.completed / p.issued) * 100).toFixed(1))
            : 0;
        const lossPct =
          p.issued > 0 ? Number(((p.short / p.issued) * 100).toFixed(1)) : 0;
        const pendingPct =
          p.issued > 0
            ? Number(((p.pending / p.issued) * 100).toFixed(1))
            : 0;
        return {
          stage: st.stageLabel,
          displayLabel,
          ...p,
          efficiency: eff,
          returnPct: eff,
          lossPct,
          pendingPct,
        };
      })
    );
  }, [detail]);

  return (
    <DashboardLayout title="Lot Status">
      <div className="space-y-4 font-sans min-w-0 w-full">
        {/* Top Lot Selector Bar */}
        <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 sm:p-4 shadow-sm">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="w-60 sm:w-64">
              <ThemeSelectDropdown
                value={selectedLot}
                onChange={handleSelectLot}
                options={lotOptions}
                searchable
                searchPlaceholder="Search lot No..."
                usePortal
                className="w-full"
                buttonClassName="h-10 w-full justify-between rounded-xl border-[#E7E0D2] bg-[#FAF8F3] px-3.5 text-xs font-bold text-[#0A0E1A] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                void loadLots();
                if (selectedLot) void loadDetail(selectedLot);
              }}
              title="Refresh"
              className="grid h-10 w-10 place-items-center rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] text-slate-600 dark:text-slate-300 hover:border-[#E8C16D] cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            {detail && (
              <div className="flex items-center gap-1 ml-auto bg-[#FAF8F3] dark:bg-[#080B11] p-1 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08]">
                {(
                  [
                    { id: "overview", label: "Process Overview" },
                    { id: "metrics", label: "Process Metrics" },
                    { id: "comparison", label: "Process Comparison" },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                      activeTab === t.id
                        ? "bg-[#E8C16D] text-[#0A0E1A]"
                        : "text-slate-500 dark:text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        {loadingDetail ? (
          <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-16 flex items-center justify-center gap-2 text-xs text-slate-400">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading lot status...</span>
          </div>
        ) : !detail ? (
          <div className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-20 flex flex-col items-center justify-center gap-3 text-center">
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/40">
              <Layers className="w-6 h-6" />
            </div>
            <p className="text-sm font-bold text-[#0A0E1A] dark:text-white">
              Select a Lot No to view Lot Status
            </p>
            <p className="text-xs text-slate-400">
              Choose any lot from the dropdown above to inspect its production pipeline &amp; metrics.
            </p>
          </div>
        ) : activeTab === "overview" ? (
          <>
            {/* Top 2 Summary Cards */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Left: Product & Target Card */}
              <section className="lg:col-span-7 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row items-center sm:items-stretch gap-5">
                <div className="w-40 h-44 sm:w-44 sm:h-44 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3] dark:bg-[#080B11] overflow-hidden shrink-0 flex items-center justify-center">
                  {detail.imageUrl ? (
                    <img
                      src={detail.imageUrl}
                      alt={detail.productSku}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <FileText className="w-10 h-10 text-slate-400" />
                  )}
                </div>

                <div className="flex-1 min-w-0 w-full flex flex-col justify-center gap-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h2 className="text-base sm:text-lg font-black text-[#0A0E1A] dark:text-white">
                        {detail.productSku || detail.lotNo}
                      </h2>
                      <div className="flex items-center gap-1.5 text-sm text-slate-600 dark:text-slate-300 mt-1">
                        <TrendingUp className="w-4 h-4 text-[#B88728] dark:text-[#E8C16D]" />
                        <span className="font-bold">Target:</span>
                        <span className="font-bold text-emerald-600 dark:text-emerald-400">
                          {detail.targetQty} units
                        </span>
                      </div>
                      <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-300 bg-[#FAF8F3] dark:bg-[#080B11] border border-[#E7E0D2] dark:border-white/[0.08] rounded-lg px-2.5 py-1 mt-2">
                        <Clock className="w-3 h-3" />
                        <span>Expected: {fmtDate(detail.expCompletionDate)}</span>
                      </div>
                    </div>

                    {overdueDays > 0 && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-500/10 text-rose-500 border border-rose-500/30">
                        <Clock className="w-3 h-3" />
                        {overdueDays} days overdue
                      </span>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center gap-3 text-xs">
                      <span className="font-bold text-slate-600 dark:text-slate-300 w-16">Progress</span>
                      <div className="flex-1 h-2.5 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#E8C16D] transition-all duration-500"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                      <span className="font-mono font-bold text-[#0A0E1A] dark:text-white whitespace-nowrap">
                        {detail.completedQty} / {detail.targetQty}{" "}
                        <span className="text-slate-400 font-normal">
                          (Daily AVG. {dailyAvg})
                        </span>
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-sm">
                      <span className="font-bold text-slate-600 dark:text-slate-300">Short:</span>
                      <span className="font-mono font-bold text-rose-500">
                        {detail.shortQty} units ({shortPct}%)
                      </span>
                      <span className="px-2 py-0.5 rounded-md text-xs font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                        {shortPct <= 5 ? "Low" : "High"}
                      </span>
                    </div>
                  </div>
                </div>
              </section>

              {/* Right: Repairing Process Card */}
              <section className="lg:col-span-5 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-5 shadow-sm flex flex-col gap-4">
                <div className="flex items-center gap-2 text-sm font-black text-[#0A0E1A] dark:text-white pb-3 border-b border-[#E7E0D2] dark:border-white/[0.08]">
                  <Settings className="w-4 h-4 text-[#B88728] dark:text-[#E8C16D]" />
                  <span>Repairing Process</span>
                </div>

                <div className="grid grid-cols-4 gap-2.5">
                  {[
                    { label: "ISSUE", val: detail.repairing.issue, color: "text-[#0A0E1A] dark:text-white" },
                    { label: "DONE", val: detail.repairing.done, color: "text-emerald-500" },
                    { label: "PENDING", val: detail.repairing.pending, color: "text-[#E8C16D]" },
                    { label: "SHORT", val: detail.repairing.short, color: "text-rose-500" },
                  ].map((b) => (
                    <div
                      key={b.label}
                      className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3] dark:bg-[#080B11] py-5 px-2 flex flex-col items-center justify-center text-center"
                    >
                      <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300 tracking-wider">
                        {b.label}
                      </div>
                      <div className={`text-lg font-black mt-1 tabular-nums ${b.color}`}>
                        {b.val}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>

            {/* Process Pipeline */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-black text-[#0A0E1A] dark:text-white">
                    Process Pipeline
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Returned · Short · Pending across each active stage
                  </p>
                </div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  {detail.stages.length} STAGES
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
                {detail.stages.map((st) => (
                  <div
                    key={st.stageKey}
                    className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3]/60 dark:bg-[#0B0F19] p-3.5 space-y-3"
                  >
                    <div className="flex items-center justify-between text-[11px] font-black tracking-wider text-[#B88728] dark:text-[#E8C16D]">
                      <span>{st.stageLabel}</span>
                      {st.processes.length > 1 && (
                        <span className="text-[10px] font-semibold text-slate-400">
                          {st.processes.length} processes
                        </span>
                      )}
                    </div>

                    <div className="space-y-3">
                      {st.processes.map((proc) => (
                        <div
                          key={proc.name}
                          className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-5 min-h-[255px] flex flex-col justify-between shadow-sm"
                        >
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <span className="text-sm font-bold text-[#0A0E1A] dark:text-white truncate">
                              {proc.name}
                            </span>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold whitespace-nowrap ${
                                proc.status.startsWith("Stock")
                                  ? "bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] border border-[#E8C16D]/50"
                                  : proc.status === "Fully Issued" || proc.status === "Completed"
                                  ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                  : "bg-slate-500/15 text-slate-500 dark:text-slate-300"
                              }`}
                            >
                              {proc.status}
                            </span>
                          </div>

                          <ArcGauge
                            completed={proc.completed}
                            issued={proc.issued}
                            accentColor={
                              st.stageKey === "FINISHING" ? "#a855f7" : "#2dd4bf"
                            }
                          />

                          <div
                            className={`grid ${
                              proc.stockQty !== undefined ? "grid-cols-4" : "grid-cols-3"
                            } gap-2 pt-3 border-t border-[#E7E0D2]/60 dark:border-white/[0.06] text-center`}
                          >
                            <div>
                              <div className="text-sm font-black text-cyan-500 tabular-nums">
                                {proc.completed}
                              </div>
                              <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Completed</div>
                            </div>
                            <div>
                              <div className="text-sm font-black text-rose-500 tabular-nums">
                                {proc.short}
                              </div>
                              <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Short</div>
                            </div>
                            <div>
                              <div className="text-sm font-black text-[#3B82F6] tabular-nums">
                                {proc.pending}
                              </div>
                              <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Pending</div>
                            </div>
                            {proc.stockQty !== undefined && (
                              <div>
                                <div className="text-sm font-black text-purple-400 tabular-nums">
                                  {proc.stockQty}
                                </div>
                                <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Stock Qty</div>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </>
        ) : activeTab === "metrics" ? (
          <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-6 space-y-6 shadow-sm">
            {/* Combo Bar + Efficiency Line Chart */}
            {(() => {
              const maxQty = Math.max(
                10,
                ...flatMetrics.flatMap((m) => [m.issued, m.completed, m.short, m.pending])
              );
              const niceMax = Math.ceil(maxQty / 20) * 20;
              const chartW = Math.max(1400, flatMetrics.length * 240);
              const chartH = 260;
              const padL = 52;
              const padR = 46;
              const padT = 18;
              const padB = 34;
              const plotW = chartW - padL - padR;
              const plotH = chartH - padT - padB;
              const groupW = plotW / Math.max(1, flatMetrics.length);
              const yTicks = [0, 0.25, 0.5, 0.75, 1];

              const effPoints = flatMetrics
                .map((m, i) => {
                  const cx = padL + groupW * i + groupW / 2;
                  const cy = padT + plotH * (1 - Math.min(100, m.efficiency) / 100);
                  return `${cx},${cy}`;
                })
                .join(" ");

              return (
                <div className="space-y-3">
                  <div className="w-full overflow-x-auto custom-scrollbar">
                    <style>{`
                      @keyframes lotBarGrow {
                        0% { transform: scaleY(0); }
                        100% { transform: scaleY(1); }
                      }
                    `}</style>
                    <svg
                      key={`metrics-${selectedLot}`}
                      viewBox={`0 0 ${chartW} ${chartH}`}
                      className="w-full min-w-[640px] h-auto overflow-visible"
                    >
                      {/* Horizontal Gridlines & Axes */}
                      {yTicks.map((t, idx) => {
                        const y = padT + plotH * (1 - t);
                        const qtyVal = Math.round(niceMax * t);
                        const pctVal = Math.round(100 * t);
                        return (
                          <g key={idx}>
                            <line
                              x1={padL}
                              y1={y}
                              x2={chartW - padR}
                              y2={y}
                              stroke="currentColor"
                              className="text-slate-200 dark:text-white/10"
                              strokeDasharray="3 3"
                            />
                            <text
                              x={padL - 8}
                              y={y + 4}
                              textAnchor="end"
                              className="fill-slate-600 dark:fill-slate-300 text-[11px] font-mono font-bold"
                            >
                              {qtyVal}
                            </text>
                            <text
                              x={chartW - padR + 8}
                              y={y + 4}
                              textAnchor="start"
                              className="fill-slate-600 dark:fill-slate-300 text-[11px] font-mono font-bold"
                            >
                              {pctVal}
                            </text>
                          </g>
                        );
                      })}

                      {/* Axis Titles */}
                      <text
                        x={14}
                        y={padT + plotH / 2}
                        transform={`rotate(-90 14 ${padT + plotH / 2})`}
                        textAnchor="middle"
                        className="fill-slate-600 dark:fill-slate-300 text-[11px] font-bold"
                      >
                        Quantity
                      </text>
                      <text
                        x={chartW - 10}
                        y={padT + plotH / 2}
                        transform={`rotate(90 ${chartW - 10} ${padT + plotH / 2})`}
                        textAnchor="middle"
                        className="fill-slate-600 dark:fill-slate-300 text-[11px] font-bold"
                      >
                        Efficiency (%)
                      </text>

                      {/* Grouped Bars */}
                      {flatMetrics.map((m, i) => {
                        const gx = padL + groupW * i + groupW * 0.16;
                        const innerW = groupW * 0.68;
                        const barW = Math.min(44, innerW / 4 - 4);
                        const gap = 4;
                        const totalBarsW = barW * 4 + gap * 3;
                        const startX = gx + (innerW - totalBarsW) / 2;

                        const bars = [
                          { val: m.issued, color: "#3b82f6" },
                          { val: m.completed, color: "#2dd4bf" },
                          { val: m.short, color: "#f43f5e" },
                          { val: m.pending, color: "#d97706" },
                        ];

                        return (
                          <g key={i}>
                            {bars.map((b, bi) => {
                              const bh = (b.val / niceMax) * plotH;
                              const bx = startX + bi * (barW + gap);
                              const by = padT + plotH - bh;
                              return (
                                <rect
                                  key={bi}
                                  x={bx}
                                  y={by}
                                  width={barW}
                                  height={Math.max(0, bh)}
                                  rx={4}
                                  fill={b.color}
                                  opacity={0.92}
                                  style={{
                                    transformBox: "fill-box",
                                    transformOrigin: "50% 100%",
                                    animation: `lotBarGrow 700ms cubic-bezier(0.22, 1, 0.36, 1) ${i * 90}ms both`,
                                  }}
                                >
                                  <title>{`${m.displayLabel}: ${b.val}`}</title>
                                </rect>
                              );
                            })}
                            <text
                              x={padL + groupW * i + groupW / 2}
                              y={chartH - 10}
                              textAnchor="middle"
                              className="fill-slate-500 dark:fill-slate-300 text-[11px] font-semibold"
                            >
                              {m.displayLabel}
                            </text>
                          </g>
                        );
                      })}

                      {/* Efficiency (%) Dashed Purple Line */}
                      {flatMetrics.length > 1 && (
                        <polyline
                          fill="none"
                          stroke="#a855f7"
                          strokeWidth="2.5"
                          strokeDasharray="5 4"
                          points={effPoints}
                        />
                      )}
                      {flatMetrics.map((m, i) => {
                        const cx = padL + groupW * i + groupW / 2;
                        const cy = padT + plotH * (1 - Math.min(100, m.efficiency) / 100);
                        return (
                          <circle
                            key={i}
                            cx={cx}
                            cy={cy}
                            r="4"
                            fill="#a855f7"
                            stroke="#0F1626"
                            strokeWidth="1.5"
                          >
                            <title>{`Efficiency: ${m.efficiency}%`}</title>
                          </circle>
                        );
                      })}
                    </svg>
                  </div>

                  {/* Legend */}
                  <div className="flex flex-wrap items-center justify-center gap-4 text-[11px] text-slate-500 dark:text-slate-300">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-[#3b82f6]" /> Issue Qty
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-[#2dd4bf]" /> Return Qty
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-[#f43f5e]" /> Short Qty
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-[#d97706]" /> Pending Qty
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#a855f7]" /> Efficiency (%)
                    </span>
                  </div>
                </div>
              );
            })()}

            {/* Bottom Process Metric Cards */}
            <div
              className={`grid grid-cols-1 sm:grid-cols-2 gap-3 ${
                flatMetrics.length <= 4 ? "lg:grid-cols-4" : "lg:grid-cols-3 xl:grid-cols-5"
              }`}
            >
              {flatMetrics.map((m, i) => (
                <div
                  key={i}
                  className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3] dark:bg-[#0B0F19] p-4 space-y-2.5"
                >
                  <div className="text-lg font-black text-[#0A0E1A] dark:text-white truncate">
                    {m.displayLabel}
                  </div>
                  <div className="space-y-1.5 text-[15px]">
                    <div className="flex justify-between">
                      <span className="font-bold text-slate-600 dark:text-slate-300">Issue:</span>
                      <span className="font-mono font-bold text-[#0A0E1A] dark:text-white">
                        {m.issued}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-bold text-slate-600 dark:text-slate-300">Return:</span>
                      <span className="font-mono font-bold text-emerald-500">
                        {m.completed}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-bold text-slate-600 dark:text-slate-300">Short:</span>
                      <span className="font-mono font-bold text-rose-500">{m.short}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-bold text-slate-600 dark:text-slate-300">Pending:</span>
                      <span className="font-mono font-bold text-amber-500">
                        {m.pending}
                      </span>
                    </div>
                    <div className="flex justify-between pt-1 border-t border-[#E7E0D2]/70 dark:border-white/[0.06]">
                      <span className="text-purple-400 font-semibold">Efficiency:</span>
                      <span className="font-mono font-bold text-purple-400">
                        {m.efficiency}%
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : (
          <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-6 space-y-6 shadow-sm">
            {/* 100% Stacked Comparison Bar Chart */}
            {(() => {
              const chartW = Math.max(1400, flatMetrics.length * 240);
              const chartH = 250;
              const padL = 44;
              const padR = 20;
              const padT = 16;
              const padB = 34;
              const plotW = chartW - padL - padR;
              const plotH = chartH - padT - padB;
              const groupW = plotW / Math.max(1, flatMetrics.length);
              const yTicks = [0, 20, 40, 60, 80, 100];

              return (
                <div className="space-y-3">
                  <div className="w-full overflow-x-auto custom-scrollbar">
                    <style>{`
                      @keyframes lotBarGrow {
                        0% { transform: scaleY(0); }
                        100% { transform: scaleY(1); }
                      }
                    `}</style>
                    <svg
                      key={`comparison-${selectedLot}`}
                      viewBox={`0 0 ${chartW} ${chartH}`}
                      className="w-full min-w-[640px] h-auto overflow-visible"
                    >
                      {yTicks.map((t) => {
                        const y = padT + plotH * (1 - t / 100);
                        return (
                          <g key={t}>
                            <line
                              x1={padL}
                              y1={y}
                              x2={chartW - padR}
                              y2={y}
                              stroke="currentColor"
                              className="text-slate-200 dark:text-white/10"
                              strokeDasharray="3 3"
                            />
                            <text
                              x={padL - 8}
                              y={y + 4}
                              textAnchor="end"
                              className="fill-slate-400 text-[10px] font-mono"
                            >
                              {t}
                            </text>
                          </g>
                        );
                      })}

                      {flatMetrics.map((m, i) => {
                        const barW = Math.min(180, groupW * 0.72);
                        const bx = padL + groupW * i + (groupW - barW) / 2;
                        const retH = (Math.min(100, m.returnPct) / 100) * plotH;
                        const lossH = (Math.min(100, m.lossPct) / 100) * plotH;
                        const pendH = (Math.min(100, m.pendingPct) / 100) * plotH;

                        const retY = padT + plotH - retH;
                        const lossY = retY - lossH;
                        const pendY = lossY - pendH;
                        const totalH = retH + lossH + pendH;
                        const clipId = `cmp-clip-${i}`;

                        return (
                          <g key={i}>
                            <g
                              style={{
                                transformBox: "fill-box",
                                transformOrigin: "50% 100%",
                                animation: `lotBarGrow 700ms cubic-bezier(0.22, 1, 0.36, 1) ${i * 90}ms both`,
                              }}
                            >
                              <defs>
                                <clipPath id={clipId}>
                                  <rect
                                    x={bx}
                                    y={pendY}
                                    width={barW}
                                    height={Math.max(0, totalH + 6)}
                                    rx={6}
                                  />
                                </clipPath>
                              </defs>
                              <g clipPath={`url(#${clipId})`}>
                                {retH > 0 && (
                                  <rect
                                    x={bx}
                                    y={retY}
                                    width={barW}
                                    height={retH}
                                    fill="#2dd4bf"
                                  >
                                    <title>{`${m.displayLabel} Return: ${m.returnPct}%`}</title>
                                  </rect>
                                )}
                                {lossH > 0 && (
                                  <rect
                                    x={bx}
                                    y={lossY}
                                    width={barW}
                                    height={lossH}
                                    fill="#f43f5e"
                                  >
                                    <title>{`${m.displayLabel} Loss: ${m.lossPct}%`}</title>
                                  </rect>
                                )}
                                {pendH > 0 && (
                                  <rect
                                    x={bx}
                                    y={pendY}
                                    width={barW}
                                    height={pendH}
                                    fill="#fb923c"
                                  >
                                    <title>{`${m.displayLabel} Pending: ${m.pendingPct}%`}</title>
                                  </rect>
                                )}
                              </g>
                            </g>
                            <text
                              x={padL + groupW * i + groupW / 2}
                              y={chartH - 10}
                              textAnchor="middle"
                              className="fill-slate-500 dark:fill-slate-300 text-[11px] font-semibold"
                            >
                              {m.displayLabel}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  </div>

                  {/* Legend */}
                  <div className="flex flex-wrap items-center justify-center gap-4 text-[11px] text-slate-500 dark:text-slate-300">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-[#2dd4bf]" /> Return (%)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-[#f43f5e]" /> Loss (%)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-[#fb923c]" /> Pending (%)
                    </span>
                  </div>
                </div>
              );
            })()}

            {/* Comparison Summary Table */}
            <div className="overflow-x-auto border-t border-[#E7E0D2] dark:border-white/[0.08] pt-4">
              <table className="w-full text-left border-collapse min-w-[760px] text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-[#E7E0D2] dark:border-white/[0.08] text-xs font-extrabold text-slate-700 dark:text-slate-200">
                    <th className="py-2.5 px-3">Process</th>
                    <th className="py-2.5 px-3 text-right">Issue Qty</th>
                    <th className="py-2.5 px-3 text-right">Return Qty</th>
                    <th className="py-2.5 px-3 text-right">Short Qty</th>
                    <th className="py-2.5 px-3 text-right">Pending Qty</th>
                    <th className="py-2.5 px-3 text-right">Return (%)</th>
                    <th className="py-2.5 px-3 text-right">Loss (%)</th>
                    <th className="py-2.5 px-3 text-right">Pending (%)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                  {flatMetrics.map((m, i) => (
                    <tr key={i} className="hover:bg-[#FFF9EC]/40 dark:hover:bg-white/[0.02]">
                      <td className="py-2.5 px-3 font-bold text-[#0A0E1A] dark:text-white">
                        {m.displayLabel}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">{m.issued}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-emerald-500 font-bold">
                        {m.completed}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-rose-500 font-bold">
                        {m.short}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-amber-500 font-bold">
                        {m.pending}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">{m.returnPct}%</td>
                      <td className="py-2.5 px-3 text-right font-mono">{m.lossPct}%</td>
                      <td className="py-2.5 px-3 text-right font-mono">{m.pendingPct}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
    </DashboardLayout>
  );
}
