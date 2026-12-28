"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import type { MouseEvent as ReactMouseEvent } from "react";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import {
  Check,
  ClipboardList,
  Columns3,
  Ellipsis,
  Eye,
  Filter,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import DateRangePicker from "@/components/ui/DateRangePicker";
import DeleteConfirmModal from "@/components/ui/DeleteConfirmModal";
import Pagination from "@/components/ui/Pagination";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import {
  inHouseJobWorkOrderService,
  type InHouseJobWorkOrderRecord,
} from "./services/inHouseJobWorkOrder.service";

const panel =
  "rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm";

const ALL_COLUMNS = [
  "orderNo",
  "designSku",
  "process",
  "orderQty",
  "party",
  "status",
] as const;
type ColumnKey = (typeof ALL_COLUMNS)[number];

const COLUMN_LABELS: Record<ColumnKey, string> = {
  orderNo: "Order No.",
  designSku: "Design SKU.",
  process: "Process Name / Type.",
  orderQty: "Order Qty.",
  party: "Party Name / Exp. Date.",
  status: "Order Status.",
};

function fmtDate(val?: string | null): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "-";
  return `${String(d.getDate()).padStart(2, "0")}-${String(d.getMonth() + 1).padStart(
    2,
    "0"
  )}-${d.getFullYear()}`;
}

