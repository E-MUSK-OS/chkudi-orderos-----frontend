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
  PackagePlus,
  RefreshCw,
} from "lucide-react";
import Pagination from "@/components/ui/Pagination";
import SearchBar from "@/components/ui/SearchBar";
import DateRangePicker from "@/components/ui/DateRangePicker";

import Toolbar from "./components/Toolbar";
import OrderTable from "./components/OrderTable";
import OrderToolsModal, { type OrderToolsMode } from "./components/OrderToolsModal";
import OrderDetailsModal from "./components/OrderDetailsModal";
import TransitTagLoopModal from "./components/TransitTagLoopModal";
import type { Order as OrderType } from "./types";
import { downloadMyntraOrderPicklistExcel } from "./utils/myntraPicklistExcel";
import {
  downloadMyntraRowPicklistPDF,
  extractPicklistLineRows,
} from "./pdf/PicklistPDF";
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
import { productService } from "@/components/Dashboard/Products/ManageProducts/services/product.service";
import { getMarketplaceAccounts } from "@/services/marketplaceAccount/marketplaceAccount.service";

const getDateRangeBounds = (range: { from?: Date; to?: Date }) => {
  const fromStart = range.from
    ? new Date(
        range.from.getFullYear(),
        range.from.getMonth(),
        range.from.getDate(),
        0,
        0,
        0,
        0
      ).getTime()
    : null;
  const toEnd = range.to
    ? new Date(
        range.to.getFullYear(),
        range.to.getMonth(),
        range.to.getDate(),
        23,
        59,
        59,
        999
      ).getTime()
    : range.from
      ? new Date(
          range.from.getFullYear(),
          range.from.getMonth(),
          range.from.getDate(),
          23,
          59,
          59,
          999
        ).getTime()
      : null;
  return { fromStart, toEnd };
};

const matchesOrderType = (
  order: OrderType,
  orderType: "ALL" | "SINGLE" | "COMBO"
) => {
  if (orderType === "ALL") return true;
  const qty = Number(order.quantity) || 1;
  return orderType === "COMBO" ? qty > 1 : qty <= 1;
};

const matchesTransitPacketStatus = (order: OrderType, packetStatus: string) => {
  if (packetStatus === "ALL") return true;
  const lineCodes = (order.orderLineIds || [])
    .map((l) => String(l.status_code || "").toUpperCase())
    .filter(Boolean);
  const derived = lineCodes.includes("DL")
    ? "DELIVERED"
    : lineCodes.includes("SH")
      ? "SHIPPED"
      : "PICKED";
  return derived === packetStatus;
};

