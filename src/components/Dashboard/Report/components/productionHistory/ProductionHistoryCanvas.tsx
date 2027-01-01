"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ReactFlow,
  Background,
  BackgroundVariant,
  Handle,
  Position,
  ReactFlowProvider,
  useReactFlow,
  useViewport,
  MarkerType,
  type Node,
  type Edge,
  type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  Scissors,
  Layers,
  Sparkles,
  CheckCircle2,
  Wrench,
  Clock,
  ZoomIn,
  ZoomOut,
  Maximize2,
  X,
  PanelRightOpen,
  Package,
  ChevronRight,
  Zap,
  Box,
  Download,
} from "lucide-react";
import type {
  ProductionHistoryResponse,
  ProductionHistoryRecord,
} from "../../services/productionHistory.service";

interface ProductNodeData extends Record<string, unknown> {
  sku: string;
  lotNo: string;
  lotQuantity: number;
}

interface StageNodeData extends Record<string, unknown> {
  stageKey: string;
  stageLabel: string;
  title: string;
  dateLabel: string;
  masterName: string;
  returnedQty: number;
  shortQty: number;
  returnedDate: string | null;
  status: "Active" | "Done";
  accent: "sky" | "amber" | "violet" | "orange" | "rose" | "teal";
}

const ACCENT_MAP = {
  sky: {
    border: "border-[#E7E0D2] dark:border-white/[0.1]",
    topBar: "bg-sky-500",
    iconBox: "bg-sky-500/15 text-sky-600 dark:text-sky-400",
    stroke: "#38bdf8",
  },
  teal: {
    border: "border-[#E7E0D2] dark:border-white/[0.1]",
    topBar: "bg-teal-500",
    iconBox: "bg-teal-500/15 text-teal-600 dark:text-teal-400",
    stroke: "#2dd4bf",
  },
  amber: {
    border: "border-[#E7E0D2] dark:border-white/[0.1]",
    topBar: "bg-amber-400",
    iconBox: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
    stroke: "#fbbf24",
  },
  violet: {
    border: "border-[#E7E0D2] dark:border-white/[0.1]",
    topBar: "bg-violet-500",
    iconBox: "bg-violet-500/15 text-violet-600 dark:text-violet-400",
    stroke: "#a78bfa",
  },
  orange: {
    border: "border-[#E7E0D2] dark:border-white/[0.1]",
    topBar: "bg-orange-400",
    iconBox: "bg-orange-500/15 text-orange-600 dark:text-orange-400",
    stroke: "#fb923c",
  },
  rose: {
    border: "border-[#E7E0D2] dark:border-white/[0.1]",
    topBar: "bg-rose-500",
    iconBox: "bg-rose-500/15 text-rose-600 dark:text-rose-400",
    stroke: "#fb7185",
  },
};

function ProductFlowNode({ data }: NodeProps<Node<ProductNodeData>>) {
  return (
    <div className="w-[230px] rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#14171F] shadow-lg overflow-hidden">
      <div className="h-1 w-full bg-sky-500" />
      <div className="px-3.5 py-3 flex items-center gap-2.5 border-b border-[#E7E0D2]/70 dark:border-white/[0.06]">
        <div className="w-8 h-8 rounded-lg bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
          <Box className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <div className="text-xs font-black text-[#0A0E1A] dark:text-white truncate">
            {data.sku}
          </div>
          <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
            Lot · {data.lotNo}
          </div>
        </div>
      </div>

      <div className="px-3.5 py-2.5 space-y-1.5 text-[11px]">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Lot Quantity
          </span>
          <span className="font-black text-[#0A0E1A] dark:text-white">
            {data.lotQuantity}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Unit
          </span>
          <span className="font-black text-[#0A0E1A] dark:text-white">Pcs</span>
        </div>
      </div>

      <div className="px-3.5 py-2 border-t border-[#E7E0D2]/70 dark:border-white/[0.06] flex items-center justify-between">
        <span className="inline-flex items-center rounded-full border border-slate-300 dark:border-white/[0.14] bg-slate-100 dark:bg-white/[0.04] px-2.5 py-0.5 text-[10px] font-bold text-[#0A0E1A] dark:text-slate-200">
          Origin
        </span>
        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
      </div>
      <Handle type="source" position={Position.Right} className="!bg-sky-400 !w-2 !h-2 !border-0" />
    </div>
  );
}

