"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { PackagePlus } from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import ThemeSelectDropdown, { ThemeSelectOption } from "@/components/ui/ThemeSelectDropdown";
import QcPrintLabelsModal from "../QualityCheck/components/QcPrintLabelsModal";
import { QualityCheckRecord } from "../QualityCheck/types/qc.types";
import OpeningStockFilters, {
  OpeningStockColumnOption,
} from "./components/OpeningStockFilters";
import OpeningStockTable, {
  OpeningStockSortConfig,
} from "./components/OpeningStockTable";
import OpeningStockDetailsModal from "./components/OpeningStockDetailsModal";
import {
  MaterialOpeningStockItem,
  OpeningStockDetailEntry,
  OpeningStockFiltersState,
  OpeningStockStaffUser,
} from "./types/openingStock.types";
import { openingStockService } from "./services/openingStock.service";

const DEFAULT_COLUMNS: OpeningStockColumnOption[] = [
  { id: "no", label: "No.", visible: true },
  { id: "sku", label: "Material SKU.", visible: true },
  { id: "manufacturingGroup", label: "Manufacturing Group.", visible: true },
  { id: "openingStock", label: "Opening Stock.", visible: true },
  { id: "unit", label: "Unit.", visible: true },
  { id: "rate", label: "Rate.", visible: true },
  { id: "amount", label: "Amount.", visible: true },
  { id: "detail", label: "Detail.", visible: true },
];

