"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Download,
  Edit3,
  FileSpreadsheet,
  Loader2,
  PlusCircle,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import Pagination from "@/components/ui/Pagination";
import ActionMenu from "@/components/ui/ActionMenu";
import Modal from "@/components/ui/Modal";
import { coordinateTableWheelScroll } from "@/utils/tableScrollCoordinator";
import { useCurrentPagePermissions } from "@/utils/pagePermissions";
import { rackStructureService } from "./services/rackStructure.service";
import type {
  RackStructure,
  RackStructureSummary,
} from "./types/rackStructure.types";
import RackStructureFormModal from "./components/RackStructureFormModal";
import ImportRackExcelModal from "./components/ImportRackExcelModal";

const fmtUnits = (val?: number | null) => Number(val ?? 0).toFixed(3);
const fmtCap = (val?: number | null) => {
  const n = Number(val ?? 0);
  return Number.isInteger(n) ? String(n) : n.toFixed(3);
};

export default function RackStructurePage() {
  const { canCreate, canUpdate, canDelete } = useCurrentPagePermissions(
    "settings/manage-product/rack-structure"
  );

  const [items, setItems] = useState<RackStructure[]>([]);
  const [summary, setSummary] = useState<RackStructureSummary>({
    totalRacks: 0,
    totalCapacity: 0,
    totalStoredUnits: 0,
    totalFreeSpace: 0,
  });
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<RackStructure | null>(null);
  const [nextCode, setNextCode] = useState(1);

  const [deletingItem, setDeletingItem] = useState<RackStructure | null>(null);
  const [deleting, setDeleting] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const tableContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    const scrollContainer = containerRef.current?.closest(
      ".overflow-y-auto"
    ) as HTMLElement | null;
    if (!scrollContainer) return;

    const onWheel = (e: WheelEvent) => {
      coordinateTableWheelScroll({
        e,
        scrollContainer,
        tableContainer: tableContainerRef.current,
      });
    };

    scrollContainer.addEventListener("wheel", onWheel, { passive: false });
    return () => scrollContainer.removeEventListener("wheel", onWheel);
  }, [items.length]);

  const fetchItems = useCallback(async () => {
    try {
      setLoading(true);
      const data = await rackStructureService.list({
        search: debouncedSearch,
        page,
        limit,
      });
      setItems(data.items || []);
      setTotal(data.total || 0);
      setTotalPages(data.totalPages || 1);
      if (data.summary) {
        setSummary(data.summary);
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to load rack structure.");
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, page, limit]);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  const handleOpenCreate = async () => {
    setEditingItem(null);
    try {
      const code = await rackStructureService.getNextCode();
      setNextCode(code);
    } catch {
      setNextCode(total + 1);
    }
    setFormOpen(true);
  };

  const handleDownloadTemplate = async () => {
    try {
      setDownloading(true);
      await rackStructureService.downloadBlankTemplate();
      toast.success("Blank template downloaded.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to download template.");
    } finally {
      setDownloading(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingItem) return;
    try {
      setDeleting(true);
      const res = await rackStructureService.remove(deletingItem.id);
      toast.success(res.message || "Rack deleted.");
      setDeletingItem(null);
      fetchItems();
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete rack.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <DashboardLayout title="Rack Structure">
      <div
        ref={containerRef}
        className="flex flex-col gap-3 sm:gap-4 font-sans max-w-[1600px] mx-auto lg:h-[calc(100dvh-135px)] lg:min-h-[520px] lg:overflow-hidden"
      >
        {/* Page Header Card matching Bank Voucher UI */}
        <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-6 lg:p-7 shadow-sm">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-1 min-w-0">
              <h1 className="text-xl sm:text-2xl md:text-[26px] font-black font-heading tracking-tight text-[#0A0E1A] dark:text-white">
                Rack Structure
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium">
                Create and manage rack / bin address and capacity.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:gap-3 shrink-0">
              <button
                type="button"
                onClick={handleDownloadTemplate}
                disabled={downloading}
                className="inline-flex w-full sm:w-auto min-h-[38px] sm:h-11 items-center justify-center gap-2 rounded-xl sm:rounded-2xl border border-[#E8C16D]/60 dark:border-white/[0.15] bg-[#FEFAEE] dark:bg-[#080B11] px-3.5 sm:px-5 py-1.5 sm:py-2.5 text-xs sm:text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] transition-all hover:bg-[#FDF2D1] hover:border-[#E8C16D] hover:text-[#4A3514] dark:hover:bg-[#E8C16D] dark:hover:text-[#0A0E1A] ring-1 ring-[#E8C16D]/20 dark:ring-0 cursor-pointer shadow-xs disabled:opacity-60"
              >
                {downloading ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                ) : (
                  <Download className="h-4 w-4 shrink-0" />
                )}
                <span>Download Blank Template</span>
              </button>

              {canCreate && (
                <button
                  type="button"
                  onClick={() => setImportOpen(true)}
                  className="inline-flex flex-1 sm:flex-none min-h-[38px] sm:h-11 items-center justify-center gap-2 rounded-xl sm:rounded-2xl border border-[#E8C16D]/60 dark:border-white/[0.15] bg-[#FEFAEE] dark:bg-[#080B11] px-3.5 sm:px-5 py-1.5 sm:py-2.5 text-xs sm:text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] transition-all hover:bg-[#FDF2D1] hover:border-[#E8C16D] hover:text-[#4A3514] dark:hover:bg-[#E8C16D] dark:hover:text-[#0A0E1A] ring-1 ring-[#E8C16D]/20 dark:ring-0 cursor-pointer shadow-xs"
                >
                  <FileSpreadsheet className="h-4 w-4 shrink-0" />
                  <span>Import from Excel</span>
                </button>
              )}

              {canCreate && (
                <button
                  type="button"
                  onClick={handleOpenCreate}
                  className="inline-flex w-full sm:w-auto min-h-[38px] sm:h-11 items-center justify-center gap-2 rounded-xl sm:rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] active:scale-[0.97] px-4 sm:px-6 py-1.5 sm:py-2.5 text-xs sm:text-sm font-bold text-[#0A0E1A] transition-all cursor-pointer shadow-sm shrink-0"
                >
                  <PlusCircle className="h-4 w-4 shrink-0 stroke-[2.5]" />
                  <span>Create</span>
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Filter & Summary Bar matching Bank Voucher Filters card */}
        <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3 sm:p-4 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="relative w-full lg:w-72">
              <Search className="h-4 w-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search rack address..."
                aria-label="Search rack address"
                className="w-full h-10 pl-10 pr-8 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FEFAEE]/60 dark:bg-[#080B11] text-xs sm:text-sm text-[#0A0E1A] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#E8C16D] transition-colors"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#0A0E1A] dark:hover:text-white cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 sm:gap-2.5">
              <div className="flex items-center justify-between sm:justify-start gap-2 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/80 dark:bg-[#080B11] px-3 py-2">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  No. of Racks
                </span>
                <span className="text-xs sm:text-sm font-black text-[#6A4D1D] dark:text-[#E8C16D] tabular-nums">
                  {summary.totalRacks}
                </span>
              </div>

              <div className="flex items-center justify-between sm:justify-start gap-2 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/80 dark:bg-[#080B11] px-3 py-2">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Total Capacity
                </span>
                <span className="text-xs sm:text-sm font-black text-[#0A0E1A] dark:text-white tabular-nums">
                  {fmtCap(summary.totalCapacity)}
                </span>
              </div>

              <div className="flex items-center justify-between sm:justify-start gap-2 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/80 dark:bg-[#080B11] px-3 py-2">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Stored Units
                </span>
                <span className="text-xs sm:text-sm font-black text-amber-700 dark:text-amber-400 tabular-nums">
                  {fmtUnits(summary.totalStoredUnits)}
                </span>
              </div>

              <div className="flex items-center justify-between sm:justify-start gap-2 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/80 dark:bg-[#080B11] px-3 py-2">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Free Space
                </span>
                <span className="text-xs sm:text-sm font-black text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {fmtUnits(summary.totalFreeSpace)}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Table Card matching BankVoucherTable */}
        <section className="flex-1 min-h-0 flex flex-col max-h-[65dvh] lg:max-h-none rounded-2xl sm:rounded-3xl bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.08] shadow-sm overflow-hidden">
          <div
            ref={tableContainerRef}
            className="flex-1 min-h-0 w-full overflow-auto custom-scrollbar"
          >
            <table className="w-full min-w-[680px] border-collapse text-center">
              <thead className="sticky top-0 z-10 bg-[#FEFAEE] dark:bg-[#080B11] text-xs font-bold tracking-wider text-[#6A4D1D] dark:text-[#E8C16D] border-b border-[#F5E6BE] dark:border-white/[0.08]">
                <tr>
                  <th className="px-4 py-3.5 border-r border-[#F0EAE0] dark:border-white/[0.06] w-20 text-center">
                    No.
                  </th>
                  <th className="px-4 py-3.5 border-r border-[#F0EAE0] dark:border-white/[0.06] text-center">
                    Rack Address
                  </th>
                  <th className="px-4 py-3.5 border-r border-[#F0EAE0] dark:border-white/[0.06] text-center">
                    Rack Capacity
                  </th>
                  <th className="px-4 py-3.5 border-r border-[#F0EAE0] dark:border-white/[0.06] text-center">
                    Stored Units
                  </th>
                  <th className="px-4 py-3.5 border-r border-[#F0EAE0] dark:border-white/[0.06] text-center">
                    Free Space
                  </th>
                  <th className="px-4 py-3.5 text-center w-28">Action</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#F0EAE0] dark:divide-white/[0.06] text-xs sm:text-[13px] text-[#0A0E1A] dark:text-slate-200">
                {loading ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-16 text-center text-[#8B7D65] dark:text-slate-400"
                    >
                      <div className="inline-flex items-center gap-2">
                        <Loader2 className="h-4 w-4 animate-spin text-[#B88728] dark:text-[#E8C16D]" />
                        <span>Loading rack structures...</span>
                      </div>
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-16 text-center text-[#8B7D65] dark:text-slate-400"
                    >
                      No rack structures found. Click{" "}
                      <strong>+ Create</strong> or{" "}
                      <strong>Import from Excel</strong> to add racks.
                    </td>
                  </tr>
                ) : (
                  items.map((item, idx) => {
                    const rowNo = (page - 1) * limit + idx + 1;
                    const actions = [
                      ...(canUpdate
                        ? [
                            {
                              label: "Edit",
                              icon: Edit3,
                              onClick: () => {
                                setEditingItem(item);
                                setFormOpen(true);
                              },
                            },
                          ]
                        : []),
                      ...(canDelete
                        ? [
                            {
                              label: "Delete",
                              icon: Trash2,
                              variant: "danger" as const,
                              onClick: () => setDeletingItem(item),
                            },
                          ]
                        : []),
                    ];

                    return (
                      <tr
                        key={item.id}
                        className="hover:bg-[#FEFAEE]/60 dark:hover:bg-white/[0.03] transition-colors"
                      >
                        <td className="px-4 py-3 border-r border-[#F0EAE0] dark:border-white/[0.06] text-center font-semibold tabular-nums">
                          {rowNo}
                        </td>
                        <td className="px-4 py-3 border-r border-[#F0EAE0] dark:border-white/[0.06] text-center font-bold">
                          {item.rackAddress}
                        </td>
                        <td className="px-4 py-3 border-r border-[#F0EAE0] dark:border-white/[0.06] text-center font-semibold tabular-nums">
                          {fmtCap(item.capacity)}
                        </td>
                        <td className="px-4 py-3 border-r border-[#F0EAE0] dark:border-white/[0.06] text-center font-semibold tabular-nums">
                          {fmtUnits(item.storedUnits)}
                        </td>
                        <td className="px-4 py-3 border-r border-[#F0EAE0] dark:border-white/[0.06] text-center font-semibold tabular-nums">
                          {fmtUnits(item.freeSpace)}
                        </td>
                        <td className="px-4 py-2.5 text-center">
                          <div className="inline-flex items-center justify-center gap-1">
                            {canUpdate && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingItem(item);
                                  setFormOpen(true);
                                }}
                                title="Edit"
                                aria-label={`Edit ${item.rackAddress}`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#E8C16D]/50 dark:border-white/[0.12] bg-[#FEFAEE] dark:bg-[#080B11] text-[#6A4D1D] dark:text-[#E8C16D] hover:bg-[#E8C16D] hover:text-[#0A0E1A] transition-colors cursor-pointer"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {actions.length > 0 && canDelete && (
                              <ActionMenu
                                items={[
                                  {
                                    label: "Delete",
                                    icon: Trash2,
                                    variant: "danger" as const,
                                    onClick: () => setDeletingItem(item),
                                  },
                                ]}
                              />
                            )}
                            {!canUpdate && !canDelete && (
                              <span className="text-[11px] text-slate-400">—</span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>

              {!loading && (
                <tfoot className="sticky bottom-0 z-10 bg-[#FEFAEE] dark:bg-[#080B11] border-t border-[#E7E0D2] dark:border-white/[0.08] shadow-[0_-1px_0_0_#E7E0D2] dark:shadow-[0_-1px_0_0_rgba(255,255,255,0.08)] text-xs font-semibold text-[#0A0E1A] dark:text-slate-100">
                  <tr>
                    <td className="px-4 py-2.5 border-r border-[#F0EAE0] dark:border-white/[0.06] text-center whitespace-nowrap">
                      Total. {summary.totalRacks}
                    </td>
                    <td className="px-4 py-2.5 border-r border-[#F0EAE0] dark:border-white/[0.06] text-center text-[#8B7D65] dark:text-slate-400">
                      Summary
                    </td>
                    <td className="px-4 py-2.5 border-r border-[#F0EAE0] dark:border-white/[0.06] text-center tabular-nums whitespace-nowrap">
                      <span className="text-[#8B7D65] dark:text-slate-400 mr-1.5">
                        Sum.
                      </span>
                      {fmtCap(summary.totalCapacity)}
                    </td>
                    <td className="px-4 py-2.5 border-r border-[#F0EAE0] dark:border-white/[0.06] text-center tabular-nums whitespace-nowrap">
                      <span className="text-[#8B7D65] dark:text-slate-400 mr-1.5">
                        Sum.
                      </span>
                      {fmtUnits(summary.totalStoredUnits)}
                    </td>
                    <td className="px-4 py-2.5 border-r border-[#F0EAE0] dark:border-white/[0.06] text-center tabular-nums whitespace-nowrap">
                      <span className="text-[#8B7D65] dark:text-slate-400 mr-1.5">
                        Sum.
                      </span>
                      {fmtUnits(summary.totalFreeSpace)}
                    </td>
                    <td className="px-4 py-2.5 text-center" />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>

          <Pagination
            page={page}
            totalPages={Math.max(1, totalPages)}
            totalRecords={total}
            total={total}
            pageSize={limit}
            limit={limit}
            itemName="entries"
            variant="dark"
            options={[10, 20, 50, 100]}
            className="shrink-0 border-t border-[#F1E8D0] bg-[#FEFAEE] dark:bg-none px-4 sm:px-6 py-3 sm:py-3.5 dark:border-white/[0.08] dark:bg-[#080B11] rounded-b-2xl sm:rounded-b-3xl"
            onPageChange={setPage}
            onLimitChange={(nextLimit: number) => {
              setLimit(nextLimit);
              setPage(1);
            }}
            onPageSizeChange={(nextLimit: number) => {
              setLimit(nextLimit);
              setPage(1);
            }}
          />
        </section>
      </div>

      <RackStructureFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        editingItem={editingItem}
        nextCode={nextCode}
        canDelete={canDelete}
        onSaved={fetchItems}
        onRequestDelete={(item) => setDeletingItem(item)}
      />

      <ImportRackExcelModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={fetchItems}
      />

      <Modal
        open={Boolean(deletingItem)}
        onClose={() => {
          if (!deleting) setDeletingItem(null);
        }}
        size="sm"
        title="Delete Rack Structure"
        description={`Are you sure you want to delete "${deletingItem?.rackAddress || ""}"?`}
        icon={<Trash2 className="h-5 w-5 text-red-500" />}
        contentClassName="!w-[calc(100vw-24px)] !max-w-[360px] sm:!max-w-md !max-h-[82dvh] sm:!max-h-[90vh]"
      >
        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => setDeletingItem(null)}
            disabled={deleting}
            className="inline-flex h-10 items-center justify-center rounded-2xl border border-[#E2E5EA] dark:border-white/[0.1] bg-white dark:bg-white/[0.04] px-4 text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-slate-200 hover:bg-[#F8F8F8] dark:hover:bg-white/[0.08] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirmDelete}
            disabled={deleting}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-2xl bg-red-600 hover:bg-red-700 dark:bg-rose-600 dark:hover:bg-rose-500 px-5 text-xs sm:text-sm font-bold text-white cursor-pointer disabled:opacity-60"
          >
            {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>Delete</span>
          </button>
        </div>
      </Modal>
    </DashboardLayout>
  );
}