function StageFlowNode({ data }: NodeProps<Node<StageNodeData>>) {
  const style = ACCENT_MAP[data.accent] || ACCENT_MAP.sky;
  const isDone = data.status === "Done";

  return (
    <div className={`w-[245px] rounded-xl border ${style.border} bg-white dark:bg-[#14171F] shadow-lg overflow-hidden`}>
      <Handle type="target" position={Position.Left} className="!bg-slate-400 !w-2 !h-2 !border-0" />
      <div className={`h-1 w-full ${style.topBar}`} />

      <div className="px-3.5 py-3 flex items-center gap-2.5 border-b border-[#E7E0D2]/70 dark:border-white/[0.06]">
        <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${style.iconBox}`}>
          {STAGE_ICONS[data.stageKey] || <Box className="w-4 h-4" />}
        </div>
        <div className="min-w-0">
          <div className="text-xs font-black text-[#0A0E1A] dark:text-white truncate">
            {data.title}
          </div>
          <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate">
            {data.stageKey === "cutting"
              ? data.dateLabel
              : `${data.stageLabel} · ${data.dateLabel}`}
          </div>
        </div>
      </div>

      <div className="px-3.5 py-2.5 space-y-1.5 text-[11px]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 shrink-0">
            Party
          </span>
          <span className="font-bold text-[#0A0E1A] dark:text-white truncate">
            {data.masterName}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Received
          </span>
          <span
            className={`font-black ${
              data.returnedQty > 0
                ? "text-teal-600 dark:text-teal-400"
                : "text-amber-600 dark:text-amber-400"
            }`}
          >
            {data.returnedQty}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Short
          </span>
          <span className="font-black text-[#0A0E1A] dark:text-white">
            {data.shortQty}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Rcvd Date
          </span>
          <span className="font-bold text-[#0A0E1A] dark:text-white">
            {data.returnedDate || "-"}
          </span>
        </div>
      </div>

      <div className="px-3.5 py-2 border-t border-[#E7E0D2]/70 dark:border-white/[0.06] flex items-center justify-between">
        <span
          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
            isDone
              ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
              : "border-violet-500/30 bg-violet-500/15 text-violet-700 dark:text-violet-300"
          }`}
        >
          {isDone ? <CheckCircle2 className="w-3 h-3" /> : <Zap className="w-3 h-3" />}
          <span>{data.status}</span>
        </span>
        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
      </div>
      <Handle type="source" position={Position.Right} className="!bg-slate-400 !w-2 !h-2 !border-0" />
    </div>
  );
}

const nodeTypes = {
  productNode: ProductFlowNode,
  stageNode: StageFlowNode,
};

function CanvasControlsOverlay() {
  const { zoomIn, zoomOut, fitView } = useReactFlow();
  const { zoom } = useViewport();

  return (
    <>
      <div className="absolute bottom-4 left-4 z-10 rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white/90 dark:bg-[#0F1626]/90 px-2.5 py-1 text-xs font-bold text-[#0A0E1A] dark:text-slate-200 shadow-xs backdrop-blur-xs">
        {Math.round(zoom * 100)}%
      </div>

      <div className="absolute bottom-4 right-4 z-10 flex flex-col gap-1.5">
        <button
          type="button"
          onClick={() => zoomIn({ duration: 200 })}
          title="Zoom In"
          className="w-8 h-8 rounded-full border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#0F1626] text-[#0A0E1A] dark:text-white flex items-center justify-center shadow-sm hover:border-[#E8C16D] cursor-pointer"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => zoomOut({ duration: 200 })}
          title="Zoom Out"
          className="w-8 h-8 rounded-full border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#0F1626] text-[#0A0E1A] dark:text-white flex items-center justify-center shadow-sm hover:border-[#E8C16D] cursor-pointer"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => fitView({ padding: 0.25, duration: 250 })}
          title="Fit View"
          className="w-8 h-8 rounded-full border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#0F1626] text-[#0A0E1A] dark:text-white flex items-center justify-center shadow-sm hover:border-[#E8C16D] cursor-pointer"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </>
  );
}

const STAGE_ACCENTS: Record<string, StageNodeData["accent"]> = {
  cutting: "sky",
  pre_stitching: "teal",
  stitching: "amber",
  pre_finishing: "violet",
  finishing: "orange",
  repairing: "rose",
};

const STAGE_ICONS: Record<string, React.ReactNode> = {
  cutting: <Scissors className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />,
  pre_stitching: <Layers className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />,
  stitching: <Layers className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />,
  pre_finishing: <Sparkles className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />,
  finishing: <Sparkles className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400" />,
  repairing: <Wrench className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />,
};

