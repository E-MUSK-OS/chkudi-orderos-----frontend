"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import Modal from "@/components/ui/Modal";
import MinFilters, { MinColumnOption } from "./components/MinFilters";
import MinTable, { MinSortConfig } from "./components/MinTable";
import { MaterialIssueNote } from "./types/min.types";
import { minService } from "./services/min.service";

const BASE_ROUTE = "/dashboard/inventory/material/min";

export default function MinPage() {
  const router = useRouter();
  const [deleteTarget, setDeleteTarget] = useState<MaterialIssueNote | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [notes, setNotes] = useState<MaterialIssueNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [sumIssueQty, setSumIssueQty] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [showSumRow, setShowSumRow] = useState(true);
  const [search, setSearch] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [sortConfig, setSortConfig] = useState<MinSortConfig>({
    key: null,
    direction: null,
  });
  const [pinnedCols, setPinnedCols] = useState<Record<string, "left" | "right" | null>>({});

  const [columns, setColumns] = useState<MinColumnOption[]>([
    { id: "no", label: "No.", visible: true },
    { id: "minNo", label: "MIN No.", visible: true },
    { id: "lotProduct", label: "Lot No. & Product SKU.", visible: true },
    { id: "date", label: "Date.", visible: true },
    { id: "materialSku", label: "Material SKU.", visible: true },
    { id: "issueQty", label: "Issue Qty.", visible: true },
    { id: "partyName", label: "Party Name.", visible: true },
    { id: "refNo", label: "Ref.No.", visible: true },
    { id: "department", label: "Department.", visible: true },
    { id: "preparedBy", label: "Prepared By.", visible: true },
  ]);

  const fetchNotes = useCallback(async () => {
    try {
      setLoading(true);
      const res = await minService.getMins({
        search,
        startDate,
        endDate,
        page,
        limit,
      });
      if (res?.data) {
        setNotes(res.data.notes || []);
        setTotal(res.data.total || 0);
        setSumIssueQty(res.data.sumIssueQty || 0);
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to load Material Issue Notes");
    } finally {
      setLoading(false);
    }
  }, [search, startDate, endDate, page, limit]);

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
        case "minNo":
          va = a.minNo || "";
          vb = b.minNo || "";
          break;
        case "date":
          va = new Date(a.issueDate || 0).getTime();
          vb = new Date(b.issueDate || 0).getTime();
          break;
        case "issueQty":
          va = Number(a.totalIssueQty) || 0;
          vb = Number(b.totalIssueQty) || 0;
          break;
        case "partyName":
          va = a.party?.partyName || a.partyName || "";
          vb = b.party?.partyName || b.partyName || "";
          break;
        case "refNo":
          va = a.refNo || "";
          vb = b.refNo || "";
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
      return String(va).localeCompare(String(vb), undefined, { numeric: true }) * dir;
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
      await minService.deleteMin(deleteTarget.id);
      toast.success(`Deleted ${deleteTarget.minNo}`);
      setDeleteTarget(null);
      fetchNotes();
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete Material Issue Note");
    } finally {
      setDeleting(false);
    }
  };

  const hasActiveSorting = Boolean(sortConfig.key && sortConfig.direction);
  const hasActivePinning = Object.values(pinnedCols).some(Boolean);

  return (
    <DashboardLayout title="MIN">
      <div className="flex flex-col gap-3 sm:gap-4 font-sans max-w-[1600px] mx-auto xl:h-[calc(100dvh-135px)] xl:min-h-[520px] xl:overflow-hidden">
        {/* Header Card */}
        <div className="shrink-0">
          <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-6 lg:p-7 shadow-sm">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div className="space-y-1 min-w-0">
                <h1 className="text-xl sm:text-2xl md:text-[26px] font-black font-heading tracking-tight text-[#0A0E1A] dark:text-white">
                  MIN [ Material Issue Note ]
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium">
                  Manage Material Issue Note
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full md:w-auto shrink-0">
                <button
                  type="button"
                  onClick={() => router.push(`${BASE_ROUTE}/new`)}
                  className="inline-flex w-full sm:w-auto min-h-[38px] sm:h-11 items-center justify-center gap-2 rounded-xl sm:rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] active:scale-[0.97] px-4 sm:px-6 text-xs sm:text-sm font-bold text-[#0A0E1A] transition-all shadow-sm cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Create
                </button>
              </div>
            </div>
          </section>
        </div>

        {/* Global Search + Table Settings */}
        <div className="shrink-0">
          <MinFilters
            search={search}
            onSearchChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
            startDate={startDate}
            endDate={endDate}
            onDateRangeChange={(s, e) => {
              setStartDate(s);
              setEndDate(e);
              setPage(1);
            }}
            columns={columns}
            onToggleColumn={handleToggleColumn}
            onShowAllColumns={() => {
              setColumns((prev) => prev.map((c) => ({ ...c, visible: true })));
              toast.success("All columns shown");
            }}
            hasActiveSorting={hasActiveSorting}
            onClearAllSorting={() => {
              setSortConfig({ key: null, direction: null });
              toast.success("Cleared all sorting");
            }}
            onClearAllFilters={() => {
              setSearch("");
              setStartDate("");
              setEndDate("");
              setPage(1);
              toast.success("Cleared all filters");
            }}
            hasActivePinning={hasActivePinning}
            onResetAllPinning={() => {
              setPinnedCols({});
              toast.success("Reset all column pinning");
            }}
            showSumRow={showSumRow}
            onToggleSumRow={() => setShowSumRow((v) => !v)}
          />
        </div>

        {/* Table */}
        <div className="flex-1 min-h-0 flex flex-col max-h-[65dvh] lg:max-h-none">
          <MinTable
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
            onHideColumn={handleToggleColumn}
            page={page}
            limit={limit}
            total={total}
            sumIssueQty={sumIssueQty}
            onPageChange={setPage}
            onLimitChange={(l) => {
              setLimit(l);
              setPage(1);
            }}
            onView={(note) => router.push(`${BASE_ROUTE}/view/${note.id}`)}
            onEdit={(note) => router.push(`${BASE_ROUTE}/edit/${note.id}`)}
            onDelete={(note) => setDeleteTarget(note)}
          />
        </div>

        {/* Delete Confirm Modal */}
        {deleteTarget && (
          <Modal
            open
            onClose={() => setDeleteTarget(null)}
            title="Delete Material Issue Note"
            size="sm"
          >
            <div className="space-y-4">
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Are you sure you want to delete{" "}
                <span className="font-bold text-[#0A0E1A] dark:text-white">
                  {deleteTarget.minNo}
                </span>
                ? This action cannot be undone.
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="h-10 px-4 rounded-2xl border border-[#E2E5EA] dark:border-white/[0.1] text-xs font-bold text-[#0A0E1A] dark:text-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleConfirmDelete}
                  className="h-10 px-4 inline-flex items-center gap-1.5 rounded-2xl bg-red-600 hover:bg-red-700 dark:bg-rose-600 dark:hover:bg-rose-500 text-xs font-bold text-white cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {deleting ? "Deleting..." : "Delete"}
                </button>
              </div>
            </div>
          </Modal>
        )}
      </div>
    </DashboardLayout>
  );
}
