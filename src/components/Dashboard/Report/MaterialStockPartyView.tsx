"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Search,
  Copy,
  Check,
  Loader2,
  Package,
  Filter,
  Columns3,
  Boxes,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import Pagination from "@/components/ui/Pagination";
import { API_BASE_URL } from "@/lib/config";
import {
  getMaterialPartyStock,
  type MaterialPartyStockRow,
  type MaterialPartyStockTotals,
} from "./services/materialPartyStock.service";

const EMPTY_TOTALS: MaterialPartyStockTotals = {
  count: 0,
  totalGrn: 0,
  totalRgrn: 0,
  totalIssue: 0,
  totalReturn: 0,
  totalStn: 0,
  totalRstn: 0,
  totalCuttingReturn: 0,
  totalStock: 0,
};

type ColKey = "grn" | "issue" | "transfer" | "cutting" | "stock";

const COLUMN_OPTIONS: Array<{ key: ColKey; label: string }> = [
  { key: "grn", label: "GRN & RGRN." },
  { key: "issue", label: "Material Issue & Return." },
  { key: "transfer", label: "Stock Transfer." },
  { key: "cutting", label: "Cutting." },
  { key: "stock", label: "Current Stock." },
];

function fmtQty(n: number) {
  const num = Number(n || 0);
  if (!Number.isFinite(num)) return "0";
  return Number.isInteger(num) ? String(num) : String(Number(num.toFixed(2)));
}

function resolveImgSrc(raw?: string) {
  if (!raw) return "";
  if (raw.startsWith("http") || raw.startsWith("data:")) return raw;
  const base = API_BASE_URL.replace(/\/api\/?$/, "");
  return raw.startsWith("/") ? `${base}${raw}` : `${base}/${raw}`;
}

function ImgThumb({ src, alt }: { src?: string; alt: string }) {
  const [broken, setBroken] = useState(false);
  const url = resolveImgSrc(src);
  if (!url || broken) {
    return (
      <div className="w-10 h-10 rounded-full border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F3] dark:bg-[#080B11] flex items-center justify-center text-[10px] font-bold text-slate-600 dark:text-slate-300 shrink-0">
        IMG
      </div>
    );
  }
  return (
    <img
      src={url}
      alt={alt}
      onError={() => setBroken(true)}
      className="w-10 h-10 rounded-full object-cover border border-[#E7E0D2] dark:border-white/[0.12] shrink-0"
    />
  );
}

