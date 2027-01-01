"use client";

import React, { useState, useRef } from "react";
import {
  ScanBarcode,
  Search,
  Tag,
  Scissors,
  Layers,
  Sparkles,
  Wrench,
  CheckCircle2,
  Calendar,
  User,
  Loader2,
  Package,
  History,
} from "lucide-react";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import { API_BASE_URL } from "@/lib/config";
import {
  getProductionHistory,
  type ProductionHistoryResponse,
  type ProductionHistoryStage,
} from "./services/productionHistory.service";
import ProductionHistoryCanvas, {
  ProductImageModal,
} from "./components/productionHistory/ProductionHistoryCanvas";

const MEDIA_BASE_URL = API_BASE_URL.replace(/\/api\/v1\/?$/, "");

function resolveImageUrl(url?: string | null) {
  const clean = String(url || "").trim();
  if (!clean) return "";
  if (clean.startsWith("http://") || clean.startsWith("https://") || clean.startsWith("data:")) {
    return clean;
  }
  return `${MEDIA_BASE_URL}${clean.startsWith("/") ? "" : "/"}${clean}`;
}

function AvatarBadge({
  src,
  alt,
  size = "md",
}: {
  src?: string;
  alt: string;
  size?: "sm" | "md";
}) {
  const [failed, setFailed] = useState(false);
  const resolved = resolveImageUrl(src);
  const dimClass = size === "sm" ? "w-7 h-7" : "w-9 h-9";
  const iconClass = size === "sm" ? "w-3.5 h-3.5" : "w-4 h-4";

  if (!resolved || failed) {
    return (
      <div
        className={`${dimClass} rounded-full border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#0F1626] flex items-center justify-center text-slate-500 shrink-0`}
      >
        <User className={iconClass} />
      </div>
    );
  }

  return (
    <img
      src={resolved}
      alt={alt}
      onError={() => setFailed(true)}
      className={`${dimClass} rounded-full object-cover border border-[#E7E0D2] dark:border-white/[0.12] shrink-0`}
    />
  );
}

function StageIcon({ stageKey }: { stageKey: string }) {
  switch (stageKey) {
    case "cutting":
      return <Scissors className="w-4 h-4 text-sky-600 dark:text-sky-400" />;
    case "pre_stitching":
      return <Layers className="w-4 h-4 text-teal-600 dark:text-teal-400" />;
    case "stitching":
      return <Layers className="w-4 h-4 text-amber-600 dark:text-amber-400" />;
    case "pre_finishing":
      return <Sparkles className="w-4 h-4 text-violet-600 dark:text-violet-400" />;
    case "finishing":
      return <Sparkles className="w-4 h-4 text-orange-600 dark:text-orange-400" />;
    case "repairing":
      return <Wrench className="w-4 h-4 text-rose-600 dark:text-rose-400" />;
    default:
      return <History className="w-4 h-4 text-[#B88728] dark:text-[#E8C16D]" />;
  }
}

function StageTitleColor(stageKey: string) {
  switch (stageKey) {
    case "cutting":
      return "text-sky-700 dark:text-sky-400";
    case "pre_stitching":
      return "text-teal-700 dark:text-teal-400";
    case "stitching":
      return "text-amber-700 dark:text-amber-400";
    case "pre_finishing":
      return "text-violet-700 dark:text-violet-400";
    case "finishing":
      return "text-orange-700 dark:text-orange-400";
    case "repairing":
      return "text-rose-700 dark:text-rose-400";
    default:
      return "text-[#0A0E1A] dark:text-white";
  }
}

