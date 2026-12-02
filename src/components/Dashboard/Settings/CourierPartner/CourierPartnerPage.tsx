"use client";

import React, { useCallback, useEffect, useState } from "react";
import { format } from "date-fns";
import {
  Edit3,
  Loader2,
  PlusCircle,
  Search,
  Trash2,
  Truck,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import Pagination from "@/components/ui/Pagination";
import ActionMenu from "@/components/ui/ActionMenu";
import Modal from "@/components/ui/Modal";
import { getMediaUrl } from "@/lib/utils";
import { useCurrentPagePermissions } from "@/utils/pagePermissions";
import { courierPartnerService } from "./services/courierPartner.service";
import type { CourierPartner } from "./types/courierPartner.types";
import CourierPartnerFormModal from "./components/CourierPartnerFormModal";
import UploadTrackingModal from "./components/UploadTrackingModal";

export default function CourierPartnerPage() {
  const { canCreate, canUpdate, canDelete } =
    useCurrentPagePermissions("settings/courier-partner");

  const [partners, setPartners] = useState<CourierPartner[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingPartner, setEditingPartner] = useState<CourierPartner | null>(null);
  const [nextCode, setNextCode] = useState<number>(1);

  const [uploadPartner, setUploadPartner] = useState<CourierPartner | null>(null);
  const [deletingPartner, setDeletingPartner] = useState<CourierPartner | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const fetchPartners = useCallback(async () => {
    try {
      setLoading(true);
      const data = await courierPartnerService.list({
        search: debouncedSearch,
        page,
        limit,
      });
      setPartners(data.items || []);
      setTotal(data.total || 0);
      setTotalPages(data.totalPages || 1);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load courier partners.");
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, page, limit]);

  useEffect(() => {
    fetchPartners();
  }, [fetchPartners]);

  const handleOpenCreate = async () => {
    setEditingPartner(null);
    try {
      const code = await courierPartnerService.getNextCode();
      setNextCode(code);
    } catch {
      setNextCode(total + 1);
    }
    setFormOpen(true);
  };

  const handleOpenEdit = (partner: CourierPartner) => {
    setEditingPartner(partner);
    setFormOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deletingPartner) return;
    try {
      setDeleting(true);
      const res = await courierPartnerService.remove(deletingPartner.id);
      toast.success(res.message || "Courier partner deleted.");
      setDeletingPartner(null);
      fetchPartners();
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete courier partner.");
    } finally {
      setDeleting(false);
    }
  };

  const formatDor = (dorStr?: string) => {
    if (!dorStr) return "-";
    try {
      return format(new Date(dorStr), "dd-MM-yyyy");
    } catch {
      return "-";
    }
  };

  return (
    <DashboardLayout title="Courier Partner">
      <div className="flex flex-col gap-3 sm:gap-4 font-sans max-w-[1600px] mx-auto lg:h-[calc(100dvh-135px)] lg:min-h-[520px] lg:overflow-hidden">
        {/* Page Header Card matching UI.md */}
        <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-6 lg:p-7 shadow-sm">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-1 min-w-0">
              <h1 className="text-xl sm:text-2xl md:text-[26px] font-black font-heading tracking-tight text-[#0A0E1A] dark:text-white">
                Courier Partner
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium">
                Manage courier partners, logos, service priorities, and tracking number pools.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 shrink-0">
              {/* Search Box */}
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#B88728] dark:text-[#F5C451] pointer-events-none" />
                <input
                  type="text"
                  aria-label="Search courier partner"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search courier partner..."
                  className="w-full h-11 pl-10 pr-8 text-xs sm:text-sm font-medium rounded-2xl bg-white dark:bg-[#080B11] border border-slate-200 dark:border-white/[0.08] text-[#0A0E1A] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#E8C16D]/40 focus:border-[#E8C16D] transition-colors"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-slate-400 hover:text-red-500 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {canCreate && (
                <button
                  type="button"
                  onClick={handleOpenCreate}
                  className="inline-flex w-full sm:w-auto min-h-[42px] sm:h-11 items-center justify-center gap-2 rounded-xl sm:rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] active:scale-[0.97] px-5 sm:px-6 text-xs sm:text-sm font-bold text-[#0A0E1A] transition-all cursor-pointer shadow-sm shrink-0"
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
            <table className="w-full min-w-[820px] border-collapse text-center">
              <thead className="sticky top-0 z-10 bg-[#FEFAEE] dark:bg-[#080B11] text-xs font-bold tracking-wider text-[#6A4D1D] dark:text-[#E8C16D] border-b border-[#F5E6BE] dark:border-white/[0.08]">
                <tr>
                  <th className="px-4 py-3.5 border-r border-[#F0EAE0] dark:border-white/[0.06] w-16 text-center">
                    No.
                  </th>
                  <th className="px-4 py-3.5 border-r border-[#F0EAE0] dark:border-white/[0.06] text-center">
                    Courier Partner
                  </th>
                  <th className="px-4 py-3.5 border-r border-[#F0EAE0] dark:border-white/[0.06] text-center w-24">
                    Logo
                  </th>
                  <th className="px-4 py-3.5 border-r border-[#F0EAE0] dark:border-white/[0.06] text-center">
                    D.O.R.
                  </th>
                  <th className="px-4 py-3.5 border-r border-[#F0EAE0] dark:border-white/[0.06] text-center">
                    Free Tracking No
                  </th>
                  <th className="px-4 py-3.5 border-r border-[#F0EAE0] dark:border-white/[0.06] text-center">
                    Service Priority
                  </th>
                  <th className="px-4 py-3.5 border-r border-[#F0EAE0] dark:border-white/[0.06] text-center">
                    Is Tracking No Required
                  </th>
                  <th className="px-4 py-3.5 border-r border-[#F0EAE0] dark:border-white/[0.06] text-center w-32">
                    Tracking
                  </th>
                  <th className="px-4 py-3.5 text-center w-24">Action</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#F0EAE0] dark:divide-white/[0.06] text-xs sm:text-[13px] text-[#0A0E1A] dark:text-slate-200">
                {loading ? (
                  <tr>
                    <td colSpan={9} className="py-16 text-center">
                      <div className="inline-flex items-center gap-2 text-slate-500 dark:text-slate-400">
                        <Loader2 className="h-5 w-5 animate-spin text-[#B88728] dark:text-[#F5C451]" />
                        <span>Loading courier partners...</span>
                      </div>
                    </td>
                  </tr>
                ) : partners.length === 0 ? (
                  <tr>
                    <td
                      colSpan={9}
                      className="py-16 text-center text-slate-500 dark:text-slate-400"
                    >
                      No courier partners found. Click <strong>Create</strong> to add one.
                    </td>
                  </tr>
                ) : (
                  partners.map((partner, idx) => (
                    <tr
                      key={partner.id}
                      className="hover:bg-[#FEFAEE]/60 dark:hover:bg-white/[0.03] transition-colors"
                    >
                      <td className="px-4 py-3 border-r border-[#F0EAE0] dark:border-white/[0.06] font-semibold">
                        {(page - 1) * limit + idx + 1}
                      </td>
                      <td className="px-4 py-3 border-r border-[#F0EAE0] dark:border-white/[0.06] font-bold">
                        {partner.name}
                      </td>
                      <td className="px-4 py-2.5 border-r border-[#F0EAE0] dark:border-white/[0.06]">
                        <div className="mx-auto h-8 w-8 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] flex items-center justify-center overflow-hidden">
                          {partner.logo ? (
                            <img
                              src={getMediaUrl(partner.logo)}
                              alt={partner.name}
                              className="h-full w-full object-contain p-0.5"
                            />
                          ) : (
                            <Truck className="h-4 w-4 text-[#B88728] dark:text-[#E8C16D]" />
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 border-r border-[#F0EAE0] dark:border-white/[0.06] whitespace-nowrap font-medium">
                        {formatDor(partner.dor)}
                      </td>
                      <td className="px-4 py-3 border-r border-[#F0EAE0] dark:border-white/[0.06] text-center font-semibold tabular-nums">
                        {partner.freeTrackingNo ?? 0}
                      </td>
                      <td className="px-4 py-3 border-r border-[#F0EAE0] dark:border-white/[0.06] text-center font-semibold tabular-nums">
                        {partner.servicePriority ?? 0}
                      </td>
                      <td className="px-4 py-3 border-r border-[#F0EAE0] dark:border-white/[0.06] text-center">
                        <span
                          className={`inline-flex items-center rounded-lg px-2.5 py-0.5 text-[11px] font-bold border ${
                            partner.isTrackingNoRequired
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20"
                              : "bg-slate-100 text-slate-600 border-slate-200 dark:bg-white/[0.05] dark:text-slate-400 dark:border-white/[0.08]"
                          }`}
                        >
                          {partner.isTrackingNoRequired ? "Yes" : "No"}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 border-r border-[#F0EAE0] dark:border-white/[0.06] text-center">
                        {canUpdate && (
                          <button
                            type="button"
                            onClick={() => setUploadPartner(partner)}
                            className="inline-flex h-8 items-center justify-center gap-1.5 rounded-xl border border-[#E8C16D]/60 dark:border-white/[0.15] bg-[#FEFAEE] dark:bg-[#080B11] px-3 text-xs font-bold text-[#6A4D1D] dark:text-[#E8C16D] hover:bg-[#FDF2D1] dark:hover:bg-[#E8C16D] dark:hover:text-[#0A0E1A] transition-all cursor-pointer"
                          >
                            <Upload className="h-3.5 w-3.5" />
                            <span>Upload</span>
                          </button>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        <div className="inline-flex items-center justify-center gap-1">
                          {canUpdate && (
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(partner)}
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
                                  onClick: () => setDeletingPartner(partner),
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

      {/* Add / Edit Modal */}
      <CourierPartnerFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        editingPartner={editingPartner}
        nextCode={nextCode}
        onSaved={fetchPartners}
      />

      {/* Upload Tracking Modal */}
      <UploadTrackingModal
        open={Boolean(uploadPartner)}
        onClose={() => setUploadPartner(null)}
        partner={uploadPartner}
        onUploaded={fetchPartners}
      />

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deletingPartner)}
        onClose={() => setDeletingPartner(null)}
        size="sm"
        contentClassName="!w-[calc(100vw-24px)] !max-w-[360px] sm:!max-w-md !max-h-[82dvh] sm:!max-h-[90vh]"
        title="Delete Courier Partner"
        description={`Are you sure you want to delete "${deletingPartner?.name || ""}"?`}
        icon={<Trash2 className="h-5 w-5 text-red-500" />}
      >
        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => setDeletingPartner(null)}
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
