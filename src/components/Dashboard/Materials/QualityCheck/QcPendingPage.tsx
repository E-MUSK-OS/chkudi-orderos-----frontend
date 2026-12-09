"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Clock, Plus, Save, X } from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import QcFilters, { QcColumnOption } from "./components/QcFilters";
import QcPendingTable, { QcSortConfig } from "./components/QcPendingTable";
import BatchQualityCheckModal from "./components/BatchQualityCheckModal";
import QcTakaHistoryModal from "./components/QcTakaHistoryModal";
import { QcFiltersState, QcPendingItem } from "./types/qc.types";
import { qcService } from "./services/qc.service";

const CHECK_ROUTE = "/dashboard/inventory/material/quality-check/check";

const DEFAULT_COLUMNS: QcColumnOption[] = [
  { id: "no", label: "No.", visible: true },
  { id: "takaNo", label: "Taka / Packets No.", visible: true },
  { id: "sku", label: "Material SKU.", visible: true },
  { id: "qty", label: "Qty.", visible: true },
  { id: "rate", label: "Rate.", visible: true },
  { id: "partySource", label: "Party & Source.", visible: true },
  { id: "refNo", label: "Ref No.", visible: true },
];

export default function QcPendingPage() {
  const router = useRouter();
  const [items, setItems] = useState<QcPendingItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [columns, setColumns] = useState<QcColumnOption[]>(DEFAULT_COLUMNS);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [sortConfig, setSortConfig] = useState<QcSortConfig>({
    key: null,
    direction: null,
  });
  const [pinnedCols, setPinnedCols] = useState<
    Record<string, "left" | "right" | null>
  >({});
  const [showSumRow, setShowSumRow] = useState(false);
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [historyItem, setHistoryItem] = useState<QcPendingItem | null>(null);
  const [accepting, setAccepting] = useState(false);
  const [lastSelectedCount, setLastSelectedCount] = useState(1);

  useEffect(() => {
    if (selectedIds.length > 0) {
      setLastSelectedCount(selectedIds.length);
    }
  }, [selectedIds.length]);

  const [filters, setFilters] = useState<QcFiltersState>({
    category: "All",
    takaNo: "",
    refNo: "",
    isIssued: "All",
    startDate: "",
    endDate: "",
    search: "",
    page: 1,
    limit: 10,
  });

  const fetchPending = useCallback(async () => {
    try {
      setLoading(true);
      const res = await qcService.getPending(filters);
      setItems(res.data?.items || []);
      setTotal(res.data?.total || 0);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load pending quality checks");
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchPending();
  }, [fetchPending]);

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
        case "qty":
          va = Number(a.qty) || 0;
          vb = Number(b.qty) || 0;
          break;
        case "rate":
          va = Number(a.rate) || 0;
          vb = Number(b.rate) || 0;
          break;
        case "partySource":
          va = a.source || "";
          vb = b.source || "";
          break;
        case "refNo":
          va = a.refNo || "";
          vb = b.refNo || "";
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

  const handleOpenCheck = (item: QcPendingItem) => {
    if (typeof window !== "undefined") {
      sessionStorage.setItem("qc_pending_item", JSON.stringify(item));
    }
    router.push(CHECK_ROUTE);
  };

  const handleAcceptSelectedQc = async () => {
    const selectedItems = items.filter((it) => selectedIds.includes(it.id));
    if (selectedItems.length === 0) return;
    try {
      setAccepting(true);
      await qcService.createBatchQc(
        selectedItems.map((r) => ({
          source: r.source,
          sourceId: r.sourceId,
          takaNo: r.takaNo,
          barcode: r.barcode,
          materialId: r.materialId,
          sku: r.sku,
          color: r.color,
          category: r.category,
          unit: r.unit,
          partyName: r.partyName,
          refNo: r.refNo,
          refDate: r.refDate,
          qcType: "Reduce",
          originalQty: r.qty,
          originalRate: r.rate,
          passedQty: r.qty,
          failedQty: 0,
          shortQty: 0,
          finalRate: r.rate,
          width: r.width,
          gsm: r.gsm,
          isIssued: r.isIssued,
        }))
      );
      toast.success(`Accepted QC for ${selectedItems.length} item(s)`);
      setSelectedIds([]);
      fetchPending();
    } catch (err: any) {
      toast.error(err?.message || "Failed to accept selected QC items");
    } finally {
      setAccepting(false);
    }
  };

  const hasActiveSorting = Boolean(sortConfig.key && sortConfig.direction);
  const hasActivePinning = Object.values(pinnedCols).some(Boolean);

  return (
    <DashboardLayout title="Quality Check - Pending">
      <div className="flex flex-col gap-3 sm:gap-4 font-sans w-full xl:h-[calc(100dvh-135px)] xl:min-h-[520px] xl:overflow-hidden">
        {/* Header Card */}
        <div className="shrink-0">
          <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
                <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
                  <Clock className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
                </div>
                <div className="min-w-0 space-y-1.5">
                  <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black font-heading tracking-tight text-[#0A0E1A] dark:text-white">
                    Pending [ Quality Check ]
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                    Manage quality check records
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full md:w-auto shrink-0">
                <button
                  type="button"
                  onClick={() => setBatchModalOpen(true)}
                  className="inline-flex w-full md:w-auto min-h-[40px] min-[425px]:h-11 items-center justify-center gap-2 rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] active:scale-[0.97] px-4 sm:px-6 text-xs sm:text-sm font-bold text-[#0A0E1A] transition-all shadow-sm cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Quality Check in Batch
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
            isIssued={filters.isIssued}
            onIsIssuedChange={(v) =>
              setFilters((p) => ({ ...p, isIssued: v, page: 1 }))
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
        <QcPendingTable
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
          onOpenHistory={(item) => setHistoryItem(item)}
          onOpenCheck={handleOpenCheck}
        />
      </div>

      {historyItem && (
        <QcTakaHistoryModal
          isOpen={Boolean(historyItem)}
          item={historyItem}
          onClose={() => setHistoryItem(null)}
        />
      )}

      {batchModalOpen && (
        <BatchQualityCheckModal
          isOpen={batchModalOpen}
          onClose={() => setBatchModalOpen(false)}
          onSaved={() => {
            setBatchModalOpen(false);
            fetchPending();
          }}
        />
      )}

      <div
        className={`fixed bottom-5 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white/95 dark:bg-[#0F1626]/95 backdrop-blur-md p-2 shadow-2xl transition-all duration-200 ease-out ${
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
          disabled={accepting}
          onClick={handleAcceptSelectedQc}
          className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-4 rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] active:scale-[0.98] text-xs font-bold text-[#0A0E1A] shadow-sm cursor-pointer disabled:opacity-50 whitespace-nowrap"
        >
          <Save className="w-3.5 h-3.5" />
          <span>{accepting ? "Saving..." : "Accept QC"}</span>
        </button>
      </div>
    </DashboardLayout>
  );
}
