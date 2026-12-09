"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Barcode, CheckCircle2, Printer, Send, X } from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import QcFilters, { QcColumnOption } from "./components/QcFilters";
import QcCompletedTable from "./components/QcCompletedTable";
import { QcSortConfig } from "./components/QcPendingTable";
import QcTakaHistoryModal from "./components/QcTakaHistoryModal";
import QcPrintLabelsModal from "./components/QcPrintLabelsModal";
import { QcFiltersState, QcPendingItem, QualityCheckRecord } from "./types/qc.types";
import { qcService } from "./services/qc.service";

const EDIT_ROUTE = "/dashboard/inventory/material/quality-check/edit";

const DEFAULT_COLUMNS: QcColumnOption[] = [
  { id: "no", label: "No.", visible: true },
  { id: "takaNo", label: "Taka / Packets No.", visible: true },
  { id: "sku", label: "Material SKU.", visible: true },
  { id: "originalQty", label: "Original Qty.", visible: true },
  { id: "passedQty", label: "QC Passed Qty.", visible: true },
  { id: "failedQty", label: "QC Failed Qty.", visible: true },
  { id: "originalRate", label: "Original Rate.", visible: true },
  { id: "finalRate", label: "Final Rate.", visible: true },
  { id: "partySource", label: "Party & Source.", visible: true },
  { id: "refNo", label: "Ref No.", visible: true },
  { id: "qcResult", label: "QC Result.", visible: true },
];

