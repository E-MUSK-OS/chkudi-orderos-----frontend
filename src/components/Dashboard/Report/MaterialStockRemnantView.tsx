"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Search,
  Copy,
  Check,
  ChevronRight,
  Loader2,
  Package,
  ShoppingBasket,
  Printer,
  ScanBarcode,
  Warehouse,
  Filter,
} from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import Pagination from "@/components/ui/Pagination";
import DatePicker from "@/components/ui/DatePicker";
import { API_BASE_URL } from "@/lib/config";
import {
  getMaterialRemnantStock,
  toggleRemnantBasketFull,
  type RemnantBasketWiseCard,
  type RemnantMaterialWiseRow,
} from "./services/materialRemnantStock.service";

const MEDIA_BASE_URL = API_BASE_URL.replace(/\/api\/v1\/?$/, "");

function resolveImageUrl(url?: string | null) {
  const clean = String(url || "").trim();
  if (!clean) return "";
  if (clean.startsWith("http://") || clean.startsWith("https://") || clean.startsWith("data:")) {
    return clean;
  }
  return `${MEDIA_BASE_URL}${clean.startsWith("/") ? "" : "/"}${clean}`;
}

function fmtQty(v: number | undefined | null) {
  const n = Number(v || 0);
  return Number.isInteger(n)
    ? n.toString()
    : Number(n.toFixed(2)).toString();
}