const Order = () => {
  const [orders, setOrders] = useState<OrderType[]>([]);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const [search, setSearch] = useState("");
  const [pickingSearchBy, setPickingSearchBy] = useState<
    "picklistId" | "orderId" | "sku"
  >("picklistId");
  const [transitSearchBy, setTransitSearchBy] = useState<
    "packetId" | "orderId" | "trackingId"
  >("packetId");
  const [transitPacketStatus, setTransitPacketStatus] = useState<string>("ALL");
  const [dateRange, setDateRange] = useState<{ from?: Date; to?: Date }>({});
  const [status, setStatus] = useState<
    "OPEN" | "PRIORITY" | "PICKING" | "DISPATCH" | "TRANSIT"
  >("OPEN");
  const [isMovingToTransit, setIsMovingToTransit] = useState(false);
  const [activeSection, setActiveSection] = useState<
    "ORDERS" | "RETURNS" | "CANCEL"
  >("ORDERS");
  const [cancelSearch, setCancelSearch] = useState("");
  const [cancelDateRange, setCancelDateRange] = useState<{ from?: Date; to?: Date }>(() => ({
    from: new Date(),
    to: new Date(),
  }));
  const [cancelApiOrders, setCancelApiOrders] = useState<OrderType[]>([]);
  const [isLoadingCancelled, setIsLoadingCancelled] = useState(false);
  const [selectedRows, setSelectedRows] = useState<number[]>([]);
  const [pickingOrderType, setPickingOrderType] = useState<"ALL" | "SINGLE" | "COMBO">("ALL");
  const [isPickingDownloadOpen, setIsPickingDownloadOpen] = useState(false);
  const [isPickingCsvOpen, setIsPickingCsvOpen] = useState(false);
  const [isDownloadingPicking, setIsDownloadingPicking] = useState(false);
  const [isDownloadingPickingCsv, setIsDownloadingPickingCsv] = useState(false);
  const [isOrderToolsOpen, setIsOrderToolsOpen] = useState(false);
  const [isTransitModalOpen, setIsTransitModalOpen] = useState(false);
  const [pendingTransitOrders, setPendingTransitOrders] = useState<OrderType[]>([]);
  const [toolsMode, setToolsMode] = useState<OrderToolsMode>(null);
  const [activePacketId, setActivePacketId] = useState<string | null>(null);
  const [selectedOrderDetails, setSelectedOrderDetails] = useState<OrderType | null>(null);
  const pickingDownloadRef = useRef<HTMLDivElement>(null);
  const pickingCsvRef = useRef<HTMLDivElement>(null);
  const orderToolsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        pickingDownloadRef.current &&
        !pickingDownloadRef.current.contains(e.target as Node)
      ) {
        setIsPickingDownloadOpen(false);
      }
      if (
        pickingCsvRef.current &&
        !pickingCsvRef.current.contains(e.target as Node)
      ) {
        setIsPickingCsvOpen(false);
      }
      if (
        orderToolsRef.current &&
        !orderToolsRef.current.contains(e.target as Node)
      ) {
        setIsOrderToolsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handlePickingCsvDownload = async (
    kind:
      | "invoices"
      | "labels"
      | "combined"
      | "combo-invoices"
      | "combo-labels"
      | "combo-combined"
  ) => {
    setIsPickingCsvOpen(false);
    const stageOrders = filteredOrders;
    const selectedOrAll =
      selectedRows.length > 0
        ? stageOrders.filter((o) => selectedRows.includes(o.id))
        : stageOrders;

    const isCombo = kind.startsWith("combo-");
    const targetOrders = selectedOrAll.filter((o) =>
      isCombo ? (Number(o.quantity) || 1) > 1 : (Number(o.quantity) || 1) <= 1
    );

    if (targetOrders.length === 0) {
      toast.info(
        isCombo
          ? "No combo In Picking orders available to download CSV."
          : "No single-qty In Picking orders available to download CSV."
      );
      return;
    }

    let docMap = new Map<string, Awaited<ReturnType<typeof myntraOrderService.fetchDocuments>>["orders"][number]>();
    try {
      setIsDownloadingPickingCsv(true);
      const res = await myntraOrderService.fetchDocuments(
        targetOrders.map((o) => o.orderId)
      );
      for (const d of res?.orders || []) {
        if (d.sellerOrderId) docMap.set(d.sellerOrderId, d);
      }
    } catch (err: unknown) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Failed to fetch Myntra documents for CSV."
      );
      return;
    } finally {
      setIsDownloadingPickingCsv(false);
    }

    const docs = Array.from(docMap.values());
    const hasAnyDoc = docs.some((d) =>
      kind.includes("combined")
        ? Boolean(d.invoiceDocument || d.shippingLabelDocument)
        : kind.includes("labels")
          ? Boolean(d.shippingLabelDocument)
          : Boolean(d.invoiceDocument)
    );

    if (!hasAnyDoc) {
      toast.error("No Myntra documents were returned for CSV export.");
      return;
    }

    const escCsv = (val: unknown) => {
      const str = String(val ?? "");
      return /[",\n\r]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
    };

    const docTypeLabel = kind.includes("combined")
      ? "Combined Invoice + Label"
      : kind.includes("labels")
        ? "Labels"
        : "Invoice";

    const headers = [
      "Order ID",
      "SKU",
      "Ordered On",
      "On Hold",
      "Quantity",
      "Process Start Time",
      "Store",
      "Packet ID",
      "Tracking No.",
      "TagLoop",
      "Document Type",
      "Myntra Invoice Data",
      "Myntra Label Data",
    ];

    const stringifyDoc = (
      doc?: { contentType?: string; base64?: string | null; json?: unknown; text?: string } | null
    ) => {
      if (!doc) return "";
      if (doc.json) return JSON.stringify(doc.json);
      if (doc.text) return doc.text;
      if (doc.base64) return `PDF (${doc.contentType || "application/pdf"})`;
      return "";
    };

    const rows = targetOrders.map((o) => {
      const fetched = docMap.get(o.orderId);
      const includeInv = !kind.includes("labels") || kind.includes("combined");
      const includeLbl = kind.includes("labels") || kind.includes("combined");
      return [
        o.orderId,
        o.sku || "",
        o.orderedOn,
        o.onHold ? "Yes" : "No",
        o.quantity,
        o.processStartTime,
        o.store,
        fetched?.packetId || o.packetId || "",
        fetched?.trackingNumber || o.trackingNumber || "",
        fetched?.assignedTag || o.assignedTag || "",
        docTypeLabel,
        includeInv ? stringifyDoc(fetched?.invoiceDocument) : "",
        includeLbl ? stringifyDoc(fetched?.shippingLabelDocument) : "",
      ]
        .map(escCsv)
        .join(",");
    });

    const fileMap: Record<typeof kind, string> = {
      invoices: "Myntra_Invoices",
      labels: "Myntra_Labels",
      combined: "Myntra_Invoice_Label",
      "combo-invoices": "Myntra_Combo_Invoices",
      "combo-labels": "Myntra_Combo_Labels",
      "combo-combined": "Myntra_Combo_Invoice_Label",
    };

    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${fileMap[kind]}_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success(
      `Downloaded ${docTypeLabel} CSV for ${targetOrders.length} order(s).`
    );
  };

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
    const stageOrders = filteredOrders;
    const selectedOrAll =
      selectedRows.length > 0
        ? stageOrders.filter((o) => selectedRows.includes(o.id))
        : stageOrders;

    const isCombo = kind.startsWith("combo-");
    const targetOrders = selectedOrAll.filter((o) =>
      isCombo ? (Number(o.quantity) || 1) > 1 : (Number(o.quantity) || 1) <= 1
    );

    if (targetOrders.length === 0) {
      toast.info(
        isCombo
          ? "No combo In Picking orders available to download."
          : "No single-qty In Picking orders available to download."
      );
      return;
    }

    try {
      setIsDownloadingPicking(true);
      const res = await myntraOrderService.fetchDocuments(
        targetOrders.map((o) => o.orderId)
      );
      const orderById = new Map(targetOrders.map((o) => [o.orderId, o]));
      const docs = (res?.orders || []).map((d) => {
        const uiOrder = orderById.get(d.sellerOrderId);
        return {
          ...d,
          sku: d.sku || uiOrder?.sku || "",
          assignedTag: d.assignedTag || uiOrder?.assignedTag || null,
        };
      });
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
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Failed to load Myntra orders."
      );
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

  const transitDateBounds = useMemo(
    () => getDateRangeBounds(dateRange),
    [dateRange]
  );

  const cancelDateBounds = useMemo(
    () => getDateRangeBounds(cancelDateRange),
    [cancelDateRange]
  );

  // Filtered orders: Search, Date Range, Status, and Picking Qty Type
  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    const { fromStart, toEnd } = transitDateBounds;

    return orders.filter((order) => {
      const matchSearch = !q
        ? true
        : status === "PICKING"
          ? (order.picklistId || "").toLowerCase().includes(q) ||
            (order.packetId || "").toLowerCase().includes(q) ||
            order.orderId.toLowerCase().includes(q) ||
            (order.sku || "").toLowerCase().includes(q) ||
            (order.store || "").toLowerCase().includes(q)
          : order.orderId.toLowerCase().includes(q) ||
            (order.packetId || "").toLowerCase().includes(q) ||
            (order.sku || "").toLowerCase().includes(q) ||
            (order.store || "").toLowerCase().includes(q) ||
            (order.trackingNumber || "").toLowerCase().includes(q) ||
            (order.assignedTag || "").toLowerCase().includes(q);
      const matchStatus = order.status === status;
      if (!matchSearch || !matchStatus) return false;

      if (status === "TRANSIT" && !matchesTransitPacketStatus(order, transitPacketStatus)) {
        return false;
      }

      if (fromStart !== null || toEnd !== null) {
        const orderTime = order.orderedOnIso
          ? new Date(order.orderedOnIso).getTime()
          : NaN;
        if (Number.isNaN(orderTime)) return false;
        if (fromStart !== null && orderTime < fromStart) return false;
        if (toEnd !== null && orderTime > toEnd) return false;
      }

      if (
        (status === "PICKING" || status === "DISPATCH" || status === "TRANSIT") &&
        !matchesOrderType(order, pickingOrderType)
      ) {
        return false;
      }

      return true;
    });
  }, [
    orders,
    search,
    pickingSearchBy,
    transitSearchBy,
    transitPacketStatus,
    transitDateBounds,
    status,
    pickingOrderType,
  ]);

  const totalRecords = filteredOrders.length;
  const totalPages = Math.max(1, Math.ceil(totalRecords / limit));

  // Prevent invalid page after filtering or page size change
  const currentPage = Math.min(page, totalPages);

  const start = (currentPage - 1) * limit;
  const end = start + limit;
  const currentOrders = filteredOrders.slice(start, end);

  // Stage summary counts
  const counts = useMemo(() => {
    const now = new Date();
    const fromStart =
      status === "TRANSIT"
        ? transitDateBounds.fromStart
        : new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0).getTime();
    const toEnd =
      status === "TRANSIT"
        ? transitDateBounds.toEnd
        : new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999).getTime();

    const transitOrders = orders.filter((o) => {
      if (o.status !== "TRANSIT") return false;
      if (
        status === "TRANSIT" &&
        (!matchesOrderType(o, pickingOrderType) ||
          !matchesTransitPacketStatus(o, transitPacketStatus))
      ) {
        return false;
      }
      if (fromStart === null && toEnd === null) return true;
      const orderTime = o.orderedOnIso ? new Date(o.orderedOnIso).getTime() : NaN;
      if (Number.isNaN(orderTime)) return false;
      if (fromStart !== null && orderTime < fromStart) return false;
      if (toEnd !== null && orderTime > toEnd) return false;
      return true;
    });

    const pickingOrders = orders.filter((o) => {
      if (o.status !== "PICKING") return false;
      if (status === "PICKING" && !matchesOrderType(o, pickingOrderType)) return false;
      return true;
    });

    const dispatchOrders = orders.filter((o) => {
      if (o.status !== "DISPATCH") return false;
      if (status === "DISPATCH" && !matchesOrderType(o, pickingOrderType)) return false;
      return true;
    });

    return {
      OPEN: orders.filter((o) => o.status === "OPEN").length,
      PRIORITY: orders.filter((o) => o.status === "PRIORITY").length,
      PICKING: pickingOrders.length,
      DISPATCH: dispatchOrders.length,
      TRANSIT: transitOrders.length,
    };
  }, [orders, status, transitDateBounds, pickingOrderType, transitPacketStatus]);

  const cancelledOrders = useMemo(() => {
    const dbCancelled = orders.filter((o) => o.status === "CANCELLED");
    const byId = new Map<string, OrderType>();
    for (const o of [...cancelApiOrders, ...dbCancelled]) {
      if (o.orderId) byId.set(o.orderId, o);
    }
    const merged = Array.from(byId.values());
    const q = cancelSearch.trim().toLowerCase();
    const { fromStart, toEnd } = cancelDateBounds;

    return merged.filter((o) => {
      if (q) {
        const matchesSearch =
          o.orderId.toLowerCase().includes(q) ||
          o.sku.toLowerCase().includes(q) ||
          o.store.toLowerCase().includes(q) ||
          (o.packetId || "").toLowerCase().includes(q);
        if (!matchesSearch) return false;
      }

      if (fromStart !== null || toEnd !== null) {
        const orderTime = o.orderedOnIso ? new Date(o.orderedOnIso).getTime() : NaN;
        if (Number.isNaN(orderTime)) return false;
        if (fromStart !== null && orderTime < fromStart) return false;
        if (toEnd !== null && orderTime > toEnd) return false;
      }

      return true;
    });
  }, [orders, cancelApiOrders, cancelSearch, cancelDateBounds]);

  const nonCancelledOrdersCount = useMemo(
    () => orders.filter((o) => o.status !== "CANCELLED").length,
    [orders]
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

  const pickingPending = useRef(false);
  const moveToPicking = async () => {
    if (!selectedRows.length) return;
    const pickingOrders = orders.filter(
      (order) =>
        selectedRows.includes(order.id) &&
        (order.status === "OPEN" || order.status === "PRIORITY")
    );
    if (pickingPending.current || pickingOrders.length === 0) return;
    if (pickingOrders.some(o => o.onHold || o.packetId)) {
      toast.error("Deselect held or already packed orders before picking.");
      return;
    }

    const confirmed = await confirmStageTransition({
      title: "Move to In Picking?",
      text: `Validate ${pickingOrders.length} selected order(s) with Myntra and create picklists?`,
      confirmText: "Yes, Move to Picking",
    });
    if (!confirmed || pickingPending.current) return;

    try {
      pickingPending.current = true;
      const ids = pickingOrders.map((o) => o.orderId);
      const statusRes = await myntraOrderService.updateOrdersStatus(
        ids,
        "PICKING"
      );
      const picklistMap = statusRes?.picklistAssignments || {};
      setOrders((prev) =>
        prev.map((order) =>
          Object.hasOwn(picklistMap, order.orderId) &&
          (order.status === "OPEN" || order.status === "PRIORITY")
            ? { ...order, status: "PICKING", picklistId: picklistMap[order.orderId] }
            : order
        )
      );
      setSelectedRows([]);
      toast.success(`Moved ${Object.keys(picklistMap).length} order(s) to In Picking.`);
      if (statusRes.failures?.length) {
        toast.error(statusRes.failures.map(f => `${f.sellerOrderId} - ${f.message}`).join("\n"));
      }
      await loadLiveMyntraOrders();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to move orders to In Picking.");
    } finally {
      pickingPending.current = false;
    }
  };

  const handleDownloadAllOpenOrders = () => {
    const targetOrders =
      selectedRows.length > 0
        ? filteredOrders.filter((o) => selectedRows.includes(o.id))
        : filteredOrders;

    if (targetOrders.length === 0) {
      toast.info("No orders available to download.");
      return;
    }

    const esc = (v: unknown) => {
      const s = String(v ?? "");
      return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };

    if (status === "TRANSIT" || status === "DISPATCH") {
      const transitHeaders = [
        "CGST",
        "Destination Pincode",
        "Packed On",
        "Order id",
        "Destination City",
        "Status",
        "MRP",
        "SGST",
        "Myntra SKU",
        "Type",
        "IGST",
        "Seller_sku_code",
        "Store Packet Id",
        "Selling value",
        "Order_release_id",
        "Created On",
        "Destination State",
        "Tracking_id",
      ];

      const transitRows: Array<Array<string | number>> = [];

      for (const o of targetOrders) {
        const raw = (o.rawPayload || {}) as Record<string, unknown>;
        const addr = ((raw.shippingAddress ||
          raw.deliveryAddress ||
          raw.customerAddress ||
          {}) as Record<string, unknown>);
        const rawEntries = Array.isArray(raw.orderLineEntries)
          ? (raw.orderLineEntries as Array<Record<string, unknown>>)
          : [];
        const lineItems =
          rawEntries.length > 0
            ? rawEntries
            : Array.isArray(o.orderLineIds) && o.orderLineIds.length > 0
              ? (o.orderLineIds as Array<Record<string, unknown>>)
              : [{} as Record<string, unknown>];

        const lineCodes = (o.orderLineIds || [])
          .map((l) => String(l.status_code || "").toUpperCase())
          .filter(Boolean);
        const lastEvt = String(raw.lastPacketEvent || "").trim().toLowerCase();
        const derivedStatus =
          lineCodes.includes("DL") || lastEvt === "delivered"
            ? "DELIVERED"
            : lineCodes.includes("SH") || lastEvt === "shipped"
              ? "SHIPPED"
              : lineCodes.includes("PK") || lastEvt === "packed"
                ? "PACKED"
                : "PICKED";

        for (const line of lineItems) {
          const lineCode = String(line.status_code || "").toUpperCase();
          const rowStatus =
            lineCode === "DL"
              ? "DELIVERED"
              : lineCode === "SH"
                ? "SHIPPED"
                : lineCode === "PK"
                  ? "PACKED"
                  : derivedStatus;

          transitRows.push([
            String(line.cgst ?? line.cgstAmount ?? raw.cgst ?? 0),
            String(
              raw.destinationPincode ??
                raw.pincode ??
                addr.pincode ??
                addr.postalCode ??
                line.pincode ??
                ""
            ),
            String(
              raw.packedOn ??
                raw.packedAt ??
                raw.packetCreatedOn ??
                o.orderedOnIso ??
                o.orderedOn ??
                ""
            ),
            o.orderId,
            String(raw.destinationCity ?? raw.city ?? addr.city ?? ""),
            rowStatus,
            String(line.mrp ?? line.itemMrp ?? raw.mrp ?? ""),
            String(line.sgst ?? line.sgstAmount ?? raw.sgst ?? 0),
            String(
              line.myntraSkuCode ??
                line.skuId ??
                line.myntraSku ??
                line.skuCode ??
                line.sku ??
                o.sku ??
                ""
            ),
            String(line.orderType ?? raw.orderType ?? raw.type ?? "Regular"),
            String(line.igst ?? line.igstAmount ?? raw.igst ?? 0),
            String(
              line.sellerSkuCode ?? line.skuCode ?? line.sku ?? o.sku ?? ""
            ),
            String(
              o.packetId ?? raw.storePacketId ?? raw.packetId ?? ""
            ),
            String(
              line.sellingValue ??
                line.sellingPrice ??
                line.price ??
                line.finalAmount ??
                raw.sellingValue ??
                raw.totalAmount ??
                ""
            ),
            String(
              line.orderReleaseId ??
                line.orderLineId ??
                line.id ??
                raw.orderReleaseId ??
                ""
            ),
            String(
              o.orderedOnIso ?? raw.createdOn ?? raw.orderedOn ?? o.orderedOn ?? ""
            ),
            String(raw.destinationState ?? raw.state ?? addr.state ?? ""),
            String(
              o.trackingNumber ?? raw.trackingNumber ?? raw.trackingId ?? ""
            ),
          ]);
        }
      }

      const csv = [transitHeaders, ...transitRows]
        .map((r) => r.map(esc).join(","))
        .join("\r\n");
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Myntra_TRANSIT_Orders_${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Downloaded ${targetOrders.length} transit order(s).`);
      return;
    }

    const headers = [
      "Order ID",
      "SKU",
      "Ordered On",
      "On Hold Items",
      "Items Count",
      "Quantity",
      "Process Start Time",
      "Store",
      "Status",
      "Packet ID",
      "Tracking Number",
      "Assigned Tag",
      "TagLoop Required",
      "Order Line IDs",
    ];

    const rows = targetOrders.map((o) => [
      o.orderId,
      o.sku,
      o.orderedOn,
      o.onHold ? "Yes" : "No",
      o.items,
      o.quantity,
      o.processStartTime,
      o.store,
      o.status,
      o.packetId || "",
      o.trackingNumber || "",
      o.assignedTag || "",
      o.tagLoopRequired ? "Yes" : "No",
      (o.orderLineIds || [])
        .map((l) => l.orderLineId || l.id || "")
        .filter(Boolean)
        .join("; "),
    ]);

    const csv = [headers, ...rows].map((r) => r.map(esc).join(",")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Myntra_${status}_Orders_Details_${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Downloaded ${targetOrders.length} order(s) with all details.`);
  };

  const productDescMapRef = useRef<Map<string, string> | null>(null);
  const myntraAccountNameRef = useRef<string | null>(null);

  const getMyntraAccountName = async (): Promise<string> => {
    if (myntraAccountNameRef.current !== null) return myntraAccountNameRef.current;
    try {
      const res = await getMarketplaceAccounts();
      const accounts = Array.isArray(res?.data) ? res.data : [];
      const myntraAcc = accounts.find((a) =>
        String(a?.marketplace?.marketplaceName || a?.marketplace?.marketplaceCode || "")
          .toUpperCase()
          .includes("MYNTRA")
      );
      const accName = String(
        myntraAcc?.displayName || myntraAcc?.sellerName || myntraAcc?.sellerCode || ""
      ).trim();
      myntraAccountNameRef.current = accName || "MYNT";
      return myntraAccountNameRef.current;
    } catch {
      return "MYNT";
    }
  };

  const getProductDescriptionMap = async (): Promise<Map<string, string>> => {
    if (productDescMapRef.current) return productDescMapRef.current;
    const map = new Map<string, string>();
    try {
      const token =
        typeof window !== "undefined" ? localStorage.getItem("accessToken") ?? "" : "";
      const res = await productService.getAll(token);
      const products = Array.isArray(res?.data) ? res.data : [];
      const addKey = (k: unknown, desc: string) => {
        const key = String(k ?? "").trim().toUpperCase();
        if (key && desc && !map.has(key)) map.set(key, desc);
      };
      for (const p of products) {
        const desc = String(p.description || p.productName || "").trim();
        if (!desc) continue;
        addKey(p.myntraSku, desc);
        addKey(p.sku, desc);
        addKey(p.masterSku, desc);
        const variants = Array.isArray(p.variants) ? p.variants : [];
        for (const v of variants) {
          addKey(v.myntraSku, desc);
          addKey(v.variantSku, desc);
        }
      }
      productDescMapRef.current = map;
    } catch {
      // Fall back to order-level description fields if products fail to load
    }
    return map;
  };

  const handleRowPicklistPdf = async (groupOrders: OrderType[]) => {
    if (groupOrders.length === 0) return;
    const [descMap, accountName] = await Promise.all([
      getProductDescriptionMap(),
      getMyntraAccountName(),
    ]);
    downloadMyntraRowPicklistPDF(groupOrders, descMap, accountName);
    toast.success("Downloaded Picklist PDF.");
  };

  const handleRowPicklistCsv = async (groupOrders: OrderType[]) => {
    if (groupOrders.length === 0) return;
    const descMap = await getProductDescriptionMap();
    const esc = (v: unknown) => {
      const s = String(v ?? "");
      return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const headers = [
      "binBarcode",
      "myntraSkuCode",
      "sellerSkuCode",
      "productDescription",
      "quantity",
      "expiryDates",
    ];

    const rows = extractPicklistLineRows(groupOrders, descMap).map((r) => [
      r.binBarcode,
      r.myntraSkuCode,
      r.sellerSkuCode,
      r.productDescription,
      r.quantity,
      r.expiryDates,
    ]);

    const csv =
      [headers, ...rows].map((r) => r.map(esc).join(",")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Picklist_${groupOrders[0].picklistId || groupOrders[0].packetId || groupOrders[0].orderId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Downloaded Picklist CSV.");
  };

  const handleGeneratePicklist = async () => {
    const pickingOrders = orders.filter(order => order.status === "PICKING" && order.picklistId && !order.onHold);
    const targetOrders =
      selectedRows.length > 0
        ? pickingOrders.filter((order) => selectedRows.includes(order.id))
        : pickingOrders;

    if (targetOrders.length === 0) {
      toast.info("No In Picking orders available for picklist.");
      return;
    }

    try {
      const lists = new Map<string, OrderType[]>();
      for (const order of targetOrders) {
        if (!order.picklistId) continue;
        const group = lists.get(order.picklistId) ?? [];
        group.push(order);
        lists.set(order.picklistId, group);
      }
      for (const group of lists.values()) await downloadMyntraOrderPicklistExcel(group);
      toast.success(`Downloaded ${lists.size} Myntra picklist(s).`);
    } catch {
      toast.error("Failed to generate Myntra Picklist.");
    }
  };

  const moveToTransit = () => {
    if (!selectedRows.length) return;

    const targetOrders = orders.filter(
      (order) => selectedRows.includes(order.id) && order.status === "PICKING"
    );

    if (targetOrders.length === 0) return;

    if (targetOrders.some(o => o.onHold || !o.picklistId)) {
      toast.error("Only released orders with a picklist can be dispatched.");
      return;
    }
    setPendingTransitOrders(targetOrders);
    setIsTransitModalOpen(true);
  };

  const handleTransitConfirmed = (
    processedIds: string[],
    processedResults?: Array<{
      sellerOrderId: string;
      packetId?: string | null;
      trackingNumber?: string | null;
      assignedTag?: string | null;
    }>
  ) => {
    const idSet = new Set(processedIds);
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

  const handleMoveDispatchToTransit = async () => {
    if (!selectedRows.length || isMovingToTransit) return;
    const targetOrders = orders.filter(
      (order) => selectedRows.includes(order.id) && order.status === "DISPATCH"
    );
    if (targetOrders.length === 0) return;

    const missingTracking = targetOrders.filter((o) => !o.trackingNumber);
    if (missingTracking.length > 0) {
      toast.error("Selected order(s) do not have a tracking number yet.");
      return;
    }

    try {
      setIsMovingToTransit(true);
      const succeededIds = new Set<string>();
      const errors: string[] = [];

      for (const order of targetOrders) {
        try {
          await myntraOrderService.readyToShipTracking(order.trackingNumber!);
          succeededIds.add(order.orderId);
        } catch (err) {
          errors.push(
            `${order.orderId}: ${err instanceof Error ? err.message : "Ready to Ship failed."}`
          );
        }
      }

      if (succeededIds.size > 0) {
        setOrders((prev) =>
          prev.map((order) =>
            succeededIds.has(order.orderId) ? { ...order, status: "TRANSIT" } : order
          )
        );
        setSelectedRows([]);
        toast.success(`Moved ${succeededIds.size} order(s) to In Transit.`);
      }

      if (errors.length > 0) {
        toast.error(errors.join("\n"));
      }
    } finally {
      setIsMovingToTransit(false);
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
          status: "PICKING",
          packetId: details?.packetId || order.packetId || null,
          trackingNumber: details?.trackingNumber || order.trackingNumber || null,
          assignedTag: details?.assignedTag || order.assignedTag || null,
        };
      })
    );
    setSelectedRows([]);
  };

  const handleRejectOrder = async (order: OrderType) => {
    const confirmed = await confirmStageTransition({
      title: `Reject Order ${order.orderId}?`,
      text: "This will send a Reject request to Myntra Partner API for this order.",
      confirmText: "Yes, Reject Order",
    });
    if (!confirmed) return;

    try {
      const orderLineEntries = (order.orderLineIds || [])
        .map((line) => line.orderLineId ?? line.id)
        .filter((id): id is string | number => id !== undefined && id !== null)
        .map((orderLineId) => ({
          orderLineId,
          rejectionReasonId: 3,
        }));

      await myntraOrderService.rejectOrder(order.orderId, {
        warehouse: order.store || "WH1",
        orderLineEntries,
      });
      toast.success(`Rejected order ${order.orderId} on Myntra.`);
      await loadLiveMyntraOrders();
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Failed to reject Myntra order."
      );
    }
  };

  const loadCancelledFromApi = useCallback(async () => {
    try {
      setIsLoadingCancelled(true);
      const listRes = await myntraOrderService
        .getOrderList({ statusCode: "CANCELLED" })
        .catch(() => null);

      const mapped: OrderType[] = [];
      if (listRes) {
        const raw = listRes as Record<string, unknown>;
        const arr = Array.isArray(raw)
          ? raw
          : Array.isArray(raw.orders)
            ? raw.orders
            : Array.isArray((raw.data as Record<string, unknown>)?.orders)
              ? ((raw.data as Record<string, unknown>).orders as unknown[])
              : [];
        arr.forEach((entry, idx) => {
          if (!entry || typeof entry !== "object") return;
          const obj = entry as Record<string, unknown>;
          const rawStatus = String(
            obj.status || obj.orderStatus || obj.status_code || ""
          )
            .trim()
            .toUpperCase();
          if (
            rawStatus &&
            rawStatus !== "CANCELLED" &&
            rawStatus !== "CANCELED" &&
            rawStatus !== "CL"
          ) {
            return;
          }
          const orderId = String(obj.sellerOrderId || obj.orderId || "").trim();
          if (!orderId) return;
          mapped.push({
            id: 10000 + idx,
            orderId,
            sku: String(obj.sku || obj.skuCode || "—"),
            orderedOn: String(obj.orderedOn || obj.createdAt || "—"),
            onHold: false,
            items: Number(obj.itemsCount || 1),
            quantity: Number(obj.quantity || 1),
            processStartTime: "—",
            store: String(obj.warehouse || obj.storeCode || "—"),
            status: "CANCELLED",
            packetId: obj.packetId ? String(obj.packetId) : null,
            trackingNumber: obj.trackingNumber ? String(obj.trackingNumber) : null,
          });
        });
      } else {
        const liveCancelled = await myntraOrderService.getOrders({
          status: "CANCELLED",
          limit: 100,
        });
        if (Array.isArray(liveCancelled?.orders)) {
          liveCancelled.orders.forEach((item, idx) => {
            mapped.push(mapMyntraApiOrderToUi(item, idx));
          });
        }
      }

      setCancelApiOrders(mapped);
    } catch (err: unknown) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Failed to fetch cancelled orders from Myntra."
      );
      setCancelApiOrders([]);
    } finally {
      setIsLoadingCancelled(false);
    }
  }, []);

  useEffect(() => {
    if (activeSection === "CANCEL") {
      loadCancelledFromApi();
    }
  }, [activeSection, loadCancelledFromApi]);

  const handleViewPacketDetails = (order: OrderType) => {
    if (!order.packetId) {
      toast.info("No Packet ID available for this order.");
      return;
    }
    setActivePacketId(order.packetId);
    setToolsMode("packetDetails");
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

            {/* Quick Action Buttons & Order Tools in Header */}
            {activeSection === "ORDERS" && (
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 self-stretch md:self-center">
              {status === "OPEN" && (
                <div ref={orderToolsRef} className="relative w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => setIsOrderToolsOpen((prev) => !prev)}
                  className="inline-flex h-10 sm:h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F5] dark:bg-white/[0.04] px-4 text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-white transition-all hover:border-[#E8C16D] cursor-pointer"
                >
                  <RefreshCw className="h-4 w-4 text-[#B88728] dark:text-[#E8C16D]" />
                  <span>Myntra API</span>
                  <ChevronDown className="h-4 w-4" />
                </button>

                {isOrderToolsOpen && (
                  <div className="absolute right-0 mt-2 w-60 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] p-1.5 shadow-xl z-50">
                    <button
                      type="button"
                      onClick={() => {
                        setIsOrderToolsOpen(false);
                        setToolsMode("createMock");
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs sm:text-sm font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] transition cursor-pointer"
                    >
                      <PackagePlus className="h-4 w-4 text-[#B88728] dark:text-[#E8C16D]" />
                      <span>Create Mock Order</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsOrderToolsOpen(false);
                        setToolsMode("mockEvent");
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs sm:text-sm font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] transition cursor-pointer"
                    >
                      <RefreshCw className="h-4 w-4 text-[#B88728] dark:text-[#E8C16D]" />
                      <span>Mock Lifecycle Event</span>
                    </button>
                  </div>
                )}
              </div>
              )}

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
                    onClick={moveToTransit}
                    className="inline-flex h-10 sm:h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-2xl border border-transparent bg-[#E8C16D] px-4 sm:px-5 text-xs sm:text-sm font-bold text-[#0A0E1A] transition-all shadow-xs hover:bg-[#d4af5a] active:scale-[0.98] cursor-pointer"
                  >
                    <ArrowRight className="h-4 w-4" />
                    <span>Move to Dispatch ({selectedRows.length})</span>
                  </button>
                )}

                {status === "DISPATCH" && selectedRows.length > 0 && (
                  <button
                    type="button"
                    disabled={isMovingToTransit}
                    onClick={handleMoveDispatchToTransit}
                    className="inline-flex h-10 sm:h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-2xl border border-transparent bg-[#E8C16D] px-4 sm:px-5 text-xs sm:text-sm font-bold text-[#0A0E1A] transition-all shadow-xs hover:bg-[#d4af5a] disabled:opacity-50 active:scale-[0.98] cursor-pointer"
                  >
                    <ArrowRight className="h-4 w-4" />
                    <span>
                      {isMovingToTransit
                        ? "Moving to Transit..."
                        : `Move to Transit (${selectedRows.length})`}
                    </span>
                  </button>
                )}

                {(status === "TRANSIT" || status === "DISPATCH") &&
                  (status === "TRANSIT" ? counts.TRANSIT : counts.DISPATCH) > 0 && (() => {
                  const transitOrders = filteredOrders;
                  const activeTransit =
                    selectedRows.length > 0
                      ? transitOrders.filter((o) => selectedRows.includes(o.id))
                      : transitOrders;
                  const singleDownloadCount = activeTransit.filter(
                    (o) => (Number(o.quantity) || 1) <= 1
                  ).length;
                  const comboDownloadCount = activeTransit.filter(
                    (o) => (Number(o.quantity) || 1) > 1
                  ).length;
                  const showSingleOptions = pickingOrderType !== "COMBO";
                  const showComboOptions = pickingOrderType !== "SINGLE";
                  const activeButtonCount =
                    pickingOrderType === "SINGLE"
                      ? singleDownloadCount
                      : pickingOrderType === "COMBO"
                        ? comboDownloadCount
                        : activeTransit.length;
                  return (
                  <>
                    <div ref={pickingDownloadRef} className="relative w-full sm:w-auto">
                    <button
                      type="button"
                      disabled={isDownloadingPicking}
                      onClick={() => {
                        setIsPickingCsvOpen(false);
                        setIsPickingDownloadOpen((prev) => !prev);
                      }}
                      className="inline-flex h-10 sm:h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-2xl border border-transparent bg-[#E8C16D] dark:bg-[#F5C451] px-4 sm:px-5 text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-[#080B11] transition-all shadow-xs hover:bg-[#d4af5a] dark:hover:bg-[#e0b040] active:scale-[0.98] cursor-pointer disabled:opacity-50"
                    >
                      {isDownloadingPicking ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Download className="h-4 w-4" />
                      )}
                      <span>
                        Download PDF ({activeButtonCount})
                      </span>
                      <ChevronDown className="h-4 w-4" />
                    </button>

                    {isPickingDownloadOpen && (
                      <div className="absolute right-0 mt-2 w-64 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] p-1.5 shadow-xl z-50">
                        {showSingleOptions && (
                          <>
                            <button
                              type="button"
                              onClick={() => handlePickingDownload("invoices")}
                              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs sm:text-sm font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] transition cursor-pointer"
                            >
                              <FileText className="h-4 w-4 text-[#B88728] dark:text-[#E8C16D]" />
                              <span>Invoice ({singleDownloadCount})</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handlePickingDownload("labels")}
                              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs sm:text-sm font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] transition cursor-pointer"
                            >
                              <Download className="h-4 w-4 text-[#B88728] dark:text-[#E8C16D]" />
                              <span>Labels ({singleDownloadCount})</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handlePickingDownload("combined")}
                              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs sm:text-sm font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] transition cursor-pointer"
                            >
                              <Layers className="h-4 w-4 text-[#B88728] dark:text-[#E8C16D]" />
                              <span>Combined Invoice + Label ({singleDownloadCount})</span>
                            </button>
                          </>
                        )}

                        {showSingleOptions && showComboOptions && (
                          <div className="my-1.5 border-t border-[#E7E0D2] dark:border-white/[0.08]" />
                        )}

                        {showComboOptions && (
                          <>
                            <p className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                              Combo Orders
                            </p>
                            <button
                              type="button"
                              onClick={() => handlePickingDownload("combo-invoices")}
                              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs sm:text-sm font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] transition cursor-pointer"
                            >
                              <FileText className="h-4 w-4 text-[#B88728] dark:text-[#E8C16D]" />
                              <span>Combo Invoice ({comboDownloadCount})</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handlePickingDownload("combo-labels")}
                              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs sm:text-sm font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] transition cursor-pointer"
                            >
                              <Download className="h-4 w-4 text-[#B88728] dark:text-[#E8C16D]" />
                              <span>Combo Labels ({comboDownloadCount})</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handlePickingDownload("combo-combined")}
                              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs sm:text-sm font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] transition cursor-pointer"
                            >
                              <Layers className="h-4 w-4 text-[#B88728] dark:text-[#E8C16D]" />
                              <span>Combo Invoice + Label ({comboDownloadCount})</span>
                            </button>
                          </>
                        )}
                      </div>
                    )}
                    </div>

                    <div ref={pickingCsvRef} className="relative w-full sm:w-auto">
                      <button
                        type="button"
                        disabled={isDownloadingPickingCsv}
                        onClick={() => {
                          setIsPickingDownloadOpen(false);
                          setIsPickingCsvOpen((prev) => !prev);
                        }}
                        className="inline-flex h-10 sm:h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-2xl border border-transparent bg-[#E8C16D] dark:bg-[#F5C451] px-4 sm:px-5 text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-[#080B11] transition-all shadow-xs hover:bg-[#d4af5a] dark:hover:bg-[#e0b040] active:scale-[0.98] cursor-pointer disabled:opacity-50"
                      >
                        {isDownloadingPickingCsv ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Download className="h-4 w-4" />
                        )}
                        <span>
                          Download CSV ({activeButtonCount})
                        </span>
                        <ChevronDown className="h-4 w-4" />
                      </button>

                      {isPickingCsvOpen && (
                        <div className="absolute right-0 mt-2 w-64 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] p-1.5 shadow-xl z-50">
                          {showSingleOptions && (
                            <>
                              <button
                                type="button"
                                onClick={() => handlePickingCsvDownload("invoices")}
                                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs sm:text-sm font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] transition cursor-pointer"
                              >
                                <FileText className="h-4 w-4 text-[#B88728] dark:text-[#E8C16D]" />
                                <span>Invoice ({singleDownloadCount})</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handlePickingCsvDownload("labels")}
                                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs sm:text-sm font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] transition cursor-pointer"
                              >
                                <Download className="h-4 w-4 text-[#B88728] dark:text-[#E8C16D]" />
                                <span>Labels ({singleDownloadCount})</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handlePickingCsvDownload("combined")}
                                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs sm:text-sm font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] transition cursor-pointer"
                              >
                                <Layers className="h-4 w-4 text-[#B88728] dark:text-[#E8C16D]" />
                                <span>Combined Invoice + Label ({singleDownloadCount})</span>
                              </button>
                            </>
                          )}

                          {showSingleOptions && showComboOptions && (
                            <div className="my-1.5 border-t border-[#E7E0D2] dark:border-white/[0.08]" />
                          )}

                          {showComboOptions && (
                            <>
                              <p className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                Combo Orders
                              </p>
                              <button
                                type="button"
                                onClick={() => handlePickingCsvDownload("combo-invoices")}
                                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs sm:text-sm font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] transition cursor-pointer"
                              >
                                <FileText className="h-4 w-4 text-[#B88728] dark:text-[#E8C16D]" />
                                <span>Combo Invoice ({comboDownloadCount})</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handlePickingCsvDownload("combo-labels")}
                                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs sm:text-sm font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] transition cursor-pointer"
                              >
                                <Download className="h-4 w-4 text-[#B88728] dark:text-[#E8C16D]" />
                                <span>Combo Labels ({comboDownloadCount})</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handlePickingCsvDownload("combo-combined")}
                                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs sm:text-sm font-semibold text-[#0A0E1A] dark:text-white hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06] transition cursor-pointer"
                              >
                                <Layers className="h-4 w-4 text-[#B88728] dark:text-[#E8C16D]" />
                                <span>Combo Invoice + Label ({comboDownloadCount})</span>
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </>
                  );
                })()}
            </div>
            )}
          </div>

          {/* Header Navigation Tabs: Orders | Returned | Cancelled */}
          <div className="mt-4 pt-4 border-t border-[#E7E0D2] dark:border-white/[0.08] flex flex-wrap items-center gap-2">
            {(
              [
                { key: "ORDERS", label: "Orders", count: nonCancelledOrdersCount },
                { key: "RETURNS", label: "Returned", count: 0 },
                { key: "CANCEL", label: "Cancelled", count: cancelledOrders.length },
              ] as const
            ).map((tab) => {
              const isActive = activeSection === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveSection(tab.key)}
                  className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                    isActive
                      ? "bg-[#E8C16D] text-[#0A0E1A] shadow-xs"
                      : "border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F5] dark:bg-white/[0.04] text-slate-600 dark:text-slate-300 hover:border-[#E8C16D]"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                      isActive
                        ? "bg-[#0A0E1A]/10 text-[#0A0E1A]"
                        : "bg-slate-200/70 dark:bg-white/[0.08] text-slate-700 dark:text-slate-300"
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {activeSection === "ORDERS" && (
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
              pickingSearchBy={pickingSearchBy}
              onPickingSearchByChange={(val) => {
                setPickingSearchBy(val);
                setPage(1);
              }}
              transitSearchBy={transitSearchBy}
              onTransitSearchByChange={(val) => {
                setTransitSearchBy(val);
                setPage(1);
              }}
              transitPacketStatus={transitPacketStatus}
              onTransitPacketStatusChange={(val) => {
                setTransitPacketStatus(val);
                setPage(1);
              }}
              dateRange={dateRange}
              onDateRangeChange={(range) => {
                setDateRange(range);
                setPage(1);
              }}
              onClearFilters={() => {
                setSearch("");
                setDateRange({});
                setPage(1);
              }}
              status={status}
              onStatusChange={(value) => {
                setStatus(value);
                setSelectedRows([]);
                setPickingOrderType("ALL");
                setTransitPacketStatus("ALL");
                setDateRange(
                  value === "TRANSIT"
                    ? { from: new Date(), to: new Date() }
                    : {}
                );
                setIsOrderToolsOpen(false);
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
              onDownloadAll={handleDownloadAllOpenOrders}
              onGeneratePicklist={handleGeneratePicklist}
              onProcess={moveToTransit}
              onMoveToTransit={handleMoveDispatchToTransit}
              isMovingToTransit={isMovingToTransit}
            />
          </div>

          {/* Order Table with Sticky Header and Pinned Pagination Footer */}
          <OrderTable
            tableScrollRef={tableScrollRef}
            orders={currentOrders}
            status={status}
            selectedRows={selectedRows}
            onSelectionChange={setSelectedRows}
            onOrderClick={(order) => setSelectedOrderDetails(order)}
            onDownloadPicklistPdf={handleRowPicklistPdf}
            onDownloadPicklistCsv={handleRowPicklistCsv}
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
        )}

        {activeSection === "RETURNS" && (
          <div className="rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-8 sm:p-12 text-center shadow-sm">
            <h2 className="text-base sm:text-lg font-bold text-[#0A0E1A] dark:text-white">
              Myntra Returns
            </h2>
            <p className="mt-1.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              No return API calls are wired here yet.
            </p>
          </div>
        )}

        {activeSection === "CANCEL" && (
          <div className="space-y-4 sm:space-y-5">
            <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3 sm:p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 flex-1 min-w-0">
                <SearchBar
                  value={cancelSearch}
                  onChange={setCancelSearch}
                  placeholder="Search cancelled orders by Order ID, SKU, Store, Packet ID..."
                  ariaLabel="Search Cancelled Orders"
                  className="w-full md:max-w-md"
                />
                <DateRangePicker
                  from={cancelDateRange.from}
                  to={cancelDateRange.to}
                  onChange={setCancelDateRange}
                  onClear={() =>
                    setCancelDateRange({ from: undefined, to: undefined })
                  }
                  placeholder="Select Date Range"
                  className="w-full sm:w-auto shrink-0"
                  triggerClassName="h-10 sm:h-11 rounded-2xl border-[#E7E0D2] dark:border-white/[0.12] text-xs sm:text-sm"
                />
              </div>
              {isLoadingCancelled && (
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 shrink-0">
                  <Loader2 className="h-4 w-4 animate-spin text-[#B88728] dark:text-[#E8C16D]" />
                  <span>Fetching from Myntra...</span>
                </div>
              )}
            </div>

            <OrderTable
              orders={cancelledOrders}
              status="CANCELLED"
              selectedRows={[]}
              onSelectionChange={() => {}}
              onOrderClick={(order) => setSelectedOrderDetails(order)}
            />
          </div>
        )}
      </div>

      <OrderToolsModal
        mode={toolsMode}
        packetId={activePacketId}
        onClose={() => {
          setToolsMode(null);
          setActivePacketId(null);
        }}
        onSuccess={loadLiveMyntraOrders}
      />

      <OrderDetailsModal
        order={selectedOrderDetails}
        onClose={() => setSelectedOrderDetails(null)}
      />

      <TransitTagLoopModal
        open={isTransitModalOpen}
        selectedOrders={pendingTransitOrders}
        onClose={() => {
          setIsTransitModalOpen(false);
          setPendingTransitOrders([]);
        }}
        onConfirmed={handleTransitConfirmed}
      />
    </DashboardLayout>
  );
};

export default Order;