export function ProductImageModal({
  open,
  src,
  sku,
  onClose,
}: {
  open: boolean;
  src: string;
  sku: string;
  onClose: () => void;
}) {
  if (!open || !src) return null;

  const handleDownload = async () => {
    try {
      const res = await fetch(src);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${sku || "product"}.jpg`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      window.open(src, "_blank", "noopener,noreferrer");
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/80 backdrop-blur-xs p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex flex-col items-center"
      >
        <div className="rounded-2xl bg-white p-2 shadow-2xl overflow-hidden max-w-[92vw] max-h-[86vh] flex items-center justify-center">
          <img
            src={src}
            alt={sku}
            className="h-[80vh] max-h-[82vh] w-auto max-w-[88vw] object-contain rounded-xl"
          />
        </div>

        <div className="mt-4 inline-flex items-center gap-3 rounded-xl border border-white/15 bg-[#14171F]/95 px-4 py-2 text-xs font-bold text-white shadow-xl">
          <span>{sku}</span>
          <div className="h-3.5 w-px bg-white/15" />
          <button
            type="button"
            onClick={handleDownload}
            title="Download image"
            className="p-1 rounded-lg text-slate-300 hover:text-[#E8C16D] transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Close"
            className="p-1 rounded-lg text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

function ProductionHistoryCanvasInner({ data }: { data: ProductionHistoryResponse }) {
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [mounted, setMounted] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const isDrawerVisible = drawerOpen && mounted;

  const { nodes, edges } = useMemo(() => {
    const builtNodes: Node[] = [];
    const builtEdges: Edge[] = [];

    const activeStages = data.stages.filter((s) => s.records.length > 0);

    // Compute max vertical height to center single-record columns
    builtNodes.push({
      id: "product-root",
      type: "productNode",
      position: { x: 40, y: 120 },
      data: {
        sku: data.summary.sku,
        lotNo: data.summary.lotNo,
        lotQuantity: data.summary.lotQuantity,
      } satisfies ProductNodeData,
    });

    let prevNodes: { id: string; stroke: string }[] = [{ id: "product-root", stroke: "#38bdf8" }];
    let colX = 330;

    activeStages.forEach((stage) => {
      const count = stage.records.length;
      const startY = 120 - ((count - 1) * 210) / 2;
      const currentColNodes: { id: string; stroke: string }[] = [];
      const accent = STAGE_ACCENTS[stage.key] || "sky";
      const accentStroke = ACCENT_MAP[accent]?.stroke || "#64748b";

      stage.records.forEach((rec: ProductionHistoryRecord, idx: number) => {
        const nodeId = `${stage.key}-${rec.id}-${idx}`;
        currentColNodes.push({ id: nodeId, stroke: accentStroke });

        const rawTitle = rec.processName || stage.label;
        const formattedTitle = rawTitle
          .toLowerCase()
          .replace(/\b\w/g, (c) => c.toUpperCase());

        builtNodes.push({
          id: nodeId,
          type: "stageNode",
          position: { x: colX, y: startY + idx * 210 },
          data: {
            stageKey: stage.key,
            stageLabel: stage.label,
            title: formattedTitle,
            dateLabel: rec.issuedDate,
            masterName: rec.masterName,
            returnedQty: rec.returnedQty,
            shortQty: rec.shortQty,
            returnedDate: rec.returnedDate,
            status: rec.status,
            accent,
          } satisfies StageNodeData,
        });

        prevNodes.forEach((pn) => {
          builtEdges.push({
            id: `e-${pn.id}-${nodeId}`,
            source: pn.id,
            target: nodeId,
            animated: rec.status === "Active",
            markerEnd: {
              type: MarkerType.ArrowClosed,
              color: pn.stroke,
              width: 14,
              height: 14,
            },
            style: { stroke: pn.stroke, strokeDasharray: "4 4", strokeWidth: 1.5 },
          });
        });
      });

      prevNodes = currentColNodes;
      colX += 310;
    });

    return { nodes: builtNodes, edges: builtEdges };
  }, [data]);

  return (
    <div className="flex-1 min-h-0 flex justify-between gap-6 p-3 overflow-hidden bg-[#FAF8F3]/40 dark:bg-[#080B11]/40">
      {/* Left Interactive Dot-Grid Canvas */}
      <div className="relative flex-1 max-w-[740px] min-w-0 min-h-0 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3] dark:bg-[#12151C] overflow-hidden shadow-sm">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          fitView
          fitViewOptions={{ padding: 0.28 }}
          minZoom={0.2}
          maxZoom={1.8}
          proOptions={{ hideAttribution: true }}
          className="!bg-[#FAF8F3] dark:!bg-[#12151C]"
        >
          <Background
            variant={BackgroundVariant.Dots}
            gap={22}
            size={1.6}
            color="#64748b"
            bgColor="transparent"
            className="opacity-40 dark:opacity-55"
          />
          <CanvasControlsOverlay />
        </ReactFlow>

        {!drawerOpen && (
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="absolute top-3 right-3 z-10 inline-flex items-center gap-1.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#0F1626] px-3 py-1.5 text-xs font-bold text-[#0A0E1A] dark:text-white shadow-sm hover:border-[#E8C16D] cursor-pointer"
          >
            <PanelRightOpen className="w-3.5 h-3.5" />
            <span>Stage Pipeline</span>
          </button>
        )}
      </div>

      {/* Right Stage Pipeline Drawer */}
      <aside
        className={`shrink-0 rounded-2xl bg-white dark:bg-[#0F1626] shadow-sm flex flex-col min-h-0 overflow-y-auto custom-scrollbar transition-all duration-300 ease-out ${
          isDrawerVisible
            ? "w-96 lg:w-[480px] xl:w-[520px] border border-[#E7E0D2] dark:border-white/[0.08] opacity-100 translate-x-0"
            : "w-0 border-0 opacity-0 translate-x-8 pointer-events-none overflow-hidden"
        }`}
      >
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#E7E0D2] dark:border-white/[0.08]">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              Stage Pipeline
            </span>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="p-1 rounded-lg text-slate-500 hover:text-[#0A0E1A] dark:text-slate-400 dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="relative px-4 py-3 space-y-2.5">
            {data.stages.map((st, idx) => {
              const isDone = st.status === "Done";
              const isActive = st.status === "Active";
              const isLast = idx === data.stages.length - 1;
              return (
                <div
                  key={st.key}
                  className="relative flex items-center justify-between py-1"
                >
                  {!isLast && (
                    <div className="absolute left-3.5 top-8 -bottom-3 w-px bg-[#E7E0D2] dark:bg-white/[0.1]" />
                  )}

                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative z-10 w-7 h-7 rounded-full border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F3] dark:bg-[#080B11] flex items-center justify-center shrink-0">
                      {STAGE_ICONS[st.key] || <Clock className="w-3.5 h-3.5 text-slate-400" />}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#0A0E1A] dark:text-white truncate">
                        {st.label}
                      </div>
                      <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        {st.totalCount > 0 ? `${st.doneCount} / ${st.totalCount} done` : "No records"}
                      </div>
                    </div>
                  </div>

                  <span
                    className={`shrink-0 inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                      isDone
                        ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : isActive
                        ? "border-violet-500/30 bg-violet-500/15 text-violet-700 dark:text-violet-300"
                        : "border-slate-300 dark:border-white/[0.12] bg-slate-100 dark:bg-white/[0.04] text-slate-500 dark:text-slate-400"
                    }`}
                  >
                    {isDone && <CheckCircle2 className="w-3 h-3" />}
                    <span>{st.status}</span>
                  </span>
                </div>
              );
            })}
          </div>

          {/* Bottom Summary Card */}
          <div className="mt-auto px-4 py-3 border-t border-[#E7E0D2] dark:border-white/[0.08]">
            <div className="rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F3] dark:bg-[#080B11] p-3">
              <div className="flex items-center gap-3 pb-2.5 border-b border-[#E7E0D2]/80 dark:border-white/[0.06]">
                {data.summary.imageUrl ? (
                  <button
                    type="button"
                    onClick={() => setPreviewOpen(true)}
                    title="View full image"
                    className="shrink-0 rounded-lg overflow-hidden border border-[#E7E0D2] dark:border-white/[0.1] hover:border-[#E8C16D] transition-colors cursor-pointer"
                  >
                    <img
                      src={data.summary.imageUrl}
                      alt={data.summary.sku}
                      className="w-10 h-10 object-cover"
                    />
                  </button>
                ) : (
                  <div className="w-10 h-10 rounded-lg border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] flex items-center justify-center text-slate-400 shrink-0">
                    <Package className="w-4 h-4" />
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-xs font-black text-[#0A0E1A] dark:text-white truncate">
                    {data.summary.sku}
                  </div>
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                    {data.summary.brand}
                  </div>
                </div>
              </div>

              <div className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                    Barcode
                  </div>
                  <div className="font-bold text-[#0A0E1A] dark:text-white truncate">
                    {data.summary.barcode}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                    Category
                  </div>
                  <div className="font-bold text-[#0A0E1A] dark:text-white truncate">
                    {data.summary.category}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                    Lot No.
                  </div>
                  <div className="font-bold text-[#0A0E1A] dark:text-white">
                    {data.summary.lotNo}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                    Lot Quantity
                  </div>
                  <div className="font-bold text-[#0A0E1A] dark:text-white">
                    {data.summary.lotQuantity}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                    Start
                  </div>
                  <div className="font-bold text-[#0A0E1A] dark:text-white">
                    {data.summary.startDate}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                    Expiry
                  </div>
                  <div className="font-bold text-[#0A0E1A] dark:text-white">
                    {data.summary.expiryDate}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </aside>

      <ProductImageModal
        open={previewOpen}
        src={data.summary.imageUrl}
        sku={data.summary.sku}
        onClose={() => setPreviewOpen(false)}
      />
    </div>
  );
}

export default function ProductionHistoryCanvas({ data }: { data: ProductionHistoryResponse }) {
  return (
    <ReactFlowProvider>
      <ProductionHistoryCanvasInner data={data} />
    </ReactFlowProvider>
  );
}