function ImgThumb({ src, alt }: { src?: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  const resolved = resolveImageUrl(src);
  if (!resolved || failed) {
    return (
      <div className="w-9 h-9 rounded-full border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F3] dark:bg-[#080B11] flex items-center justify-center text-[10px] font-black text-slate-600 dark:text-slate-400 shrink-0">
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

export default function MaterialStockRemnantView() {
  const [viewMode, setViewMode] = useState<"material" | "basket">("material");
  const [materialSku, setMaterialSku] = useState("");
  const [basketName, setBasketName] = useState("");
  const [asOfDate, setAsOfDate] = useState("");

  const [materialWise, setMaterialWise] = useState<RemnantMaterialWiseRow[]>([]);
  const [materialTotals, setMaterialTotals] = useState({ totalQty: 0, totalCount: 0 });
  const [basketWise, setBasketWise] = useState<RemnantBasketWiseCard[]>([]);
  const [expandedSkus, setExpandedSkus] = useState<Record<string, boolean>>({});
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await getMaterialRemnantStock({
        materialSku: materialSku || undefined,
        basketName: basketName || undefined,
        asOfDate: asOfDate || undefined,
      });
      setMaterialWise(res.materialWise || []);
      setMaterialTotals(res.materialTotals || { totalQty: 0, totalCount: 0 });
      setBasketWise((res.basketWise || []).filter((b) => b.totalQty > 0 && b.items.length > 0));
      setPage(1);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load remnant stock");
    } finally {
      setIsLoading(false);
    }
  }, [materialSku, basketName, asOfDate]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadData();
    }, 200);
    return () => clearTimeout(t);
  }, [loadData]);

  const activeList = viewMode === "material" ? materialWise : basketWise;
  const totalPages = Math.max(1, Math.ceil(activeList.length / pageSize));
  const safePage = Math.min(page, totalPages);

  const pagedMaterials = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return materialWise.slice(start, start + pageSize);
  }, [materialWise, safePage, pageSize]);

  const pagedBaskets = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return basketWise.slice(start, start + pageSize);
  }, [basketWise, safePage, pageSize]);

  const handleCopy = (text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedText(text);
    setTimeout(() => setCopiedText(null), 1200);
  };

  const handleToggleFull = async (basket: RemnantBasketWiseCard) => {
    const nextVal = !basket.isFull;
    setBasketWise((prev) =>
      prev.map((b) => (b.id === basket.id ? { ...b, isFull: nextVal } : b))
    );
    try {
      await toggleRemnantBasketFull(basket.id, nextVal);
    } catch (err) {
      setBasketWise((prev) =>
        prev.map((b) => (b.id === basket.id ? { ...b, isFull: basket.isFull } : b))
      );
      toast.error(err instanceof Error ? err.message : "Failed to update basket");
    }
  };

  const handlePrintBasket = (basket: {
    id?: string;
    basketName: string;
    basketGroup?: string;
    rackNo: string;
    barcode: string;
    isFull?: boolean;
    totalQty: number;
    unit: string;
  }) => {
    const code = String(basket.barcode || "0000000000");
    const digits = code.split("");
    const bars: Array<{ x: number; w: number }> = [];
    let cursor = 4;
    digits.forEach((ch, idx) => {
      const val = ch.charCodeAt(0);
      const w1 = (val % 3) + 1;
      const g1 = ((val + idx) % 2) + 1;
      const w2 = ((val >> 1) % 2) + 1;
      bars.push({ x: cursor, w: w1 });
      cursor += w1 + g1;
      bars.push({ x: cursor, w: w2 });
      cursor += w2 + 2;
    });
    const totalWidth = cursor + 4;
    const rectsHtml = bars
      .map((b) => `<rect x="${b.x}" y="0" width="${b.w}" height="42" fill="#0A0E1A" />`)
      .join("");

    const esc = (s: string) =>
      String(s || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");

    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) {
      iframe.remove();
      return;
    }

    doc.open();
    doc.write(`
      <!doctype html>
      <html>
        <head>
          <title>Basket Label - ${esc(basket.basketName)}</title>
          <style>
            @page { margin: 0; }
            body {
              margin: 0;
              padding: 14mm 12mm;
              font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
              color: #0A0E1A;
              display: flex;
              justify-content: center;
            }
            .card {
              width: 340px;
              border: 1px solid #E7E0D2;
              border-radius: 16px;
              padding: 20px;
              background: #FFFFFF;
            }
            .barcode-wrap {
              display: flex;
              flex-direction: column;
              align-items: center;
              margin-bottom: 14px;
            }
            .barcode-text {
              font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
              font-size: 12px;
              font-weight: 700;
              letter-spacing: 0.08em;
              margin-top: 6px;
            }
            .rows {
              border-top: 1px solid #E2E8F0;
              padding-top: 10px;
              font-size: 13px;
            }
            .row {
              display: flex;
              justify-content: space-between;
              gap: 12px;
              margin-bottom: 6px;
            }
            .label { font-weight: 700; }
            .val { font-weight: 600; }
          </style>
        </head>
        <body>
          <div class="card">
            <div class="barcode-wrap">
              <svg viewBox="0 0 ${totalWidth} 42" width="240" height="52" aria-label="Basket Barcode">
                ${rectsHtml}
              </svg>
              <div class="barcode-text">${esc(basket.barcode || "-")}</div>
            </div>
            <div class="rows">
              <div class="row"><span class="label">Name:</span><span class="val">${esc(basket.basketName)}</span></div>
              <div class="row"><span class="label">Group:</span><span class="val">${esc(basket.basketGroup || "-")}</span></div>
              <div class="row"><span class="label">Rack No:</span><span class="val">${esc(basket.rackNo || "R-01")}</span></div>
            </div>
          </div>
        </body>
      </html>
    `);
    doc.close();

    setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } finally {
        setTimeout(() => {
          iframe.remove();
        }, 1500);
      }
    }, 100);
  };

  return (
    <DashboardLayout title="Material Stock - [ Remnant ]">
      <div className="h-[calc(100vh-140px)] flex flex-col gap-3 overflow-hidden w-full">
        {/* Top Header Card */}
        <section className="shrink-0 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] px-4 sm:px-5 py-3.5 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-xl font-black text-[#0A0E1A] dark:text-white tracking-tight">
              Material Stock - [ Remnant ]
            </h1>
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mt-0.5">
              Material Stock Report - [ Remnant ]
            </p>
          </div>

          <div className="inline-flex rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] p-0.5">
            <button
              type="button"
              onClick={() => {
                setViewMode("material");
                setPage(1);
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                viewMode === "material"
                  ? "bg-[#E8C16D] text-[#0A0E1A]"
                  : "text-slate-600 dark:text-slate-300 hover:text-[#0A0E1A] dark:hover:text-white"
              }`}
            >
              Material Wise
            </button>
            <button
              type="button"
              onClick={() => {
                setViewMode("basket");
                setPage(1);
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                viewMode === "basket"
                  ? "bg-[#E8C16D] text-[#0A0E1A]"
                  : "text-slate-600 dark:text-slate-300 hover:text-[#0A0E1A] dark:hover:text-white"
              }`}
            >
              Basket Wise
            </button>
          </div>
        </section>

        {/* Filter Bar Card */}
        <section className="shrink-0 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] px-4 py-2.5 shadow-sm flex flex-wrap items-center gap-2.5">
          <div className="w-8 h-8 rounded-full border border-[#E8C16D]/40 bg-[#FEFAEE] dark:bg-[#E8C16D]/10 flex items-center justify-center text-[#6A4D1D] dark:text-[#E8C16D] shrink-0">
            <Filter className="w-3.5 h-3.5" />
          </div>

          {viewMode === "material" ? (
            <div className="relative w-44 sm:w-52">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={materialSku}
                onChange={(e) => setMaterialSku(e.target.value)}
                placeholder="Material SKU"
                className="h-10 w-full rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] pl-8 pr-3 text-xs font-bold text-[#0A0E1A] dark:text-white placeholder:text-slate-500 outline-none focus:border-[#E8C16D]"
              />
            </div>
          ) : (
            <div className="relative w-44 sm:w-52">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={basketName}
                onChange={(e) => setBasketName(e.target.value)}
                placeholder="Basket Name"
                className="h-10 w-full rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] pl-8 pr-3 text-xs font-bold text-[#0A0E1A] dark:text-white placeholder:text-slate-500 outline-none focus:border-[#E8C16D]"
              />
            </div>
          )}

          <div className="w-44">
            <DatePicker
              value={asOfDate}
              onChange={(d) => setAsOfDate(d ? format(d, "yyyy-MM-dd") : "")}
              placeholder="As of Date"
              buttonClassName="h-10 rounded-full border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white"
            />
          </div>
        </section>

        {/* Main Content Card */}
        <section className="flex-1 min-h-0 flex flex-col rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden">
          {viewMode === "material" ? (
            <div className="flex-1 min-h-0 overflow-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
              <table className="w-full min-w-[780px] border-collapse text-left">
                <thead className="sticky top-0 z-10 border-b border-[#F5E6BE] bg-[#FEFAEE] text-[11px] sm:text-xs font-bold uppercase tracking-wider text-[#6A4D1D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-[#E8C16D] whitespace-nowrap">
                  <tr>
                    <th className="min-w-[300px] px-4 py-3">Material SKU.</th>
                    <th className="w-56 px-4 py-3">Category.</th>
                    <th className="w-44 px-4 py-3 text-right">Qty.</th>
                    <th className="w-40 pl-4 pr-8 py-3 text-right">Count.</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#F0EAE0] text-xs text-[#0A0E1A] dark:divide-white/[0.06] dark:text-slate-100">
                  {isLoading ? (
                    <tr>
                      <td colSpan={4} className="py-16 text-center">
                        <Loader2 className="h-5 w-5 animate-spin inline text-[#B88728] dark:text-[#E8C16D]" />
                      </td>
                    </tr>
                  ) : pagedMaterials.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-16 text-center font-medium text-slate-600 dark:text-slate-400">
                        <Package className="w-8 h-8 mx-auto opacity-40 mb-2" />
                        <p>No remnant material stock found</p>
                      </td>
                    </tr>
                  ) : (
                    pagedMaterials.map((row) => {
                      const isExpanded = Boolean(expandedSkus[row.sku]);
                      return (
                        <React.Fragment key={`${row.sku}-${row.unit}`}>
                          <tr className="hover:bg-[#FAF8F3]/70 dark:hover:bg-white/[0.02] transition-colors">
                            <td className="px-4 py-2.5">
                              <div className="flex items-center gap-3">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedSkus((prev) => ({
                                      ...prev,
                                      [row.sku]: !prev[row.sku],
                                    }))
                                  }
                                  className="p-1 rounded-md text-slate-500 hover:text-[#0A0E1A] dark:hover:text-white cursor-pointer"
                                >
                                  <ChevronRight
                                    className={`w-4 h-4 transition-transform duration-300 ease-out ${
                                      isExpanded ? "rotate-90" : ""
                                    }`}
                                  />
                                </button>
                                <ImgThumb src={row.imageUrl} alt={row.sku} />
                                <div>
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-[11px] font-medium text-slate-700 dark:text-slate-400">
                                      SKU.
                                    </span>
                                    <span className="font-bold text-[#0A0E1A] dark:text-white">
                                      {row.sku}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => handleCopy(row.sku)}
                                      className="text-slate-400 hover:text-[#E8C16D] cursor-pointer"
                                    >
                                      {copiedText === row.sku ? (
                                        <Check className="w-3 h-3 text-emerald-500" />
                                      ) : (
                                        <Copy className="w-3 h-3" />
                                      )}
                                    </button>
                                  </div>
                                  <div className="flex items-center gap-1.5 mt-0.5 text-[11px]">
                                    <span className="font-medium text-slate-700 dark:text-slate-400">
                                      Master SKU.
                                    </span>
                                    <span className="font-bold text-[#0A0E1A] dark:text-slate-200">
                                      {row.masterSku}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-2.5 font-bold">{row.category}</td>
                            <td className="px-4 py-2.5 text-right">
                              <div className="font-black text-[#0A0E1A] dark:text-white">
                                {fmtQty(row.totalQty)}
                              </div>
                              <div className="text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                                {row.unit}
                              </div>
                            </td>
                            <td className="pl-4 pr-8 py-2.5 text-right font-bold">{row.count}</td>
                          </tr>

                          <tr className="!border-t-0">
                            <td colSpan={4} className="p-0 border-0">
                              <div
                                className={`grid transition-[grid-template-rows,opacity] duration-300 ease-in-out ${
                                  isExpanded
                                    ? "grid-rows-[1fr] opacity-100"
                                    : "grid-rows-[0fr] opacity-0 pointer-events-none"
                                }`}
                              >
                                <div className="overflow-hidden">
                                  <div className="bg-[#FAF8F3]/60 dark:bg-[#080B11]/60 px-6 sm:px-8 py-4 border-t border-[#F0EAE0] dark:border-white/[0.06]">
                                    {(() => {
                                  const groupedMap = new Map<
                                    string,
                                    {
                                      id: string;
                                      basketName: string;
                                      basketGroup: string;
                                      rackNo: string;
                                      barcode: string;
                                      unit: string;
                                      totalQty: number;
                                      items: typeof row.items;
                                    }
                                  >();
                                  for (const piece of row.items) {
                                    const key = `${piece.basketId || piece.basketName}-${piece.rackNo}`;
                                    const existing = groupedMap.get(key);
                                    if (existing) {
                                      existing.totalQty += Number(piece.qty) || 0;
                                      existing.items.push(piece);
                                    } else {
                                      groupedMap.set(key, {
                                        id: piece.basketId || key,
                                        basketName: piece.basketName,
                                        basketGroup: piece.basketGroup || "",
                                        rackNo: piece.rackNo,
                                        barcode: piece.barcode,
                                        unit: piece.unit || row.unit,
                                        totalQty: Number(piece.qty) || 0,
                                        items: [piece],
                                      });
                                    }
                                  }
                                  const groupedBaskets = Array.from(groupedMap.values());

                                  return (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                                      {groupedBaskets.map((basket) => (
                                        <div
                                          key={basket.id}
                                          className="h-[319px] rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] flex flex-col overflow-hidden shadow-xs"
                                        >
                                          {/* Card Header */}
                                          <div className="p-3.5 border-b border-[#E7E0D2]/80 dark:border-white/[0.06] space-y-2 shrink-0">
                                            <div className="flex items-start justify-between gap-2">
                                              <div className="flex items-center gap-1.5 min-w-0">
                                                <ShoppingBasket className="w-4 h-4 text-[#6A4D1D] dark:text-[#E8C16D] shrink-0" />
                                                <span className="text-xs font-black text-[#0A0E1A] dark:text-white truncate">
                                                  {basket.basketName}
                                                  {basket.basketGroup ? ` (${basket.basketGroup})` : ""}
                                                </span>
                                              </div>
                                              <button
                                                type="button"
                                                onClick={() => handlePrintBasket(basket)}
                                                title="Print Basket"
                                                className="p-1 rounded-md text-slate-500 hover:text-[#0A0E1A] dark:hover:text-white cursor-pointer shrink-0"
                                              >
                                                <Printer className="w-3.5 h-3.5" />
                                              </button>
                                            </div>

                                            <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                                              <Warehouse className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                              <span>{basket.rackNo}</span>
                                            </div>

                                            <div className="flex items-center gap-1.5 text-[11px] font-mono font-bold text-[#0A0E1A] dark:text-slate-200">
                                              <ScanBarcode className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                              <span className="truncate">{basket.barcode || "-"}</span>
                                              {basket.barcode && (
                                                <button
                                                  type="button"
                                                  onClick={() => handleCopy(basket.barcode)}
                                                  className="text-slate-400 hover:text-[#E8C16D] cursor-pointer"
                                                >
                                                  {copiedText === basket.barcode ? (
                                                    <Check className="w-3 h-3 text-emerald-500" />
                                                  ) : (
                                                    <Copy className="w-3 h-3" />
                                                  )}
                                                </button>
                                              )}
                                            </div>
                                          </div>

                                          {/* Basket Items */}
                                          <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-[#E7E0D2]/60 dark:divide-white/[0.06] px-3.5 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
                                            {basket.items.map((piece) => (
                                              <div
                                                key={piece.id}
                                                className="py-2 flex items-center justify-between gap-2 text-[11px]"
                                              >
                                                <span className="font-semibold text-[#0A0E1A] dark:text-slate-200 truncate">
                                                  {row.sku}
                                                </span>
                                                <div className="text-right shrink-0">
                                                  <div className="font-black text-[#0A0E1A] dark:text-white">
                                                    {fmtQty(piece.qty)}
                                                  </div>
                                                  <div className="text-[9px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                                                    {piece.unit || row.unit}
                                                  </div>
                                                </div>
                                              </div>
                                            ))}
                                          </div>

                                          {/* Card Footer */}
                                          <div className="px-3 py-2 border-t border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] flex items-center justify-between text-[11px] font-black">
                                            <span className="text-[#6A4D1D] dark:text-[#E8C16D]">
                                              Total Basket Qty.
                                            </span>
                                            <span className="text-[#0A0E1A] dark:text-white">
                                              {fmtQty(basket.totalQty)}{" "}
                                              <span className="text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                                                {basket.unit}
                                              </span>
                                            </span>
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  );
                                    })()}
                                  </div>
                                </div>
                              </div>
                            </td>
                          </tr>
                        </React.Fragment>
                      );
                    })
                  )}
                </tbody>

                {!isLoading && (
                  <tfoot className="sticky bottom-0 z-10 border-t border-[#E7E0D2] bg-[#FEFAEE] text-xs font-black text-[#0A0E1A] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white">
                    <tr>
                      <td colSpan={2} className="px-4 py-3 text-[#6A4D1D] dark:text-[#E8C16D]">
                        Total
                      </td>
                      <td className="px-4 py-3 text-right">{fmtQty(materialTotals.totalQty)}</td>
                      <td className="pl-4 pr-8 py-3 text-right">{materialTotals.totalCount}</td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          ) : (
            <div className="flex-1 min-h-0 overflow-y-auto bg-[#FAF8F3]/40 dark:bg-[#080B11]/60 p-4 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
              {isLoading ? (
                <div className="h-full flex items-center justify-center">
                  <Loader2 className="h-6 w-6 animate-spin text-[#B88728] dark:text-[#E8C16D]" />
                </div>
              ) : pagedBaskets.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-slate-500 dark:text-slate-400">
                  <ShoppingBasket className="w-8 h-8 opacity-40 mb-2" />
                  <p className="text-xs font-semibold">No remnant baskets found</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
                  {pagedBaskets.map((basket) => (
                    <div
                      key={basket.id}
                      className="h-[345px] rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] flex flex-col overflow-hidden shadow-xs"
                    >
                      {/* Card Header */}
                      <div className="p-3.5 border-b border-[#E7E0D2]/80 dark:border-white/[0.06] space-y-1.5 shrink-0">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <ShoppingBasket className="w-4 h-4 text-[#6A4D1D] dark:text-[#E8C16D] shrink-0" />
                            <span className="text-xs font-black text-[#0A0E1A] dark:text-white truncate">
                              {basket.basketName}
                              {basket.basketGroup ? ` (${basket.basketGroup})` : ""}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handlePrintBasket(basket)}
                            title="Print Basket"
                            className="p-1 rounded-md text-slate-500 hover:text-[#0A0E1A] dark:hover:text-white cursor-pointer shrink-0"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                          <Warehouse className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>{basket.rackNo}</span>
                        </div>

                        <div className="flex items-center gap-1.5 text-[11px] font-mono font-bold text-[#0A0E1A] dark:text-slate-200">
                          <ScanBarcode className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">{basket.barcode || "-"}</span>
                          {basket.barcode && (
                            <button
                              type="button"
                              onClick={() => handleCopy(basket.barcode)}
                              className="text-slate-400 hover:text-[#E8C16D] cursor-pointer"
                            >
                              {copiedText === basket.barcode ? (
                                <Check className="w-3 h-3 text-emerald-500" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                            </button>
                          )}
                        </div>

                        <div className="flex items-center gap-2 pt-0.5">
                          <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                            Is Full
                          </span>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={basket.isFull}
                            onClick={() => handleToggleFull(basket)}
                            className={`relative inline-flex h-4 w-8 items-center rounded-full transition-colors cursor-pointer ${
                              basket.isFull
                                ? "bg-[#E8C16D]"
                                : "bg-slate-300 dark:bg-white/[0.2]"
                            }`}
                          >
                            <span
                              className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${
                                basket.isFull ? "translate-x-4" : "translate-x-0.5"
                              }`}
                            />
                          </button>
                        </div>
                      </div>

                      {/* Basket Items */}
                      <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-[#E7E0D2]/60 dark:divide-white/[0.06] px-3.5 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
                        {basket.items.length === 0 ? (
                          <div className="py-8 text-center text-[11px] text-slate-400">
                            Empty basket
                          </div>
                        ) : (
                          basket.items.map((it) => (
                            <div
                              key={it.id}
                              className="py-2 flex items-center justify-between gap-2 text-[11px]"
                            >
                              <span className="font-semibold text-[#0A0E1A] dark:text-slate-200 truncate">
                                {it.sku}
                              </span>
                              <div className="text-right shrink-0">
                                <div className="font-black text-[#0A0E1A] dark:text-white">
                                  {fmtQty(it.qty)}
                                </div>
                                <div className="text-[9px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                                  {it.unit}
                                </div>
                              </div>
                            </div>
                          ))
                        )}
                      </div>

                      {/* Card Footer */}
                      <div className="px-3.5 py-2.5 border-t border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] flex items-center justify-between text-[11px] font-black">
                        <span className="text-[#6A4D1D] dark:text-[#E8C16D]">
                          Total Basket Qty.
                        </span>
                        <span className="text-[#0A0E1A] dark:text-white">
                          {fmtQty(basket.totalQty)}{" "}
                          <span className="text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                            {basket.unit}
                          </span>
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <Pagination
            page={safePage}
            totalPages={totalPages}
            totalRecords={activeList.length}
            total={activeList.length}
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
    </DashboardLayout>
  );
}
