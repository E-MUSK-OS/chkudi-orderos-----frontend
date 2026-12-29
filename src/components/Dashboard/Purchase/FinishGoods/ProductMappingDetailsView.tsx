"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Link2,
  Download,
  Edit3,
  Trash2,
  Check,
  X,
  Loader2,
} from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import FilterDropdown from "@/components/ui/FilterDropdown";
import SearchBar from "@/components/ui/SearchBar";
import { type ThemeSelectOption } from "@/components/ui/ThemeSelectDropdown";
import Pagination from "@/components/ui/Pagination";
import Modal from "@/components/ui/Modal";
import {
  productMappingDetailsService,
  type ProductMappingDetailItem,
  type ProductMappingDetailsResponse,
} from "./services/productMappingDetails.service";

function formatDisplayDate(dateStr?: string | null): string {
  if (!dateStr) return "-";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return format(d, "dd-MM-yyyy");
}

export default function ProductMappingDetailsView() {
  const [partyName, setPartyName] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [data, setData] = useState<ProductMappingDetailsResponse | null>(null);

  // Inline Edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingSku, setEditingSku] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete modal state
  const [deleteTarget, setDeleteTarget] = useState<ProductMappingDetailItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchMappings = useCallback(
    async (overrideParty?: string, overridePage?: number, overrideLimit?: number) => {
      try {
        setLoading(true);
        const res = await productMappingDetailsService.list({
          partyName: overrideParty !== undefined ? overrideParty || undefined : partyName || undefined,
          search: searchQuery.trim() || undefined,
          page: overridePage ?? page,
          limit: overrideLimit ?? limit,
        });
        setData(res);
      } catch (err: unknown) {
        const msg =
          err instanceof Error ? err.message : "Failed to load product mapping details.";
        toast.error(msg);
      } finally {
        setLoading(false);
      }
    },
    [partyName, searchQuery, page, limit]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchMappings();
    }, 200);
    return () => clearTimeout(timer);
  }, [fetchMappings]);

  const handleSearchAll = () => {
    setPartyName("");
    setSearchQuery("");
    setPage(1);
    fetchMappings("", 1, limit);
  };

  const handleDownload = async () => {
    try {
      setDownloading(true);
      const blob = await productMappingDetailsService.exportExcel({
        partyName: partyName || undefined,
        search: searchQuery.trim() || undefined,
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `product-mapping-details-${format(new Date(), "yyyy-MM-dd")}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success("Product mapping details exported to Excel.");
    } catch {
      toast.error("Failed to export product mapping details.");
    } finally {
      setDownloading(false);
    }
  };

  const handleStartEdit = (row: ProductMappingDetailItem) => {
    setEditingId(row.id);
    setEditingSku(row.productSku);
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditingSku("");
  };

  const handleUpdateEdit = async (id: string) => {
    if (!editingSku.trim()) {
      toast.error("Please select a Product SKU.");
      return;
    }
    try {
      setSavingEdit(true);
      await productMappingDetailsService.updateProductSku(id, editingSku);
      toast.success("Product SKU mapping updated.");
      setEditingId(null);
      setEditingSku("");
      await fetchMappings();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to update mapping.";
      toast.error(msg);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      await productMappingDetailsService.remove(deleteTarget.id);
      toast.success(`Mapping for ${deleteTarget.partyProductSku} deleted.`);
      setDeleteTarget(null);
      await fetchMappings();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to delete mapping.";
      toast.error(msg);
    } finally {
      setDeleting(false);
    }
  };

  const partyOptions: ThemeSelectOption[] = [
    { value: "All", label: "All" },
    ...(data?.parties || []).map((p) => ({
      value: p,
      label: p,
    })),
  ];

  const skuOptions: ThemeSelectOption[] = (data?.productSkus || []).map((s) => ({
    value: s,
    label: s,
  }));

  const items = data?.items ?? [];
  const meta = data?.meta || { total: 0, page, limit, totalPages: 1 };

  return (
    <DashboardLayout title="Product Mapping Details">
      <div className="flex flex-col gap-3 sm:gap-4 font-sans max-w-[1600px] mx-auto w-full lg:h-[calc(100dvh-135px)] lg:min-h-[520px] lg:overflow-hidden">
        {/* 1. Page Header Card (Vouchers UI) */}
        <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-6 shadow-sm">
          <div className="flex flex-col gap-3.5 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
              <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
                <Link2 className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black font-heading tracking-tight text-[#0A0E1A] dark:text-white truncate">
                  Product Mapping Details
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  View, edit, and export party-wise product SKU mappings.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <button
                type="button"
                onClick={handleDownload}
                disabled={downloading}
                className="inline-flex w-full md:w-auto min-h-[40px] sm:h-11 items-center justify-center gap-2 rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] dark:bg-[#F5C451] dark:hover:bg-[#e0b040] active:scale-[0.97] px-4 sm:px-6 py-2 text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-[#080B11] transition-all cursor-pointer shadow-sm disabled:opacity-60 whitespace-nowrap"
              >
                {downloading ? (
                  <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                ) : (
                  <Download className="h-4 w-4 shrink-0" />
                )}
                <span>Download</span>
              </button>
            </div>
          </div>
        </section>

        {/* 2. Filter Toolbar Card (Vouchers UI) */}
        <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 sm:p-4 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-wrap">
            <div className="flex items-center gap-2.5 w-full sm:w-auto">
              <span className="text-xs sm:text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] whitespace-nowrap">
                Party Name.
              </span>
              <FilterDropdown
                className="w-full sm:w-[280px]"
                value={partyName}
                onChange={(val) => {
                  setPartyName(val);
                  setPage(1);
                }}
                options={partyOptions}
                placeholder="Select Party Name"
                fallbackToFirst={false}
                isSearchable
                fontSize={13}
                paddingHorizontal={12}
              />
            </div>

            <SearchBar
              value={searchQuery}
              onChange={(val) => {
                setSearchQuery(val);
                setPage(1);
              }}
              placeholder="Search SKU..."
              ariaLabel="Search SKU"
              className="w-full sm:w-auto sm:max-w-xs sm:ml-auto sm:flex-1"
            />
          </div>
        </section>

        {/* 3. Full-Height Table Card (Vouchers UI) */}
        <section className="flex-1 min-h-0 flex flex-col max-h-[65dvh] lg:max-h-none rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden">
          <div className="flex-1 min-h-0 w-full overflow-auto custom-scrollbar">
            <table className="w-full min-w-[920px] h-full border-collapse text-left">
              <thead className="sticky top-0 z-10 bg-[#FEFAEE] dark:bg-[#080B11] text-xs sm:text-sm font-bold tracking-wider text-[#6A4D1D] dark:text-[#E8C16D] border-b border-[#F5E6BE] dark:border-white/[0.08] select-none">
                <tr className="whitespace-nowrap">
                  <th className="px-3 sm:px-4 py-2.5 sm:py-3 w-14">No.</th>
                  <th className="px-3 sm:px-4 py-2.5 sm:py-3">Party Product SKU</th>
                  <th className="px-3 sm:px-4 py-2.5 sm:py-3">Product SKU</th>
                  <th className="px-3 sm:px-4 py-2.5 sm:py-3 text-center">Add Date</th>
                  <th className="px-3 sm:px-4 py-2.5 sm:py-3 text-center">Added By</th>
                  <th className="px-3 sm:px-4 py-2.5 sm:py-3 text-center w-36">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06] text-xs sm:text-[13px] bg-white dark:bg-[#0F1626]">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-16 text-center align-middle">
                      <Loader2 className="h-6 w-6 animate-spin mx-auto text-[#B88728] dark:text-[#E8C16D]" />
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-16 text-center align-middle text-slate-500 dark:text-slate-400 font-medium"
                    >
                      No Records Found.
                    </td>
                  </tr>
                ) : (
                  items.map((row, idx) => {
                    const isEditing = editingId === row.id;
                    return (
                      <tr
                        key={row.id}
                        className={`transition-colors ${
                          isEditing
                            ? "bg-[#FFF9EC]/80 dark:bg-[#1A160E]/60"
                            : "hover:bg-[#FEFAEE]/60 dark:hover:bg-white/[0.03]"
                        }`}
                      >
                        <td className="px-3 sm:px-4 py-2.5 font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                          {(meta.page - 1) * meta.limit + idx + 1}
                        </td>
                        <td className="px-3 sm:px-4 py-2.5 font-mono font-semibold text-[#0A0E1A] dark:text-white whitespace-nowrap">
                          {row.partyProductSku}
                        </td>
                        <td className="px-3 sm:px-4 py-2.5 min-w-[260px]">
                          {isEditing ? (
                            <FilterDropdown
                              className="w-full max-w-sm"
                              value={editingSku}
                              onChange={setEditingSku}
                              options={skuOptions}
                              placeholder="Select Product SKU"
                              fallbackToFirst={false}
                              isSearchable
                              height={36}
                              borderRadius={12}
                              fontSize={13}
                              paddingHorizontal={10}
                            />
                          ) : (
                            <span className="font-mono text-slate-800 dark:text-slate-200">
                              {row.productSku}
                            </span>
                          )}
                        </td>
                        <td className="px-3 sm:px-4 py-2.5 text-center whitespace-nowrap text-slate-600 dark:text-slate-300 tabular-nums">
                          {formatDisplayDate(row.addDate)}
                        </td>
                        <td className="px-3 sm:px-4 py-2.5 text-center whitespace-nowrap font-medium text-slate-700 dark:text-slate-300">
                          {row.addedBy}
                        </td>
                        <td className="px-3 sm:px-4 py-2.5 text-center whitespace-nowrap">
                          {isEditing ? (
                            <div className="inline-flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleUpdateEdit(row.id)}
                                disabled={savingEdit}
                                title="Update Mapping"
                                className="inline-flex items-center gap-1 rounded-lg border border-[#E8C16D]/50 dark:border-[#E8C16D]/30 bg-[#FFF9EC] dark:bg-[#1A160E] px-2.5 py-1.5 text-xs font-bold text-[#9A6F18] dark:text-[#E8C16D] hover:bg-[#FDF2D1] dark:hover:bg-[#E8C16D]/20 transition-all cursor-pointer disabled:opacity-60"
                              >
                                {savingEdit ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                                )}
                                <span>Update</span>
                              </button>
                              <button
                                type="button"
                                onClick={handleCancelEdit}
                                disabled={savingEdit}
                                title="Cancel Edit"
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200/80 dark:border-rose-800/40 bg-rose-50/70 dark:bg-rose-950/30 px-2.5 py-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-950/50 transition-all cursor-pointer disabled:opacity-60"
                              >
                                <X className="h-3.5 w-3.5" />
                                <span>Cancel</span>
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center justify-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleStartEdit(row)}
                                title="Edit Mapping"
                                className="inline-flex items-center justify-center p-1.5 rounded-xl text-slate-500 dark:text-slate-400 hover:text-[#B88728] dark:hover:text-[#E8C16D] hover:bg-[#FFF9EC] dark:hover:bg-[#1A160E] border border-transparent hover:border-[#E8C16D]/30 transition-all cursor-pointer"
                              >
                                <Edit3 className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(row)}
                                title="Delete Mapping"
                                className="inline-flex items-center justify-center p-1.5 rounded-xl text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 border border-transparent hover:border-rose-200 dark:hover:border-rose-800/40 transition-all cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
                {!loading && items.length > 0 && (
                  <tr aria-hidden="true" className="h-full">
                    <td colSpan={6} className="p-0 border-0" />
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="shrink-0">
            <Pagination
              page={meta.page}
              totalPages={meta.totalPages}
              total={meta.total}
              limit={meta.limit}
              options={[10, 20, 50, 100]}
              itemName="mappings"
              isLoading={loading}
              variant="dark"
              className="border-t border-[#F1E8D0] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-none dark:bg-[#080B11] px-4 sm:px-6 py-3 sm:py-3.5"
              onPageChange={setPage}
              onLimitChange={(newLimit) => {
                setLimit(newLimit);
                setPage(1);
              }}
            />
          </div>
        </section>
      </div>

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Delete Product Mapping"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Are you sure you want to delete the mapping for{" "}
            <strong className="font-mono text-[#0A0E1A] dark:text-white">
              {deleteTarget?.partyProductSku}
            </strong>
            ?
          </p>
          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              disabled={deleting}
              className="h-10 px-4 rounded-xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#080B11] text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.04] transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmDelete}
              disabled={deleting}
              className="inline-flex h-10 px-4 items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-xs sm:text-sm font-bold text-white transition cursor-pointer disabled:opacity-60"
            >
              {deleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Delete</span>
            </button>
          </div>
        </div>
      </Modal>
    </DashboardLayout>
  );
}
