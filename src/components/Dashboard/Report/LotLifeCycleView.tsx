"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import { API_BASE_URL } from "@/lib/config";
import {
  ArrowLeft,
  Check,
  Clock,
  Loader2,
  Minus,
  Package,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  lotLifeCycleService,
  type LotLifeCycleMasterRow,
  type LotLifeCycleOption,
  type LotLifeCycleResponse,
} from "./services/lotLifeCycle.service";

function resolveImageUrl(url?: string) {
  if (!url) return "";
  if (url.startsWith("http://") || url.startsWith("https://") || url.startsWith("data:")) {
    return url;
  }
  const origin = API_BASE_URL.replace(/\/api\/v1\/?$/, "");
  return url.startsWith("/") ? `${origin}${url}` : `${origin}/${url}`;
}

function ProductHeroImage({ src, alt }: { src?: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  const resolved = resolveImageUrl(src);
  if (!resolved || failed) {
    return (
      <div className="w-full aspect-square rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] flex items-center justify-center text-slate-400">
        <Package className="w-10 h-10 opacity-60" />
      </div>
    );
  }
  return (
    <img
      src={resolved}
      alt={alt}
      onError={() => setFailed(true)}
      className="w-full aspect-square rounded-xl object-cover border border-[#E7E0D2] dark:border-white/[0.1] bg-white"
    />
  );
}

function StepCircle({
  done,
  warn,
}: {
  done: boolean;
  warn?: boolean;
}) {
  if (warn) {
    return (
      <div className="w-6 h-6 rounded-full bg-amber-500 text-white flex items-center justify-center shadow-xs">
        <Clock className="w-3.5 h-3.5" />
      </div>
    );
  }
  if (done) {
    return (
      <div className="w-6 h-6 rounded-full bg-teal-500 text-white flex items-center justify-center shadow-xs">
        <Check className="w-3.5 h-3.5" />
      </div>
    );
  }
  return (
    <div className="w-6 h-6 rounded-full border border-dashed border-slate-400 dark:border-slate-500 bg-white dark:bg-[#080B11] text-slate-400 flex items-center justify-center">
      <Minus className="w-3 h-3" />
    </div>
  );
}

export default function LotLifeCycleView() {
  const router = useRouter();
  const [options, setOptions] = useState<LotLifeCycleOption[]>([]);
  const [selectedLot, setSelectedLot] = useState<string>("");
  const [data, setData] = useState<LotLifeCycleResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [openConfigIdx, setOpenConfigIdx] = useState<number | null>(null);
  const [configPopoverPos, setConfigPopoverPos] = useState<{ top: number; right: number } | null>(null);
  const [bundlesModalOpen, setBundlesModalOpen] = useState<boolean>(false);
  const [stageDetailModal, setStageDetailModal] = useState<{
    title: string;
    hasProcessCol: boolean;
    row: LotLifeCycleMasterRow;
  } | null>(null);

  useEffect(() => {
    if (openConfigIdx === null) return;
    const handleOutside = () => setOpenConfigIdx(null);
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("scroll", handleOutside, true);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("scroll", handleOutside, true);
    };
  }, [openConfigIdx]);

  useEffect(() => {
    let active = true;
    lotLifeCycleService
      .getOptions()
      .then((opts) => {
        if (!active) return;
        setOptions(opts);
      })
      .catch((err) => {
        if (active) {
          toast.error(err instanceof Error ? err.message : "Failed to load lots.");
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedLot) return;
    let active = true;
    setLoading(true);
    lotLifeCycleService
      .getLotLifeCycle(selectedLot)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) {
          toast.error(err instanceof Error ? err.message : "Failed to load lot life cycle.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedLot]);

  const scrollToStage = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const s = data?.summary;
  const stp = data?.stepper;
  const cut = data?.cutting;

  return (
    <DashboardLayout title="Lot Life Cycle">
      <div className="h-[calc(100vh-140px)] flex flex-col gap-3 overflow-hidden w-full">
        {/* Top Bar */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] px-4 py-2.5 shadow-sm">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => router.back()}
              className="p-2 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer transition-colors"
              title="Back"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="text-lg sm:text-xl font-black text-[#0A0E1A] dark:text-white tracking-tight">
                Lot Life Cycle
              </h1>
              <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Complete stage-by-stage lot tracking
              </p>
            </div>
          </div>

          <div className="w-56">
            <ThemeSelectDropdown
              value={selectedLot}
              onChange={(val) => {
                setSelectedLot(val);
                if (!val) setData(null);
              }}
              options={[
                { value: "", label: "Select lot" },
                ...options.map((o) => ({
                  value: o.lotNo,
                  label: o.lotNo,
                })),
              ]}
              placeholder="Select lot"
              searchable
              searchPlaceholder="Search lot no..."
              usePortal
              className="w-full"
              buttonClassName="h-10 w-full justify-between rounded-xl border-[#E7E0D2] bg-[#FAF8F3] px-3 text-xs font-bold text-[#0A0E1A] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white"
            />
          </div>
        </div>

        {!selectedLot ? (
          <div className="flex-1 min-h-0 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] flex items-center justify-center text-slate-700 dark:text-slate-400 font-bold text-xs">
            Select a lot to see its life cycle.
          </div>
        ) : loading ? (
          <div className="flex-1 min-h-0 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] flex items-center justify-center text-slate-600 dark:text-slate-400 gap-2 font-bold text-sm">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span>Loading lot life cycle...</span>
          </div>
        ) : !data || !s || !stp || !cut ? (
          <div className="flex-1 min-h-0 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] flex items-center justify-center text-slate-600 dark:text-slate-400 font-bold text-sm">
            No lot data found.
          </div>
        ) : (
          <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-4 overflow-hidden">
            {/* Left Lot Summary Card (Pinned) */}
            <aside className="w-full lg:w-[270px] shrink-0 h-full overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 shadow-sm space-y-4">
              <ProductHeroImage src={s.imageUrl} alt={s.productSku} />

              <div className="space-y-1">
                <div className="text-lg font-black text-[#0A0E1A] dark:text-white">
                  {s.lotNo}
                </div>
                <div className="text-xs font-bold text-[#0A0E1A] dark:text-slate-200">
                  {s.productSku}
                </div>
                <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  Ref. party. {s.refParty}
                </div>
                <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  Colour. {s.color}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full border border-[#E7E0D2] dark:border-white/[0.15] text-[11px] font-bold text-[#0A0E1A] dark:text-white">
                  {s.worksiteType}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                    s.status === "Completed"
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      : s.status === "Pending"
                        ? "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                        : "bg-[#E8C16D]/25 text-[#6A4D1D] dark:bg-[#E8C16D]/15 dark:text-[#E8C16D]"
                  }`}
                >
                  {s.status}
                </span>
              </div>

              <div className="space-y-2 pt-3 border-t border-[#E7E0D2]/70 dark:border-white/[0.08] text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-700 dark:text-slate-300 font-bold">Target</span>
                  <span className="font-black text-[#0A0E1A] dark:text-white">
                    {s.targetQty} <span className="text-[10px] text-slate-600 dark:text-slate-300 font-bold">Pcs</span>
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-700 dark:text-slate-300 font-bold">Cut</span>
                  <span className="font-black text-[#0A0E1A] dark:text-white">
                    {s.cutQty} <span className="text-[10px] text-slate-600 dark:text-slate-300 font-bold">Pcs</span>
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-700 dark:text-slate-300 font-bold">Short</span>
                  <span className="font-black text-rose-600 dark:text-rose-400">
                    {s.shortQty} <span className="text-[10px] text-slate-600 dark:text-slate-300 font-bold">Pcs</span>
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-700 dark:text-slate-300 font-bold">Pending</span>
                  <span className="font-black text-amber-600 dark:text-amber-400">
                    {s.pendingQty} <span className="text-[10px] text-slate-600 dark:text-slate-300 font-bold">Pcs</span>
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-700 dark:text-slate-300 font-bold">Stock In</span>
                  <span className="font-black text-emerald-600 dark:text-emerald-400">
                    {s.stockInQty} <span className="text-[10px] text-slate-600 dark:text-slate-300 font-bold">Pcs</span>
                  </span>
                </div>
              </div>

              <div className="space-y-2 pt-3 border-t border-[#E7E0D2]/70 dark:border-white/[0.08] text-xs">
                <div>
                  <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300">Creation date</div>
                  <div className="font-bold text-[#0A0E1A] dark:text-white">{s.creationDate}</div>
                </div>
                <div>
                  <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300">Exp. date</div>
                  <div className="font-bold text-[#0A0E1A] dark:text-white">{s.expDate}</div>
                </div>
              </div>
            </aside>

            {/* Right Main Timeline & Scrollable Stage Details */}
            <div className="flex-1 min-w-0 h-full flex flex-col gap-3 overflow-hidden w-full">
              {/* Top Horizontal Stepper (Pinned) */}
              <section className="shrink-0 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] px-4 py-3 shadow-sm overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                <div className="relative grid grid-cols-8 items-center min-w-[820px] pt-1">
                  {/* Continuous connecting line behind circles */}
                  <div className="pointer-events-none absolute top-[21px] left-[6.25%] right-[6.25%] h-[1.5px] bg-teal-500/60 z-0" />

                  {/* Cutting Group Box (3/8 width) */}
                  <div
                    onClick={() => scrollToStage("stage-cutting")}
                    className="relative col-span-3 rounded-xl border border-teal-500/50 bg-teal-500/5 py-2.5 grid grid-cols-3 items-center cursor-pointer hover:border-teal-500 transition-colors z-10"
                  >
                    <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-teal-600 text-white text-[10px] font-bold">
                      Cutting
                    </span>

                    <div className="flex flex-col items-center text-center gap-0.5 relative z-10">
                      <StepCircle done={stp.orderQty > 0} />
                      <div className="text-[11px] font-bold text-[#0A0E1A] dark:text-white mt-0.5">Order</div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">
                        {stp.orderQty} Pcs
                      </div>
                    </div>

                    <div className="flex flex-col items-center text-center gap-0.5 relative z-10">
                      <StepCircle done={stp.layerQty > 0 || stp.bundlingQty > 0} />
                      <div className="text-[11px] font-bold text-[#0A0E1A] dark:text-white mt-0.5">Layering</div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">
                        {stp.layerBatchCount} batch, {stp.layerQty} Pcs
                      </div>
                    </div>

                    <div className="flex flex-col items-center text-center gap-0.5 relative z-10">
                      <StepCircle done={stp.bundlingQty > 0} />
                      <div className="text-[11px] font-bold text-[#0A0E1A] dark:text-white mt-0.5">Bundling</div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">
                        {stp.bundlingQty} / {stp.orderQty}
                      </div>
                    </div>
                  </div>

                  {/* Downstream Stages (5/8 width) */}
                  {[
                    {
                      id: "stage-preStitching",
                      label: "Pre-stitching",
                      done: stp.preStitching.ordered > 0,
                      sub:
                        stp.preStitching.ordered > 0
                          ? `${stp.preStitching.received} / ${stp.preStitching.ordered}`
                          : "0 short",
                    },
                    {
                      id: "stage-stitching",
                      label: "Stitching",
                      done: stp.stitching.ordered > 0,
                      sub:
                        stp.stitching.ordered > 0
                          ? `${stp.stitching.received} / ${stp.stitching.ordered} returned`
                          : "0 short",
                    },
                    {
                      id: "stage-preFinishing",
                      label: "Pre-finishing",
                      done: stp.preFinishing.ordered > 0,
                      sub:
                        stp.preFinishing.ordered > 0
                          ? `${stp.preFinishing.received} / ${stp.preFinishing.ordered}`
                          : "0 short",
                    },
                    {
                      id: "stage-finishing",
                      label: "Finishing",
                      done: stp.finishing.ordered > 0,
                      sub:
                        stp.finishing.ordered > 0
                          ? `${stp.finishing.received} / ${stp.finishing.ordered}`
                          : "0 short",
                    },
                    {
                      id: "stage-finishing",
                      label: "Stock In",
                      done: stp.stockInQty > 0 && stp.stockInQty >= (s.cutQty || s.targetQty),
                      warn: stp.stockInQty > 0 && stp.stockInQty < (s.cutQty || s.targetQty),
                      sub: `${stp.stockInQty} / ${s.cutQty || s.targetQty}`,
                    },
                  ].map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => scrollToStage(item.id)}
                      className="relative z-10 flex flex-col items-center text-center gap-0.5 cursor-pointer hover:opacity-85"
                    >
                      <StepCircle done={item.done} warn={item.warn} />
                      <div className="text-[11px] font-bold text-[#0A0E1A] dark:text-white mt-0.5">
                        {item.label}
                      </div>
                      <div
                        className={`text-[10px] font-semibold ${
                          item.warn
                            ? "text-amber-500"
                            : "text-slate-500 dark:text-slate-400"
                        }`}
                      >
                        {item.sub}
                      </div>
                    </button>
                  ))}
                </div>
              </section>

              {/* Scrollable Stage Cards Container */}
              <div className="flex-1 min-h-0 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden space-y-4">

              {/* 1. Cutting Detail Card */}
              <section
                id="stage-cutting"
                className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 shadow-sm space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-lg bg-teal-600/20 text-teal-600 dark:text-teal-300 text-xs font-black flex items-center justify-center">
                      1
                    </span>
                    <div>
                      <h2 className="text-sm font-black text-[#0A0E1A] dark:text-white">
                        Cutting
                      </h2>
                      <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-400">
                        Order, layering, bundling
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-5 text-right text-xs">
                    <div>
                      <div className="font-black text-[#0A0E1A] dark:text-white">{cut.ordered}</div>
                      <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200">Ordered</div>
                    </div>
                    <div>
                      <div className="font-black text-[#0A0E1A] dark:text-white">{cut.received}</div>
                      <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200">Received</div>
                    </div>
                    <div>
                      <div className="font-black text-rose-600 dark:text-rose-400">{cut.short}</div>
                      <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200">Short</div>
                    </div>
                    <div>
                      <div className="font-black text-amber-600 dark:text-amber-400">{cut.pending}</div>
                      <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200">Pending</div>
                    </div>
                  </div>
                </div>

                {/* Order Summary */}
                <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] overflow-hidden">
                  <div className="px-4 py-2 bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-xs font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                    Order Summary
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE]/60 dark:bg-[#080B11] text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                          <th className="py-2.5 px-4">Master Name</th>
                          <th className="py-2.5 px-4">Order date</th>
                          <th className="py-2.5 px-4">Expected Date</th>
                          {cut.sizes.map((sz) => (
                            <th key={sz} className="py-2.5 px-3 text-right">
                              {sz}
                            </th>
                          ))}
                          <th className="py-2.5 px-4 text-right">Ordered</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E7E0D2]/60 dark:divide-white/[0.05]">
                        {cut.orderSummaryRows.length === 0 ? (
                          <tr>
                            <td
                              colSpan={4 + cut.sizes.length}
                              className="py-6 text-center text-slate-500 dark:text-slate-400"
                            >
                              No cutting orders found.
                            </td>
                          </tr>
                        ) : (
                          cut.orderSummaryRows.map((row, idx) => (
                            <tr key={idx}>
                              <td className="py-2.5 px-4 font-bold text-[#0A0E1A] dark:text-white">
                                {row.masterName}
                              </td>
                              <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">
                                {row.orderDate}
                              </td>
                              <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">
                                {row.expectedDate}
                              </td>
                              {cut.sizes.map((sz) => (
                                <td
                                  key={sz}
                                  className="py-2.5 px-3 text-right font-semibold text-[#0A0E1A] dark:text-slate-200"
                                >
                                  {row.sizeQtyMap[sz] ?? 0}
                                </td>
                              ))}
                              <td className="py-2.5 px-4 text-right font-black text-[#0A0E1A] dark:text-white">
                                {row.ordered}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                      {cut.orderSummaryRows.length > 0 && (
                        <tfoot>
                          <tr className="border-t border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/40 dark:bg-[#080B11]/60 font-black text-[#0A0E1A] dark:text-white">
                            <td className="py-2.5 px-4">Total</td>
                            <td className="py-2.5 px-4" />
                            <td className="py-2.5 px-4" />
                            {cut.sizes.map((sz) => (
                              <td key={sz} className="py-2.5 px-3 text-right">
                                {cut.orderSummaryRows.reduce(
                                  (sum, r) => sum + (r.sizeQtyMap[sz] ?? 0),
                                  0
                                )}
                              </td>
                            ))}
                            <td className="py-2.5 px-4 text-right">{cut.ordered}</td>
                          </tr>
                        </tfoot>
                      )}
                    </table>
                  </div>
                </div>

                {/* Layering */}
                <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] overflow-hidden">
                  <div className="px-4 py-2 bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] flex items-center gap-2 text-xs font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                    <span>Layering</span>
                    <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                      {cut.layeringRows.length} {cut.layeringRows.length === 1 ? "batch" : "batches"}
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE]/60 dark:bg-[#080B11] text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                          <th className="py-2.5 px-4">Batch No</th>
                          <th className="py-2.5 px-4">Fabric SKU</th>
                          <th className="py-2.5 px-4">Taka No</th>
                          <th className="py-2.5 px-4 text-right">No. of Layers</th>
                          <th className="py-2.5 px-4 text-right">Total Pcs</th>
                          <th className="py-2.5 px-4 text-right">Used Qty</th>
                          <th className="py-2.5 px-4 text-right">Short Qty</th>
                          <th className="py-2.5 px-4 text-center">Configuration</th>
                          <th className="py-2.5 px-4">Master Name</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E7E0D2]/60 dark:divide-white/[0.05]">
                        {cut.layeringRows.length === 0 ? (
                          <tr>
                            <td
                              colSpan={9}
                              className="py-6 text-center text-slate-500 dark:text-slate-400"
                            >
                              No layering batches recorded.
                            </td>
                          </tr>
                        ) : (
                          cut.layeringRows.map((lr, idx) => (
                            <tr key={idx}>
                              <td className="py-2.5 px-4 font-bold text-[#0A0E1A] dark:text-white">
                                {lr.batchNo}
                              </td>
                              <td className="py-2.5 px-4 text-[#0A0E1A] dark:text-slate-200">
                                {lr.fabricSku}
                              </td>
                              <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">
                                {lr.takaNo}
                              </td>
                              <td className="py-2.5 px-4 text-right font-semibold text-[#0A0E1A] dark:text-slate-200">
                                {lr.noOfLayers}
                              </td>
                              <td className="py-2.5 px-4 text-right font-semibold text-[#0A0E1A] dark:text-slate-200">
                                {lr.totalPcs} Pcs
                              </td>
                              <td className="py-2.5 px-4 text-right font-semibold text-[#0A0E1A] dark:text-slate-200">
                                {lr.usedQty} Pcs
                              </td>
                              <td className="py-2.5 px-4 text-right text-slate-500 dark:text-slate-400">
                                {lr.shortQty} Pcs
                              </td>
                              <td
                                className="py-2.5 px-4 text-center relative"
                                onMouseDown={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    const rect = e.currentTarget.getBoundingClientRect();
                                    setConfigPopoverPos({
                                      top: Math.min(window.innerHeight - 240, rect.bottom + 8),
                                      right: Math.max(16, window.innerWidth - rect.right),
                                    });
                                    setOpenConfigIdx((prev) => (prev === idx ? null : idx));
                                  }}
                                  className="p-1.5 rounded-lg text-teal-600 dark:text-teal-400 hover:bg-teal-500/10 cursor-pointer inline-flex items-center justify-center"
                                  title="View Batch Configuration"
                                >
                                  <SlidersHorizontal className="w-4 h-4" />
                                </button>

                                {openConfigIdx === idx &&
                                  configPopoverPos &&
                                  typeof document !== "undefined" &&
                                  createPortal(
                                    <div
                                      onMouseDown={(e) => e.stopPropagation()}
                                      style={{
                                        top: `${configPopoverPos.top}px`,
                                        right: `${configPopoverPos.right}px`,
                                      }}
                                      className="fixed z-[9999] w-[390px] max-w-[92vw] text-left rounded-xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#141923] shadow-2xl p-4 space-y-3"
                                    >
                                      <div className="text-xs font-black text-[#0A0E1A] dark:text-white">
                                        Batch {lr.batchNo}
                                      </div>
                                      <div className="grid grid-cols-5 gap-2 text-[10px] border-b border-[#E7E0D2] dark:border-white/[0.08] pb-2.5">
                                        <div className="col-span-2">
                                          <div className="text-slate-500 dark:text-slate-400 font-bold uppercase">FABRIC</div>
                                          <div className="font-bold text-[#0A0E1A] dark:text-white truncate">{lr.fabricSku}</div>
                                        </div>
                                        <div>
                                          <div className="text-slate-500 dark:text-slate-400 font-bold uppercase">DATE</div>
                                          <div className="font-bold text-[#0A0E1A] dark:text-white">{lr.entryDate || "-"}</div>
                                        </div>
                                        <div>
                                          <div className="text-slate-500 dark:text-slate-400 font-bold uppercase">WIDTH</div>
                                          <div className="font-bold text-[#0A0E1A] dark:text-white">{lr.width || "-"}</div>
                                        </div>
                                        <div>
                                          <div className="text-slate-500 dark:text-slate-400 font-bold uppercase">WEIGHT</div>
                                          <div className="font-bold text-[#0A0E1A] dark:text-white">{lr.weight || "-"}</div>
                                        </div>
                                      </div>
                                      <div>
                                        <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                                          Configuration
                                        </div>
                                        <div className="rounded-lg border border-[#E7E0D2] dark:border-white/[0.08] overflow-x-auto">
                                          {lr.configSizes && lr.configSizes.length > 0 ? (
                                            <table className="w-full text-[11px] border-collapse">
                                              <tbody>
                                                <tr className="border-b border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11]">
                                                  <th className="py-1.5 px-2.5 text-left font-bold text-slate-500 dark:text-slate-400 border-r border-[#E7E0D2] dark:border-white/[0.08]">
                                                    Size
                                                  </th>
                                                  {lr.configSizes.map((cs, cIdx) => (
                                                    <th
                                                      key={cIdx}
                                                      className="py-1.5 px-2.5 text-center font-black text-[#0A0E1A] dark:text-white border-r last:border-r-0 border-[#E7E0D2]/60 dark:border-white/[0.06]"
                                                    >
                                                      {cs.size}
                                                    </th>
                                                  ))}
                                                </tr>
                                                <tr>
                                                  <td className="py-1.5 px-2.5 text-left font-bold text-slate-500 dark:text-slate-400 border-r border-[#E7E0D2] dark:border-white/[0.08]">
                                                    Qty
                                                  </td>
                                                  {lr.configSizes.map((cs, cIdx) => (
                                                    <td
                                                      key={cIdx}
                                                      className="py-1.5 px-2.5 text-center font-bold text-[#0A0E1A] dark:text-white border-r last:border-r-0 border-[#E7E0D2]/60 dark:border-white/[0.06]"
                                                    >
                                                      {cs.qty}
                                                    </td>
                                                  ))}
                                                </tr>
                                              </tbody>
                                            </table>
                                          ) : (
                                            <div className="py-2 text-center text-[11px] text-slate-400">
                                              No size configuration
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    </div>,
                                    document.body
                                  )}
                              </td>
                              <td className="py-2.5 px-4 text-[#0A0E1A] dark:text-slate-200">
                                {lr.masterName}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Bundling */}
                <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] overflow-hidden">
                  <div className="px-4 py-2 bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] flex items-center gap-2 text-xs font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                    <span>Bundling</span>
                    <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                      {cut.bundlingRows.length} {cut.bundlingRows.length === 1 ? "bundle" : "bundles"}
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE]/60 dark:bg-[#080B11] text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                          <th className="py-2.5 px-4 text-right">Cut Pcs</th>
                          <th className="py-2.5 px-4 text-right">Bundles</th>
                          <th className="py-2.5 px-4 text-right">Received</th>
                          <th className="py-2.5 px-4 text-right">Short</th>
                          <th className="py-2.5 px-4 text-right">Pending</th>
                          <th className="py-2.5 px-4">Last return</th>
                          <th className="py-2.5 px-4">Master Name</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E7E0D2]/60 dark:divide-white/[0.05]">
                        <tr>
                          <td className="py-2.5 px-4 text-right font-bold text-[#0A0E1A] dark:text-white">
                            {cut.ordered}
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => setBundlesModalOpen(true)}
                              className="font-bold text-teal-600 dark:text-teal-400 border-b border-dotted border-teal-500 cursor-pointer hover:opacity-80"
                              title="View Bundles"
                            >
                              {cut.bundlingRows.length}
                            </button>
                          </td>
                          <td className="py-2.5 px-4 text-right font-bold text-[#0A0E1A] dark:text-white">
                            {cut.received}
                          </td>
                          <td className="py-2.5 px-4 text-right font-bold text-rose-600 dark:text-rose-400">
                            {cut.short}
                          </td>
                          <td className="py-2.5 px-4 text-right font-bold text-amber-600 dark:text-amber-400">
                            {cut.pending}
                          </td>
                          <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">
                            {cut.lastReturnDate}
                          </td>
                          <td className="py-2.5 px-4 font-semibold text-[#0A0E1A] dark:text-slate-200">
                            {s.refParty}
                          </td>
                        </tr>
                      </tbody>
                      <tfoot>
                        <tr className="border-t border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/40 dark:bg-[#080B11]/60 font-black text-[#0A0E1A] dark:text-white">
                          <td className="py-2.5 px-4 text-right">{cut.ordered}</td>
                          <td className="py-2.5 px-4 text-right">{cut.bundlingRows.length}</td>
                          <td className="py-2.5 px-4 text-right">{cut.received}</td>
                          <td className="py-2.5 px-4 text-right">{cut.short}</td>
                          <td className="py-2.5 px-4 text-right">{cut.pending}</td>
                          <td className="py-2.5 px-4" />
                          <td className="py-2.5 px-4" />
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              </section>

              {/* 2..5 Downstream Stage Cards */}
              {data.stages.map((st) => (
                <section
                  key={st.key}
                  id={`stage-${st.key}`}
                  className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 shadow-sm space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="w-7 h-7 rounded-lg bg-teal-600/20 text-teal-600 dark:text-teal-300 text-xs font-black flex items-center justify-center">
                        {st.number}
                      </span>
                      <div>
                        <h2 className="text-sm font-black text-[#0A0E1A] dark:text-white">
                          {st.title}
                        </h2>
                        <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-400">
                          {st.masterRows.length}{" "}
                          {st.masterRows.length === 1 ? "master" : "masters"}
                          {st.hasProcessCol
                            ? ` · ${new Set(st.masterRows.map((m) => m.processName)).size} ${
                                new Set(st.masterRows.map((m) => m.processName)).size === 1
                                  ? "process"
                                  : "processes"
                              }`
                            : ""}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-5 text-right text-xs">
                      <div>
                        <div className="font-black text-[#0A0E1A] dark:text-white">{st.ordered}</div>
                        <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200">Issued</div>
                      </div>
                      <div>
                        <div className="font-black text-emerald-600 dark:text-emerald-400">{st.received}</div>
                        <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200">Received</div>
                      </div>
                      <div>
                        <div className="font-black text-rose-600 dark:text-rose-400">{st.short}</div>
                        <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200">Short</div>
                      </div>
                      <div>
                        <div className="font-black text-amber-600 dark:text-amber-400">{st.pending}</div>
                        <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200">Pending</div>
                      </div>
                    </div>
                  </div>

                  {st.masterRows.length > 0 && (
                    <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] overflow-hidden">
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                              {st.hasProcessCol && (
                                <th className="py-2.5 px-4">Process</th>
                              )}
                              {st.hasProcessCol && (
                                <th className="py-2.5 px-4">Worksite</th>
                              )}
                              <th className="py-2.5 px-4">Master Name</th>
                              {!st.hasProcessCol && (
                                <th className="py-2.5 px-4">Worksite</th>
                              )}
                              <th className="py-2.5 px-4 text-right">Issued</th>
                              <th className="py-2.5 px-4 text-right">Returned</th>
                              <th className="py-2.5 px-4 text-right">Short</th>
                              <th className="py-2.5 px-4 text-right">Pending</th>
                              <th className="py-2.5 px-4">Issued date</th>
                              {!st.hasProcessCol && (
                                <th className="py-2.5 px-4">Return date</th>
                              )}
                              <th className="py-2.5 px-4 text-right">Detail</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E7E0D2]/60 dark:divide-white/[0.05]">
                            {st.masterRows.map((mr, mIdx) => (
                              <tr key={mIdx}>
                                {st.hasProcessCol && (
                                  <td className="py-2.5 px-4 font-bold text-[#0A0E1A] dark:text-white">
                                    {mr.processName}
                                  </td>
                                )}
                                {st.hasProcessCol && (
                                  <td className="py-2.5 px-4">
                                    <span
                                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                                        /job|out/i.test(mr.worksite)
                                          ? "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30"
                                          : "bg-[#E8C16D]/20 text-[#6A4D1D] dark:bg-[#E8C16D]/15 dark:text-[#E8C16D] border-[#E8C16D]/35"
                                      }`}
                                    >
                                      {mr.worksite}
                                    </span>
                                  </td>
                                )}
                                <td className="py-2.5 px-4 font-bold text-[#0A0E1A] dark:text-white">
                                  {mr.masterName}
                                </td>
                                {!st.hasProcessCol && (
                                  <td className="py-2.5 px-4">
                                    <span
                                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                                        /job|out/i.test(mr.worksite)
                                          ? "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30"
                                          : "bg-[#E8C16D]/20 text-[#6A4D1D] dark:bg-[#E8C16D]/15 dark:text-[#E8C16D] border-[#E8C16D]/35"
                                      }`}
                                    >
                                      {mr.worksite}
                                    </span>
                                  </td>
                                )}
                                <td className="py-2.5 px-4 text-right font-bold text-[#0A0E1A] dark:text-white">
                                  {mr.issued}
                                </td>
                                <td className="py-2.5 px-4 text-right font-bold text-emerald-600 dark:text-emerald-400">
                                  {mr.returned}
                                </td>
                                <td className="py-2.5 px-4 text-right font-semibold text-rose-600 dark:text-rose-400">
                                  {mr.short}
                                </td>
                                <td className="py-2.5 px-4 text-right font-semibold text-amber-600 dark:text-amber-400">
                                  {mr.pending}
                                </td>
                                <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">
                                  {mr.issuedDate}
                                </td>
                                {!st.hasProcessCol && (
                                  <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">
                                    {mr.returnDate}
                                  </td>
                                )}
                                <td className="py-2.5 px-4 text-right">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setStageDetailModal({
                                        title: st.title,
                                        hasProcessCol: !!st.hasProcessCol,
                                        row: mr,
                                      })
                                    }
                                    className="font-bold text-teal-600 dark:text-teal-400 border-b border-dotted border-teal-500 cursor-pointer hover:opacity-80"
                                  >
                                    {st.hasProcessCol ? "Sizes" : "Bundles"}
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                          <tfoot>
                            <tr className="border-t border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/40 dark:bg-[#080B11]/60 font-black text-[#0A0E1A] dark:text-white">
                              <td className="py-2.5 px-4">Total</td>
                              <td className="py-2.5 px-4" />
                              {st.hasProcessCol && <td className="py-2.5 px-4" />}
                              <td className="py-2.5 px-4 text-right">{st.ordered}</td>
                              <td className="py-2.5 px-4 text-right">{st.received}</td>
                              <td className="py-2.5 px-4 text-right">{st.short}</td>
                              <td className="py-2.5 px-4 text-right">{st.pending}</td>
                              <td className="py-2.5 px-4" />
                              {!st.hasProcessCol && <td className="py-2.5 px-4" />}
                              <td className="py-2.5 px-4" />
                            </tr>
                          </tfoot>
                        </table>
                      </div>
                    </div>
                  )}
                </section>
              ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bundles Modal */}
      {bundlesModalOpen && data && s && cut && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4 animate-in fade-in duration-150"
          onClick={() => setBundlesModalOpen(false)}
        >
          <div
            className="w-full max-w-[900px] max-h-[85vh] flex flex-col rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E7E0D2] dark:border-white/[0.08]">
              <h3 className="text-base font-black text-[#0A0E1A] dark:text-white">
                Bundles
              </h3>
              <button
                type="button"
                onClick={() => setBundlesModalOpen(false)}
                className="p-1.5 rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] text-slate-500 hover:text-[#0A0E1A] dark:text-slate-400 dark:hover:text-white cursor-pointer"
                aria-label="Close bundles modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-6 py-3 flex items-center gap-6 border-b border-[#E7E0D2]/70 dark:border-white/[0.06] bg-[#FAF8F3]/60 dark:bg-[#080B11]/60 text-xs">
              <div>
                <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                  PARTY
                </div>
                <div className="font-bold text-[#0A0E1A] dark:text-white">
                  {s.refParty}
                </div>
              </div>
              <div className="h-6 w-px bg-[#E7E0D2] dark:bg-white/[0.1]" />
              <div>
                <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                  LAST RETURN
                </div>
                <div className="font-bold text-[#0A0E1A] dark:text-white">
                  {cut.lastReturnDate}
                </div>
              </div>
            </div>

            <div className="p-6 overflow-y-auto dark:[color-scheme:dark]">
              {cut.bundlingRows.length === 0 ? (
                <div className="py-14 text-center text-xs font-bold text-slate-500 dark:text-slate-400">
                  No bundle records found.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {Object.entries(
                    cut.bundlingRows.reduce<Record<string, typeof cut.bundlingRows>>(
                      (acc, b) => {
                        const grpKey =
                          b.size && b.size !== "-"
                            ? b.size
                            : String(b.bundleNo).split("-")[0] || "Bundles";
                        if (!acc[grpKey]) acc[grpKey] = [];
                        acc[grpKey].push(b);
                        return acc;
                      },
                      {}
                    )
                  ).map(([grpKey, rows]) => {
                    const totQty = rows.reduce((sum, r) => sum + r.qty, 0);
                    const totShort = rows.reduce((sum, r) => sum + r.shortQty, 0);
                    return (
                      <div
                        key={grpKey}
                        className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3]/40 dark:bg-[#080B11] overflow-hidden"
                      >
                        <table className="w-full text-xs border-collapse">
                          <thead>
                            <tr className="border-b border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#111726] text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                              <th className="py-2 px-3 text-left">Bundle no</th>
                              <th className="py-2 px-3 text-right">Qty</th>
                              <th className="py-2 px-3 text-right">Short</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E7E0D2]/60 dark:divide-white/[0.05]">
                            {rows.map((r, rIdx) => (
                              <tr key={rIdx}>
                                <td className="py-2 px-3 font-bold text-[#0A0E1A] dark:text-white">
                                  {r.bundleNo}
                                </td>
                                <td className="py-2 px-3 text-right font-bold text-[#0A0E1A] dark:text-white">
                                  {r.qty}
                                </td>
                                <td className="py-2 px-3 text-right text-slate-600 dark:text-slate-400">
                                  {r.shortQty}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                          <tfoot>
                            <tr className="border-t border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/40 dark:bg-[#111726]/60 font-black text-[#0A0E1A] dark:text-white">
                              <td className="py-2 px-3">Total</td>
                              <td className="py-2 px-3 text-right">{totQty}</td>
                              <td className="py-2 px-3 text-right">{totShort}</td>
                            </tr>
                          </tfoot>
                        </table>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {/* Stage Detail (Bundles / Sizes) Modal */}
      {stageDetailModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4 animate-in fade-in duration-150"
          onClick={() => setStageDetailModal(null)}
        >
          <div
            className="w-full max-w-[720px] max-h-[85vh] flex flex-col rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E7E0D2] dark:border-white/[0.08]">
              <h3 className="text-base font-black text-[#0A0E1A] dark:text-white">
                {stageDetailModal.title}
              </h3>
              <button
                type="button"
                onClick={() => setStageDetailModal(null)}
                className="p-1.5 rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] text-slate-500 hover:text-[#0A0E1A] dark:text-slate-400 dark:hover:text-white cursor-pointer"
                aria-label="Close stage detail modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-6 py-3 flex flex-wrap items-center justify-between gap-4 border-b border-[#E7E0D2]/70 dark:border-white/[0.06] bg-[#FAF8F3]/60 dark:bg-[#080B11]/60 text-xs">
              <div className="flex flex-wrap items-center gap-6">
                <div>
                  <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                    PARTY
                  </div>
                  <div className="font-bold text-[#0A0E1A] dark:text-white">
                    {stageDetailModal.row.masterName}
                  </div>
                </div>
                <div className="h-6 w-px bg-[#E7E0D2] dark:bg-white/[0.1]" />
                <div>
                  <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                    ISSUED
                  </div>
                  <div className="font-bold text-[#0A0E1A] dark:text-white">
                    {stageDetailModal.row.issuedDate}
                  </div>
                </div>
                <div className="h-6 w-px bg-[#E7E0D2] dark:bg-white/[0.1]" />
                <div>
                  <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                    RETURNED
                  </div>
                  <div className="font-bold text-[#0A0E1A] dark:text-white">
                    {stageDetailModal.row.returnDate}
                  </div>
                </div>
                <div className="h-6 w-px bg-[#E7E0D2] dark:bg-white/[0.1]" />
                <div>
                  <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                    EXPECTED
                  </div>
                  <div className="font-bold text-[#0A0E1A] dark:text-white">
                    {stageDetailModal.row.expectedDate || "-"}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {stageDetailModal.title === "Finishing" && (
                  <span className="px-3 py-1 rounded-full text-[11px] font-bold border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F3] dark:bg-white/[0.06] text-[#0A0E1A] dark:text-slate-200">
                    Bundle-wise
                  </span>
                )}
                <span
                  className={`px-3 py-1 rounded-full text-[11px] font-bold border ${
                    /job|out/i.test(stageDetailModal.row.worksite)
                      ? "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30"
                      : "bg-[#E8C16D]/20 text-[#6A4D1D] dark:bg-[#E8C16D]/15 dark:text-[#E8C16D] border-[#E8C16D]/35"
                  }`}
                >
                  {stageDetailModal.row.worksite}
                </span>
              </div>
            </div>

            <div className="p-6 overflow-y-auto dark:[color-scheme:dark]">
              <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] overflow-hidden">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                      <th className="py-2.5 px-4">Size</th>
                      {!stageDetailModal.hasProcessCol && (
                        <th className="py-2.5 px-4">Bundle</th>
                      )}
                      {!stageDetailModal.hasProcessCol && (
                        <th className="py-2.5 px-4">Employee</th>
                      )}
                      <th className="py-2.5 px-4 text-right">Issued</th>
                      <th className="py-2.5 px-4 text-right">Returned</th>
                      <th className="py-2.5 px-4 text-right">Short</th>
                      {stageDetailModal.title === "Finishing" && (
                        <th className="py-2.5 px-4 text-right">Stock</th>
                      )}
                      <th className="py-2.5 px-4 text-right">Pending</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7E0D2]/60 dark:divide-white/[0.05]">
                    {(stageDetailModal.row.detailRows || []).length === 0 ? (
                      <tr>
                        <td
                          colSpan={
                            stageDetailModal.hasProcessCol
                              ? stageDetailModal.title === "Finishing"
                                ? 6
                                : 5
                              : 7
                          }
                          className="py-8 text-center text-slate-500 dark:text-slate-400"
                        >
                          No detail rows found.
                        </td>
                      </tr>
                    ) : (
                      (stageDetailModal.row.detailRows || []).map((dr, dIdx) => (
                        <tr key={dIdx}>
                          <td className="py-2.5 px-4 font-bold text-[#0A0E1A] dark:text-white">
                            {dr.size}
                          </td>
                          {!stageDetailModal.hasProcessCol && (
                            <td className="py-2.5 px-4 font-semibold text-[#0A0E1A] dark:text-slate-200">
                              {dr.bundle}
                            </td>
                          )}
                          {!stageDetailModal.hasProcessCol && (
                            <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">
                              {dr.employee}
                            </td>
                          )}
                          <td className="py-2.5 px-4 text-right font-bold text-[#0A0E1A] dark:text-white">
                            {dr.issued}
                          </td>
                          <td className="py-2.5 px-4 text-right font-bold text-emerald-600 dark:text-emerald-400">
                            {dr.returned}
                          </td>
                          <td className="py-2.5 px-4 text-right text-rose-600 dark:text-rose-400">
                            {dr.short}
                          </td>
                          {stageDetailModal.title === "Finishing" && (
                            <td className="py-2.5 px-4 text-right font-bold text-[#0A0E1A] dark:text-white">
                              {dr.returned}
                            </td>
                          )}
                          <td className="py-2.5 px-4 text-right text-amber-600 dark:text-amber-400">
                            {dr.pending}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/40 dark:bg-[#080B11]/60 font-black text-[#0A0E1A] dark:text-white">
                      <td className="py-2.5 px-4">Total</td>
                      {!stageDetailModal.hasProcessCol && <td className="py-2.5 px-4" />}
                      {!stageDetailModal.hasProcessCol && <td className="py-2.5 px-4" />}
                      <td className="py-2.5 px-4 text-right">
                        {stageDetailModal.row.issued}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        {stageDetailModal.row.returned}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        {stageDetailModal.row.short}
                      </td>
                      {stageDetailModal.title === "Finishing" && (
                        <td className="py-2.5 px-4 text-right">
                          {stageDetailModal.row.returned}
                        </td>
                      )}
                      <td className="py-2.5 px-4 text-right">
                        {stageDetailModal.row.pending}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