function fmtQty(n: number | undefined | null): string {
  return Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function InHouseJobWorkOrderView() {
  const router = useRouter();
  const [records, setRecords] = useState<InHouseJobWorkOrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [skuFilter, setSkuFilter] = useState("");
  const [partyFilter, setPartyFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [dateRange, setDateRange] = useState<{ start: Date | null; end: Date | null }>({
    start: null,
    end: null,
  });
  const [search, setSearch] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [visible, setVisible] = useState<Record<ColumnKey, boolean>>({
    orderNo: true,
    designSku: true,
    process: true,
    orderQty: true,
    party: true,
    status: true,
  });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [openActionId, setOpenActionId] = useState<string | null>(null);
  const [actionMenuPos, setActionMenuPos] = useState({ top: 0, left: 0 });
  const [viewRecord, setViewRecord] = useState<InHouseJobWorkOrderRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<InHouseJobWorkOrderRecord | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await inHouseJobWorkOrderService.getAll();
      setRecords(Array.isArray(data.records) ? data.records : []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load Job Work Orders.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Load job work orders on mount.
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (!openActionId) return;
    const onOutside = (event: MouseEvent) => {
      if (!(event.target instanceof Element) || !event.target.closest("[data-ihjwo-actions]")) {
        setOpenActionId(null);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, [openActionId]);

  const filtered = useMemo(() => {
    const skuQ = skuFilter.trim().toLowerCase();
    const partyQ = partyFilter.trim().toLowerCase();
    const globalQ = search.trim().toLowerCase();
    return records.filter((r) => {
      if (skuQ && !(r.items || []).some((it) => it.designSku.toLowerCase().includes(skuQ))) {
        return false;
      }
      if (partyQ && !r.partyName.toLowerCase().includes(partyQ)) return false;
      if (statusFilter && r.status !== statusFilter) return false;
      if (dateRange.start || dateRange.end) {
        const d = r.orderDate ? new Date(r.orderDate) : null;
        if (!d || Number.isNaN(d.getTime())) return false;
        if (dateRange.start && d < new Date(new Date(dateRange.start).setHours(0, 0, 0, 0))) return false;
        if (dateRange.end && d > new Date(new Date(dateRange.end).setHours(23, 59, 59, 999))) return false;
      }
      if (globalQ) {
        const hay = [
          r.orderNo,
          r.processName,
          r.processType,
          r.partyName,
          r.status,
          ...(r.items || []).map((it) => it.designSku),
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(globalQ)) return false;
      }
      return true;
    });
  }, [records, skuFilter, partyFilter, statusFilter, dateRange, search]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Reset pagination on filter change.
    setPage(1);
  }, [skuFilter, partyFilter, statusFilter, dateRange, search]);

  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);
  const totalOrderQty = useMemo(
    () => filtered.reduce((sum, r) => sum + Number(r.orderQty || 0), 0),
    [filtered]
  );

  const activeActionRow = useMemo(
    () => records.find((r) => r.id === openActionId) || null,
    [records, openActionId]
  );

  const toggleActionMenu = (event: ReactMouseEvent<HTMLButtonElement>, id: string) => {
    event.stopPropagation();
    if (openActionId === id) {
      setOpenActionId(null);
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const menuHeight = 114;
    const top =
      rect.bottom + menuHeight + 6 <= window.innerHeight - 8
        ? rect.bottom + 6
        : Math.max(8, rect.top - menuHeight - 6);
    setActionMenuPos({
      top,
      left: Math.min(window.innerWidth - 176, Math.max(12, rect.right - 160)),
    });
    setOpenActionId(id);
  };

  const handleDelete = (row: InHouseJobWorkOrderRecord) => {
    setDeleteTarget(row);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const row = deleteTarget;
    setDeletingId(row.id);
    try {
      await inHouseJobWorkOrderService.remove(row.id);
      setRecords((cur) => cur.filter((r) => r.id !== row.id));
      toast.success(`Deleted ${row.orderNo}`);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete order.");
    } finally {
      setDeletingId(null);
    }
  };

  const reset = () => {
    setSkuFilter("");
    setPartyFilter("");
    setStatusFilter("");
    setDateRange({ start: null, end: null });
    setSearch("");
    void loadData();
  };

  const statusBadge = (status: string) => {
    if (status === "Completed") {
      return "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400";
    }
    if (status === "Open") {
      return "border-blue-400/50 bg-blue-500/10 text-blue-600 dark:text-blue-300";
    }
    return "border-[#E8C16D]/50 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]";
  };

  return (
    <DashboardLayout title="Order [ Job Work - In House ]" fitViewport>
      <div className="h-full min-h-0 w-full min-w-0 flex flex-col gap-3 overflow-hidden font-sans">
        {/* Header Card */}
        <section className={`${panel} shrink-0 p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7`}>
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]">
                <ClipboardList className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-lg font-black tracking-tight text-[#0A0E1A] dark:text-white min-[425px]:text-xl">
                  Order [ Job Work - In House ]
                </h1>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
                  Manage in house job work order.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => router.push("/dashboard/production/in-house/job-work/order/create")}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#E8C16D] dark:bg-[#F5C451] px-4 text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-[#080B11] shadow-sm hover:bg-[#d4af5a] dark:hover:bg-[#e0b040] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Create</span>
            </button>
          </div>
        </section>

        {/* Filter Bar */}
        <section className={`${panel} min-w-0 shrink-0 p-3 sm:p-3.5`}>
          <div className="flex flex-col gap-2 xl:flex-row xl:items-center xl:gap-2">
            <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:gap-2 xl:flex-1 xl:min-w-0">
              <label className="relative w-full lg:w-36 lg:shrink-0 xl:order-2 xl:ml-auto xl:w-44">
                <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Global search.."
                  className="h-9 sm:h-10 w-full rounded-full border border-[#E7E0D2] bg-white pl-8 pr-3 text-xs text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white"
                />
              </label>

              <div
                className={`${
                  filtersOpen ? "grid" : "hidden"
                } grid-cols-1 gap-2 sm:grid sm:grid-cols-2 lg:flex lg:flex-1 lg:min-w-0 lg:items-center lg:gap-2 xl:order-1`}
              >
                <div className="hidden h-9 w-9 shrink-0 place-items-center rounded-full border border-[#E8C16D]/60 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D] xl:grid">
                  <Filter className="h-4 w-4" />
                </div>

                <label className="relative min-w-0 w-full lg:flex-1 xl:flex-none xl:w-40">
                  <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 pointer-events-none" />
                  <input
                    value={skuFilter}
                    onChange={(e) => setSkuFilter(e.target.value)}
                    placeholder="Design SKU"
                    className="h-9 sm:h-10 w-full rounded-full border border-[#E7E0D2] bg-white pl-8 pr-3 text-xs text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white"
                  />
                </label>

                <label className="relative min-w-0 w-full lg:flex-1 xl:flex-none xl:w-40">
                  <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 pointer-events-none" />
                  <input
                    value={partyFilter}
                    onChange={(e) => setPartyFilter(e.target.value)}
                    placeholder="Party"
                    className="h-9 sm:h-10 w-full rounded-full border border-[#E7E0D2] bg-white pl-8 pr-3 text-xs text-[#0A0E1A] outline-none focus:border-[#E8C16D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white"
                  />
                </label>

                <div className="min-w-0 w-full lg:flex-1 xl:flex-none xl:w-44 2xl:w-48">
                  <DateRangePicker
                    from={dateRange.start ?? undefined}
                    to={dateRange.end ?? undefined}
                    onChange={({ from, to }) =>
                      setDateRange({ start: from ?? null, end: to ?? null })
                    }
                    onClear={() => setDateRange({ start: null, end: null })}
                    placeholder="Order Date"
                    triggerClassName="h-9 sm:h-10 w-full sm:w-full min-w-0 sm:min-w-0 rounded-full px-3.5 py-0 text-xs border-[#E7E0D2] bg-white dark:border-white/[0.08] dark:bg-[#080B11]"
                  />
                </div>

                <div className="min-w-0 w-full lg:flex-1 xl:flex-none xl:w-40">
                  <ThemeSelectDropdown
                    value={statusFilter}
                    onChange={setStatusFilter}
                    options={[
                      { value: "", label: "Order Status" },
                      { value: "Pending", label: "Pending" },
                      { value: "Open", label: "Open" },
                      { value: "Completed", label: "Completed" },
                    ]}
                    usePortal
                    className="w-full"
                    buttonClassName="h-9 sm:h-10 w-full justify-between rounded-full border-[#E7E0D2] bg-white px-3 text-xs font-semibold text-[#0A0E1A] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white"
                  />
                </div>
              </div>
            </div>

            <div className="flex w-full items-center justify-end gap-2 xl:w-auto xl:shrink-0">
              <button
                type="button"
                onClick={() => setFiltersOpen((o) => !o)}
                title="Filters"
                className="inline-flex xl:hidden h-9 flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-full border border-[#E8C16D] bg-[#E8C16D] px-4 text-xs font-bold text-[#0A0E1A] shadow-sm transition hover:bg-[#d4af5a] sm:border-[#E8C16D]/60 sm:bg-[#FFF9EC] sm:text-[#B88728] sm:dark:bg-[#1A160E] sm:dark:text-[#E8C16D] cursor-pointer"
              >
                <Filter className="h-3.5 w-3.5" />
                <span>Filters</span>
              </button>

              <div className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setColumnsOpen((o) => !o)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#E7E0D2] bg-white px-3 text-xs font-semibold text-[#0A0E1A] hover:border-[#E8C16D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-white cursor-pointer"
                >
                  <Columns3 className="h-3.5 w-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                  <span className="hidden sm:inline">Columns</span>
                </button>
                {columnsOpen && (
                  <div className="absolute right-0 z-40 mt-1.5 w-52 rounded-2xl border border-[#E7E0D2] bg-white p-1.5 shadow-2xl dark:border-white/[0.1] dark:bg-[#121620]">
                    {ALL_COLUMNS.map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setVisible((prev) => ({ ...prev, [key]: !prev[key] }))}
                        className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-[#0A0E1A] hover:bg-[#FFF9EC] dark:text-white dark:hover:bg-white/[0.06] cursor-pointer"
                      >
                        <span>{COLUMN_LABELS[key]}</span>
                        {visible[key] && (
                          <Check className="h-3.5 w-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={reset}
                title="Reset & Refresh"
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-rose-200 bg-rose-50 text-rose-500 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:hover:bg-rose-500/20 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>
          </div>
        </section>

        {/* Table + Footer + Pagination */}
        <section className={`${panel} flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden`}>
          <div className="custom-scrollbar min-h-0 flex-1 overflow-auto">
            <table className="w-full min-w-[980px] border-collapse text-left">
              <thead>
                <tr className="whitespace-nowrap border-b border-[#F5E6BE] bg-[#FEFAEE] text-sm font-bold uppercase tracking-wider text-[#6A4D1D] dark:border-white/[0.08] dark:bg-[#080B11] dark:text-[#E8C16D]">
                  <th className="w-12 px-3 py-3 text-center">No.</th>
                  {visible.orderNo && <th className="px-3.5 py-3">Order No.</th>}
                  {visible.designSku && <th className="px-3.5 py-3">Design SKU.</th>}
                  {visible.process && <th className="px-3.5 py-3">Process Name / Type.</th>}
                  {visible.orderQty && <th className="px-3.5 py-3 text-right">Order Qty.</th>}
                  {visible.party && <th className="px-3.5 py-3">Party Name / Exp. Date.</th>}
                  {visible.status && <th className="px-3.5 py-3 text-center">Order Status.</th>}
                  <th className="w-20 px-3 py-3 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs dark:divide-white/[0.05]">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="py-16 text-center text-slate-400">
                      Loading job work orders…
                    </td>
                  </tr>
                ) : pageRows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-16 text-center">
                      <div className="flex flex-col items-center justify-center gap-2 text-slate-400">
                        <div className="grid h-11 w-11 place-items-center rounded-2xl border border-[#E8C16D]/30 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]">
                          <ClipboardList className="h-5 w-5" />
                        </div>
                        <p className="text-xs font-semibold">No Job Work Orders found</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  pageRows.map((row, idx) => (
                    <tr
                      key={row.id}
                      className="transition-colors hover:bg-[#FFF9EC]/45 dark:hover:bg-white/[0.02]"
                    >
                      <td className="px-3 py-3 text-center font-medium text-slate-500">
                        {(page - 1) * pageSize + idx + 1}
                      </td>
                      {visible.orderNo && (
                        <td className="px-3.5 py-3">
                          <div className="font-mono font-bold text-[#0A0E1A] dark:text-white">
                            {row.orderNo}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {fmtDate(row.orderDate)}
                          </div>
                        </td>
                      )}
                      {visible.designSku && (
                        <td className="px-3.5 py-3">
                          <ul className="space-y-0.5 text-xs font-semibold text-[#0A0E1A] dark:text-white">
                            {(row.items || []).map((it, i) => (
                              <li key={`${it.id}-${i}`}>• {it.designSku || "-"}</li>
                            ))}
                          </ul>
                        </td>
                      )}
                      {visible.process && (
                        <td className="px-3.5 py-3">
                          <div className="font-bold text-[#0A0E1A] dark:text-white">
                            {row.processName || "-"}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {row.processType || "Process Trim"}
                          </div>
                        </td>
                      )}
                      {visible.orderQty && (
                        <td className="px-3.5 py-3 text-right font-mono font-bold text-[#0A0E1A] dark:text-white">
                          {fmtQty(row.orderQty)}
                        </td>
                      )}
                      {visible.party && (
                        <td className="px-3.5 py-3">
                          <div className="font-bold text-[#0A0E1A] dark:text-white">
                            {row.partyName || "-"}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {fmtDate(row.expRequiredDate || row.orderDate)}
                          </div>
                        </td>
                      )}
                      {visible.status && (
                        <td className="px-3.5 py-3 text-center">
                          <span
                            className={`inline-flex rounded-full border px-3 py-0.5 text-[11px] font-bold ${statusBadge(
                              row.status
                            )}`}
                          >
                            {row.status || "Pending"}
                          </span>
                        </td>
                      )}
                      <td className="px-3 py-2 text-center">
                        <button
                          type="button"
                          data-ihjwo-actions
                          onClick={(e) => toggleActionMenu(e, row.id)}
                          className="inline-grid h-8 w-8 place-items-center rounded-lg text-slate-500 hover:bg-[#FFF9EC] hover:text-[#B88728] dark:text-slate-400 dark:hover:bg-white/[0.06] cursor-pointer"
                        >
                          <Ellipsis className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot>
                <tr className="border-t border-[#E7E0D2] bg-[#FEFAEE]/70 text-xs font-bold dark:border-white/[0.08] dark:bg-[#080B11]">
                  <td colSpan={1 + Number(visible.orderNo) + Number(visible.designSku) + Number(visible.process)} className="px-4 py-2.5">
                    Total. {filtered.length}
                  </td>
                  {visible.orderQty && (
                    <td className="px-3.5 py-2.5 text-right font-mono">
                      <span className="mr-1.5 font-sans text-slate-400">Sum.</span>
                      {fmtQty(totalOrderQty)}
                    </td>
                  )}
                  <td colSpan={Number(visible.party) + Number(visible.status) + 1} />
                </tr>
              </tfoot>
            </table>
          </div>
          <Pagination
            page={page}
            totalPages={Math.max(1, Math.ceil(filtered.length / pageSize))}
            totalRecords={filtered.length}
            pageSize={pageSize}
            itemName="entries"
            variant="theme"
            onPageChange={setPage}
            onPageSizeChange={(size: number) => {
              setPageSize(size);
              setPage(1);
            }}
            className="shrink-0 border-t border-[#E7E0D2]/70 bg-[#FEFAEE]/40 px-3 py-3 dark:border-white/[0.08] dark:bg-[#080B11]/40 sm:px-6"
          />
        </section>
      </div>

      {/* Portal Action Menu */}
      {openActionId &&
        activeActionRow &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            data-ihjwo-actions
            style={{ top: actionMenuPos.top, left: actionMenuPos.left }}
            className="fixed z-50 w-40 rounded-2xl border border-[#E7E0D2] bg-white p-1.5 shadow-2xl dark:border-white/[0.1] dark:bg-[#121620]"
          >
            <button
              type="button"
              onClick={() => {
                const id = activeActionRow.id;
                setOpenActionId(null);
                router.push(`/dashboard/production/in-house/job-work/order/view/${encodeURIComponent(id)}`);
              }}
              className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-[#0A0E1A] hover:bg-[#FFF9EC] dark:text-white dark:hover:bg-white/[0.06] cursor-pointer"
            >
              <Eye className="h-3.5 w-3.5 text-slate-500" />
              <span>View</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const id = activeActionRow.id;
                setOpenActionId(null);
                router.push(`/dashboard/production/in-house/job-work/order/create?id=${encodeURIComponent(id)}`);
              }}
              className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-[#0A0E1A] hover:bg-[#FFF9EC] dark:text-white dark:hover:bg-white/[0.06] cursor-pointer"
            >
              <Pencil className="h-3.5 w-3.5 text-slate-500" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              disabled={deletingId === activeActionRow.id}
              onClick={() => {
                setOpenActionId(null);
                void handleDelete(activeActionRow);
              }}
              className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50 dark:text-rose-300 dark:hover:bg-rose-500/10 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete</span>
            </button>
          </div>,
          document.body
        )}

      {/* Quick View Modal */}
      {viewRecord && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onMouseDown={() => setViewRecord(null)}
        >
          <section
            className="w-full max-w-2xl rounded-2xl border border-[#E7E0D2] bg-white shadow-2xl dark:border-white/[0.1] dark:bg-[#0F1626] overflow-hidden"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <header className="flex items-center justify-between border-b border-[#E7E0D2] px-5 py-4 dark:border-white/[0.08]">
              <div>
                <h2 className="text-sm font-black text-[#0A0E1A] dark:text-white">
                  Job Work Order · {viewRecord.orderNo}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {viewRecord.processName} · {fmtDate(viewRecord.orderDate)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewRecord(null)}
                className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </header>
            <div className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  ["Party", viewRecord.partyName],
                  ["Status", viewRecord.status],
                  ["Exp. Date", fmtDate(viewRecord.expRequiredDate)],
                  ["Prepared By", viewRecord.preparedBy || "-"],
                ].map(([label, val]) => (
                  <div key={label} className="rounded-xl border border-[#E7E0D2] bg-[#FAF8F4] p-2.5 dark:border-white/[0.08] dark:bg-[#080B11]">
                    <div className="text-[10px] text-slate-500">{label}</div>
                    <div className="mt-0.5 font-bold text-[#0A0E1A] dark:text-white">{val}</div>
                  </div>
                ))}
              </div>
              <div className="overflow-hidden rounded-xl border border-[#E7E0D2] dark:border-white/[0.08]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FEFAEE] text-[#6A4D1D] dark:bg-[#080B11] dark:text-[#E8C16D]">
                    <tr>
                      <th className="px-3 py-2">Design Material SKU</th>
                      <th className="px-3 py-2">Unit</th>
                      <th className="px-3 py-2 text-right">Order Qty</th>
                      <th className="px-3 py-2 text-right">Rate</th>
                      <th className="px-3 py-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                    {(viewRecord.items || []).map((it, idx) => (
                      <tr key={`${it.id}-${idx}`}>
                        <td className="px-3 py-2 font-bold">{it.designSku}</td>
                        <td className="px-3 py-2">{it.unit}</td>
                        <td className="px-3 py-2 text-right font-mono">{fmtQty(it.orderQty)}</td>
                        <td className="px-3 py-2 text-right font-mono">₹ {fmtQty(it.rate)}</td>
                        <td className="px-3 py-2 text-right font-mono font-bold">₹ {fmtQty(it.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {viewRecord.remarks && (
                <p className="text-slate-600 dark:text-slate-300">
                  <span className="font-bold">Remarks:</span> {viewRecord.remarks}
                </p>
              )}
            </div>
          </section>
        </div>
      )}
      <DeleteConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Job Work Order"
        itemLabel={deleteTarget?.orderNo}
        loading={Boolean(deleteTarget && deletingId === deleteTarget.id)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </DashboardLayout>
  );
}