export default function ProductionHistoryView() {
  const [barcodeInput, setBarcodeInput] = useState("");
  const [viewMode, setViewMode] = useState<"detailed" | "canvas">("detailed");
  const [data, setData] = useState<ProductionHistoryResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Play crisp scanner beep via Web Audio API (same as other scan modals)
  const playBeep = (success: boolean = true) => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      if (success) {
        osc.type = "sine";
        osc.frequency.setValueAtTime(950, ctx.currentTime);
        gain.gain.setValueAtTime(0.2, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.12);
        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + 0.12);
      } else {
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(400, ctx.currentTime);
        gain.gain.setValueAtTime(0.25, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.2);
        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + 0.2);
      }
    } catch {
      // Audio playback silently ignored if blocked
    }
  };

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const clean = barcodeInput.trim();
    if (!clean) {
      playBeep(false);
      setError("Please scan or enter a barcode.");
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const res = await getProductionHistory(clean);
      setData(res);
      playBeep(true);
    } catch (err) {
      setData(null);
      playBeep(false);
      setError(err instanceof Error ? err.message : "Failed to load production history");
    } finally {
      setIsLoading(false);
    }
  };

  const activeStages: ProductionHistoryStage[] =
    data?.stages.filter((s) => s.records.length > 0) || [];

  return (
    <DashboardLayout title="Production History">
      <div className="h-[calc(100vh-140px)] flex flex-col gap-3 overflow-hidden w-full">
        {/* Top Header + Barcode Search Card */}
        <section className="shrink-0 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] px-4 sm:px-5 py-3.5 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full border border-[#E8C16D]/40 bg-[#FEFAEE] dark:bg-[#E8C16D]/10 flex items-center justify-center text-[#6A4D1D] dark:text-[#E8C16D] shrink-0">
              <History className="w-4 h-4" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-black text-[#0A0E1A] dark:text-white tracking-tight leading-tight">
                Production History
              </h1>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                Scan bundle or product barcode to trace complete production timeline
              </p>
            </div>
          </div>

          <form onSubmit={handleSearch} className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <ScanBarcode className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={inputRef}
                type="text"
                autoFocus
                value={barcodeInput}
                onChange={(e) => setBarcodeInput(e.target.value)}
                placeholder="Scan barcode..."
                className="h-9 w-full rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] pl-9 pr-3 text-xs font-bold text-[#0A0E1A] dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 outline-none focus:border-[#E8C16D]"
              />
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="shrink-0 h-9 px-4 rounded-xl bg-[#E8C16D] text-[#0A0E1A] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:brightness-95 disabled:opacity-50 transition-all shadow-xs"
            >
              {isLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Search className="w-3.5 h-3.5" />
              )}
              <span>Search</span>
            </button>
          </form>
        </section>

        {/* Main Content Card */}
        <section className="flex-1 min-h-0 flex flex-col rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden">
          {isLoading ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-2 text-slate-600 dark:text-slate-300">
              <Loader2 className="w-6 h-6 animate-spin text-[#B88728] dark:text-[#E8C16D]" />
              <span className="text-xs font-bold">Loading production history...</span>
            </div>
          ) : error ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-2 p-6 text-center">
              <ScanBarcode className="w-8 h-8 text-rose-500/70" />
              <p className="text-sm font-bold text-rose-600 dark:text-rose-400">{error}</p>
            </div>
          ) : !data ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-2 p-8 text-center text-slate-600 dark:text-slate-400">
              <ScanBarcode className="w-9 h-9 opacity-45 mb-1" />
              <p className="text-sm font-bold text-[#0A0E1A] dark:text-slate-200">
                Scan or enter a barcode to view Production History
              </p>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Supports both Bundle Barcode and Product Barcode
              </p>
            </div>
          ) : (
            <>
              {/* Sub-header strip with Bundle info & Detailed / Canvas toggle */}
              <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 border-b border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] px-4 py-2.5">
                <div className="flex flex-wrap items-center gap-4 text-xs">
                  <div className="inline-flex items-center gap-1.5 font-black text-[#0A0E1A] dark:text-white">
                    <Tag className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                    <span>{data.summary.sku}</span>
                  </div>
                  <div className="text-slate-500 dark:text-slate-400 font-semibold">
                    BUNDLE <strong className="text-[#0A0E1A] dark:text-white">{data.summary.bundleNo}</strong>
                  </div>
                  <div className="text-slate-500 dark:text-slate-400 font-semibold">
                    SIZE <strong className="text-[#0A0E1A] dark:text-white">{data.summary.size}</strong>
                  </div>
                  <div className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400 font-semibold">
                    <ScanBarcode className="w-3.5 h-3.5" />
                    <span className="font-mono text-[#0A0E1A] dark:text-slate-200">
                      {data.summary.barcode}
                    </span>
                  </div>
                </div>

                <div className="inline-flex rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] p-0.5">
                  <button
                    type="button"
                    onClick={() => setViewMode("detailed")}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      viewMode === "detailed"
                        ? "bg-[#E8C16D] text-[#0A0E1A]"
                        : "text-slate-600 dark:text-slate-300 hover:text-[#0A0E1A] dark:hover:text-white"
                    }`}
                  >
                    Detailed
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("canvas")}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      viewMode === "canvas"
                        ? "bg-[#E8C16D] text-[#0A0E1A]"
                        : "text-slate-600 dark:text-slate-300 hover:text-[#0A0E1A] dark:hover:text-white"
                    }`}
                  >
                    Canvas
                  </button>
                </div>
              </div>

              {viewMode === "canvas" ? (
                <ProductionHistoryCanvas data={data} />
              ) : (
                <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
                  <div className="max-w-2xl space-y-5">
                    {/* Summary Info Card */}
                    <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3]/60 dark:bg-[#080B11]/60 p-4 flex flex-col sm:flex-row gap-4 items-start">
                      {data.summary.imageUrl ? (
                        <button
                          type="button"
                          onClick={() => setPreviewOpen(true)}
                          title="View full image"
                          className="shrink-0 rounded-xl overflow-hidden border border-[#E7E0D2] dark:border-white/[0.1] hover:border-[#E8C16D] transition-colors cursor-pointer"
                        >
                          <img
                            src={data.summary.imageUrl}
                            alt={data.summary.sku}
                            className="w-20 h-24 object-cover"
                          />
                        </button>
                      ) : (
                        <div className="w-20 h-24 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] flex items-center justify-center text-slate-400 shrink-0">
                          <Package className="w-7 h-7" />
                        </div>
                      )}

                      <div className="flex-1 grid grid-cols-2 sm:grid-cols-5 gap-x-4 gap-y-3 text-xs w-full">
                        <div>
                          <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                            SKU
                          </div>
                          <div className="mt-0.5 font-bold text-[#0A0E1A] dark:text-white truncate">
                            {data.summary.sku}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                            Barcode
                          </div>
                          <div className="mt-0.5 font-bold text-[#0A0E1A] dark:text-white truncate">
                            {data.summary.barcode}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                            Brand
                          </div>
                          <div className="mt-0.5 font-bold text-[#0A0E1A] dark:text-white truncate">
                            {data.summary.brand}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                            Category
                          </div>
                          <div className="mt-0.5 font-bold text-[#0A0E1A] dark:text-white truncate">
                            {data.summary.category}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                            Short
                          </div>
                          <div className="mt-0.5 font-bold text-[#0A0E1A] dark:text-white">
                            {data.summary.short}
                          </div>
                        </div>

                        <div>
                          <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                            Lot No.
                          </div>
                          <div className="mt-0.5 font-bold text-[#0A0E1A] dark:text-white">
                            {data.summary.lotNo}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                            Lot Quantity
                          </div>
                          <div className="mt-0.5 font-bold text-[#0A0E1A] dark:text-white">
                            {data.summary.lotQuantity}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                            Start
                          </div>
                          <div className="mt-0.5 font-bold text-[#0A0E1A] dark:text-white">
                            {data.summary.startDate}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                            Expiry
                          </div>
                          <div className="mt-0.5 font-bold text-[#0A0E1A] dark:text-white">
                            {data.summary.expiryDate}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                            Repairs
                          </div>
                          <div className="mt-0.5 font-bold text-[#0A0E1A] dark:text-white">
                            {data.summary.repairs}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Vertical Timeline of Stages */}
                    {activeStages.length === 0 ? (
                      <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] p-6 text-center text-xs font-semibold text-slate-500 dark:text-slate-400">
                        No production stage records found for this lot/bundle yet.
                      </div>
                    ) : (
                      <div className="space-y-5">
                        {activeStages.map((stage) => {
                          const isStageDone = stage.status === "Done";
                          return (
                            <div key={stage.key} className="relative pl-10">
                              {/* Vertical connector line */}
                              <div className="absolute left-4 top-9 bottom-0 w-px bg-[#E7E0D2] dark:bg-white/[0.1]" />

                              {/* Stage node icon */}
                              <div className="absolute left-0 top-0 w-8 h-8 rounded-full border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F3] dark:bg-[#080B11] flex items-center justify-center">
                                <StageIcon stageKey={stage.key} />
                              </div>

                              {/* Stage Header */}
                              <div className="flex flex-wrap items-center gap-2.5 mb-2.5">
                                <span
                                  className={`text-xs font-black uppercase tracking-wider ${StageTitleColor(
                                    stage.key
                                  )}`}
                                >
                                  {stage.label}
                                </span>
                                <span
                                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                                    isStageDone
                                      ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                      : "border-violet-500/30 bg-violet-500/15 text-violet-700 dark:text-violet-300"
                                  }`}
                                >
                                  {isStageDone && <CheckCircle2 className="w-3 h-3" />}
                                  <span>{stage.status}</span>
                                </span>
                                {stage.totalCount > 1 && (
                                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                                    {stage.totalCount} records
                                  </span>
                                )}
                              </div>

                              {/* Stage Process Cards */}
                              <div className="space-y-2.5">
                                {stage.records.map((rec) => (
                                  <div
                                    key={rec.id}
                                    className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3]/60 dark:bg-[#080B11]/70 p-3.5 space-y-3"
                                  >
                                    {stage.key !== "cutting" && (
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="text-[11px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
                                          {rec.processName}
                                        </span>
                                        <span
                                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                                            rec.status === "Done"
                                              ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                              : "border-violet-500/30 bg-violet-500/15 text-violet-700 dark:text-violet-300"
                                          }`}
                                        >
                                          {rec.status === "Done" && <CheckCircle2 className="w-3 h-3" />}
                                          <span>{rec.status}</span>
                                        </span>
                                      </div>
                                    )}

                                    {/* Master + Qty Badges Row */}
                                    <div className="flex flex-wrap items-center justify-between gap-3">
                                      <div className="flex items-center gap-2.5 min-w-0">
                                        <AvatarBadge src={rec.masterPhoto} alt={rec.masterName} size="md" />
                                        <div className="min-w-0">
                                          <div className="text-xs font-bold text-[#0A0E1A] dark:text-white truncate">
                                            {rec.masterName}
                                          </div>
                                          {rec.masterCode && (
                                            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                                              {rec.masterCode}
                                            </div>
                                          )}
                                        </div>
                                      </div>

                                      <div className="flex flex-wrap items-center gap-1.5">
                                        {stage.key !== "cutting" && (
                                          <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 px-2.5 py-1 text-center min-w-[58px]">
                                            <div className="text-xs font-black text-sky-700 dark:text-sky-300">
                                              {rec.issuedQty}
                                            </div>
                                            <div className="text-[9px] font-bold uppercase text-sky-600/80 dark:text-sky-400/80">
                                              Issued
                                            </div>
                                          </div>
                                        )}

                                        <div className="rounded-lg border border-teal-500/30 bg-teal-500/10 px-2.5 py-1 text-center min-w-[58px]">
                                          <div className="text-xs font-black text-teal-700 dark:text-teal-300">
                                            {rec.returnedQty}
                                          </div>
                                          <div className="text-[9px] font-bold uppercase text-teal-600/80 dark:text-teal-400/80">
                                            {stage.key === "cutting" ? "Return" : "Received"}
                                          </div>
                                        </div>

                                        <div className="rounded-lg border border-slate-300 dark:border-white/[0.1] bg-slate-100 dark:bg-white/[0.04] px-2.5 py-1 text-center min-w-[58px]">
                                          <div className="text-xs font-black text-[#0A0E1A] dark:text-slate-200">
                                            {rec.shortQty}
                                          </div>
                                          <div className="text-[9px] font-bold uppercase text-slate-500 dark:text-slate-400">
                                            Short
                                          </div>
                                        </div>

                                        {stage.key !== "cutting" && (
                                          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-center min-w-[58px]">
                                            <div className="text-xs font-black text-amber-700 dark:text-amber-300">
                                              {rec.pendingQty}
                                            </div>
                                            <div className="text-[9px] font-bold uppercase text-amber-600/80 dark:text-amber-400/80">
                                              Pending
                                            </div>
                                          </div>
                                        )}
                                      </div>
                                    </div>

                                    {/* Dates & Days */}
                                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] pt-1 border-t border-[#E7E0D2]/70 dark:border-white/[0.06]">
                                      <div className="flex flex-wrap items-center gap-2 font-semibold text-slate-600 dark:text-slate-400">
                                        <Calendar className="w-3.5 h-3.5" />
                                        <span>Issued {rec.issuedDate}</span>
                                        {rec.returnedDate && (
                                          <>
                                            <span>→</span>
                                            <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                                              Returned {rec.returnedDate}
                                            </span>
                                          </>
                                        )}
                                      </div>

                                      {rec.days !== null && (
                                        <span className="rounded-md border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:text-slate-300">
                                          {rec.days} {rec.days === 1 ? "day" : "days"}
                                        </span>
                                      )}
                                    </div>

                                    {/* Sub-workers list (e.g., Stitching sub-processes) */}
                                    {rec.subWorkers.length > 0 && (
                                      <div className="mt-2 rounded-xl border border-[#E7E0D2]/80 dark:border-white/[0.06] bg-white dark:bg-[#0F1626] divide-y divide-[#E7E0D2]/60 dark:divide-white/[0.05]">
                                        {rec.subWorkers.map((sw, sIdx) => (
                                          <div
                                            key={`${rec.id}-sw-${sIdx}`}
                                            className="flex items-center justify-between gap-3 px-3 py-2 text-xs"
                                          >
                                            <div className="flex items-center gap-2.5 min-w-0">
                                              <AvatarBadge src={sw.photoUrl} alt={sw.name} size="sm" />
                                              <div className="min-w-0">
                                                <div className="font-bold text-[#0A0E1A] dark:text-white truncate">
                                                  {sw.name}
                                                </div>
                                                {sw.code && (
                                                  <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                                                    {sw.code}
                                                  </div>
                                                )}
                                              </div>
                                            </div>
                                            <div className="text-right shrink-0">
                                              <div className="font-bold text-[#0A0E1A] dark:text-slate-200">
                                                {sw.processName}
                                              </div>
                                              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                                                {sw.pieces} pieces
                                              </div>
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      </div>

      {data?.summary?.imageUrl && (
        <ProductImageModal
          open={previewOpen}
          src={data.summary.imageUrl}
          sku={data.summary.sku}
          onClose={() => setPreviewOpen(false)}
        />
      )}
    </DashboardLayout>
  );
}
