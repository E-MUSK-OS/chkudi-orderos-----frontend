"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Undo2 } from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import MrnFilters, { MrnColumnOption } from "./components/MrnFilters";
import MrnTable, { MrnSortConfig } from "./components/MrnTable";
import { MaterialReturnNote, MrnFiltersState } from "./types/mrn.types";
import { mrnService } from "./services/mrn.service";

const BASE_ROUTE = "/dashboard/inventory/material/mrn";

const DEFAULT_COLUMNS: MrnColumnOption[] = [
  { id: "no", label: "No.", visible: true },
  { id: "mrnNo", label: "MRN No.", visible: true },
  { id: "date", label: "Date.", visible: true },
  { id: "partyName", label: "Party Name.", visible: true },
  { id: "department", label: "Department.", visible: true },
  { id: "returnQty", label: "Return Qty.", visible: true },
  { id: "totalAmount", label: "Total Amount.", visible: true },
  { id: "preparedBy", label: "Prepared By.", visible: true },
];

export default function MrnPage() {
  const router = useRouter();
  const [notes, setNotes] = useState<MaterialReturnNote[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [columns, setColumns] = useState<MrnColumnOption[]>(DEFAULT_COLUMNS);
  const [sortConfig, setSortConfig] = useState<MrnSortConfig>({
    key: null,
    direction: null,
  });
  const [pinnedCols, setPinnedCols] = useState<
    Record<string, "left" | "right" | null>
  >({});
  const [showSumRow, setShowSumRow] = useState(false);

  const [filters, setFilters] = useState<MrnFiltersState>({
    party: "",
    department: "All",
    startDate: "",
    endDate: "",
    search: "",
    page: 1,
    limit: 10,
  });

  const [deleteTarget, setDeleteTarget] = useState<MaterialReturnNote | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchNotes = useCallback(async () => {
    try {
      setLoading(true);
      const res = await mrnService.getMrns(filters);
      setNotes(res.data?.notes || []);
      setTotal(res.data?.total || 0);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load Material Return Notes");
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchNotes();
  }, [fetchNotes]);

  const sortedNotes = useMemo(() => {
    if (!sortConfig.key || !sortConfig.direction) return notes;
    const dir = sortConfig.direction === "asc" ? 1 : -1;
    const key = sortConfig.key;
    return [...notes].sort((a, b) => {
      let va: string | number = "";
      let vb: string | number = "";
      switch (key) {
        case "mrnNo":
          va = a.mrnNo || "";
          vb = b.mrnNo || "";
          break;
        case "date":
          va = new Date(a.returnDate || 0).getTime();
          vb = new Date(b.returnDate || 0).getTime();
          break;
        case "returnQty":
          va = Number(a.totalReturnQty) || 0;
          vb = Number(b.totalReturnQty) || 0;
          break;
        case "totalAmount":
          va = Number(a.totalAmount) || 0;
          vb = Number(b.totalAmount) || 0;
          break;
        case "partyName":
          va = a.party?.partyName || a.partyName || "";
          vb = b.party?.partyName || b.partyName || "";
          break;
        case "department":
          va = a.department || "";
          vb = b.department || "";
          break;
        case "preparedBy":
          va = a.preparedBy || "";
          vb = b.preparedBy || "";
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
  }, [notes, sortConfig]);

  const handleToggleSort = (key: string) => {
    setSortConfig((prev) => {
      if (prev.key !== key) return { key, direction: "asc" };
      if (prev.direction === "asc") return { key, direction: "desc" };
      return { key: null, direction: null };
    });
  };

  const handleToggleColumn = (colId: string) => {
    setColumns((prev) =>
      prev.map((c) => (c.id === colId ? { ...c, visible: !c.visible } : c))
    );
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      await mrnService.deleteMrn(deleteTarget.id);
      toast.success(`Deleted ${deleteTarget.mrnNo}`);
      setDeleteTarget(null);
      fetchNotes();
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete Material Return Note");
    } finally {
      setDeleting(false);
    }
  };

  const hasActiveSorting = Boolean(sortConfig.key && sortConfig.direction);
  const hasActivePinning = Object.values(pinnedCols).some(Boolean);

  return (
    <DashboardLayout title="MRN">
      <div className="flex flex-col gap-3 sm:gap-4 font-sans w-full xl:h-[calc(100dvh-135px)] xl:min-h-[520px] xl:overflow-hidden">
        {/* Header Card */}
        <div className="shrink-0">
          <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div className="flex items-center gap-3.5 sm:gap-4 min-w-0 flex-1">
                <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
                  <Undo2 className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
                </div>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black font-heading tracking-tight text-[#0A0E1A] dark:text-white truncate">
                    MRN [ Material Return Note ]
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                    Manage Return Material Note
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full md:w-auto shrink-0">
                <button
                  type="button"
                  onClick={() => router.push(`${BASE_ROUTE}/new`)}
                  className="inline-flex w-full md:w-auto min-h-[40px] min-[425px]:h-11 items-center justify-center gap-2 rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] active:scale-[0.97] px-4 sm:px-6 text-xs sm:text-sm font-bold text-[#0A0E1A] transition-all shadow-sm cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Create
                </button>
              </div>
            </div>
          </section>
        </div>

        {/* Filters Toolbar */}
        <div className="shrink-0">
          <MrnFilters
            search={filters.search}
            onSearchChange={(v) =>
              setFilters((p) => ({ ...p, search: v, page: 1 }))
            }
            startDate={filters.startDate}
            endDate={filters.endDate}
            onDateRangeChange={(s, e) =>
              setFilters((p) => ({ ...p, startDate: s, endDate: e, page: 1 }))
            }
            columns={columns}
            onToggleColumn={handleToggleColumn}
            onShowAllColumns={() =>
              setColumns((prev) => prev.map((c) => ({ ...c, visible: true })))
            }
            hasActiveSorting={hasActiveSorting}
            onClearAllSorting={() => setSortConfig({ key: null, direction: null })}
            hasActivePinning={hasActivePinning}
            onResetAllPinning={() => setPinnedCols({})}
            showSumRow={showSumRow}
            onToggleSumRow={() => setShowSumRow((s) => !s)}
            onClearAllFilters={() =>
              setFilters({
                party: "",
                department: "All",
                startDate: "",
                endDate: "",
                search: "",
                page: 1,
                limit: filters.limit,
              })
            }
          />
        </div>

        {/* Main Table */}
        <MrnTable
          notes={sortedNotes}
          loading={loading}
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
          onView={(n) => router.push(`${BASE_ROUTE}/view/${n.id}`)}
          onEdit={(n) => router.push(`${BASE_ROUTE}/edit/${n.id}`)}
          onPrintPdf={(n) => router.push(`${BASE_ROUTE}/view/${n.id}`)}
          onDelete={(n) => setDeleteTarget(n)}
        />
      </div>

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-2xl bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#0A0E1A] dark:text-white">
                  Delete Material Return Note
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Are you sure you want to delete{" "}
                  <span className="font-mono font-bold text-[#0A0E1A] dark:text-white">
                    {deleteTarget.mrnNo}
                  </span>
                  ?
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="h-10 sm:h-11 px-4 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.04] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="h-10 sm:h-11 px-4 rounded-2xl bg-rose-600 hover:bg-rose-700 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
              >
                {deleting ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