export default function MaterialStockPartyView() {
  const [materialSku, setMaterialSku] = useState("");
  const [globalSearch, setGlobalSearch] = useState("");
  const [rows, setRows] = useState<MaterialPartyStockRow[]>([]);
  const [totals, setTotals] = useState<MaterialPartyStockTotals>(EMPTY_TOTALS);
  const [isLoading, setIsLoading] = useState(true);
  const [copiedText, setCopiedText] = useState<string | null>(null);

  const [visibleCols, setVisibleCols] = useState<Record<ColKey, boolean>>({
    grn: true,
    issue: true,
    transfer: true,
    cutting: true,
    stock: true,
  });
  const [colsOpen, setColsOpen] = useState(false);
  const colsRef = useRef<HTMLDivElement>(null);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (colsRef.current && !colsRef.current.contains(e.target as Node)) {
        setColsOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await getMaterialPartyStock({
        materialSku: materialSku || undefined,
        globalSearch: globalSearch || undefined,
      });
      setRows(res.rows || []);
      setTotals(res.totals || EMPTY_TOTALS);
      setPage(1);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load job work stock");
    } finally {
      setIsLoading(false);
    }
  }, [materialSku, globalSearch]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadData();
    }, 200);
    return () => clearTimeout(t);
  }, [loadData]);

  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const safePage = Math.min(page, totalPages);

  const pagedRows = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return rows.slice(start, start + pageSize);
  }, [rows, safePage, pageSize]);

  const handleCopy = (text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedText(text);
    setTimeout(() => setCopiedText(null), 1200);
  };

  const activeColCount =
    3 +
    (visibleCols.grn ? 1 : 0) +
    (visibleCols.issue ? 1 : 0) +
    (visibleCols.transfer ? 1 : 0) +
    (visibleCols.cutting ? 1 : 0) +
    (visibleCols.stock ? 1 : 0);

  return (
    <DashboardLayout title="Stock Report [ Job Work ]">
      <div className="h-[calc(100vh-140px)] flex flex-col gap-3 overflow-hidden w-full">
        {/* Top Header Card */}
        <section className="shrink-0 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] px-4 sm:px-5 py-3.5 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-xl font-black text-[#0A0E1A] dark:text-white tracking-tight">
              Stock Report [ Job Work ]
            </h1>
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mt-0.5">
              Job Work Stock Report.
            </p>
          </div>
        </section>

        {/* Filter Bar Card */}
        <section className="shrink-0 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] px-4 py-2.5 shadow-sm flex flex-wrap items-center gap-2.5">
          <div className="w-8 h-8 rounded-full border border-[#E8C16D]/40 bg-[#FEFAEE] dark:bg-[#E8C16D]/10 flex items-center justify-center text-[#6A4D1D] dark:text-[#E8C16D] shrink-0">
            <Filter className="w-3.5 h-3.5" />
          </div>

          <div className="relative w-44 sm:w-52">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={materialSku}
              onChange={(e) => setMaterialSku(e.target.value)}
              placeholder="Material SKU"
              className="h-9 w-full rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] pl-8 pr-3 text-xs font-bold text-[#0A0E1A] dark:text-white placeholder:text-slate-500 outline-none focus:border-[#E8C16D]"
            />
          </div>

          <div className="ml-auto flex items-center gap-2">
            <div className="relative w-44 sm:w-52">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Global search..."
                className="h-9 w-full rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F3] dark:bg-[#080B11] pl-8 pr-3 text-xs font-bold text-[#0A0E1A] dark:text-white placeholder:text-slate-500 outline-none focus:border-[#E8C16D]"
              />
            </div>

            {/* Columns Dropdown */}
            <div className="relative" ref={colsRef}>
              <button
                type="button"
                onClick={() => setColsOpen((v) => !v)}
                className={`h-9 px-3.5 rounded-full border bg-[#FAF8F3] dark:bg-[#080B11] text-xs font-bold text-[#0A0E1A] dark:text-white inline-flex items-center gap-1.5 cursor-pointer hover:border-[#E8C16D] ${
                  colsOpen
                    ? "border-[#E8C16D]"
                    : "border-[#E7E0D2] dark:border-white/[0.1]"
                }`}
              >
                <Columns3 className="w-3.5 h-3.5" />
                <span>Columns</span>
              </button>

              {colsOpen && (
                <div className="absolute right-0 mt-1.5 w-56 rounded-xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#0F1626] shadow-2xl p-2 z-30">
                  <div className="px-2 py-1.5 text-xs font-black text-[#0A0E1A] dark:text-white border-b border-[#E7E0D2]/70 dark:border-white/[0.08] mb-1">
                    Toggle Columns
                  </div>
                  <div className="px-2 py-1 text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                    General
                  </div>
                  <div className="max-h-96 overflow-y-auto space-y-0.5 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
                    {COLUMN_OPTIONS.map((col) => {
                      const isChecked = visibleCols[col.key];
                      return (
                        <button
                          key={col.key}
                          type="button"
                          onClick={() =>
                            setVisibleCols((prev) => ({
                              ...prev,
                              [col.key]: !prev[col.key],
                            }))
                          }
                          className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-lg text-left text-xs font-semibold text-[#0A0E1A] dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
                        >
                          <span className="w-4 h-4 flex items-center justify-center text-[#6A4D1D] dark:text-[#E8C16D]">
                            {isChecked ? <Check className="w-3.5 h-3.5" /> : null}
                          </span>
                          <span className="truncate">{col.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Main Table Card */}
        <section className="flex-1 min-h-0 flex flex-col rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden">
          <div className="flex-1 min-h-0 overflow-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
            <table className="w-full min-w-[1050px] border-collapse text-left">
              <thead className="sticky top-0 z-10 border-b border-[#F5E6BE] bg-[#FEFAEE] text-[11px] sm:text-xs font-bold tracking-wide text-[#6A4D1D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-[#E8C16D] whitespace-nowrap">
                <tr>
                  <th className="w-14 px-4 py-3 text-center">No.</th>
                  <th className="w-14 px-2 py-3"></th>
                  <th className="min-w-[260px] px-4 py-3">SKUs &amp; Group.</th>
                  {visibleCols.grn && <th className="min-w-[160px] px-4 py-3">GRN &amp; RGRN.</th>}
                  {visibleCols.issue && (
                    <th className="min-w-[200px] px-4 py-3">Material Issue &amp; Return.</th>
                  )}
                  {visibleCols.transfer && (
                    <th className="min-w-[170px] px-4 py-3">Stock Transfer.</th>
                  )}
                  {visibleCols.cutting && <th className="min-w-[150px] px-4 py-3">Cutting.</th>}
                  {visibleCols.stock && (
                    <th className="min-w-[160px] px-4 py-3">
                      <span className="inline-flex items-center gap-1.5">
                        <Boxes className="w-3.5 h-3.5" />
                        <span>Current Stock.</span>
                      </span>
                    </th>
                  )}
                </tr>
              </thead>

              <tbody className="divide-y divide-[#F0EAE0] text-xs text-[#0A0E1A] dark:divide-white/[0.06] dark:text-slate-100">
                {isLoading ? (
                  <tr>
                    <td colSpan={activeColCount} className="py-16 text-center">
                      <Loader2 className="h-5 w-5 animate-spin inline text-[#B88728] dark:text-[#E8C16D]" />
                    </td>
                  </tr>
                ) : pagedRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={activeColCount}
                      className="py-16 text-center font-medium text-slate-600 dark:text-slate-400"
                    >
                      <Package className="w-8 h-8 mx-auto opacity-40 mb-2" />
                      <p>No job work stock records found</p>
                    </td>
                  </tr>
                ) : (
                  pagedRows.map((row, idx) => (
                    <tr
                      key={row.sku}
                      className="hover:bg-[#FAF8F3]/70 dark:hover:bg-white/[0.02] transition-colors"
                    >
                      <td className="px-4 py-3 text-center font-bold text-slate-600 dark:text-slate-300">
                        {(safePage - 1) * pageSize + idx + 1}
                      </td>
                      <td className="px-2 py-3">
                        <ImgThumb src={row.imageUrl} alt={row.sku} />
                      </td>
                      <td className="px-4 py-3">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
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
                          <div className="flex items-center gap-1.5 text-[11px]">
                            <span className="font-medium text-slate-600 dark:text-slate-400">
                              Master SKU.
                            </span>
                            <span className="font-bold text-[#0A0E1A] dark:text-slate-200">
                              {row.masterSku}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopy(row.masterSku)}
                              className="text-slate-400 hover:text-[#E8C16D] cursor-pointer"
                            >
                              {copiedText === row.masterSku ? (
                                <Check className="w-3 h-3 text-emerald-500" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                            </button>
                          </div>
                          <div className="flex items-center gap-1.5 text-[11px] pt-0.5">
                            <span className="font-medium text-slate-600 dark:text-slate-400">
                              Category.
                            </span>
                            <span className="font-bold text-[#0A0E1A] dark:text-slate-200">
                              {row.category} -
                            </span>
                            <span className="px-2 py-0.5 rounded-full border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F3] dark:bg-white/[0.06] text-[10px] font-bold text-[#0A0E1A] dark:text-slate-200">
                              {row.issueMode}
                            </span>
                          </div>
                        </div>
                      </td>

                      {visibleCols.grn && (
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-between gap-3 text-[11px]">
                            <span className="text-slate-600 dark:text-slate-400">GRN Qty.</span>
                            <span className="font-bold text-emerald-600 dark:text-emerald-400">
                              {fmtQty(row.grnQty)}
                            </span>
                          </div>
                        </td>
                      )}

                      {visibleCols.issue && (
                        <td className="px-4 py-3 space-y-1">
                          <div className="flex items-center justify-between gap-3 text-[11px]">
                            <span className="text-slate-600 dark:text-slate-400">
                              Material Issue Qty.
                            </span>
                            <span className="font-bold text-rose-600 dark:text-rose-400">
                              {fmtQty(row.issueQty)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-3 text-[11px]">
                            <span className="text-slate-600 dark:text-slate-400">
                              Material Return Qty.
                            </span>
                            <span className="font-bold text-emerald-600 dark:text-emerald-400">
                              {fmtQty(row.returnQty)}
                            </span>
                          </div>
                        </td>
                      )}

                      {visibleCols.transfer && (
                        <td className="px-4 py-3 space-y-1">
                          <div className="flex items-center justify-between gap-3 text-[11px]">
                            <span className="text-slate-600 dark:text-slate-400">STN Qty.</span>
                            <span className="font-bold text-rose-600 dark:text-rose-400">
                              {fmtQty(row.stnQty)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-3 text-[11px]">
                            <span className="text-slate-600 dark:text-slate-400">RSTN Qty.</span>
                            <span className="font-bold text-emerald-600 dark:text-emerald-400">
                              {fmtQty(row.rstnQty)}
                            </span>
                          </div>
                        </td>
                      )}

                      {visibleCols.cutting && (
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-between gap-3 text-[11px]">
                            <span className="text-slate-600 dark:text-slate-400">Return Qty.</span>
                            <span className="font-bold text-emerald-600 dark:text-emerald-400">
                              {fmtQty(row.cuttingReturnQty)}
                            </span>
                          </div>
                        </td>
                      )}

                      {visibleCols.stock && (
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-between gap-3 text-xs">
                            <span className="text-[11px] text-slate-600 dark:text-slate-400">
                              Stock.
                            </span>
                            <span className="font-black text-emerald-600 dark:text-emerald-400">
                              {fmtQty(row.currentStock)} {row.unit}
                            </span>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>

              {!isLoading && (
                <tfoot className="sticky bottom-0 z-10 border-t border-[#E7E0D2] bg-[#FEFAEE] text-[11px] font-black text-[#0A0E1A] dark:border-white/[0.1] dark:bg-[#080B11] dark:text-white">
                  <tr>
                    <td colSpan={3} className="px-4 py-3 text-xs text-[#6A4D1D] dark:text-[#E8C16D]">
                      Total. {totals.count}
                    </td>

                    {visibleCols.grn && (
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-slate-600 dark:text-slate-300">Total GRN:</span>
                          <span className="text-rose-600 dark:text-rose-400">
                            {fmtQty(totals.totalGrn)}
                          </span>
                        </div>
                      </td>
                    )}

                    {visibleCols.issue && (
                      <td className="px-4 py-3 space-y-0.5">
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-slate-600 dark:text-slate-300">
                            Total Material Issue:
                          </span>
                          <span className="text-rose-600 dark:text-rose-400">
                            {fmtQty(totals.totalIssue)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-slate-600 dark:text-slate-300">
                            Total Material Return:
                          </span>
                          <span className="text-rose-600 dark:text-rose-400">
                            {fmtQty(totals.totalReturn)}
                          </span>
                        </div>
                      </td>
                    )}

                    {visibleCols.transfer && (
                      <td className="px-4 py-3 space-y-0.5">
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-slate-600 dark:text-slate-300">Total STN:</span>
                          <span className="text-rose-600 dark:text-rose-400">
                            {fmtQty(totals.totalStn)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-slate-600 dark:text-slate-300">Total RSTN:</span>
                          <span className="text-rose-600 dark:text-rose-400">
                            {fmtQty(totals.totalRstn)}
                          </span>
                        </div>
                      </td>
                    )}

                    {visibleCols.cutting && (
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-slate-600 dark:text-slate-300">Total Return:</span>
                          <span className="text-rose-600 dark:text-rose-400">
                            {fmtQty(totals.totalCuttingReturn)}
                          </span>
                        </div>
                      </td>
                    )}

                    {visibleCols.stock && (
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-slate-600 dark:text-slate-300">Total:</span>
                          <span className="text-rose-600 dark:text-rose-400">
                            {fmtQty(totals.totalStock)}
                          </span>
                        </div>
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
            totalRecords={rows.length}
            total={rows.length}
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
