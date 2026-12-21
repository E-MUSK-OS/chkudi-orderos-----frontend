"use client";

import React, { useMemo, useState, useRef, useEffect, useCallback } from "react";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import { coordinateTableWheelScroll } from "@/utils/tableScrollCoordinator";
import { toast } from "sonner";
import Swal from "sweetalert2";
import {
  ArrowRight,
  ChevronDown,
  Download,
  FileText,
  Layers,
  Loader2,
  PackageCheck,
} from "lucide-react";
import Pagination from "@/components/ui/Pagination";

import Toolbar from "./components/Toolbar";
import OrderTable from "./components/OrderTable";
import ProcessPickingModal from "./components/ProcessPickingModal";
import type { Order as OrderType } from "./types";
import { downloadMyntraOrderPicklistExcel } from "./utils/myntraPicklistExcel";
import { socket } from "@/lib/socket";
import {
  mapMyntraApiOrderToUi,
  myntraOrderService,
} from "./services/myntraOrder.service";
import {
  downloadCombinedDocsPdf,
  downloadMergedInvoicesPdf,
  downloadMergedLabelsPdf,
} from "./utils/myntraDocumentPdf";

const Order = () => {
  const [orders, setOrders] = useState<OrderType[]>([]);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<
    "OPEN" | "PRIORITY" | "PICKING" | "DISPATCH" | "TRANSIT"
  >("OPEN");
  const [selectedRows, setSelectedRows] = useState<number[]>([]);
  const [pickingOrderType, setPickingOrderType] = useState<"ALL" | "SINGLE" | "COMBO">("ALL");
  const [isProcessModalOpen, setIsProcessModalOpen] = useState(false);
  const [isPickingDownloadOpen, setIsPickingDownloadOpen] = useState(false);
  const [isDownloadingPicking, setIsDownloadingPicking] = useState(false);
  const pickingDownloadRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        pickingDownloadRef.current &&
        !pickingDownloadRef.current.contains(e.target as Node)
      ) {
        setIsPickingDownloadOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handlePickingDownload = async (
    kind:
      | "invoices"
      | "labels"
      | "combined"
      | "combo-invoices"
      | "combo-labels"
      | "combo-combined"
  ) => {
    setIsPickingDownloadOpen(false);
    const dispatchOrders = orders.filter((o) => o.status === "DISPATCH");
    const selectedOrAll =
      selectedRows.length > 0
        ? dispatchOrders.filter((o) => selectedRows.includes(o.id))
        : dispatchOrders;

    const isCombo = kind.startsWith("combo-");
    const targetOrders = selectedOrAll.filter((o) =>
      isCombo ? (Number(o.quantity) || 1) > 1 : (Number(o.quantity) || 1) <= 1
    );

    if (targetOrders.length === 0) {
      toast.info(
        isCombo
          ? "No combo Dispatch orders available to download."
          : "No single-qty Dispatch orders available to download."
      );
      return;
    }

    try {
      setIsDownloadingPicking(true);
      const res = await myntraOrderService.fetchDocuments(
        targetOrders.map((o) => o.orderId)
      );
      const docs = res?.orders || [];
      if (kind === "invoices") {
        await downloadMergedInvoicesPdf(docs);
      } else if (kind === "labels") {
        await downloadMergedLabelsPdf(docs);
      } else if (kind === "combined") {
        await downloadCombinedDocsPdf(docs);
      } else if (kind === "combo-invoices") {
        await downloadMergedInvoicesPdf(docs, {
          filenamePrefix: "Myntra_Combo_Invoices",
          label: "combo invoices",
        });
      } else if (kind === "combo-labels") {
        await downloadMergedLabelsPdf(docs, {
          filenamePrefix: "Myntra_Combo_Labels",
          label: "combo labels",
        });
      } else {
        await downloadCombinedDocsPdf(docs, {
          filenamePrefix: "Myntra_Combo_Invoice_Label",
          label: "4x6 combo Invoice + Label PDF",
        });
      }
    } catch (err: unknown) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Failed to fetch Myntra documents."
      );
    } finally {
      setIsDownloadingPicking(false);
    }
  };

  const loadLiveMyntraOrders = useCallback(async () => {
    try {
      const res = await myntraOrderService.getOrders({ limit: 100 });
      if (Array.isArray(res?.orders)) {
        setOrders(res.orders.map((item, idx) => mapMyntraApiOrderToUi(item, idx)));
      }
    } catch {
      // Keep current orders if request fails
    }
  }, []);

  useEffect(() => {
    loadLiveMyntraOrders();

    const handleMyntraOrderEvent = () => {
      loadLiveMyntraOrders();
    };
    socket.on("myntra:orderReceived", handleMyntraOrderEvent);
    socket.on("myntra:orderUpdated", handleMyntraOrderEvent);
    return () => {
      socket.off("myntra:orderReceived", handleMyntraOrderEvent);
      socket.off("myntra:orderUpdated", handleMyntraOrderEvent);
    };
  }, [loadLiveMyntraOrders]);

  // Filtered orders matching original logic: Search by Order ID, Status, and Picking Qty Type
  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      const matchSearch = order.orderId
        .toLowerCase()
        .includes(search.toLowerCase());
      const matchStatus = order.status === status;
      if (!matchSearch || !matchStatus) return false;

      if ((status === "PICKING" || status === "DISPATCH") && pickingOrderType !== "ALL") {
        const qty = Number(order.quantity) || 1;
        return pickingOrderType === "COMBO" ? qty > 1 : qty <= 1;
      }

      return true;
    });
  }, [orders, search, status, pickingOrderType]);

  const totalRecords = filteredOrders.length;
  const totalPages = Math.max(1, Math.ceil(totalRecords / limit));

  // Prevent invalid page after filtering or page size change
  const currentPage = Math.min(page, totalPages);

  const start = (currentPage - 1) * limit;
  const end = start + limit;
  const currentOrders = filteredOrders.slice(start, end);

  // Stage summary counts
  const counts = useMemo(
    () => ({
      OPEN: orders.filter((o) => o.status === "OPEN").length,
      PRIORITY: orders.filter((o) => o.status === "PRIORITY").length,
      PICKING: orders.filter((o) => o.status === "PICKING").length,
      DISPATCH: orders.filter((o) => o.status === "DISPATCH").length,
      TRANSIT: orders.filter((o) => o.status === "TRANSIT").length,
    }),
    [orders]
  );

  const selectedPickingOrders = useMemo(
    () =>
      orders.filter(
        (order) => selectedRows.includes(order.id) && order.status === "PICKING"
      ),
    [orders, selectedRows]
  );

  const confirmStageTransition = async ({
    title,
    text,
    confirmText,
  }: {
    title: string;
    text: string;
    confirmText: string;
  }): Promise<boolean> => {
    const isDark =
      typeof document !== "undefined" &&
      document.documentElement.classList.contains("dark");

    const result = await Swal.fire({
      html: `
        <div class="flex flex-col items-center text-center">
          <div class="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 border border-amber-200/80 shadow-xs dark:bg-[#E8C16D]/10 dark:text-[#E8C16D] dark:border-[#E8C16D]/25 dark:shadow-[0_0_20px_rgba(232,193,109,0.18)]">
            <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M5 12h14"/>
              <path d="m12 5 7 7-7 7"/>
            </svg>
          </div>

          <h2 class="text-xl sm:text-2xl font-bold tracking-tight text-[#0A0E1A] dark:text-white">
            ${title}
          </h2>

          <p class="mt-2.5 text-xs sm:text-sm leading-6 text-slate-500 dark:text-slate-400 max-w-sm">
            ${text}
          </p>
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: confirmText,
      cancelButtonText: "Cancel",
      reverseButtons: true,
      buttonsStyling: false,
      background: isDark ? "#0F1626" : "#ffffff",
      color: isDark ? "#ffffff" : "#0A0E1A",
      customClass: {
        popup:
          "!rounded-3xl !border !border-[#E7E0D2] !bg-white !p-6 sm:!p-8 !shadow-2xl dark:!border-white/[0.1] dark:!bg-[#0F1626] !max-w-md !w-full",
        htmlContainer: "!m-0 !p-0 !overflow-visible",
        actions:
          "!flex !items-center !justify-end !gap-3 !w-full !mt-6 !pt-4 !border-t !border-[#E7E0D2] dark:!border-white/[0.08]",
        cancelButton:
          "h-11 px-5 rounded-2xl border border-[#E2E5EA] bg-white text-[#0A0E1A] font-semibold text-sm hover:bg-[#F8F8F8] active:scale-[0.98] transition-all dark:border-white/[0.1] dark:bg-white/[0.04] dark:text-slate-200 dark:hover:bg-white/[0.08] cursor-pointer",
        confirmButton:
          "h-11 px-6 rounded-2xl bg-[#0A0E1A] text-[#E8C16D] font-semibold text-sm shadow-sm hover:bg-[#161e33] active:scale-[0.98] transition-all dark:bg-[#E8C16D] dark:text-[#0A0E1A] dark:hover:bg-[#f0cf85] cursor-pointer",
      },
    });

    return Boolean(result.isConfirmed);
  };

  const moveToPicking = async () => {
    if (!selectedRows.length) return;
    const targetOrderIds = orders
      .filter(
        (order) =>
          selectedRows.includes(order.id) &&
          (order.status === "OPEN" || order.status === "PRIORITY")
      )
      .map((order) => order.orderId);

    if (targetOrderIds.length === 0) return;

    const confirmed = await confirmStageTransition({
      title: "Accept & Move to In Picking?",
      text: `Are you sure you want to accept and move ${targetOrderIds.length} selected order(s) to In Picking?`,
      confirmText: "Yes, Accept & Move",
    });
    if (!confirmed) return;

    try {
      await myntraOrderService.updateOrdersStatus(targetOrderIds, "PICKING");
      setOrders((prev) =>
        prev.map((order) =>
          selectedRows.includes(order.id) &&
          (order.status === "OPEN" || order.status === "PRIORITY")
            ? { ...order, status: "PICKING", onHold: false }
            : order
        )
      );
      toast.success(`Accepted & moved ${targetOrderIds.length} order(s) to In Picking`);
      setSelectedRows([]);
    } catch (err: unknown) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Myntra API rejected Move to Picking."
      );
    }
  };

  const moveToDispatch = async () => {
    if (selectedPickingOrders.length === 0) return;

    const confirmed = await confirmStageTransition({
      title: "Move to Dispatch?",
      text: `Are you sure you want to proceed with ${selectedPickingOrders.length} selected order(s) to Dispatch?`,
      confirmText: "Yes, Move to Dispatch",
    });
    if (!confirmed) return;

    setIsProcessModalOpen(true);
  };

  const handleGeneratePicklist = async () => {
    const pickingOrders = orders.filter((order) => order.status === "PICKING");
    const targetOrders =
      selectedRows.length > 0
        ? pickingOrders.filter((order) => selectedRows.includes(order.id))
        : pickingOrders;

    if (targetOrders.length === 0) {
      toast.info("No In Picking orders available for picklist.");
      return;
    }

    try {
      const { fileName } = await downloadMyntraOrderPicklistExcel(targetOrders);
      toast.success(
        `Generated Myntra Picklist (${targetOrders.length} order(s)) → ${fileName}`
      );
    } catch {
      toast.error("Failed to generate Myntra Picklist.");
    }
  };

  const moveToTransit = async () => {
    if (!selectedRows.length) return;

    const targetOrderIds = orders
      .filter(
        (order) => selectedRows.includes(order.id) && order.status === "DISPATCH"
      )
      .map((order) => order.orderId);

    if (targetOrderIds.length === 0) return;

    const confirmed = await confirmStageTransition({
      title: "Move to In Transit?",
      text: `Are you sure you want to mark ${targetOrderIds.length} selected order(s) as Ready to Ship and move to In Transit?`,
      confirmText: "Yes, Move to Transit",
    });
    if (!confirmed) return;

    try {
      await myntraOrderService.updateOrdersStatus(targetOrderIds, "TRANSIT");
      setOrders((prev) =>
        prev.map((order) =>
          selectedRows.includes(order.id) && order.status === "DISPATCH"
            ? { ...order, status: "TRANSIT" }
            : order
        )
      );
      toast.success(`Moved ${targetOrderIds.length} order(s) to In Transit`);
      setSelectedRows([]);
    } catch (err: unknown) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Myntra API rejected Move to Transit."
      );
    }
  };

  const handleDispatchProcessed = (
    processedOrderIds: string[],
    processedResults?: Array<{
      sellerOrderId: string;
      packetId?: string | null;
      trackingNumber?: string | null;
      assignedTag?: string | null;
    }>
  ) => {
    const idSet = new Set(processedOrderIds);
    const resultMap = new Map(
      (processedResults || []).map((r) => [r.sellerOrderId, r])
    );
    setOrders((prev) =>
      prev.map((order) => {
        if (!idSet.has(order.orderId)) return order;
        const details = resultMap.get(order.orderId);
        return {
          ...order,
          status: "DISPATCH",
          packetId: details?.packetId || order.packetId || null,
          trackingNumber: details?.trackingNumber || order.trackingNumber || null,
          assignedTag: details?.assignedTag || order.assignedTag || null,
        };
      })
    );
    setSelectedRows([]);
  };

  const containerRef = useRef<HTMLDivElement>(null);
  const headerCardRef = useRef<HTMLDivElement>(null);
  const lowerSectionRef = useRef<HTMLDivElement>(null);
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
  // past the Header Card on desktop (>= 1024px), the Lower Section (Stage Cards + Table)
  // fills the visible viewport exactly, stopping firmly as shown in user's image.
  const calculateHeight = useCallback(() => {
    if (typeof window === "undefined" || window.innerWidth < 1024) {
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
  }, []);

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
  }, [calculateHeight]);

  // Reset scroll to top when page first loads
  useEffect(() => {
    const scrollContainer = containerRef.current?.closest(".overflow-y-auto") as HTMLElement | null;
    if (scrollContainer) {
      scrollContainer.scrollTop = 0;
    }
  }, []);

  // Scroll table back to top on page, limit, search, or status change
  useEffect(() => {
    tableScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, [currentPage, limit, search, status]);

  // Seamless scroll coordinator:
  // 1. When scrolling down, outer page scrolls until Header Card is hidden and stops firmly at Lower Section.
  // 2. Once at the stopped position, scrolling down over the table or lower section scrolls the table rows internally.
  // 3. When scrolling up, table rows scroll up to the first row; scrolling up further reveals the Header Card.
  useEffect(() => {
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
  }, []);

  return (
    <DashboardLayout title="Order Process">
      <div ref={containerRef} className="space-y-4 sm:space-y-6">
        {/* Header Card (Matching Amazon Analytics) */}
        <div
          ref={headerCardRef}
          className="rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm"
        >
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
              <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
                <PackageCheck className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
              </div>
              <div className="min-w-0 flex-1 space-y-1.5">
                <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black tracking-tight text-[#0A0E1A] dark:text-white truncate">
                  Myntra Order Process
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  Manage and process Myntra orders across fulfillment stages.
                </p>
              </div>
            </div>

            {/* Quick Action Buttons in Header when rows are selected (or Download dropdown on DISPATCH) */}
            {(selectedRows.length > 0 || (status === "DISPATCH" && counts.DISPATCH > 0)) && (
              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 self-stretch md:self-center">
                {(status === "OPEN" || status === "PRIORITY") && selectedRows.length > 0 && (
                  <button
                    type="button"
                    onClick={moveToPicking}
                    className="inline-flex h-10 sm:h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-2xl border border-transparent bg-[#E8C16D] px-4 sm:px-5 text-xs sm:text-sm font-bold text-[#0A0E1A] transition-all shadow-xs hover:bg-[#d4af5a] active:scale-[0.98] cursor-pointer"
                  >
                    <ArrowRight className="h-4 w-4" />
                    <span>Move to In Picking ({selectedRows.length})</span>
                  </button>
                )}

                {status === "PICKING" && selectedRows.length > 0 && (
                  <button
                    type="button"
                    onClick={moveToDispatch}
                    className="inline-flex h-10 sm:h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-2xl border border-transparent bg-[#E8C16D] px-4 sm:px-5 text-xs sm:text-sm font-bold text-[#0A0E1A] transition-all shadow-xs hover:bg-[#d4af5a] active:scale-[0.98] cursor-pointer"
                  >
                    <ArrowRight className="h-4 w-4" />
                    <span>Move to Dispatch ({selectedRows.length})</span>
                  </button>
                )}

                {status === "DISPATCH" && selectedRows.length > 0 && (
                  <button
                    type="button"
                    onClick={moveToTransit}
                    className="inline-flex h-10 sm:h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-2xl border border-transparent bg-[#E8C16D] px-4 sm:px-5 text-xs sm:text-sm font-bold text-[#0A0E1A] transition-all shadow-xs hover:bg-[#d4af5a] active:scale-[0.98] cursor-pointer"
                  >
                    <ArrowRight className="h-4 w-4" />
                    <span>Move to Transit ({selectedRows.length})</span>
                  </button>
                )}

                {status === "DISPATCH" && counts.DISPATCH > 0 && (
                  <div ref={pickingDownloadRef} className="relative w-full sm:w-auto">
                    <button
                      type="button"
                      disabled={isDownloadingPicking}
                      onClick={() => setIsPickingDownloadOpen((prev) => !prev)}
                      className="inline-flex h-10 sm:h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-2xl border border-transparent bg-[#E8C16D] dark:bg-[#F5C451] px-4 sm:px-5 text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-[#080B11] transition-all shadow-xs hover:bg-[#d4af5a] dark:hover:bg-[#e0b040] active:scale-[0.98] cursor-pointer disabled:opacity-50"
                    >
                      {isDownloadingPicking ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Download className="h-4 w-4" />
                      )}
                      <span>
                        Download
                        {selectedRows.length > 0 ? ` (${selectedRows.length})` : ""}
                      </span>
                      <ChevronDown className="h-4 w-4" />
                    </button>

                    {isPickingDownloadOpen && (
                      <div className="absolute right-0 mt-2 w-64 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] p-1.5 shadow-xl z-50">
                        <button
                          type="button"
                          onClick={() => handlePickingDownload("invoices")}
                          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs sm:text-sm font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] transition cursor-pointer"
                        >
                          <FileText className="h-4 w-4 text-[#B88728] dark:text-[#E8C16D]" />
                          <span>Invoice</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePickingDownload("labels")}
                          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs sm:text-sm font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] transition cursor-pointer"
                        >
                          <Download className="h-4 w-4 text-[#B88728] dark:text-[#E8C16D]" />
                          <span>Labels</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePickingDownload("combined")}
                          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs sm:text-sm font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] transition cursor-pointer"
                        >
                          <Layers className="h-4 w-4 text-[#B88728] dark:text-[#E8C16D]" />
                          <span>Combined Invoice + Label</span>
                        </button>

                        <div className="my-1.5 border-t border-[#E7E0D2] dark:border-white/[0.08]" />
                        <p className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Combo Orders
                        </p>
                        <button
                          type="button"
                          onClick={() => handlePickingDownload("combo-invoices")}
                          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs sm:text-sm font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] transition cursor-pointer"
                        >
                          <FileText className="h-4 w-4 text-[#B88728] dark:text-[#E8C16D]" />
                          <span>Combo Invoice</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePickingDownload("combo-labels")}
                          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs sm:text-sm font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] transition cursor-pointer"
                        >
                          <Download className="h-4 w-4 text-[#B88728] dark:text-[#E8C16D]" />
                          <span>Combo Labels</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePickingDownload("combo-combined")}
                          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs sm:text-sm font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] transition cursor-pointer"
                        >
                          <Layers className="h-4 w-4 text-[#B88728] dark:text-[#E8C16D]" />
                          <span>Combo Invoice + Label</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Lower Section (Shown in user's image): Stage Cards, Toolbar & Order Table */}
        <div
          ref={lowerSectionRef}
          style={{
            height: isDesktop && targetHeight ? `${targetHeight}px` : undefined,
          }}
          className="flex flex-col gap-4 sm:gap-5 min-h-0"
        >
          {/* Toolbar: Metric Stage Cards & Search Bar */}
          <div className="shrink-0">
            <Toolbar
              search={search}
              onSearch={(value) => {
                setSearch(value);
                setPage(1);
              }}
              status={status}
              onStatusChange={(value) => {
                setStatus(value);
                setSelectedRows([]);
                setPickingOrderType("ALL");
                setPage(1);
              }}
              pickingOrderType={pickingOrderType}
              onPickingOrderTypeChange={(value) => {
                setPickingOrderType(value);
                setSelectedRows([]);
                setPage(1);
              }}
              counts={counts}
              selectedRows={selectedRows}
              onMoveToPicking={moveToPicking}
              onGeneratePicklist={handleGeneratePicklist}
              onMoveToDispatch={moveToDispatch}
              onProcess={moveToTransit}
            />
          </div>

          {/* Order Table with Sticky Header and Pinned Pagination Footer */}
          <OrderTable
            tableScrollRef={tableScrollRef}
            orders={currentOrders}
            status={status}
            selectedRows={selectedRows}
            onSelectionChange={setSelectedRows}
            pagination={
              totalRecords > 0 ? (
                <Pagination
                  page={currentPage}
                  totalPages={totalPages}
                  total={totalRecords}
                  limit={limit}
                  itemName="orders"
                  variant="dark"
                  className="border-none bg-[#FEFAEE] dark:bg-none dark:bg-[#080B11] px-4 sm:px-6 py-3 sm:py-3.5 text-slate-700 dark:text-white"
                  onPageChange={setPage}
                  onLimitChange={(newLimit) => {
                    setLimit(newLimit);
                    setPage(1);
                  }}
                />
              ) : null
            }
          />
        </div>
      </div>

      <ProcessPickingModal
        open={isProcessModalOpen}
        selectedOrders={selectedPickingOrders}
        onClose={() => setIsProcessModalOpen(false)}
        onProcessed={handleDispatchProcessed}
      />
    </DashboardLayout>
  );
};

export default Order;