export default function QcCompletedPage() {
  const router = useRouter();
  const [items, setItems] = useState<QualityCheckRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [columns, setColumns] = useState<QcColumnOption[]>(DEFAULT_COLUMNS);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [lastSelectedCount, setLastSelectedCount] = useState(1);
  const [sortConfig, setSortConfig] = useState<QcSortConfig>({
    key: null,
    direction: null,
  });
  const [pinnedCols, setPinnedCols] = useState<
    Record<string, "left" | "right" | null>
  >({});
  const [showSumRow, setShowSumRow] = useState(true);
  const [historyRow, setHistoryRow] = useState<QualityCheckRecord | null>(null);
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [barcodeOpen, setBarcodeOpen] = useState(false);

  const [filters, setFilters] = useState<QcFiltersState>({
    category: "All",
    takaNo: "",
    refNo: "",
    isIssued: "All",
    qcType: "All",
    startDate: "",
    endDate: "",
    search: "",
    page: 1,
    limit: 10,
  });

  useEffect(() => {
    if (selectedIds.length > 0) {
      setLastSelectedCount(selectedIds.length);
    }
  }, [selectedIds.length]);

  const fetchCompleted = useCallback(async () => {
    try {
      setLoading(true);
      const res = await qcService.getCompleted(filters);
      setItems(res.data?.items || []);
      setTotal(res.data?.total || 0);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load completed quality checks");
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchCompleted();
  }, [fetchCompleted]);

  const sortedItems = useMemo(() => {
    if (!sortConfig.key || !sortConfig.direction) return items;
    const dir = sortConfig.direction === "asc" ? 1 : -1;
    const key = sortConfig.key;
    return [...items].sort((a, b) => {
      let va: string | number = "";
      let vb: string | number = "";
      switch (key) {
        case "takaNo":
          va = a.takaNo || "";
          vb = b.takaNo || "";
          break;
        case "sku":
          va = a.sku || "";
          vb = b.sku || "";
          break;
        case "originalQty":
          va = Number(a.originalQty) || 0;
          vb = Number(b.originalQty) || 0;
          break;
        case "passedQty":
          va = Number(a.passedQty) || 0;
          vb = Number(b.passedQty) || 0;
          break;
        case "failedQty":
          va = Number(a.failedQty) || 0;
          vb = Number(b.failedQty) || 0;
          break;
        case "originalRate":
          va = Number(a.originalRate) || 0;
          vb = Number(b.originalRate) || 0;
          break;
        case "finalRate":
          va = Number(a.finalRate) || 0;
          vb = Number(b.finalRate) || 0;
          break;
        case "partySource":
          va = a.source || "";
          vb = b.source || "";
          break;
        case "refNo":
          va = a.refNo || "";
          vb = b.refNo || "";
          break;
        case "qcResult":
          va = a.qcType || "";
          vb = b.qcType || "";
          break;
        default:
          return 0;
      }
      if (typeof va === "number" && typeof vb === "number") {
        return (va - vb) * dir;
      }
      return (
        String(va).localeCompare(String(vb), undefined, { numeric: true }) * dir
      );
    });
  }, [items, sortConfig]);

  const handleToggleSort = (key: string) => {
    setSortConfig((prev) => {
      if (prev.key !== key) return { key, direction: "asc" };
      if (prev.direction === "asc") return { key, direction: "desc" };
      return { key: null, direction: null };
    });
  };

  const historyAsPendingItem: QcPendingItem | null = useMemo(() => {
    if (!historyRow) return null;
    return {
      id: historyRow.id,
      takaNo: historyRow.takaNo,
      barcode: historyRow.barcode || undefined,
      materialId: historyRow.materialId,
      sku: historyRow.sku,
      color: historyRow.color || "",
      category: historyRow.category || "Fabric",
      unit: historyRow.unit || "MTR",
      qty: Number(historyRow.originalQty) || 0,
      rate: Number(historyRow.finalRate) || 0,
      width: Number(historyRow.width) || 0,
      gsm: Number(historyRow.gsm) || 0,
      source: historyRow.source,
      sourceId: historyRow.sourceId || undefined,
      partyName: historyRow.partyName || "-",
      refNo: historyRow.refNo || "-",
      refDate: historyRow.refDate || historyRow.qcDate,
      isIssued: Boolean(historyRow.isIssued),
    };
  }, [historyRow]);

  const hasActiveSorting = Boolean(sortConfig.key && sortConfig.direction);
  const hasActivePinning = Object.values(pinnedCols).some(Boolean);

  return (
    <DashboardLayout title="Quality Check - Completed">
      <div className="flex flex-col gap-3 sm:gap-4 font-sans w-full xl:h-[calc(100dvh-135px)] xl:min-h-[520px] xl:overflow-hidden">
        {/* Header Card */}
        <div className="shrink-0">
          <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
                <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
                  <CheckCircle2 className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
                </div>
                <div className="min-w-0 space-y-1.5">
                  <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black font-heading tracking-tight text-[#0A0E1A] dark:text-white">
                    Completed [ Quality Check ]
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                    Manage quality check records
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 w-full md:w-auto shrink-0">
                {barcodeOpen && (
                  <div className="relative flex-1 md:w-64 min-w-0 animate-in fade-in slide-in-from-right-2 duration-150">
                    <Barcode className="w-4 h-4 text-[#B88728] dark:text-[#E8C16D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input aria-label="Scan or enter barcode"
                      type="text"
                      autoFocus
                      value={filters.search}
                      onChange={(e) =>
                        setFilters((p) => ({
                          ...p,
                          search: e.target.value,
                          page: 1,
                        }))
                      }
                      placeholder="Scan or enter barcode..."
                      className="w-full h-10 sm:h-11 pl-10 pr-8 text-xs font-medium rounded-2xl border border-[#E8C16D] dark:border-[#E8C16D]/50 bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#E8C16D]/30"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setFilters((p) => ({ ...p, search: "", page: 1 }));
                        setBarcodeOpen(false);
                      }}
                      title="Close barcode search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setBarcodeOpen((prev) => !prev)}
                  title="Scan Barcode"
                  className={`inline-flex h-10 sm:h-11 w-12 shrink-0 items-center justify-center rounded-2xl border shadow-xs cursor-pointer transition-colors ${
                    barcodeOpen
                      ? "border-[#E8C16D] bg-[#E8C16D] text-[#0A0E1A]"
                      : "border-[#E8C16D]/60 bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] hover:bg-[#FDF2D1] dark:hover:bg-[#262014]"
                  }`}
                >
                  <Barcode className="w-5 h-5" />
                </button>
              </div>
            </div>
          </section>
        </div>

        {/* Filters */}
        <div className="shrink-0">
          <QcFilters
            category={filters.category}
            onCategoryChange={(cat) =>
              setFilters((p) => ({ ...p, category: cat, page: 1 }))
            }
            takaNo={filters.takaNo}
            onTakaNoChange={(v) =>
              setFilters((p) => ({ ...p, takaNo: v, page: 1 }))
            }
            refNo={filters.refNo}
            onRefNoChange={(v) =>
              setFilters((p) => ({ ...p, refNo: v, page: 1 }))
            }
            showIsIssuedFilter
            isIssued={filters.isIssued}
            onIsIssuedChange={(v) =>
              setFilters((p) => ({ ...p, isIssued: v, page: 1 }))
            }
            showQcTypeFilter
            qcType={filters.qcType || "All"}
            onQcTypeChange={(v) =>
              setFilters((p) => ({ ...p, qcType: v, page: 1 }))
            }
            startDate={filters.startDate}
            endDate={filters.endDate}
            onDateRangeChange={(s, e) =>
              setFilters((p) => ({ ...p, startDate: s, endDate: e, page: 1 }))
            }
            search={filters.search}
            onSearchChange={(v) =>
              setFilters((p) => ({ ...p, search: v, page: 1 }))
            }
            columns={columns}
            onToggleColumn={(colId) =>
              setColumns((prev) =>
                prev.map((c) =>
                  c.id === colId ? { ...c, visible: !c.visible } : c
                )
              )
            }
            onShowAllColumns={() =>
              setColumns((prev) => prev.map((c) => ({ ...c, visible: true })))
            }
            hasActiveSorting={hasActiveSorting}
            onClearAllSorting={() =>
              setSortConfig({ key: null, direction: null })
            }
            hasActivePinning={hasActivePinning}
            onResetAllPinning={() => setPinnedCols({})}
            showSumRow={showSumRow}
            onToggleSumRow={() => setShowSumRow((s) => !s)}
            onClearAllFilters={() =>
              setFilters({
                category: "All",
                takaNo: "",
                refNo: "",
                isIssued: "All",
                qcType: "All",
                startDate: "",
                endDate: "",
                search: "",
                page: 1,
                limit: filters.limit,
              })
            }
          />
        </div>

        {/* Table */}
        <QcCompletedTable
          items={sortedItems}
          loading={loading}
          columns={columns}
          selectedIds={selectedIds}
          onToggleSelect={(id) =>
            setSelectedIds((prev) =>
              prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
            )
          }
          onToggleSelectAll={() => {
            if (items.length > 0 && items.every((it) => selectedIds.includes(it.id))) {
              setSelectedIds([]);
            } else {
              setSelectedIds(items.map((it) => it.id));
            }
          }}
          showSumRow={showSumRow}
          sortConfig={sortConfig}
          onSortChange={(key, direction) => setSortConfig({ key, direction })}
          onToggleSort={handleToggleSort}
          pinnedCols={pinnedCols}
          onPinColumn={(key, side) =>
            setPinnedCols((prev) => ({ ...prev, [key]: side }))
          }
          onHideColumn={(key) =>
            setColumns((prev) =>
              prev.map((c) => (c.id === key ? { ...c, visible: false } : c))
            )
          }
          page={filters.page}
          limit={filters.limit}
          total={total}
          onPageChange={(p) => setFilters((prev) => ({ ...prev, page: p }))}
          onLimitChange={(l) =>
            setFilters((prev) => ({ ...prev, limit: l, page: 1 }))
          }
          onOpenHistory={(row) => setHistoryRow(row)}
          onEdit={(row) => router.push(`${EDIT_ROUTE}/${row.id}`)}
        />
      </div>

      {historyAsPendingItem && (
        <QcTakaHistoryModal
          isOpen={Boolean(historyRow)}
          item={historyAsPendingItem}
          onClose={() => setHistoryRow(null)}
        />
      )}

      {/* Centered Animated Floating Action Bar */}
      <div
        className={`fixed bottom-5 left-1/2 -translate-x-1/2 z-40 flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white/95 dark:bg-[#0F1626]/95 backdrop-blur-md p-2 shadow-2xl transition-all duration-200 ease-out max-w-[calc(100vw-24px)] ${
          selectedIds.length > 0
            ? "opacity-100 translate-y-0 scale-100 pointer-events-auto"
            : "opacity-0 translate-y-4 scale-95 pointer-events-none"
        }`}
      >
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#FEFAEE] dark:bg-[#080B11] border border-[#E7E0D2] dark:border-white/[0.08] text-xs font-bold text-[#0A0E1A] dark:text-white whitespace-nowrap">
          <span>
            {selectedIds.length > 0 ? selectedIds.length : lastSelectedCount}{" "}
            selected
          </span>
          <button
            type="button"
            onClick={() => setSelectedIds([])}
            title="Clear selection"
            className="text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            const selectedRows = items.filter((it) => selectedIds.includes(it.id));
            if (typeof window !== "undefined") {
              sessionStorage.setItem(
                "qc_prefill_debit_note",
                JSON.stringify(selectedRows)
              );
            }
            router.push("/dashboard/purchase/material/debit-note/return/new");
          }}
          className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-3.5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#080B11] hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] text-xs font-bold text-[#0A0E1A] dark:text-white cursor-pointer whitespace-nowrap"
        >
          <Send className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
          Debit Note
        </button>

        <button
          type="button"
          onClick={() => {
            const selectedRows = items.filter((it) => selectedIds.includes(it.id));
            if (typeof window !== "undefined") {
              sessionStorage.setItem(
                "qc_prefill_sales_challan",
                JSON.stringify(selectedRows)
              );
            }
            router.push("/dashboard/sales/sales-challan?fromQc=1");
          }}
          className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-3.5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#080B11] hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] text-xs font-bold text-[#0A0E1A] dark:text-white cursor-pointer whitespace-nowrap"
        >
          <Send className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
          Sales challan
        </button>

        <button
          type="button"
          onClick={() =>
            toast.info("Re-Mill Process Order page is not created yet.")
          }
          className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-3.5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#080B11] hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] text-xs font-bold text-[#0A0E1A] dark:text-white cursor-pointer whitespace-nowrap"
        >
          <Send className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
          Re-Mill Process Order
        </button>

        <button
          type="button"
          onClick={() => setPrintModalOpen(true)}
          className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-4 rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] active:scale-[0.98] text-xs font-bold text-[#0A0E1A] shadow-sm cursor-pointer whitespace-nowrap"
        >
          <Printer className="w-3.5 h-3.5" />
          Print
        </button>
      </div>

      {printModalOpen && (
        <QcPrintLabelsModal
          isOpen={printModalOpen}
          items={items.filter((it) => selectedIds.includes(it.id))}
          onClose={() => setPrintModalOpen(false)}
        />
      )}
    </DashboardLayout>
  );
}