export default function MaterialOpeningStockPage() {
  const router = useRouter();
  const [items, setItems] = useState<MaterialOpeningStockItem[]>([]);
  const [total, setTotal] = useState(0);
  const [groups, setGroups] = useState<string[]>([]);
  const [units, setUnits] = useState<string[]>(["Pcs", "Roll", "Mtr", "Kg"]);
  const [staffUsers, setStaffUsers] = useState<OpeningStockStaffUser[]>([]);
  const [checkedBy, setCheckedBy] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [dirtyIds, setDirtyIds] = useState<Record<string, boolean>>({});

  const [columns, setColumns] = useState<OpeningStockColumnOption[]>(DEFAULT_COLUMNS);
  const [sortConfig, setSortConfig] = useState<OpeningStockSortConfig>({
    key: null,
    direction: null,
  });
  const [pinnedCols, setPinnedCols] = useState<
    Record<string, "left" | "right" | null>
  >({});
  const [showSumRow, setShowSumRow] = useState(false);

  const [detailRow, setDetailRow] = useState<MaterialOpeningStockItem | null>(null);
  const [printRow, setPrintRow] = useState<MaterialOpeningStockItem | null>(null);

  const [filters, setFilters] = useState<OpeningStockFiltersState>({
    mode: "pending",
    search: "",
    group: "All",
    page: 1,
    limit: 10,
  });

  const fetchItems = useCallback(async () => {
    try {
      setLoading(true);
      const res = await openingStockService.getOpeningStocks(filters);
      setItems(res.data?.items || []);
      setDirtyIds({});
      setTotal(res.data?.total || 0);
      if (Array.isArray(res.data?.groups)) setGroups(res.data.groups);
      if (Array.isArray(res.data?.units) && res.data.units.length > 0) {
        setUnits(res.data.units);
      }
      if (Array.isArray(res.data?.staffUsers)) {
        setStaffUsers(res.data.staffUsers);
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to load opening stock");
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  const sortedItems = useMemo(() => {
    if (!sortConfig.key || !sortConfig.direction) return items;
    const dir = sortConfig.direction === "asc" ? 1 : -1;
    const key = sortConfig.key;
    return [...items].sort((a, b) => {
      let va: string | number = "";
      let vb: string | number = "";
      switch (key) {
        case "sku":
          va = a.sku || "";
          vb = b.sku || "";
          break;
        case "manufacturingGroup":
          va = a.manufacturingGroup || "";
          vb = b.manufacturingGroup || "";
          break;
        case "openingStock":
          va = Number(a.openingStock) || 0;
          vb = Number(b.openingStock) || 0;
          break;
        case "unit":
          va = a.unit || "";
          vb = b.unit || "";
          break;
        case "rate":
          va = Number(a.rate) || 0;
          vb = Number(b.rate) || 0;
          break;
        case "amount":
          va = Number(a.amount) || 0;
          vb = Number(b.amount) || 0;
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

  const handleChangeRow = (
    id: string,
    patch: Partial<MaterialOpeningStockItem>
  ) => {
    setItems((prev) =>
      prev.map((row) => (row.id === id ? { ...row, ...patch } : row))
    );
    setDirtyIds((prev) => ({ ...prev, [id]: true }));
  };

  const handleSaveDetailModal = (data: {
    details: OpeningStockDetailEntry[];
    totalQty: number;
    rate: number;
  }) => {
    if (!detailRow) return;
    const nextQty = data.totalQty > 0 ? data.totalQty : detailRow.openingStock;
    const nextRate = data.rate > 0 ? data.rate : detailRow.rate;
    handleChangeRow(detailRow.id, {
      details: data.details,
      openingStock: nextQty,
      rate: nextRate,
      amount: Math.round(nextQty * nextRate * 100) / 100,
    });
    setDetailRow(null);
  };

  const handleSaveRow = async (row: MaterialOpeningStockItem) => {
    try {
      setSavingId(row.id);
      if (filters.mode === "pending") {
        await openingStockService.saveOpeningStock({
          ...row,
          checkedBy: checkedBy || row.checkedBy || "",
        });
        toast.success(`Saved opening stock for ${row.sku}`);
      } else {
        await openingStockService.updateOpeningStock(row.id, {
          ...row,
          checkedBy: checkedBy || row.checkedBy || "",
        });
        toast.success(`Updated opening stock for ${row.sku}`);
      }
      setDirtyIds((prev) => {
        const next = { ...prev };
        delete next[row.id];
        return next;
      });
      fetchItems();
    } catch (err: any) {
      toast.error(err?.message || "Failed to save opening stock");
    } finally {
      setSavingId(null);
    }
  };

  const handleDeleteRow = async (row: MaterialOpeningStockItem) => {
    try {
      await openingStockService.deleteOpeningStock(row.id);
      toast.success(`Removed ${row.sku} from completed`);
      fetchItems();
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete opening stock");
    }
  };

  const staffOptions: ThemeSelectOption[] = useMemo(
    () =>
      staffUsers.map((u) => ({
        value: u.fullName || u.username,
        label: u.fullName || u.username,
      })),
    [staffUsers]
  );

  const printAsQcRecord: QualityCheckRecord[] = useMemo(() => {
    if (!printRow) return [];
    return [
      {
        id: printRow.id,
        qcNo: printRow.sku,
        qcDate: new Date().toISOString(),
        status: "COMPLETED",
        source: "Opening Stock",
        takaNo: printRow.sku,
        barcode: printRow.sku,
        sku: printRow.sku,
        category: printRow.manufacturingGroup || "Fabric",
        unit: printRow.unit || "PCS",
        partyName: "Opening Stock",
        qcType: "Reduce",
        originalQty: printRow.openingStock,
        originalRate: printRow.rate,
        passedQty: printRow.openingStock,
        failedQty: 0,
        shortQty: 0,
        rejectQty: 0,
        finalRate: printRow.rate,
        width: 0,
        gsm: 0,
        isIssued: false,
      },
    ];
  }, [printRow]);

  const hasActiveSorting = Boolean(sortConfig.key && sortConfig.direction);
  const hasActivePinning = Object.values(pinnedCols).some(Boolean);

  return (
    <DashboardLayout title="Set Opening Stock [ Material ]">
      <div className="flex flex-col gap-3 sm:gap-4 font-sans w-full xl:h-[calc(100dvh-135px)] xl:min-h-[520px] xl:overflow-hidden">
        {/* Header Card */}
        <div className="shrink-0">
          <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
                <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
                  <PackagePlus className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
                </div>
                <div className="min-w-0 space-y-1.5">
                  <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black font-heading tracking-tight text-[#0A0E1A] dark:text-white">
                    Set Opening Stock [ Material ]
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                    Manage material opening stock
                  </p>
                </div>
              </div>

              {/* Pending / Completed Segmented Toggle */}
              <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-[#FEFAEE] dark:bg-[#080B11] border border-[#E7E0D2] dark:border-white/[0.08] self-start md:self-auto shrink-0">
                {(["pending", "completed"] as const).map((m) => {
                  const active = filters.mode === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() =>
                        setFilters((p) => ({ ...p, mode: m, page: 1 }))
                      }
                      className={`px-4 py-2 rounded-xl text-xs font-bold capitalize transition-all cursor-pointer ${
                        active
                          ? "bg-[#E8C16D] text-[#0A0E1A] shadow-xs"
                          : "text-slate-600 dark:text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white"
                      }`}
                    >
                      {m}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        </div>

        {/* Filters */}
        <div className="shrink-0">
          <OpeningStockFilters
            search={filters.search}
            onSearchChange={(v) =>
              setFilters((p) => ({ ...p, search: v, page: 1 }))
            }
            group={filters.group}
            onGroupChange={(v) =>
              setFilters((p) => ({ ...p, group: v, page: 1 }))
            }
            groups={groups}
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
              setFilters((p) => ({
                ...p,
                search: "",
                group: "All",
                page: 1,
              }))
            }
          />
        </div>

        {/* Table */}
        <OpeningStockTable
          mode={filters.mode}
          items={sortedItems}
          loading={loading}
          units={units}
          columns={columns}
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
          onChangeRow={handleChangeRow}
          onOpenDetail={(row) => setDetailRow(row)}
          onSaveRow={handleSaveRow}
          onDeleteRow={handleDeleteRow}
          onPrintRow={(row) => setPrintRow(row)}
          savingId={savingId}
          dirtyIds={dirtyIds}
        />

        {/* Footer Card: Checked By */}
        <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 sm:p-4 shadow-sm">
          <div className="flex flex-wrap items-center gap-2.5">
            <label className="text-xs font-bold text-[#0A0E1A] dark:text-slate-200 whitespace-nowrap">
              Checked By
            </label>
            <div className="w-full sm:w-52">
              <ThemeSelectDropdown
                value={checkedBy}
                onChange={setCheckedBy}
                options={staffOptions}
                placeholder="Select ..."
                className="w-full"
                buttonClassName="w-full h-10 sm:h-11 px-3.5 text-xs rounded-2xl border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11]"
                menuClassName="w-full min-w-[220px]"
                usePortal
              />
            </div>
          </div>
        </section>
      </div>

      {detailRow && (
        <OpeningStockDetailsModal
          isOpen={Boolean(detailRow)}
          item={detailRow}
          onClose={() => setDetailRow(null)}
          onPrint={
            filters.mode === "completed"
              ? () =>
                  router.push(
                    "/dashboard/inventory/material/quality-check/completed"
                  )
              : undefined
          }
          onSave={handleSaveDetailModal}
        />
      )}

      {printRow && (
        <QcPrintLabelsModal
          isOpen={Boolean(printRow)}
          items={printAsQcRecord}
          onClose={() => setPrintRow(null)}
        />
      )}
    </DashboardLayout>
  );
}
