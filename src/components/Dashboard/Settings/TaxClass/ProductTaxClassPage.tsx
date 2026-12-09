"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Edit3, Loader2, Percent, PlusCircle, Search, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import SearchBar from "@/components/ui/SearchBar";
import Pagination from "@/components/ui/Pagination";
import ActionMenu from "@/components/ui/ActionMenu";
import Modal from "@/components/ui/Modal";
import { useCurrentPagePermissions } from "@/utils/pagePermissions";
import { taxClassService } from "./services/taxClass.service";
import type { ProductTaxClass } from "./types/taxClass.types";
import ProductTaxClassFormModal from "./components/ProductTaxClassFormModal";

const fmtRate = (val?: number | null) => Number(val ?? 0).toFixed(2);

export default function ProductTaxClassPage() {
  const { canCreate, canUpdate, canDelete } = useCurrentPagePermissions(
    "settings/tax-class/product-tax-class"
  );

  const [items, setItems] = useState<ProductTaxClass[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ProductTaxClass | null>(null);
  const [nextCode, setNextCode] = useState(1);

  const [deletingItem, setDeletingItem] = useState<ProductTaxClass | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const fetchItems = useCallback(async () => {
    try {
      setLoading(true);
      const data = await taxClassService.listProductTaxClasses({
        search: debouncedSearch,
        page,
        limit,
      });
      setItems(data.items || []);
      setTotal(data.total || 0);
      setTotalPages(data.totalPages || 1);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load product tax classes.");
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
      const code = await taxClassService.getNextProductTaxClassCode();
      setNextCode(code);
    } catch {
      setNextCode(total + 1);
    }
    setFormOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deletingItem) return;
    try {
      setDeleting(true);
      const res = await taxClassService.deleteProductTaxClass(deletingItem.id);
      toast.success(res.message || "Product tax class deleted.");
      setDeletingItem(null);
      fetchItems();
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete product tax class.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <DashboardLayout title="Product Tax Class">
      <div className="flex flex-col gap-3 sm:gap-4 font-sans w-full lg:h-[calc(100dvh-135px)] lg:min-h-[520px] lg:overflow-hidden">
        {/* Page Header Card matching UI.md */}
        <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
              <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
                <Percent className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
              </div>
              <div className="min-w-0 space-y-1.5">
                <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black font-heading tracking-tight text-[#0A0E1A] dark:text-white">
                  Product Tax Class
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  Manage product tax classes including VAT, CST, CST Form C, Additional Tax, GST, and state.
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 shrink-0">
              <SearchBar
                value={search}
                onChange={setSearch}
                placeholder="Search tax class or state..."
                ariaLabel="Search product tax class"
                className="w-full sm:w-64 flex-initial"
              />

              {canCreate && (
                <button
                  type="button"
                  onClick={handleOpenCreate}
                  className="w-full sm:w-auto inline-flex h-10 sm:h-11 items-center justify-center gap-1.5 rounded-2xl border border-transparent bg-[#E8C16D] dark:bg-[#F5C451] px-3.5 sm:px-4 text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-[#080B11] transition-all shadow-xs hover:bg-[#d4af5a] dark:hover:bg-[#e0b040] active:scale-[0.98] cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <PlusCircle className="h-4 w-4 shrink-0 stroke-[2.5]" />
                  <span>Create</span>
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Table Card */}
        <section className="flex-1 min-h-0 flex flex-col max-h-[65dvh] lg:max-h-none rounded-2xl sm:rounded-3xl bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.08] shadow-sm overflow-hidden">
          <div className="flex-1 min-h-0 w-full overflow-auto custom-scrollbar">
            <table className="w-full min-w-[820px] border-collapse text-left font-sans">
              <thead className="sticky top-0 z-10 bg-[#FEFAEE] dark:bg-[#080B11] text-xs sm:text-sm font-bold tracking-wider text-[#6A4D1D] dark:text-[#E8C16D] border-b border-[#F5E6BE] dark:border-white/[0.08]">
 <tr>
 <th className="px-4 py-2.5 sm:py-3 border-r border-[#F0EAE0] dark:border-white/[0.06] w-20 text-left">
 Sr.No.
 </th>
 <th className="px-4 py-2.5 sm:py-3 border-r border-[#F0EAE0] dark:border-white/[0.06] text-left">
 Tax Class
 </th>
 <th className="px-4 py-2.5 sm:py-3 border-r border-[#F0EAE0] dark:border-white/[0.06] text-left">
 VAT
 </th>
 <th className="px-4 py-2.5 sm:py-3 border-r border-[#F0EAE0] dark:border-white/[0.06] text-left">
 CST
 </th>
 <th className="px-4 py-2.5 sm:py-3 border-r border-[#F0EAE0] dark:border-white/[0.06] text-left">
 CSTFormC
 </th>
 <th className="px-4 py-2.5 sm:py-3 border-r border-[#F0EAE0] dark:border-white/[0.06] text-left">
 AdditionalTax
 </th>
 <th className="px-4 py-2.5 sm:py-3 border-r border-[#F0EAE0] dark:border-white/[0.06] text-left">
 GST
 </th>
 <th className="px-4 py-2.5 sm:py-3 border-r border-[#F0EAE0] dark:border-white/[0.06] text-left">
 State
 </th>
 <th className="px-4 py-2.5 sm:py-3 text-left w-24">Action</th>
 </tr>
 </thead>

              <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06] text-xs sm:text-sm sm:text-[13px] text-[#0A0E1A] dark:text-slate-200 bg-white dark:bg-[#0F1626]">
                {loading ? (
                  <tr>
                    <td colSpan={9} className="py-16 text-center">
                      <div className="inline-flex items-center gap-2 text-slate-500 dark:text-slate-400">
                        <Loader2 className="h-5 w-5 animate-spin text-[#B88728] dark:text-[#F5C451]" />
                        <span>Loading product tax classes...</span>
                      </div>
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td
                      colSpan={9}
                      className="py-16 text-center text-slate-500 dark:text-slate-400"
                    >
                      No product tax classes found. Click <strong>Create</strong> to add one.
                    </td>
                  </tr>
                ) : (
                  items.map((item, idx) => (
                    <tr
                      key={item.id}
                      className="hover:bg-[#FEFAEE]/60 dark:hover:bg-white/[0.03] transition-colors"
                    >
                      <td className="px-4 py-3 border-r border-[#F0EAE0] dark:border-white/[0.06] font-semibold text-left">
                        {(page - 1) * limit + idx + 1}
                      </td>
                      <td className="px-4 py-3 border-r border-[#F0EAE0] dark:border-white/[0.06] font-bold text-left">
                        {item.name}
                      </td>
                      <td className="px-4 py-3 border-r border-[#F0EAE0] dark:border-white/[0.06] text-left tabular-nums">
                        {fmtRate(item.vat)}
                      </td>
                      <td className="px-4 py-3 border-r border-[#F0EAE0] dark:border-white/[0.06] text-left tabular-nums">
                        {fmtRate(item.cst)}
                      </td>
                      <td className="px-4 py-3 border-r border-[#F0EAE0] dark:border-white/[0.06] text-left tabular-nums">
                        {fmtRate(item.cstFormC)}
                      </td>
                      <td className="px-4 py-3 border-r border-[#F0EAE0] dark:border-white/[0.06] text-left tabular-nums">
                        {fmtRate(item.additionalTax)}
                      </td>
                      <td className="px-4 py-3 border-r border-[#F0EAE0] dark:border-white/[0.06] text-left font-semibold tabular-nums">
                        {fmtRate(item.gst)}
                      </td>
                      <td className="px-4 py-3 border-r border-[#F0EAE0] dark:border-white/[0.06] font-medium text-left">
                        {item.state}
                      </td>
                      <td className="px-4 py-2.5 text-left">
                        <div className="inline-flex items-center justify-start gap-1">
                          {canUpdate && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingItem(item);
                                setFormOpen(true);
                              }}
                              title="Edit"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#E8C16D]/50 dark:border-white/[0.12] bg-[#FEFAEE] dark:bg-[#080B11] text-[#6A4D1D] dark:text-[#E8C16D] hover:bg-[#E8C16D] hover:text-[#0A0E1A] transition-colors cursor-pointer"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {canDelete && (
                            <ActionMenu
                              items={[
                                {
                                  label: "Delete",
                                  icon: Trash2,
                                  onClick: () => setDeletingItem(item),
                                  variant: "danger",
                                },
                              ]}
                            />
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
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
            onLimitChange={(val) => {
              setLimit(val);
              setPage(1);
            }}
            onPageSizeChange={(val) => {
              setLimit(val);
              setPage(1);
            }}
          />
        </section>
      </div>

      <ProductTaxClassFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        editingItem={editingItem}
        nextCode={nextCode}
        onSaved={fetchItems}
      />

      <Modal
        open={Boolean(deletingItem)}
        onClose={() => setDeletingItem(null)}
        size="sm"
        contentClassName="!w-[calc(100vw-24px)] !max-w-[360px] sm:!max-w-md !max-h-[82dvh] sm:!max-h-[90vh]"
        title="Delete Product Tax Class"
        description={`Are you sure you want to delete "${deletingItem?.name || ""}"?`}
        icon={<Trash2 className="h-5 w-5 text-red-500" />}
      >
        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => setDeletingItem(null)}
            className="inline-flex h-10 sm:h-11 items-center justify-center rounded-2xl border border-[#E2E5EA] dark:border-white/[0.1] bg-white dark:bg-white/[0.04] px-4 text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-slate-200 hover:bg-[#F8F8F8] dark:hover:bg-white/[0.08] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirmDelete}
            disabled={deleting}
            className="inline-flex h-10 sm:h-11 items-center justify-center gap-2 rounded-2xl bg-red-600 hover:bg-red-700 dark:bg-rose-600 dark:hover:bg-rose-500 px-5 text-xs sm:text-sm font-bold text-white cursor-pointer disabled:opacity-60"
          >
            {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>Delete</span>
          </button>
        </div>
      </Modal>
    </DashboardLayout>
  );
}
