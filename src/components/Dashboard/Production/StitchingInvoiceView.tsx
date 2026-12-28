"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  ArrowUpDown,
  Calculator,
  Check,
  ClipboardList,
  Columns3,
  Eye,
  FileText,
  Filter,
  MoreHorizontal,
  Pencil,
  PinOff,
  Plus,
  RotateCcw,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import DatePicker from "@/components/ui/DatePicker";
import Pagination from "@/components/ui/Pagination";
import DeleteConfirmModal from "@/components/ui/DeleteConfirmModal";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import ViewStitchingInvoiceModal from "./ViewStitchingInvoiceModal";
import {
  StitchingInvoiceRecord,
  stitchingInvoiceService,
} from "./services/stitchingInvoice.service";

function fmtDate(val?: string | null): string {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "-";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`;
}

function fmtMoney(val: number | string | undefined | null): string {
  const n = Number(val || 0);
  return `₹ ${n.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function computeStatusBadge(row: StitchingInvoiceRecord): {
  label: string;
  tone: "due" | "partial" | "close";
} {
  const status = String(row.paymentStatus || "Due");
  if (status === "Close" || status === "Closed") {
    return { label: "Close", tone: "close" };
  }
  if (status === "Partial") {
    return { label: "Partial", tone: "partial" };
  }
  if (row.dueDate) {
    const due = new Date(row.dueDate);
    const today = new Date();
    due.setHours(0, 0, 0, 0);
    today.setHours(0, 0, 0, 0);
    const diffDays = Math.floor(
      (today.getTime() - due.getTime()) / (1000 * 60 * 60 * 24)
    );
    if (diffDays > 0) {
      return { label: `Due [${diffDays}]`, tone: "due" };
    }
  }
  return { label: "Due", tone: "due" };
}

type ColKey =
  | "InvoiceNo"
  | "LotSku"
  | "Date"
  | "Party"
  | "PartyBillNo"
  | "PartyChallanNo"
  | "InvoiceType"
  | "Qty"
  | "NetAmount"
  | "Paid"
  | "PaymentStatus";

const COLS_LIST: ColKey[] = [
  "InvoiceNo",
  "LotSku",
  "Date",
  "Party",
  "PartyBillNo",
  "PartyChallanNo",
  "InvoiceType",
  "Qty",
  "NetAmount",
  "Paid",
  "PaymentStatus",
];

const COL_LABELS: Record<ColKey, string> = {
  InvoiceNo: "Invoice No.",
  LotSku: "Lot No. & Product SKU.",
  Date: "Date.",
  Party: "Party.",
  PartyBillNo: "Party Bill No.",
  PartyChallanNo: "Party Challan No.",
  InvoiceType: "Invoice Type.",
  Qty: "Qty.",
  NetAmount: "Net Amount.",
  Paid: "Paid.",
  PaymentStatus: "Payment Status.",
};

const INVOICE_TYPE_OPTIONS = [
  { value: "", label: "Invoice Type" },
  { value: "Tax Invoice", label: "Tax Invoice" },
  { value: "Bill of Supply", label: "Bill of Supply" },
  { value: "Job Work", label: "Job Work" },
];

export default function StitchingInvoiceView() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [records, setRecords] = useState<StitchingInvoiceRecord[]>([]);
  const [viewRecord, setViewRecord] = useState<StitchingInvoiceRecord | null>(null);

  const [skuFilter, setSkuFilter] = useState("");
  const [lotFilter, setLotFilter] = useState("");
  const [partyFilter, setPartyFilter] = useState("");
  const [billNoFilter, setBillNoFilter] = useState("");
  const [invoiceTypeFilter, setInvoiceTypeFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [globalSearch, setGlobalSearch] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [colsOpen, setColsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [showAggregations, setShowAggregations] = useState(true);
  const [pinnedCols, setPinnedCols] = useState<string[]>([]);
  const colsRef = useRef<HTMLDivElement>(null);
  const settingsRef = useRef<HTMLDivElement>(null);

  const [visibleCols, setVisibleCols] = useState<Record<ColKey, boolean>>({
    InvoiceNo: true,
    LotSku: true,
    Date: true,
    Party: true,
    PartyBillNo: true,
    PartyChallanNo: true,
    InvoiceType: true,
    Qty: true,
    NetAmount: true,
    Paid: true,
    PaymentStatus: true,
  });

  const [sortConfig, setSortConfig] = useState<{
    key: "sivNo" | "invoiceDate" | "qty" | "netAmount" | "paidAmount";
    dir: "asc" | "desc";
  } | null>(null);

  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<(typeof records)[number] | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number }>({
    top: 0,
    left: 0,
  });

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const loadInvoices = useCallback(async () => {
    setLoading(true);
    try {
      const res = await stitchingInvoiceService.getAll();
      setRecords(Array.isArray(res?.invoices) ? res.invoices : []);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load Stitching Invoices");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInvoices();
  }, [loadInvoices]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (colsRef.current && !colsRef.current.contains(e.target as Node)) {
        setColsOpen(false);
      }
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
      }
      const target = e.target as HTMLElement | null;
      if (!target?.closest("[data-siv-menu]")) {
        setOpenMenuId(null);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const hasActiveFilters = Boolean(
    skuFilter ||
      lotFilter ||
      partyFilter ||
      billNoFilter ||
      invoiceTypeFilter ||
      dateFilter ||
      globalSearch
  );

  const resetFilters = () => {
    setSkuFilter("");
    setLotFilter("");
    setPartyFilter("");
    setBillNoFilter("");
    setInvoiceTypeFilter("");
    setDateFilter("");
    setGlobalSearch("");
    setPage(1);
  };

  const filteredRecords = useMemo(() => {
    const sq = skuFilter.trim().toLowerCase();
    const lq = lotFilter.trim().toLowerCase();
    const pq = partyFilter.trim().toLowerCase();
    const bq = billNoFilter.trim().toLowerCase();
    const itq = invoiceTypeFilter.trim().toLowerCase();
    const dq = dateFilter.trim();
    const gq = globalSearch.trim().toLowerCase();

    const list = records.filter((r) => {
      const lotsStr = (r.lots || []).map((l) => l.lotNo).join(", ");
      const skusStr = (r.lots || []).map((l) => l.productSku).join(", ");
      const challansStr = (r.partyChallanNos || []).join(", ");

      if (sq && !skusStr.toLowerCase().includes(sq)) return false;
      if (lq && !lotsStr.toLowerCase().includes(lq)) return false;
      if (pq && !(r.partyName || "").toLowerCase().includes(pq)) return false;
      if (bq && !(r.partyBillNo || "").toLowerCase().includes(bq)) return false;
      if (itq && (r.invoiceType || "").toLowerCase() !== itq) return false;
      if (dq && (!r.invoiceDate || String(r.invoiceDate).slice(0, 10) !== dq)) return false;
      if (gq) {
        const hay = [
          r.sivNo,
          lotsStr,
          skusStr,
          r.partyName,
          r.partyBillNo,
          challansStr,
          r.invoiceType,
          r.paymentStatus,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(gq)) return false;
      }
      return true;
    });

    if (!sortConfig) return list;
    return [...list].sort((a, b) => {
      const mult = sortConfig.dir === "asc" ? 1 : -1;
      if (
        sortConfig.key === "qty" ||
        sortConfig.key === "netAmount" ||
        sortConfig.key === "paidAmount"
      ) {
        return ((Number(a[sortConfig.key]) || 0) - (Number(b[sortConfig.key]) || 0)) * mult;
      }
      return String(a[sortConfig.key] || "").localeCompare(String(b[sortConfig.key] || "")) * mult;
    });
  }, [
    records,
    skuFilter,
    lotFilter,
    partyFilter,
    billNoFilter,
    invoiceTypeFilter,
    dateFilter,
    globalSearch,
    sortConfig,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedRecords = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredRecords.slice(start, start + pageSize);
  }, [filteredRecords, safePage, pageSize]);

  const sums = useMemo(
    () =>
      filteredRecords.reduce(
        (acc, r) => {
          acc.qty += Number(r.qty || 0);
          acc.netAmount += Number(r.netAmount || 0);
          acc.paidAmount += Number(r.paidAmount || 0);
          return acc;
        },
        { qty: 0, netAmount: 0, paidAmount: 0 }
      ),
    [filteredRecords]
  );

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeletingId(deleteTarget.id);
    try {
      await stitchingInvoiceService.remove(deleteTarget.id);
      toast.success("Stitching Invoice deleted");
      setDeleteTarget(null);
      loadInvoices();
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete Stitching Invoice");
    } finally {
      setDeletingId(null);
    }
  };

  const activeItem = records.find((r) => r.id === openMenuId) || null;

  return (
    <DashboardLayout fitViewport title="Invoice [ Stitching ]">
      <div className="h-full min-h-0 flex flex-col gap-3 overflow-hidden">
        {/* Header */}
        <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-[#0A0E1A] dark:text-white">
                  Invoice [ Stitching ]
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Manage Stitching invoice
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                router.push("/dashboard/production/in-house/stitching/invoice/create")
              }
              className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl bg-[#E8C16D] dark:bg-[#F5C451] hover:bg-[#dfb558] dark:hover:bg-[#e0b040] text-xs font-bold text-[#0A0E1A] dark:text-[#080B11] shadow-xs cursor-pointer transition-all whitespace-nowrap ml-auto"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create</span>
            </button>
          </div>
        </section>

        {/* Filter Bar */}
        <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3 sm:p-3.5 shadow-sm">
          <div className="grid grid-cols-6 sm:grid-cols-12 gap-2 lg:grid-cols-10 xl:grid-cols-[36px_repeat(12,minmax(0,1fr))] 2xl:flex 2xl:flex-wrap 2xl:items-center">
            <div className="hidden xl:grid h-10 w-9 place-items-center rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] shrink-0">
              <Filter className="w-4 h-4" />
            </div>

            <div className={`${filtersOpen ? "" : "hidden"} order-last col-span-3 sm:col-span-3 lg:order-none lg:block relative min-w-0 lg:col-span-3 2xl:flex-none 2xl:w-[160px]`}>
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={skuFilter}
                onChange={(e) => {
                  setSkuFilter(e.target.value);
                  setPage(1);
                }}
                placeholder="Product SKU"
                className="h-10 w-full pl-8 pr-3 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
              />
            </div>

            <div className={`${filtersOpen ? "" : "hidden"} order-last col-span-3 sm:col-span-3 lg:order-none lg:block relative min-w-0 lg:col-span-2 2xl:flex-none 2xl:w-[140px]`}>
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={lotFilter}
                onChange={(e) => {
                  setLotFilter(e.target.value);
                  setPage(1);
                }}
                placeholder="Lot No"
                className="h-10 w-full pl-8 pr-3 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
              />
            </div>

            <div className={`${filtersOpen ? "" : "hidden"} order-last col-span-3 sm:col-span-3 lg:order-none lg:block relative min-w-0 lg:col-span-2 2xl:flex-none 2xl:w-[140px]`}>
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={partyFilter}
                onChange={(e) => {
                  setPartyFilter(e.target.value);
                  setPage(1);
                }}
                placeholder="Party"
                className="h-10 w-full pl-8 pr-3 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
              />
            </div>

            <div className={`${filtersOpen ? "" : "hidden"} order-last col-span-3 sm:col-span-3 lg:order-none lg:block relative min-w-0 lg:col-span-3 2xl:flex-none 2xl:w-[160px]`}>
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={billNoFilter}
                onChange={(e) => {
                  setBillNoFilter(e.target.value);
                  setPage(1);
                }}
                placeholder="Party Bill No"
                className="h-10 w-full pl-8 pr-3 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
              />
            </div>

            <div className={`${filtersOpen ? "" : "hidden"} order-last col-span-3 sm:col-span-3 lg:order-last xl:order-none lg:block min-w-0 lg:col-span-2 xl:col-span-2 2xl:flex-none 2xl:w-[160px]`}>
              <ThemeSelectDropdown
                value={invoiceTypeFilter}
                onChange={(v) => {
                  setInvoiceTypeFilter(v);
                  setPage(1);
                }}
                options={INVOICE_TYPE_OPTIONS}
                placeholder="Invoice Type"
                usePortal
                className="w-full"
                buttonClassName="w-full justify-between !h-10 !min-h-0 !py-0 px-3 text-xs rounded-full border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11]"
              />
            </div>

            <div className={`${filtersOpen ? "" : "hidden"} order-last col-span-3 sm:col-span-3 lg:order-last xl:order-none lg:block min-w-0 lg:col-span-3 xl:col-span-4 2xl:flex-none 2xl:w-[200px]`}>
              <DatePicker
                allowInput
                value={dateFilter}
                onChange={(_, str) => {
                  setDateFilter(str || "");
                  setPage(1);
                }}
                placeholder="Select Date"
                dateFormat="yyyy-MM-dd"
                className="w-full min-w-0"
                buttonClassName="!h-10 !min-h-0 !py-0 !w-full !min-w-0 px-3 rounded-full text-xs border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
              />
            </div>

            <div className="relative min-w-0 col-span-6 sm:col-span-12 order-first lg:order-last xl:order-none lg:col-span-2 xl:col-span-5 2xl:flex-1 2xl:min-w-[180px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={globalSearch}
                  onChange={(e) => {
                    setGlobalSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Global search..."
                  className="h-10 w-full pl-8 pr-3 text-xs rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D]"
                />
              </div>

            <div className="col-span-6 sm:col-span-12 order-2 flex items-center gap-2 lg:order-last xl:order-none lg:col-span-3 xl:col-span-4 2xl:flex-none">

              <button
                type="button"
                aria-expanded={filtersOpen}
                onClick={() => setFiltersOpen((open) => !open)}
                className="inline-flex lg:hidden items-center justify-center gap-1 h-10 px-3 rounded-full border border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] text-[#B88728] dark:text-[#E8C16D] text-xs font-semibold shrink-0"
              >
                <Filter className="w-3.5 h-3.5" />
                <span>Filters</span>
              </button>

              <div className="relative shrink-0" ref={colsRef}>
                <button
                  type="button"
                  onClick={() => setColsOpen((o) => !o)}
                  className="inline-flex items-center justify-center sm:justify-start gap-1.5 h-10 w-10 sm:w-auto px-0 sm:px-3 rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-xs font-semibold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer whitespace-nowrap"
                >
                  <Columns3 className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                  <span className="hidden xl:inline">Columns</span>
                </button>

                {colsOpen && (
                  <div className="absolute right-0 mt-1.5 w-52 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] shadow-xl p-1.5 z-30">
                    {COLS_LIST.map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() =>
                          setVisibleCols((prev) => ({
                            ...prev,
                            [key]: !prev[key],
                          }))
                        }
                        className="w-full flex items-center justify-between px-3 py-1.5 rounded-xl text-xs font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
                      >
                        <span>{COL_LABELS[key]}</span>
                        {visibleCols[key] && (
                          <Check className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="relative shrink-0" ref={settingsRef}>
                <button
                  type="button"
                  onClick={() => setSettingsOpen((o) => !o)}
                  title="Table Settings"
                  className="grid h-10 w-10 place-items-center rounded-full border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                </button>

                {settingsOpen && (
                  <div className="absolute right-0 mt-1.5 w-52 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] shadow-xl overflow-hidden z-30">
                    <div className="px-3.5 py-2.5 text-xs font-bold text-[#0A0E1A] dark:text-white border-b border-[#E7E0D2]/70 dark:border-white/[0.08]">
                      Table Settings
                    </div>
                    <div className="p-1.5 space-y-0.5">
                      <button
                        type="button"
                        disabled={!sortConfig}
                        onClick={() => {
                          setSortConfig(null);
                          setSettingsOpen(false);
                        }}
                        className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs ${
                          sortConfig
                            ? "text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
                            : "text-slate-400 dark:text-slate-500 cursor-not-allowed"
                        }`}
                      >
                        <ArrowUpDown className="w-3.5 h-3.5 shrink-0" />
                        <span>Clear All Sorting</span>
                      </button>
                      <button
                        type="button"
                        disabled={!showAggregations}
                        onClick={() => {
                          setShowAggregations(false);
                          setSettingsOpen(false);
                        }}
                        className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs ${
                          showAggregations
                            ? "text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
                            : "text-slate-400 dark:text-slate-500 cursor-not-allowed"
                        }`}
                      >
                        <Calculator className="w-3.5 h-3.5 shrink-0" />
                        <span>Clear Aggregations</span>
                      </button>
                    </div>
                    <div className="px-3.5 py-2 text-xs font-bold text-[#0A0E1A] dark:text-white border-y border-[#E7E0D2]/70 dark:border-white/[0.08]">
                      Column Pinning
                    </div>
                    <div className="p-1.5">
                      <button
                        type="button"
                        disabled={pinnedCols.length === 0}
                        onClick={() => {
                          setPinnedCols([]);
                          setSettingsOpen(false);
                        }}
                        className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs ${
                          pinnedCols.length > 0
                            ? "text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
                            : "text-slate-400 dark:text-slate-500 cursor-not-allowed"
                        }`}
                      >
                        <PinOff className="w-3.5 h-3.5 shrink-0" />
                        <span>Reset All Pinning</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={resetFilters}
                disabled={!hasActiveFilters}
                title="Reset filters"
                aria-label="Reset filters"
                className={`grid h-10 w-10 place-items-center rounded-full border cursor-pointer shrink-0 ${
                  hasActiveFilters
                    ? "border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-rose-500 hover:bg-rose-100 dark:hover:bg-rose-500/20"
                    : "border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-slate-400 dark:text-slate-500"
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={loadInvoices}
                title="Refresh"
                className="grid h-10 w-10 place-items-center rounded-full border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-rose-500 hover:bg-rose-100 dark:hover:bg-rose-500/20 cursor-pointer shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              </button>
            </div>
          </div>
        </section>

        {/* Table */}
        <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 overflow-auto">
            <table className="w-full text-left border-collapse min-w-[1100px] text-sm">
              <thead>
                <tr className="bg-[#FEFAEE] dark:bg-[#080B11] border-b border-[#F5E6BE] dark:border-white/[0.08] text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] uppercase tracking-wider whitespace-nowrap">
                  <th className="py-3 px-3.5 w-12">No.</th>
                  {visibleCols.InvoiceNo && <th className="py-3 px-3.5">Invoice No.</th>}
                  {visibleCols.LotSku && <th className="py-3 px-3.5">Lot No. &amp; Product SKU.</th>}
                  {visibleCols.Date && <th className="py-3 px-3.5">Date.</th>}
                  {visibleCols.Party && <th className="py-3 px-3.5">Party.</th>}
                  {visibleCols.PartyBillNo && <th className="py-3 px-3.5">Party Bill No.</th>}
                  {visibleCols.PartyChallanNo && <th className="py-3 px-3.5">Party Challan No.</th>}
                  {visibleCols.InvoiceType && <th className="py-3 px-3.5">Invoice Type.</th>}
                  {visibleCols.Qty && <th className="py-3 px-3.5 text-right">Qty.</th>}
                  {visibleCols.NetAmount && <th className="py-3 px-3.5 text-right">Net Amount.</th>}
                  {visibleCols.Paid && <th className="py-3 px-3.5 text-right">Paid.</th>}
                  {visibleCols.PaymentStatus && <th className="py-3 px-3.5 text-center">Payment Status.</th>}
                  <th className="py-3 px-3.5 text-right w-14">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05] text-sm">
                {loading ? (
                  <tr>
                    <td colSpan={13} className="py-16 text-center text-slate-400">
                      Loading Stitching Invoices...
                    </td>
                  </tr>
                ) : pagedRecords.length === 0 ? (
                  <tr>
                    <td colSpan={13} className="py-20 text-center">
                      <div className="flex flex-col items-center gap-2 text-slate-400">
                        <div className="w-11 h-11 rounded-2xl border border-[#E8C16D]/30 bg-[#FFF9EC] dark:bg-[#1A160E] text-[#E8C16D] flex items-center justify-center">
                          <ClipboardList className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-medium">No data available</span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  pagedRecords.map((row, idx) => {
                    const badge = computeStatusBadge(row);
                    const firstLot = row.lots?.[0];
                    const challanStr = (row.partyChallanNos || []).join(", ");
                    return (
                      <tr
                        key={row.id}
                        className="hover:bg-[#FFF9EC]/45 dark:hover:bg-white/[0.02] transition-colors"
                      >
                        <td className="py-2.5 px-3.5 text-slate-500">
                          {(safePage - 1) * pageSize + idx + 1}
                        </td>
                        {visibleCols.InvoiceNo && (
                          <td className="py-2.5 px-3.5 font-mono font-bold text-[#0A0E1A] dark:text-white whitespace-nowrap">
                            {row.sivNo}
                          </td>
                        )}
                        {visibleCols.LotSku && (
                          <td className="py-2.5 px-3.5">
                            <div className="font-bold text-[#0A0E1A] dark:text-white">
                              {firstLot?.lotNo || "—"}
                            </div>
                            {firstLot?.productSku && (
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                {firstLot.productSku}
                              </div>
                            )}
                          </td>
                        )}
                        {visibleCols.Date && (
                          <td className="py-2.5 px-3.5 whitespace-nowrap">
                            {fmtDate(row.invoiceDate)}
                          </td>
                        )}
                        {visibleCols.Party && (
                          <td className="py-2.5 px-3.5 font-medium text-[#0A0E1A] dark:text-white">
                            {row.partyName || "—"}
                          </td>
                        )}
                        {visibleCols.PartyBillNo && (
                          <td className="py-2.5 px-3.5">{row.partyBillNo || "—"}</td>
                        )}
                        {visibleCols.PartyChallanNo && (
                          <td className="py-2.5 px-3.5">{challanStr || "—"}</td>
                        )}
                        {visibleCols.InvoiceType && (
                          <td className="py-2.5 px-3.5">{row.invoiceType}</td>
                        )}
                        {visibleCols.Qty && (
                          <td className="py-2.5 px-3.5 text-right font-mono font-semibold">
                            {Number(row.qty || 0).toFixed(2)}
                          </td>
                        )}
                        {visibleCols.NetAmount && (
                          <td className="py-2.5 px-3.5 text-right font-mono font-bold">
                            {fmtMoney(row.netAmount)}
                          </td>
                        )}
                        {visibleCols.Paid && (
                          <td className="py-2.5 px-3.5 text-right font-mono font-semibold">
                            {fmtMoney(row.paidAmount)}
                          </td>
                        )}
                        {visibleCols.PaymentStatus && (
                          <td className="py-2.5 px-3.5 text-center">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                                badge.tone === "close"
                                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                                  : badge.tone === "partial"
                                  ? "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400"
                                  : "border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400"
                              }`}
                            >
                              {badge.label}
                            </span>
                          </td>
                        )}
                        <td className="py-2.5 px-3.5 text-right" data-siv-menu>
                          <button
                            type="button"
                            onClick={(e) => {
                              const rect = e.currentTarget.getBoundingClientRect();
                              setMenuPos({
                                top: rect.bottom + 6,
                                left: Math.max(12, rect.right - 150),
                              });
                              setOpenMenuId((cur) => (cur === row.id ? null : row.id));
                            }}
                            className="w-8 h-8 rounded-lg hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] inline-flex items-center justify-center text-slate-500 hover:text-[#0A0E1A] dark:hover:text-white cursor-pointer"
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              <tfoot>
                <tr className="border-t border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/60 dark:bg-[#0B101C] text-xs font-bold">
                  <td className="py-3 px-3.5 text-[#0A0E1A] dark:text-white whitespace-nowrap">
                    Total. {filteredRecords.length}
                  </td>
                  {visibleCols.InvoiceNo && <td />}
                  {visibleCols.LotSku && <td />}
                  {visibleCols.Date && <td />}
                  {visibleCols.Party && <td />}
                  {visibleCols.PartyBillNo && <td />}
                  {visibleCols.PartyChallanNo && <td />}
                  {visibleCols.InvoiceType && <td />}
                  {visibleCols.Qty && (
                    <td className="py-3 px-3.5 text-right font-mono whitespace-nowrap">
                      {showAggregations ? (
                        <>
                          <span className="text-[11px] font-sans font-semibold text-slate-400 mr-2">
                            Sum.
                          </span>
                          {sums.qty.toFixed(2)}
                        </>
                      ) : null}
                    </td>
                  )}
                  {visibleCols.NetAmount && (
                    <td className="py-3 px-3.5 text-right font-mono whitespace-nowrap">
                      {showAggregations ? (
                        <>
                          <span className="text-[11px] font-sans font-semibold text-slate-400 mr-2">
                            Sum.
                          </span>
                          {sums.netAmount.toFixed(2)}
                        </>
                      ) : null}
                    </td>
                  )}
                  {visibleCols.Paid && (
                    <td className="py-3 px-3.5 text-right font-mono whitespace-nowrap">
                      {showAggregations ? (
                        <>
                          <span className="text-[11px] font-sans font-semibold text-slate-400 mr-2">
                            Sum.
                          </span>
                          {sums.paidAmount.toFixed(2)}
                        </>
                      ) : null}
                    </td>
                  )}
                  {visibleCols.PaymentStatus && <td />}
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>

          <Pagination
            page={safePage}
            totalPages={totalPages}
            totalRecords={filteredRecords.length}
            pageSize={pageSize}
            itemName="entries"
            variant="theme"
            onPageChange={setPage}
            onPageSizeChange={(n) => {
              setPageSize(n);
              setPage(1);
            }}
            className="px-3 sm:px-6 py-3 border-t border-[#E7E0D2]/70 dark:border-white/[0.08] bg-[#FEFAEE]/40 dark:bg-[#080B11]/40"
          />
        </section>
      </div>

      {openMenuId &&
        activeItem &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            data-siv-menu
            style={{ top: menuPos.top, left: menuPos.left }}
            className="fixed z-50 w-40 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#121620] shadow-xl p-1.5 text-xs"
          >
            <button
              type="button"
              onClick={() => {
                setViewRecord(activeItem);
                setOpenMenuId(null);
              }}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
              <span>View / Print</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setOpenMenuId(null);
                router.push(
                  `/dashboard/production/in-house/stitching/invoice/create?id=${activeItem.id}`
                );
              }}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.05] cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5 text-[#B88728] dark:text-[#E8C16D]" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const target = activeItem;
                setOpenMenuId(null);
                setDeleteTarget(target);
              }}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          </div>,
          document.body
        )}

      <ViewStitchingInvoiceModal
        record={viewRecord}
        onClose={() => setViewRecord(null)}
      />

      <DeleteConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Stitching Invoice"
        itemLabel={deleteTarget?.sivNo}
        loading={Boolean(deleteTarget && deletingId === deleteTarget.id)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </DashboardLayout>
  );
}
