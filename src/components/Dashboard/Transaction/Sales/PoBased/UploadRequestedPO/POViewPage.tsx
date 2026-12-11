"use client";

import React, { useState, useMemo, useEffect, useRef, useCallback } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import { coordinateTableWheelScroll } from "@/utils/tableScrollCoordinator";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import POItemsTable from "./components/POItemsTable";
import DeletePOModal from "./components/DeletePOModal";
import { requestedPoService } from "./services/requestedPo.service";
import { RequestedPO, RequestedPOItem } from "./types/requestedPo.types";
import {
  ArrowLeft,
  FileSpreadsheet,
  Trash2,
  Building2,
  Calendar,
  Boxes,
  DollarSign,
  FileText,
  AlertCircle,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";

interface POViewPageProps {
  id?: string;
}

export default function POViewPage({ id: propId }: POViewPageProps) {
  const router = useRouter();
  const params = useParams();
  const rawId = propId || (params?.id as string);
  const poId = rawId ? decodeURIComponent(rawId) : "";

  const [po, setPo] = useState<RequestedPO | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  // Fetch PO details directly from the database via API
  useEffect(() => {
    let ignore = false;
    async function fetchPo() {
      if (!poId) {
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const data = await requestedPoService.getById(poId);
        if (!ignore) {
          setPo(data);
        }
      } catch (err: unknown) {
        if (!ignore) {
          console.error("Failed to load PO details from database:", err);
          setPo(null);
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    fetchPo();
    return () => {
      ignore = true;
    };
  }, [poId]);

  // Handle scanned items change and persist to database
  const handleItemsChange = async (newItems: RequestedPOItem[]) => {
    if (!po) return;
    const updatedPo: RequestedPO = {
      ...po,
      items: newItems,
    };
    setPo(updatedPo);
    try {
      await requestedPoService.save(updatedPo);
    } catch (err: unknown) {
      console.error("Failed to persist updated items to database:", err);
      toast.error("Failed to auto-save scanned items to database.");
    }
  };

  // When clicking Back, pass storeId in URL so upload page restores the previously open store & table
  const handleBack = () => {
    if (po?.storeId) {
      router.push(
        `/dashboard/transaction/sales/po-based/upload-requested-po?storeId=${encodeURIComponent(po.storeId)}`
      );
    } else {
      router.push("/dashboard/transaction/sales/po-based/upload-requested-po");
    }
  };

  const handleDelete = () => {
    setDeleteModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!po) return;
    const targetStoreId = po.storeId;
    const poLabel = po.poNumber || po.fileName;
    try {
      await requestedPoService.delete(po.id);
      toast.success(`PO #${poLabel} deleted.`);
      setDeleteModalOpen(false);
      if (targetStoreId) {
        router.push(
          `/dashboard/transaction/sales/po-based/upload-requested-po?storeId=${encodeURIComponent(targetStoreId)}`
        );
      } else {
        router.push("/dashboard/transaction/sales/po-based/upload-requested-po");
      }
    } catch (err: unknown) {
      console.error("Failed to delete purchase order:", err);
      toast.error("Failed to delete purchase order.");
    }
  };

  const totalScanned = useMemo(() => {
    if (!po?.items) return 0;
    return po.items.reduce((acc, it) => acc + (it.scannedQuantity || 0), 0);
  }, [po]);

  const totalInitialUnits = useMemo(() => {
    if (!po?.items) return po?.totalQuantity || 0;
    return po.items.reduce(
      (acc, it) => acc + (it.initialQuantity ?? it.quantity ?? 0),
      0
    );
  }, [po]);

  const containerRef = useRef<HTMLDivElement>(null);
  const headerCardRef = useRef<HTMLDivElement>(null);
  const summaryCardRef = useRef<HTMLDivElement>(null);
  const tableCardRef = useRef<HTMLDivElement>(null);
  const tableScrollRef = useRef<HTMLDivElement>(null);

  const [targetHeight, setTargetHeight] = useState<number | null>(null);
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    const checkDesktop = () => {
      setIsDesktop(window.innerWidth >= 1024);
    };
    checkDesktop();
    window.addEventListener("resize", checkDesktop);
    return () => window.removeEventListener("resize", checkDesktop);
  }, []);

  // Calculate available height inside the scroll container so that when scrolled
  // past the Header Card and Summary Card on desktop (>= 1024px), POItemsTable
  // fills the visible viewport exactly, stopping firmly at POItemsTable as shown in user's img.
  const calculateHeight = useCallback(() => {
    if (typeof window === "undefined" || window.innerWidth < 1024 || loading || !po) {
      setTargetHeight(null);
      return;
    }
    if (!containerRef.current) return;
    const scrollContainer = containerRef.current.closest(".overflow-y-auto") as HTMLElement | null;
    if (!scrollContainer) return;

    const style = window.getComputedStyle(scrollContainer);
    const paddingTop = parseFloat(style.paddingTop) || 0;
    const paddingBottom = parseFloat(style.paddingBottom) || 0;

    const available = scrollContainer.clientHeight - paddingTop - paddingBottom;
    if (available > 320) {
      setTargetHeight(Math.floor(available));
    }
  }, [loading, po]);

  useEffect(() => {
    calculateHeight();

    const timer = setTimeout(calculateHeight, 100);
    const timer2 = setTimeout(calculateHeight, 300);

    const scrollContainer = containerRef.current?.closest(".overflow-y-auto") as HTMLElement | null;
    window.addEventListener("resize", calculateHeight);

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(() => {
        calculateHeight();
      });
      if (scrollContainer) resizeObserver.observe(scrollContainer);
    }

    return () => {
      clearTimeout(timer);
      clearTimeout(timer2);
      window.removeEventListener("resize", calculateHeight);
      resizeObserver?.disconnect();
    };
  }, [calculateHeight, loading, po]);

  // Reset scroll to top on initial load
  useEffect(() => {
    if (!loading && po) {
      const scrollContainer = containerRef.current?.closest(".overflow-y-auto") as HTMLElement | null;
      if (scrollContainer) {
        scrollContainer.scrollTop = 0;
      }
    }
  }, [loading, po?.id]);

  // Seamless scroll coordinator:
  // 1. When scrolling down, outer page scrolls until Header Card + Summary Card are hidden and stops firmly at POItemsTable.
  // 2. Once at the stopped position, scrolling down over the table card scrolls the table rows internally.
  // 3. When scrolling up, table rows scroll up to the first row; scrolling up further reveals Summary Card & Header Card.
  useEffect(() => {
    if (loading || !po) return;

    const scrollContainer = containerRef.current?.closest(".overflow-y-auto") as HTMLElement | null;
    if (!scrollContainer) return;

    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
      coordinateTableWheelScroll({
        e,
        scrollContainer,
        tableContainer: tableScrollRef.current,
      });
    };

    scrollContainer.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      scrollContainer.removeEventListener("wheel", onWheel);
    };
  }, [loading, po]);

  if (loading) {
    return (
      <DashboardLayout title="PO Details | OrderOS">
        <div className="flex min-h-[500px] flex-col items-center justify-center text-slate-500 dark:text-slate-400">
          <Loader2 className="mb-3 h-8 w-8 animate-spin text-[#B88728] dark:text-[#E8C16D]" />
          <p className="text-sm font-semibold">Loading PO details from database...</p>
        </div>
      </DashboardLayout>
    );
  }

  if (!po) {
    return (
      <DashboardLayout title="PO Details | OrderOS">
        <div className="mx-auto my-12 flex max-w-[600px] flex-col items-center justify-center rounded-2xl border border-[#E7E0D2] bg-white p-8 text-center shadow-sm dark:border-white/[0.08] dark:bg-[#0F1626] sm:rounded-3xl sm:p-12">
          <div className="p-3 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 mb-4">
            <AlertCircle className="h-8 w-8" />
          </div>
          <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100 mb-1">
            Purchase Order Not Found
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mb-6">
            The requested purchase order could not be found or may have been deleted.
          </p>
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-transparent bg-[#E8C16D] px-4 py-2.5 text-xs font-bold text-[#0A0E1A] shadow-xs transition-all hover:bg-[#d4af5a] active:scale-[0.98] dark:bg-[#F5C451] dark:text-[#080B11] dark:hover:bg-[#e0b040]"
          >
            <ArrowLeft size={16} />
            <span>Back to Upload Requested PO</span>
          </button>
        </div>
      </DashboardLayout>
    );
  }

  const backUrl = po.storeId
    ? `/dashboard/transaction/sales/po-based/upload-requested-po?storeId=${encodeURIComponent(po.storeId)}`
    : "/dashboard/transaction/sales/po-based/upload-requested-po";

  return (
    <DashboardLayout title={`PO #${po.poNumber || "Details"} | OrderOS`}>
      <div ref={containerRef} className="flex flex-col gap-4 sm:gap-6">
        {/* Top Rounded Header Card matching OrderOS theme and cards below */}
        <div ref={headerCardRef} className="shrink-0 rounded-3xl border border-[#E7E0D2] bg-white p-4 shadow-sm dark:border-white/[0.08] dark:bg-[#0F1626] sm:p-7">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
            <div className="flex min-w-0 flex-1 items-start gap-3.5 sm:items-center sm:gap-4">
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-[#E8C16D]/30 bg-[#FFF9EC] text-[#B88728] shadow-2xs dark:bg-[#1A160E] dark:text-[#E8C16D] sm:h-14 sm:w-14">
                <FileSpreadsheet className="h-6 w-6 sm:h-7 sm:w-7" />
              </div>
              <div className="min-w-0 flex-1 space-y-1.5">
                <h1 className="truncate text-base font-black tracking-tight text-[#0A0E1A] dark:text-white min-[375px]:text-lg min-[425px]:text-xl md:text-[26px]">
                  Purchase Order #{po.poNumber}
                </h1>

                {/* Breadcrumbs */}
                <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 sm:text-xs">
                  <Link
                    href="/dashboard"
                    className="hover:text-[#B88728] dark:hover:text-[#E8C16D] transition-colors"
                  >
                    Transaction
                  </Link>
                  <span>/</span>
                  <span className="hover:text-[#B88728] dark:hover:text-[#E8C16D] transition-colors">
                    Sales
                  </span>
                  <span>/</span>
                  <span className="hover:text-[#B88728] dark:hover:text-[#E8C16D] transition-colors">
                    PO Based
                  </span>
                  <span>/</span>
                  <Link
                    href={backUrl}
                    className="hover:text-[#B88728] dark:hover:text-[#E8C16D] transition-colors"
                  >
                    Upload Requested PO
                  </Link>
                  <span>/</span>
                  <span className="break-all font-semibold text-[#B88728] dark:text-[#E8C16D]">
                    PO #{po.poNumber}
                  </span>
                </div>
              </div>
            </div>

            {/* Top Action Buttons (Back & Delete PO) */}
            <div className="flex shrink-0 items-center gap-2 self-start sm:self-center">
              <button
                type="button"
                onClick={handleBack}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-[#E8C16D] bg-[#FFF9EC] px-3 py-2 text-xs font-bold text-[#0A0E1A] shadow-xs transition-all hover:bg-[#FFF3D6] active:scale-[0.98] dark:border-[#E8C16D]/40 dark:bg-[#1A160E] dark:text-[#E8C16D] dark:hover:bg-[#251F14] sm:px-3.5"
              >
                <ArrowLeft size={14} />
                <span>Back</span>
              </button>
              <button
                type="button"
                onClick={handleDelete}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-600 shadow-xs transition-all hover:bg-rose-100 active:scale-[0.98] dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-400 dark:hover:bg-rose-500/20 sm:px-3.5"
              >
                <Trash2 size={14} />
                <span>Delete PO</span>
              </button>
            </div>
          </div>
        </div>

        {/* Summary Card with Key Metadata Pills */}
        <div ref={summaryCardRef} className="shrink-0 rounded-2xl border border-[#E7E0D2] bg-white p-4 shadow-sm dark:border-white/[0.08] dark:bg-[#0F1626] sm:rounded-3xl sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            {/* Store & PO Info */}
            <div className="flex flex-wrap items-center gap-4 sm:gap-6">
              {po.storeName && (
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-amber-50 text-[#B88728] dark:bg-[#F5C451]/10 dark:text-[#F5C451]">
                    <Building2 className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Webstore
                    </p>
                    <p className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100">
                      {po.storeName}
                    </p>
                  </div>
                </div>
              )}

              {po.poDate && (
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-slate-100 text-slate-600 dark:bg-white/[0.06] dark:text-slate-300">
                    <Calendar className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      PO Date
                    </p>
                    <p className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100">
                      {po.poDate}
                    </p>
                  </div>
                </div>
              )}

              {po.fileName && (
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-slate-100 text-slate-600 dark:bg-white/[0.06] dark:text-slate-300">
                    <FileText className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      File Source
                    </p>
                    <p
                      className="text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 truncate max-w-[200px]"
                      title={po.fileName}
                    >
                      {po.fileName}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Status & Totals Pills */}
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800/40">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                {po.status || "Uploaded"}
              </span>

              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 dark:bg-[#1A160E] dark:text-[#E8C16D]">
                <Boxes className="h-3.5 w-3.5" />
                <span>{totalInitialUnits} Units</span>
              </div>

              {totalScanned > 0 && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900/30">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  <span>
                    Scanned: {totalScanned} / {totalInitialUnits}
                  </span>
                </div>
              )}

              {po.totalAmount > 0 && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900/30">
                  <DollarSign className="h-3.5 w-3.5 text-emerald-600" />
                  <span>
                    ₹{po.totalAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Line Items Table with Barcode ASIN Scanner */}
        <POItemsTable
          items={po.items || []}
          poNumber={po.poNumber}
          columns={po.columns}
          onClose={handleBack}
          onDeletePo={handleDelete}
          onItemsChange={handleItemsChange}
          targetHeight={targetHeight}
          isDesktop={isDesktop}
          scrollRef={tableScrollRef}
          cardRef={tableCardRef}
        />
      </div>

      {/* Delete Confirmation Modal */}
      <DeletePOModal
        open={deleteModalOpen}
        poNumber={po.poNumber}
        itemsCount={po.itemsCount}
        totalQuantity={totalInitialUnits}
        onClose={() => setDeleteModalOpen(false)}
        onConfirm={handleConfirmDelete}
      />
    </DashboardLayout>
  );
}
