"use client";

import React, { Fragment, useState, useRef, useEffect, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  Barcode,
  BarChart3,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Download,
  AlertTriangle,
  Copy,
  Palette,
  Play,
  Search,
  Square,
  Trash2,
  Upload,
  Warehouse,
  X,
  Minus,
  Plus,
} from "lucide-react";
import { toast } from "sonner";
import * as XLSX from "xlsx";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import Pagination from "@/components/ui/Pagination";
import ThemeSelectDropdown from "@/components/ui/ThemeSelectDropdown";
import MobileCameraScanner from "@/components/Dashboard/vms/Scans/TrackingIdScan/components/MobileCameraScanner";
import {
  useCountCatalog,
  useWarehouseStock,
  useAdjustInventory,
  useUploadCurrentStock,
} from "@/components/Dashboard/Products/Inventory/hooks/useInventories";
import {
  skuTotals,
  getActiveCountSession,
  startCountSession,
  recordCountSessionVariant,
  completeCountSession,
  type CountStock,
  type StockCountSession,
} from "@/components/Dashboard/Products/Inventory/services/inventory.service";
import { getCurrentUser, usePagePermissions } from "@/utils/pagePermissions";
import {
  getColorHex,
  getColorValue,
  getSizeValue,
} from "@/components/Dashboard/Products/ManageProducts/utils/productVariant.utils";


interface InventoryRow {
  variantId: string;
  productId: string;
  inventoryId: string | null;
  warehouseName: string;
  asin: string;
  myntraSku: string;
  fsnCode: string;
  marketplace: string;
  sku: string;
  masterSku: string;
  productName: string;
  color: string;
  size: string;
  totalStock: number;
  currentStock: number;
}

interface ScanFeedback {
  type: "success" | "warning" | "error";
  text: string;
}

const isMobileDevice = () => {
  if (typeof window === "undefined") return false;
  const isTouch = "maxTouchPoints" in navigator && navigator.maxTouchPoints > 0;
  const isSmallScreen = window.innerWidth < 768;
  const isMobileUA =
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
      navigator.userAgent
    );
  return (isTouch && isSmallScreen) || isMobileUA || isSmallScreen;
};

export default function UpdateInventoryPage() {
  const router = useRouter();

  const { canRead: canOpenProduct } = usePagePermissions("settings/manage-product");
  const {
    data: catalog,
    isLoading: isLoadingVariants,
    isError: isVariantsError,
    error: variantsError,
    refetch: refetchVariants,
  } = useCountCatalog();

  const warehouses = useMemo(() => {
    const list = catalog?.warehouses ?? [];
    const active = list.filter((w) => w.isActive !== false);
    return active.length > 0 ? active : list;
  }, [catalog]);

  const [selectedWarehouseId, setSelectedWarehouseId] = useState<string>("");

  const effectiveWarehouseId = useMemo(() => {
    if (selectedWarehouseId && warehouses.some((w) => w.id === selectedWarehouseId)) {
      return selectedWarehouseId;
    }
    return warehouses.find((w) => w.isDefault)?.id || warehouses[0]?.id || "";
  }, [selectedWarehouseId, warehouses]);

  const warehouseOptions = useMemo(
    () =>
      warehouses.map((w) => ({
        label: w.warehouseName,
        value: w.id,
      })),
    [warehouses]
  );


  const {
    data: inventoriesRes,
    isLoading: loadingStock,
    isError: stockError,
    refetch: reloadStock,
  } = useWarehouseStock(effectiveWarehouseId);
  const isLoadingInventories = isLoadingVariants || loadingStock;
  const stockUnavailable = stockError || (!isLoadingVariants && !effectiveWarehouseId);

  const adjustInventoryMutation = useAdjustInventory();
  const uploadCurrentStockMutation = useUploadCurrentStock();
  const uploadFileInputRef = useRef<HTMLInputElement>(null);

  const variants = useMemo(() => catalog?.variants ?? [], [catalog]);

  // Instant stock overrides applied right after an adjustment, before the
  // invalidated query refetch lands, so the UI never flashes old stock.
  const [stockOverrides, setStockOverrides] = useState<Record<string, number>>({});

  // Once a fresh server response arrives, its numbers are authoritative —
  // drop the local overrides (the refetch happens right after an adjustment,
  // and it already contains the updated stock).
  const inventoriesResRef = useRef(inventoriesRes);
  useEffect(() => {
    if (inventoriesResRef.current !== inventoriesRes) {
      inventoriesResRef.current = inventoriesRes;
      setStockOverrides((prev) =>
        Object.keys(prev).length > 0 ? {} : prev
      );
    }
  }, [inventoriesRes]);

  // Map productVariantId -> inventory record for the active/selected warehouse
  const inventoryByVariantId = useMemo(() => {
    const map = new Map<string, CountStock>();
    for (const inv of inventoriesRes ?? []) {
      const vid = inv.productVariant?.id;
      if (!vid) continue;
      if (effectiveWarehouseId && inv.warehouse?.id && inv.warehouse.id !== effectiveWarehouseId) {
        continue;
      }
      if (!map.has(vid)) {
        map.set(vid, inv);
      }
    }
    return map;
  }, [inventoriesRes, effectiveWarehouseId]);

  // Build lookup map of product variants with live stock
  const rowByVariantId = useMemo(() => {
    const map = new Map<string, InventoryRow>();
    if (!inventoriesRes || stockUnavailable) return map;
    for (const variant of variants) {
      const inv = inventoryByVariantId.get(variant.id);
      const colorVal = getColorValue(variant, variant.product) || "--";
      const sizeVal = getSizeValue(variant, variant.product) || "--";
      const avail = typeof inv?.availableStock === "number" ? inv.availableStock : 0;
      const total = typeof inv?.totalStock === "number" ? inv.totalStock : avail;
      const override = stockOverrides[variant.id];
      const currentStock = override !== undefined ? override : avail;
      map.set(variant.id, {
        variantId: variant.id,
        productId: variant.productId || variant.product?.id || "",
        inventoryId: inv?.id ?? null,
        warehouseName: inv?.warehouse?.warehouseName || "Default",
        asin: (variant.asin || variant.product?.asin || "--").trim() || "--",
        myntraSku: (variant.myntraSku || "").trim() || "--",
        fsnCode: (variant.fsnCode || "").trim() || "--",
        marketplace: ((variant.product as { marketplace?: string } | undefined)?.marketplace || "").trim(),
        sku: variant.variantSku || "--",
        masterSku: variant.product?.masterSku || "--",
        productName: variant.product?.productName || variant.product?.masterSku || "--",
        color: colorVal,
        size: sizeVal,
        totalStock: total,
        currentStock,
      });
    }
    return map;
  }, [variants, inventoriesRes, stockUnavailable, inventoryByVariantId, stockOverrides]);

  // Group all variants by Master SKU / productId
  const variantsByMasterKey = useMemo(() => {
    const map = new Map<string, InventoryRow[]>();
    for (const row of rowByVariantId.values()) {
      const key = (row.productId || row.masterSku || "").trim();
      if (!key || key === "--") continue;
      const existing = map.get(key);
      if (existing) existing.push(row);
      else map.set(key, [row]);
    }
    return map;
  }, [rowByVariantId]);

  const handleUploadCurrentStock = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file || !effectiveWarehouseId) return;

    const resetInput = () => {
      if (uploadFileInputRef.current) {
        uploadFileInputRef.current.value = "";
      }
    };

    const allowedExts = [".xlsx", ".xls", ".csv", ".xlsm", ".xlsb", ".ods"];
    const lowerName = file.name.toLowerCase();
    if (!allowedExts.some((ext) => lowerName.endsWith(ext))) {
      toast.error(
        "Only Excel (.xlsx, .xls, .xlsm, .xlsb, .ods) and CSV (.csv) files are allowed."
      );
      resetInput();
      return;
    }

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: "array" });
      const firstSheetName = workbook.SheetNames?.[0];
      if (!firstSheetName) {
        toast.error("Uploaded Excel file has no sheets.");
        resetInput();
        return;
      }

      const sheet = workbook.Sheets[firstSheetName];
      const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
        header: 1,
        defval: "",
      });
      const headerRow = (matrix[0] || []).map((cell) =>
        String(cell ?? "").trim()
      );
      const marketplaceCols = ["MarketplaceASIN", "MarketplaceReservedCurrentStock"];
      const hasDownloadedCols =
        headerRow.includes("Current Stock") &&
        (headerRow.includes("ASIN") || headerRow.includes("Myntra SKU") || headerRow.includes("MyntraSKU"));
      const missingMarketplaceCols = marketplaceCols.filter(
        (col) => !headerRow.includes(col)
      );
      if (missingMarketplaceCols.length > 0 && !hasDownloadedCols) {
        const missing = [
          ...(headerRow.includes("Current Stock") ? [] : ["Current Stock"]),
          ...(headerRow.includes("ASIN") || headerRow.includes("Myntra SKU") || headerRow.includes("MyntraSKU") ? [] : ["ASIN or Myntra SKU"]),
        ];
        toast.error(
          `Invalid Excel format. Missing: ${missing.join(", ")}`
        );
        resetInput();
        return;
      }

      const res = await uploadCurrentStockMutation.mutateAsync({
        file,
        warehouseId: effectiveWarehouseId,
      });

      if (res?.data?.unmatchedAsins?.length > 0) {
        toast.warning(
          `${res.data.unmatchedAsins.length} ASIN value(s) did not match any variant.`
        );
      }
      if (res.data.missingAsinCount) {
        toast.warning(`Skipped ${res.data.missingAsinCount} row(s) without an ASIN.`);
      }
      if (res.data.skippedMultiAsinCount) {
        toast.warning(`Skipped ${res.data.skippedMultiAsinCount} row(s) with multiple ASINs.`);
      }
    } catch {
      // Mutation onError handles API errors; invalid workbook parse falls through here
    } finally {
      resetInput();
    }
  };

  const [marketplaceFilter, setMarketplaceFilter] = useState("ALL");
  const matchesMarketplace = (row: InventoryRow, filter: string) => {
    if (!filter || filter === "ALL") return true;
    const mp = (row.marketplace || "").toLowerCase();
    if (filter === "MYNTRA") return mp.includes("myntra") || (row.myntraSku !== "--" && row.myntraSku !== "");
    if (filter === "AMAZON") return mp.includes("amazon") || (row.asin !== "--" && row.asin !== "");
    if (filter === "FLIPKART") return mp.includes("flipkart") || (row.fsnCode !== "--" && row.fsnCode !== "");
    return true;
  };
  const marketplaceFilterOptions = [
    { label: "All Marketplaces", value: "ALL" },
    { label: "Myntra", value: "MYNTRA" },
    { label: "Amazon", value: "AMAZON" },
    { label: "Flipkart", value: "FLIPKART" },
  ];

  const handleDownloadInventoryExcel = useCallback(() => {
    const allRows = Array.from(rowByVariantId.values())
      .filter((r) => matchesMarketplace(r, marketplaceFilter))
      .sort((a, b) =>
        (a.masterSku || "").localeCompare(b.masterSku || "") ||
        (a.sku || "").localeCompare(b.sku || "")
      );

    if (allRows.length === 0) {
      toast.info("No product inventory records available to download.");
      return;
    }

    const activeWarehouseName =
      warehouses.find((w) => w.id === effectiveWarehouseId)?.warehouseName ||
      "All Warehouses";

    const exportRows = allRows.map((row) => {
      const inv = inventoryByVariantId.get(row.variantId);
      const reservedStock = typeof inv?.reservedStock === "number" ? inv.reservedStock : 0;
      if (marketplaceFilter === "MYNTRA") {
        return {
          "Product Master SKU": row.masterSku,
          "Variant SKU": row.sku,
          "Myntra SKU": row.myntraSku,
          "Current Stock": row.totalStock,
          Stock: row.currentStock + reservedStock,
          "Warehouse Name": row.warehouseName === "Default" ? activeWarehouseName : row.warehouseName,
        };
      }
      return {
        "Product Master SKU": row.masterSku,
        "Variant SKU": row.sku,
        ASIN: row.asin,
        "Myntra SKU": row.myntraSku,
        "Current Stock": row.totalStock,
        Stock: row.currentStock + reservedStock,
        "Warehouse Name": row.warehouseName === "Default" ? activeWarehouseName : row.warehouseName,
      };
    });

    const ws = XLSX.utils.json_to_sheet(exportRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Product Inventory");
    const safeWh = activeWarehouseName.replace(/[^a-zA-Z0-9_-]+/g, "_");
    const mpSuffix = marketplaceFilter !== "ALL" ? `_${marketplaceFilter}` : "";
    const dateStr = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, `Product_Inventory_${safeWh}${mpSuffix}_${dateStr}.xlsx`);
    toast.success(`Downloaded ${exportRows.length} product inventory records.`);
  }, [rowByVariantId, inventoryByVariantId, warehouses, effectiveWarehouseId, marketplaceFilter]);

  // Fast ASIN lookup
  const asinMap = useMemo(() => {
    const map = new Map<string, InventoryRow[]>();
    const addKey = (rawVal: string | undefined, row: InventoryRow) => {
      if (!rawVal || rawVal === "--") return;
      const key = rawVal.toUpperCase();
      const existing = map.get(key);
      if (existing) {
        if (!existing.some((r) => r.variantId === row.variantId)) {
          existing.push(row);
        }
      } else {
        map.set(key, [row]);
      }
    };
    for (const row of rowByVariantId.values()) {
      addKey(row.asin, row);
      addKey(row.myntraSku, row);
      addKey(row.fsnCode, row);
    }
    return map;
  }, [rowByVariantId]);

  const [scanInput, setScanInput] = useState("");
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [feedback, setFeedback] = useState<ScanFeedback | null>(null);
  // Ordered list of scanned variant IDs (most recently scanned Master SKU group first)
  const [scannedVariantIds, setScannedVariantIds] = useState<string[]>([]);
  const [highlightedVariantIds, setHighlightedVariantIds] = useState<string[]>([]);
  const [stockDrafts, setStockDrafts] = useState<Record<string, string>>({});
  const [addQtyDrafts, setAddQtyDrafts] = useState<Record<string, string>>({});
  const [updatingVariantId, setUpdatingVariantId] = useState<string | null>(null);
  const [activeSession, setActiveSession] = useState<StockCountSession | null>(null);
  const [sessionBusy, setSessionBusy] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const currentUser = typeof window !== "undefined" ? getCurrentUser() : null;
  const isOwnerOrAdmin = currentUser?.role === "SUPERADMIN";
  const isCountingActive = activeSession?.status === "IN_PROGRESS";

  const formatTimer = (totalSecs: number) => {
    const hrs = Math.floor(totalSecs / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = totalSecs % 60;
    return [hrs, mins, secs].map((v) => String(v).padStart(2, "0")).join(":");
  };

  useEffect(() => {
    const token = typeof window !== "undefined" ? localStorage.getItem("accessToken") || "" : "";
    getActiveCountSession(token)
      .then((res) => {
        if (res?.data) setActiveSession(res.data);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!activeSession || activeSession.status !== "IN_PROGRESS") {
      setElapsedSeconds(0);
      return;
    }
    const startMs = new Date(activeSession.startedAt).getTime();
    const update = () => {
      setElapsedSeconds(Math.max(0, Math.floor((Date.now() - startMs) / 1000)));
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [activeSession]);

  const timings = activeSession?.variantTimings;
  const totals = useMemo(() => skuTotals(timings), [timings]);
  const doneIds = useMemo(() => new Set(activeSession?.countedVariantIds), [activeSession]);
  const lastDone = timings?.[timings.length - 1];
  const lastDoneAt = lastDone?.endedAt ?? (doneIds.size ? activeSession?.updatedAt : undefined);
  const previousSeconds = lastDoneAt && activeSession
    ? Math.floor((Date.parse(lastDoneAt) - Date.parse(activeSession.startedAt)) / 1000)
    : 0;

  const isRowCounted = (row: InventoryRow) => {
    const entry = totals.get(row.variantId);
    return doneIds.has(row.variantId) && (!entry || entry.quantity === row.currentStock);
  };

  const renderSkuTime = (variantId: string) => {
    const entry = totals.get(variantId);
    return entry && (
      <span className="block text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-300">
        Count time {formatTimer(Math.round(entry.durationMs / 1000))}
      </span>
    );
  };

  const handleStartCounting = async () => {
    const token = localStorage.getItem("accessToken") || "";
    const activeWhName =
      warehouses.find((w) => w.id === effectiveWarehouseId)?.warehouseName || "";
    try {
      setSessionBusy(true);
      const res = await startCountSession(
        {
          warehouseId: effectiveWarehouseId || undefined,
          warehouseName: activeWhName || undefined,
        },
        token,
      );
      setActiveSession(res.data);
      toast.success("Stock counting started!");
    } catch (err: any) {
      toast.error(err?.message || "Failed to start counting session.");
    } finally {
      setSessionBusy(false);
    }
  };

  const handleCompleteCounting = async () => {
    if (!activeSession) return;
    const token = localStorage.getItem("accessToken") || "";
    try {
      setSessionBusy(true);
      const res = await completeCountSession(activeSession.id, token);
      const done = res.data;
      setActiveSession(null);
      toast.success(
        `Counting completed! ${done.productsCounted} product(s) in ${formatTimer(done.durationSeconds)}.`,
      );
    } catch (err: any) {
      toast.error(err?.message || "Failed to complete counting session.");
    } finally {
      setSessionBusy(false);
    }
  };

  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const tableContainerRef = useRef<HTMLDivElement>(null);
  const lastAutoMatchedRef = useRef<string>("");
  const successSound = useRef<HTMLAudioElement | null>(null);
  const warningSound = useRef<HTMLAudioElement | null>(null);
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
    const timer = setTimeout(calculateHeight, 150);

    const scrollContainer = containerRef.current?.closest(".overflow-y-auto") as HTMLElement | null;
    window.addEventListener("resize", calculateHeight);

    let resizeObserver: ResizeObserver | null = null;
    if (scrollContainer && typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(() => {
        calculateHeight();
      });
      resizeObserver.observe(scrollContainer);
    }

    return () => {
      clearTimeout(timer);
      window.removeEventListener("resize", calculateHeight);
      resizeObserver?.disconnect();
    };
  }, [calculateHeight]);

  // Lock desktop page height to viewport so only the table scrolls internally (no outer page scroll)
  useEffect(() => {
    const scrollContainer = containerRef.current?.closest(".overflow-y-auto") as HTMLElement | null;
    if (!scrollContainer) return;

    const onWheel = (e: WheelEvent) => {
      if (window.innerWidth < 1024) return;
      const tableEl = tableContainerRef.current;
      if (!tableEl) return;
      if (tableEl.contains(e.target as Node)) return;
      if (tableEl.scrollHeight > tableEl.clientHeight) {
        if (e.cancelable) e.preventDefault();
        tableEl.scrollTop += e.deltaY;
      }
    };

    scrollContainer.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      scrollContainer.removeEventListener("wheel", onWheel);
    };
  }, []);

  useEffect(() => {
    successSound.current = new Audio("/sounds/success.wav");
    warningSound.current = new Audio("/sounds/warning.wav");
    return () => {
      successSound.current = null;
      warningSound.current = null;
    };
  }, []);

  const playSound = (audioRef: React.MutableRefObject<HTMLAudioElement | null>) => {
    const audio = audioRef.current;
    if (!audio) return;
    try {
      audio.pause();
      audio.currentTime = 0;
      void audio.play().catch(() => {});
    } catch {
      // ignore autoplay restrictions
    }
  };

  const focusAndSelectInput = useCallback(() => {
    const input = inputRef.current;
    if (!input) return;
    if (isMobileDevice() || isCameraOpen) {
      if (document.activeElement === input) input.blur();
      return;
    }
    input.focus();
    input.setSelectionRange(0, input.value.length);
  }, [isCameraOpen]);

  useEffect(() => {
    if (!isMobileDevice()) {
      focusAndSelectInput();
    }
  }, [focusAndSelectInput]);

  const processAsinScan = useCallback(
    (rawCode: string): boolean => {
      const trimmed = rawCode.trim();
      const cleanUpper = trimmed.toUpperCase();
      if (!cleanUpper) return false;

      setScanInput(trimmed);
      lastAutoMatchedRef.current = cleanUpper;

      const matches = asinMap.get(cleanUpper);

      if (!matches || matches.length === 0) {
        playSound(warningSound);
        setHighlightedVariantIds([]);
        setFeedback({
          type: "warning",
          text: `No product found in Product table for "${cleanUpper}".`,
        });
        toast.warning(`Code "${cleanUpper}" not found`);
        return false;
      }

      playSound(successSound);

      const directIds = matches.map((m) => m.variantId);
      setHighlightedVariantIds(directIds);

      // Expand to all variant SKUs under the matched Master SKU(s)
      const groupIds: string[] = [...directIds];
      const seen = new Set<string>(directIds);

      for (const m of matches) {
        const masterKey = (m.productId || m.masterSku || "").trim();
        const siblings = masterKey ? variantsByMasterKey.get(masterKey) : undefined;
        if (siblings) {
          for (const sib of siblings) {
            if (!seen.has(sib.variantId)) {
              seen.add(sib.variantId);
              groupIds.push(sib.variantId);
            }
          }
        }
      }

      setScannedVariantIds(groupIds);

      const first = matches[0];
      const firstGroupKey = `${(first.productId || first.masterSku || "").trim()}::${(first.size || "--").trim().toLowerCase()}`;
      setSelectedSizeKey(firstGroupKey);

      setFeedback({
        type: "success",
        text: `Verified Master SKU: ${first.masterSku} • Loaded ${groupIds.length} variant${
          groupIds.length === 1 ? "" : "s"
        } (Scanned: ${cleanUpper})`,
      });

      if (!isMobileDevice() && !isCameraOpen) {
        requestAnimationFrame(() => {
          focusAndSelectInput();
        });
        setTimeout(() => {
          focusAndSelectInput();
        }, 30);
      }

      return true;
    },
    [asinMap, variantsByMasterKey, focusAndSelectInput, isCameraOpen]
  );

  const handleSubmitScan = () => {
    if (!scanInput.trim()) return;
    processAsinScan(scanInput);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      const cleanUpper = scanInput.trim().toUpperCase();
      if (!cleanUpper) return;
      // If onChange already auto-matched this exact ASIN, just ensure text stays selected
      if (lastAutoMatchedRef.current === cleanUpper && asinMap.has(cleanUpper)) {
        if (!isMobileDevice() && !isCameraOpen) {
          requestAnimationFrame(focusAndSelectInput);
        }
        return;
      }
      handleSubmitScan();
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextVal = e.target.value;
    setScanInput(nextVal);
    const cleanUpper = nextVal.trim().toUpperCase();
    if (!cleanUpper) {
      lastAutoMatchedRef.current = "";
      return;
    }
    if (asinMap.has(cleanUpper) && lastAutoMatchedRef.current !== cleanUpper) {
      processAsinScan(nextVal);
    }
  };

  const handleCameraScan = useCallback(
    (code: string) => {
      const found = processAsinScan(code);
      if (found) {
        setIsCameraOpen(false);
      }
    },
    [processAsinScan]
  );

  const handleCameraClose = useCallback(() => {
    setIsCameraOpen(false);
    if (!isMobileDevice()) {
      setTimeout(() => focusAndSelectInput(), 50);
    }
  }, [focusAndSelectInput]);

  const handleCopy = (text: string, label: string) => {
    if (!text || text === "--") return;
    navigator.clipboard?.writeText(text);
    toast.success(`${label} copied: ${text}`);
  };

  const getDraftValue = (row: InventoryRow): string => {
    if (stockDrafts[row.variantId] !== undefined) {
      return stockDrafts[row.variantId];
    }
    return String(row.currentStock);
  };

  const setDraftNumber = (row: InventoryRow, nextVal: number) => {
    if (!isCountingActive) {
      toast.error("Please click 'Start Counting' first to update stock.");
      return;
    }
    const clamped = Math.max(0, Math.floor(nextVal));
    setStockDrafts((prev) => ({
      ...prev,
      [row.variantId]: String(clamped),
    }));

  };

  const handleStockInputChange = (row: InventoryRow, rawValue: string) => {
    if (!isCountingActive) {
      toast.error("Please click 'Start Counting' first to update stock.");
      return;
    }
    setStockDrafts((prev) => ({
      ...prev,
      [row.variantId]: rawValue,
    }));
  };

  const handleAddToStock = (row: InventoryRow) => {
    if (!isCountingActive) {
      toast.error("Please click 'Start Counting' first to update stock.");
      return;
    }
    const rawAdd = (addQtyDrafts[row.variantId] ?? "").trim();
    const addNum = Number(rawAdd);
    if (!rawAdd || !Number.isFinite(addNum) || addNum <= 0 || !Number.isInteger(addNum)) {
      toast.error("Please enter a valid positive whole number to add.");
      return;
    }
    const currentDraft = Number(getDraftValue(row));
    const baseStock =
      Number.isFinite(currentDraft) && currentDraft >= 0
        ? Math.floor(currentDraft)
        : row.currentStock;
    setDraftNumber(row, baseStock + addNum);
    setAddQtyDrafts((prev) => {
      const copy = { ...prev };
      delete copy[row.variantId];
      return copy;
    });
  };

  const renderAddStockControl = (row: InventoryRow, compact: boolean) => {
    const addValue = addQtyDrafts[row.variantId] ?? "";
    return (
      <div className={compact ? "inline-flex items-center gap-1.5" : "flex items-center gap-2"}>
        <input
          aria-label="Add stock quantity"
          type="number"
          min={1}
          step={1}
          disabled={!isCountingActive}
          placeholder="Add qty"
          value={addValue}
          onChange={(e) =>
            setAddQtyDrafts((prev) => ({
              ...prev,
              [row.variantId]: e.target.value,
            }))
          }
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleAddToStock(row);
            }
          }}
          className={
            compact
              ? "h-8 w-20 rounded-xl border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F4] dark:bg-[#080B11] px-2 text-center text-xs font-bold text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D] placeholder:text-slate-400 disabled:opacity-50 disabled:cursor-not-allowed"
              : "h-10 flex-1 min-w-0 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-[#FAF8F4] dark:bg-[#080B11] px-3 text-center text-sm font-bold text-[#0A0E1A] dark:text-white outline-none focus:border-[#E8C16D] placeholder:text-slate-400 disabled:opacity-50 disabled:cursor-not-allowed"
          }
        />
        <button
          type="button"
          disabled={!isCountingActive}
          onClick={() => handleAddToStock(row)}
          className={
            compact
              ? "h-8 px-2.5 rounded-xl border border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-xs font-bold text-[#794E03] dark:text-[#E8C16D] hover:bg-[#FFF1CE] cursor-pointer shrink-0 transition disabled:opacity-50 disabled:cursor-not-allowed"
              : "h-10 px-4 rounded-2xl border border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-xs sm:text-sm font-bold text-[#794E03] dark:text-[#E8C16D] hover:bg-[#FFF1CE] cursor-pointer shrink-0 transition disabled:opacity-50 disabled:cursor-not-allowed"
          }
        >
          + Add
        </button>
      </div>
    );
  };

  const handleDoneRow = async (row: InventoryRow) => {
    if (!isCountingActive) {
      toast.error("Please click 'Start Counting' first to update stock.");
      return;
    }
    const rawDraft = getDraftValue(row).trim();
    const targetStock = Number(rawDraft);

    if (!Number.isFinite(targetStock) || targetStock < 0 || !Number.isInteger(targetStock)) {
      toast.error("Please enter a valid whole number for stock.");
      return;
    }

    const delta = targetStock - row.currentStock;

    if (!activeSession || updatingVariantId || sessionBusy) return;
    if (delta !== 0 && !row.inventoryId) {
      toast.error(`No inventory record exists yet for ${row.sku}. Open Edit or Inventory page to initialize it.`);
      return;
    }

    setUpdatingVariantId(row.variantId);
    try {
      if (delta !== 0 && row.inventoryId) {
        const adjustRes = await adjustInventoryMutation.mutateAsync({
          id: row.inventoryId,
          payload: {
            quantity: Math.abs(delta),
            adjustmentType: delta > 0 ? "IN" : "OUT",
            reason: "Updated from Update Inventory page",
          },
        });
        setStockDrafts((prev) => {
          const copy = { ...prev };
          delete copy[row.variantId];
          return copy;
        });
        if (!(adjustRes as { pendingApproval?: boolean })?.pendingApproval) {
          setStockOverrides((prev) => ({ ...prev, [row.variantId]: targetStock }));
        }
      }
      try {
        const res = await recordCountSessionVariant(
          activeSession.id,
          { variantId: row.variantId, quantity: targetStock },
          localStorage.getItem("accessToken") || "",
        );
        setActiveSession(res.data);
        if (delta === 0) toast.success(`Verified ${row.sku} (Stock: ${row.currentStock})`);
      } catch {
        toast.error("Count time could not be confirmed. Press Done again to retry.");
      }
    } finally {
      setUpdatingVariantId(null);
    }
  };

  const getActionButtonClass = (
    isDone: boolean,
    hasChanged: boolean,
    isUpdating: boolean,
    isMobile: boolean
  ) => {
    const sizeLayout = isMobile
      ? "w-full h-10 sm:h-11 rounded-2xl px-4"
      : "h-8 w-28 rounded-xl px-3";
    const stateStyle = isUpdating
      ? "bg-[#E8C16D]/80 text-[#0A0E1A] dark:bg-[#F5C451]/80 dark:text-[#0A0E1A] opacity-85 cursor-wait"
      : isDone && !hasChanged
      ? "bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border dark:border-emerald-500/40"
      : "bg-[#E8C16D] text-[#0A0E1A] hover:bg-[#d4af5a] dark:bg-[#F5C451] dark:text-[#0A0E1A] dark:hover:bg-[#E8C16D] shadow-xs";

    return `${sizeLayout} text-xs font-bold transition active:scale-[0.98] cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${stateStyle}`;
  };

  // Only show scanned rows in the table, always hydrated with latest stock
  const scannedRows: InventoryRow[] = useMemo(() => {
    return scannedVariantIds
      .map((id) => rowByVariantId.get(id))
      .filter((row): row is InventoryRow => !!row);
  }, [scannedVariantIds, rowByVariantId]);

  // Group scanned rows by Master SKU + Size so tabs group by size
  const sizeGroups = useMemo(() => {
    const groups: {
      groupKey: string;
      masterSku: string;
      size: string;
      items: InventoryRow[];
      totalCurrentStock: number;
      hasScannedMatch: boolean;
    }[] = [];
    const indexByKey = new Map<string, number>();

    for (const row of scannedRows) {
      const masterPart = (row.productId || row.masterSku || "").trim();
      const sizePart = (row.size || "--").trim().toLowerCase();
      const groupKey = `${masterPart}::${sizePart}`;
      const isDirectMatch = highlightedVariantIds.includes(row.variantId);

      const existingIdx = indexByKey.get(groupKey);
      if (existingIdx !== undefined) {
        groups[existingIdx].items.push(row);
        groups[existingIdx].totalCurrentStock += row.currentStock;
        if (isDirectMatch) groups[existingIdx].hasScannedMatch = true;
      } else {
        indexByKey.set(groupKey, groups.length);
        groups.push({
          groupKey,
          masterSku: row.masterSku,
          size: row.size,
          items: [row],
          totalCurrentStock: row.currentStock,
          hasScannedMatch: isDirectMatch,
        });
      }
    }
    return groups;
  }, [scannedRows, highlightedVariantIds]);

  const [selectedSizeKey, setSelectedSizeKey] = useState<string>("");
  const [catalogPage, setCatalogPage] = useState(1);
  const [catalogPageSize, setCatalogPageSize] = useState(10);

  const allCatalogRows: InventoryRow[] = useMemo(() => {
    const list = Array.from(rowByVariantId.values())
      .filter((r) => matchesMarketplace(r, marketplaceFilter))
      .sort((a, b) =>
        a.masterSku.localeCompare(b.masterSku, undefined, { sensitivity: "base" })
      );
    const q = scanInput.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (r) =>
        r.masterSku.toLowerCase().includes(q) ||
        r.sku.toLowerCase().includes(q) ||
        r.asin.toLowerCase().includes(q) ||
        r.myntraSku.toLowerCase().includes(q) ||
        r.color.toLowerCase().includes(q) ||
        r.size.toLowerCase().includes(q)
    );
  }, [rowByVariantId, scanInput, marketplaceFilter]);

  const totalCatalogPages = Math.max(1, Math.ceil(allCatalogRows.length / catalogPageSize));
  const safeCatalogPage = Math.min(catalogPage, totalCatalogPages);
  const paginatedCatalogRows = useMemo(() => {
    const start = (safeCatalogPage - 1) * catalogPageSize;
    return allCatalogRows.slice(start, start + catalogPageSize);
  }, [allCatalogRows, safeCatalogPage, catalogPageSize]);

  const activeSizeGroup = useMemo(() => {
    if (sizeGroups.length === 0) return null;
    return (
      sizeGroups.find((g) => g.groupKey === selectedSizeKey) || sizeGroups[0]
    );
  }, [sizeGroups, selectedSizeKey]);

  const isLoading = isLoadingVariants || isLoadingInventories;

  return (
    <DashboardLayout title="Update Inventory">
      <div
        ref={containerRef}
        className="w-full flex flex-col gap-4 sm:gap-5 font-sans w-full pb-8 lg:pb-0 lg:h-[calc(100dvh-135px)] lg:min-h-[520px] lg:overflow-hidden"
      >
        {/* Header + Scanner Card */}
        <section className="w-full shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
              <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
                <Barcode className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
              </div>
              <div className="min-w-0 space-y-1.5">
                <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black tracking-tight text-[#0A0E1A] dark:text-white">
                  Update Inventory
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  Scan ASIN, Myntra SKU, or FSN barcode to fetch SKU, Color, Size, and update Current Stock.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto shrink-0">
              {activeSession ? (
                <div className="inline-flex flex-wrap items-center gap-2 rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/80 dark:bg-emerald-500/10 px-3 py-1.5">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-300 font-mono">
                    <Clock className="h-3.5 w-3.5 animate-pulse" />
                    Total {formatTimer(elapsedSeconds)}
                  </span>
                  <span className="font-mono text-xs font-bold" title="Time since Start Counting or the last Done">
                    SKU {formatTimer(Math.max(0, elapsedSeconds - previousSeconds))}
                  </span>
                  <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                    ({activeSession.productsCounted} counted)
                  </span>
                  <button
                    type="button"
                    disabled={sessionBusy || !!updatingVariantId}
                    onClick={handleCompleteCounting}
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-xs font-bold text-white cursor-pointer disabled:opacity-50 transition"
                  >
                    <Square className="h-3 w-3 fill-current" />
                    <span>{sessionBusy ? "Completing..." : "Complete"}</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={sessionBusy}
                  onClick={handleStartCounting}
                  className="inline-flex items-center justify-center gap-2 h-10 sm:h-11 px-4 rounded-2xl bg-[#E8C16D] hover:bg-[#d4af5a] text-xs sm:text-sm font-bold text-[#0A0E1A] shadow-xs cursor-pointer disabled:opacity-50 transition"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>{sessionBusy ? "Starting..." : "Start Counting"}</span>
                </button>
              )}

              {isOwnerOrAdmin && (
                <button
                  type="button"
                  onClick={() => router.push("/dashboard/report/stock-count")}
                  className="inline-flex items-center justify-center gap-2 h-10 sm:h-11 px-3.5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.12] bg-white dark:bg-[#080B11] text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer transition"
                >
                  <BarChart3 className="h-4 w-4 text-[#B88728] dark:text-[#E8C16D]" />
                  <span>Count Report</span>
                </button>
              )}

              <input
                ref={uploadFileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv,.xlsm,.xlsb,.ods,text/csv,application/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                onChange={handleUploadCurrentStock}
                className="hidden"
                aria-label="Upload Current Stock Excel or CSV"
              />
              <button
                type="button"
                onClick={() => uploadFileInputRef.current?.click()}
                disabled={
                  isLoading || stockUnavailable || isVariantsError ||
                  uploadCurrentStockMutation.isPending
                }
                className="inline-flex w-full sm:w-auto h-10 sm:h-11 items-center justify-center gap-2 rounded-2xl border border-[#E8C16D]/60 dark:border-white/[0.15] bg-[#FEFAEE] dark:bg-[#080B11] px-4 py-2 text-xs sm:text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] transition-all hover:bg-[#FDF2D1] hover:border-[#E8C16D] hover:text-[#4A3514] dark:hover:bg-[#E8C16D] dark:hover:text-[#0A0E1A] ring-1 ring-[#E8C16D]/20 dark:ring-0 cursor-pointer shadow-xs disabled:opacity-50 whitespace-nowrap"
                title="Upload Excel to update Current Stock"
              >
                <Upload className="h-4 w-4 shrink-0" />
                <span>
                  {uploadCurrentStockMutation.isPending ? "Uploading..." : "Upload"}
                </span>
              </button>

              <button
                type="button"
                onClick={handleDownloadInventoryExcel}
                disabled={isLoading || stockUnavailable || isVariantsError || uploadCurrentStockMutation.isPending}
                className="inline-flex w-full sm:w-auto h-10 sm:h-11 items-center justify-center gap-2 rounded-2xl border border-[#E8C16D]/60 dark:border-white/[0.15] bg-[#FEFAEE] dark:bg-[#080B11] px-4 py-2 text-xs sm:text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] transition-all hover:bg-[#FDF2D1] hover:border-[#E8C16D] hover:text-[#4A3514] dark:hover:bg-[#E8C16D] dark:hover:text-[#0A0E1A] ring-1 ring-[#E8C16D]/20 dark:ring-0 cursor-pointer shadow-xs disabled:opacity-50 whitespace-nowrap"
                title="Download all product inventory details as Excel"
              >
                <Download className="h-4 w-4 shrink-0" />
                <span>Download</span>
              </button>

              {warehouses.length > 1 && (
                <div className="w-full sm:w-auto sm:min-w-[220px] sm:max-w-xs min-w-0 shrink-0">
                  <ThemeSelectDropdown
                    ariaLabel="Select Warehouse"
                    value={effectiveWarehouseId}
                    onChange={(val) => {
                      setSelectedWarehouseId(val);
                      setStockDrafts({});
                    }}
                    options={warehouseOptions}
                    placeholder="Select Warehouse"
                    align="right"
                    className="w-full"
                    buttonClassName="w-full justify-between dark:bg-[#131926] dark:border-white/[0.08]"
                    menuClassName="w-full min-w-[220px]"
                    icon={<Warehouse className="h-3.5 w-3.5" />}
                  />
                </div>
              )}
            </div>
          </div>

          {/* Scan Bar */}
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1 flex items-center">
              <Search className="absolute left-3.5 h-4 w-4 text-slate-400 pointer-events-none" />
              <input aria-label="Scan or enter ASIN, Myntra SKU, or FSN barcode"
                ref={inputRef}
                type="text"
                value={scanInput}
                onChange={handleInputChange}
                onKeyDown={handleKeyDown}
                onFocus={() => {
                  if (inputRef.current && !isMobileDevice()) {
                    inputRef.current.setSelectionRange(0, inputRef.current.value.length);
                  }
                }}
                onClick={() => {
                  if (inputRef.current && !isMobileDevice()) {
                    inputRef.current.setSelectionRange(0, inputRef.current.value.length);
                  }
                }}
                placeholder="Scan or enter ASIN, Myntra SKU, or FSN barcode..."
                autoComplete="off"
                spellCheck={false}
                className="h-12 w-full rounded-2xl border-2 border-[#E8C16D]/70 bg-[#FFFDF5] dark:bg-[#131926] focus:bg-white dark:focus:bg-[#131926] pl-10 pr-10 text-sm sm:text-base font-mono font-bold text-[#0A0E1A] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 placeholder:font-sans placeholder:font-normal outline-none transition focus:border-[#E8C16D] focus:ring-2 focus:ring-[#E8C16D]/30"
              />
              {scanInput && (
                <button
                  type="button"
                  onClick={() => {
                    setScanInput("");
                    lastAutoMatchedRef.current = "";
                    if (!isMobileDevice()) {
                      inputRef.current?.focus();
                    }
                  }}
                  className="absolute right-3 p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                  title="Clear input"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <ThemeSelectDropdown
                value={marketplaceFilter}
                onChange={(val) => {
                  setMarketplaceFilter(val || "ALL");
                  setCatalogPage(1);
                }}
                options={marketplaceFilterOptions}
                placeholder="All Marketplaces"
                className="w-full sm:w-44"
                buttonClassName="w-full justify-between h-12 px-3.5 text-xs sm:text-sm rounded-2xl border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11]"
              />
              <button
                type="button"
                onClick={handleSubmitScan}
                disabled={!scanInput.trim() || isLoading}
                className="flex-1 sm:flex-none h-12 rounded-2xl bg-[#E8C16D] px-5 text-sm font-bold text-[#0A0E1A] transition hover:bg-[#d4af5a] active:scale-[0.98] disabled:opacity-40 cursor-pointer shadow-xs inline-flex items-center justify-center gap-2"
              >
                <Barcode className="h-4 w-4" />
                <span>Find ASIN</span>
              </button>

              <button
                type="button"
                onClick={() => setIsCameraOpen(true)}
                className="flex-1 sm:flex-none h-12 rounded-2xl border border-[#E8C16D]/70 bg-[#FFF9EC] dark:bg-[#1A160E] px-4 text-sm font-bold text-[#B88728] dark:text-[#E8C16D] hover:bg-[#FFF3D6] dark:hover:bg-[#252014] transition shadow-xs active:scale-95 cursor-pointer inline-flex items-center justify-center gap-2"
              >
                <Camera className="h-4 w-4" />
                <span>Camera Scan</span>
              </button>
            </div>
          </div>

          {!isCountingActive && (
            <div className="rounded-2xl border border-amber-200 dark:border-amber-500/30 bg-amber-50/80 dark:bg-amber-500/10 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-amber-900 dark:text-amber-300 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>
                Click <strong>Start Counting</strong> above to unlock stock updates.
              </span>
            </div>
          )}

          {(isVariantsError || stockUnavailable) && (
            <div className="rounded-2xl border border-red-200 dark:border-red-500/20 bg-red-50/80 dark:bg-red-500/10 p-3.5 text-xs sm:text-sm font-semibold text-red-900 dark:text-red-300 flex flex-wrap items-center justify-between gap-2">
              <span>
                {isVariantsError ? "Failed to load product catalog." : "Could not load warehouse stock."}
                {variantsError instanceof Error && variantsError.message
                  ? ` (${variantsError.message})`
                  : ""}
              </span>
              <button
                type="button"
                onClick={() => {
                  if (isVariantsError || !effectiveWarehouseId) void refetchVariants();
                  else if (stockError) void reloadStock();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-red-100 hover:bg-red-200 dark:bg-red-500/20 dark:hover:bg-red-500/30 text-xs font-bold text-red-800 dark:text-red-200 cursor-pointer transition"
              >
                Retry
              </button>
            </div>
          )}

          {feedback && (
            <div
              className={`rounded-2xl border p-3.5 text-xs sm:text-sm font-semibold transition-all ${
                feedback.type === "success"
                  ? "border-emerald-200 dark:border-emerald-500/20 bg-emerald-50/80 dark:bg-emerald-500/10 text-emerald-900 dark:text-emerald-300"
                  : feedback.type === "warning"
                  ? "border-amber-200 dark:border-amber-500/20 bg-amber-50/80 dark:bg-amber-500/10 text-amber-900 dark:text-amber-300"
                  : "border-red-200 dark:border-red-500/20 bg-red-50/80 dark:bg-red-500/10 text-red-900 dark:text-red-300"
              }`}
            >
              <div className="flex items-start gap-2.5">
                {feedback.type === "success" ? (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
                ) : (
                  <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
                )}
                <div className="leading-snug break-words min-w-0">{feedback.text}</div>
              </div>
            </div>
          )}
        </section>

        {/* Full-Width Inventory Section: Scanned Size Tabs OR Before-Scan Table */}
        <section className="w-full lg:flex-1 lg:min-h-0 flex flex-col rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-[#E7E0D2] dark:border-white/[0.08]">
            <div className="flex items-center gap-2">
              <h2 className="text-sm sm:text-base font-bold text-[#0A0E1A] dark:text-white">
                {scannedRows.length > 0 ? "Scanned Products" : "Product Inventory"}
              </h2>
              <span className="rounded-full bg-[#FFF9EC] dark:bg-[#F5C451]/15 border border-[#E8C16D]/40 dark:border-[#F5C451]/30 px-2.5 py-0.5 text-xs font-bold text-[#B88728] dark:text-[#F5C451]">
                {scannedRows.length > 0
                  ? `${sizeGroups.length} ${sizeGroups.length === 1 ? "Size" : "Sizes"}`
                  : `${allCatalogRows.length}`}
              </span>
            </div>

            {scannedRows.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setScannedVariantIds([]);
                  setHighlightedVariantIds([]);
                  setSelectedSizeKey("");
                  setStockDrafts({});
                  setFeedback(null);
                  setScanInput("");
                  lastAutoMatchedRef.current = "";
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 dark:border-red-500/20 bg-red-50/70 dark:bg-red-500/10 px-3 py-1.5 text-xs font-bold text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-500/20 transition cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Clear</span>
              </button>
            )}
          </div>

          {sizeGroups.length === 0 || !activeSizeGroup ? (
            isLoading ? (
              <div className="p-8 sm:p-12 text-center text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                Loading product catalog...
              </div>
            ) : paginatedCatalogRows.length === 0 ? (
              <div className="p-8 sm:p-12 text-center text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                {stockUnavailable ? "Stock unavailable. Retry loading above." : "No matching products found."}
              </div>
            ) : (
              <>
                {/* Before-Scan Mobile Card List (< md) */}
                <div className="divide-y divide-[#E7E0D2]/70 dark:divide-white/[0.06] md:hidden">
                  {paginatedCatalogRows.map((row) => {
                    const draftStr = getDraftValue(row);
                    const draftNum = Number(draftStr);
                    const hasChanged =
                      Number.isFinite(draftNum) && draftNum !== row.currentStock;
                    const isUpdating = updatingVariantId === row.variantId;
                    const isDone = isRowCounted(row);

                    return (
                      <div key={row.variantId} className="p-4 space-y-3">
                        <div className="min-w-0 space-y-1">
                          <div className="text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400">
                            Master SKU: <span className="text-xs font-bold text-[#0A0E1A] dark:text-white">{row.masterSku}</span>
                          </div>
                          <button
                            type="button"
                            disabled={!canOpenProduct}
                            onClick={() =>
                              router.push(
                                `/dashboard/settings/manage-product/product-profile/edit-product-varient/${row.variantId}?from=update-inventory`
                              )
                            }
                            className="font-sans text-sm font-bold text-[#B88728] dark:text-[#F5C451] hover:underline text-left break-all cursor-pointer block"
                          >
                            {row.sku}
                          </button>
                          {renderSkuTime(row.variantId)}
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-sans text-xs text-slate-500 dark:text-slate-400">
                            <span className="inline-flex items-center gap-1">
                              <span>ASIN: {row.asin}</span>
                              {row.asin !== "--" && (
                                <button
                                  type="button"
                                  onClick={() => handleCopy(row.asin, "ASIN")}
                                  className="p-0.5 text-slate-400 hover:text-[#B88728] cursor-pointer"
                                >
                                  <Copy className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </span>
                            {row.myntraSku !== "--" && (
                              <span className="inline-flex items-center gap-1">
                                <span>Myntra: {row.myntraSku}</span>
                                <button
                                  type="button"
                                  onClick={() => handleCopy(row.myntraSku, "Myntra SKU")}
                                  className="p-0.5 text-slate-400 hover:text-[#B88728] cursor-pointer"
                                >
                                  <Copy className="h-3.5 w-3.5" />
                                </button>
                              </span>
                            )}
                            {row.fsnCode !== "--" && (
                              <span className="inline-flex items-center gap-1">
                                <span>FSN: {row.fsnCode}</span>
                                <button
                                  type="button"
                                  onClick={() => handleCopy(row.fsnCode, "FSN Code")}
                                  className="p-0.5 text-slate-400 hover:text-[#B88728] cursor-pointer"
                                >
                                  <Copy className="h-3.5 w-3.5" />
                                </button>
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Row 1: Current Stock & Stock side by side */}
                        <div className="grid grid-cols-2 gap-2.5">
                          <div className="space-y-1">
                            <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                              Current Stock
                            </span>
                            <div className="flex items-center justify-center rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-slate-100/80 dark:bg-white/[0.04] overflow-hidden opacity-80">
                              <input
                                aria-label="Current Stock"
                                type="number"
                                value={row.totalStock}
                                disabled
                                readOnly
                                tabIndex={-1}
                                className="h-10 sm:h-11 w-full min-w-0 bg-transparent text-center font-sans text-sm font-bold text-slate-600 dark:text-slate-300 outline-none cursor-not-allowed select-none"
                              />
                            </div>
                          </div>

                          <div className="space-y-1">
                            <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                              Stock
                            </span>
                            <div className="flex items-center justify-between rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FFFDF5] dark:bg-[#131926] overflow-hidden">
                              <button
                                type="button"
                                onClick={() =>
                                  setDraftNumber(
                                    row,
                                    (Number.isFinite(draftNum) ? draftNum : row.currentStock) - 1
                                  )
                                }
                                className="h-10 w-10 sm:h-11 sm:w-11 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer shrink-0"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <input aria-label="Enter number"
                                type="number"
                                min={0}
                                step={1}
                                value={draftStr}
                                onChange={(e) => handleStockInputChange(row, e.target.value)}
                                className="h-10 sm:h-11 w-full min-w-0 bg-transparent text-center font-sans text-sm font-bold text-[#0A0E1A] dark:text-white outline-none"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setDraftNumber(
                                    row,
                                    (Number.isFinite(draftNum) ? draftNum : row.currentStock) + 1
                                  )
                                }
                                className="h-10 w-10 sm:h-11 sm:w-11 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer shrink-0"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Add to Stock quick box */}
                        {renderAddStockControl(row, false)}

                        {/* Row 2: Done Button */}
                        <button
                          type="button"
                          onClick={() => handleDoneRow(row)}
                          disabled={!isCountingActive || sessionBusy || !!updatingVariantId || (isDone && !hasChanged)}
                          className={getActionButtonClass(isDone, hasChanged, isUpdating, true)}
                        >
                          <Check className="h-4 w-4" />
                          <span>
                            {isUpdating ? "Updating..." : isDone && !hasChanged ? "Updated" : "Done"}
                          </span>
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Before-Scan Desktop Full-Width Table (>= md) */}
                <div
                  ref={tableContainerRef}
                  className="hidden md:block w-full lg:flex-1 lg:min-h-0 overflow-x-auto overflow-y-auto"
                >
                  <table className="w-full border-collapse text-left font-sans text-sm">
                    <thead className="sticky top-0 z-10 bg-[#FEFAEE] dark:bg-[#080B11] text-xs sm:text-sm font-bold tracking-wider text-[#6A4D1D] dark:text-[#E8C16D] border-b border-[#F5E6BE] dark:border-white/[0.08]">
 <tr>
 <th className="px-4 py-2.5 sm:py-3 w-14 text-left border-r border-[#F5E6BE] dark:border-white/[0.08]">No.</th>
 <th className="px-4 py-2.5 sm:py-3 text-left border-r border-[#F5E6BE] dark:border-white/[0.08]">Master SKU</th>
 <th className="px-4 py-2.5 sm:py-3 text-left border-r border-[#F5E6BE] dark:border-white/[0.08]">Variant SKU</th>
 <th className="px-4 py-2.5 sm:py-3 text-left border-r border-[#F5E6BE] dark:border-white/[0.08]">ASIN</th>
 <th className="px-4 py-2.5 sm:py-3 text-left border-r border-[#F5E6BE] dark:border-white/[0.08]">Current Stock</th>
 <th className="px-4 py-2.5 sm:py-3 text-left border-r border-[#F5E6BE] dark:border-white/[0.08]">Stock</th>
 <th className="px-4 py-2.5 sm:py-3 text-left">Action</th>
 </tr>
 </thead>
                    <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06] bg-white dark:bg-[#0F1626] text-xs sm:text-sm">
                      {paginatedCatalogRows.map((row, idx) => {
                        const rowNumber = (safeCatalogPage - 1) * catalogPageSize + idx + 1;
                        const isFirstInMasterGroup =
                          idx === 0 || paginatedCatalogRows[idx - 1].masterSku !== row.masterSku;
                        let masterSpan = 1;
                        if (isFirstInMasterGroup) {
                          while (
                            idx + masterSpan < paginatedCatalogRows.length &&
                            paginatedCatalogRows[idx + masterSpan].masterSku === row.masterSku
                          ) {
                            masterSpan++;
                          }
                        }
                        const draftStr = getDraftValue(row);
                        const draftNum = Number(draftStr);
                        const hasChanged =
                          Number.isFinite(draftNum) && draftNum !== row.currentStock;
                        const isUpdating = updatingVariantId === row.variantId;
                        const isDone = isRowCounted(row);

                        return (
                          <tr
                            key={row.variantId}
                            className="hover:bg-[#FEFAEE]/60 dark:hover:bg-white/[0.025] transition-colors"
                          >
                            <td className="px-4 py-3 text-left font-semibold text-slate-500 dark:text-slate-400 border-r border-[#EAE4D8]/80 dark:border-white/[0.06]">
                              {rowNumber}
                            </td>
                            {isFirstInMasterGroup && (
                              <td
                                rowSpan={masterSpan}
                                className="px-4 py-3 text-left font-bold text-[#0A0E1A] dark:text-white align-middle border-r border-[#EAE4D8]/80 dark:border-white/[0.06] bg-[#FFFDF8]/70 dark:bg-white/[0.015]"
                              >
                                {row.masterSku}
                              </td>
                            )}
                            <td className="px-4 py-3 text-left border-r border-[#EAE4D8]/80 dark:border-white/[0.06]">
                              <button
                                type="button"
                                disabled={!canOpenProduct}
                                onClick={() =>
                                  router.push(
                                    `/dashboard/settings/manage-product/product-profile/edit-product-varient/${row.variantId}?from=update-inventory`
                                  )
                                }
                                className="font-bold text-[#B88728] dark:text-[#F5C451] hover:underline text-left cursor-pointer"
                              >
                                {row.sku}
                              </button>
                              {renderSkuTime(row.variantId)}
                            </td>
                            <td className="px-4 py-3 text-left font-semibold text-[#0A0E1A] dark:text-white border-r border-[#EAE4D8]/80 dark:border-white/[0.06]">
                              <div className="space-y-1">
                                <div className="inline-flex items-center justify-start gap-1.5">
                                  <span>{row.asin}</span>
                                  {row.asin !== "--" && (
                                    <button
                                      type="button"
                                      onClick={() => handleCopy(row.asin, "ASIN")}
                                      className="p-1 rounded-md text-slate-400 hover:text-[#B88728] dark:hover:text-[#F5C451] cursor-pointer"
                                      title="Copy ASIN"
                                    >
                                      <Copy className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                                </div>
                                {row.myntraSku !== "--" && (
                                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                    <span>Myntra: {row.myntraSku}</span>
                                    <button
                                      type="button"
                                      onClick={() => handleCopy(row.myntraSku, "Myntra SKU")}
                                      className="p-0.5 rounded-md text-slate-400 hover:text-[#B88728] dark:hover:text-[#F5C451] cursor-pointer"
                                      title="Copy Myntra SKU"
                                    >
                                      <Copy className="h-3 w-3" />
                                    </button>
                                  </div>
                                )}
                                {row.fsnCode !== "--" && (
                                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                    <span>FSN: {row.fsnCode}</span>
                                    <button
                                      type="button"
                                      onClick={() => handleCopy(row.fsnCode, "FSN Code")}
                                      className="p-0.5 rounded-md text-slate-400 hover:text-[#B88728] dark:hover:text-[#F5C451] cursor-pointer"
                                      title="Copy FSN Code"
                                    >
                                      <Copy className="h-3 w-3" />
                                    </button>
                                  </div>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-left border-r border-[#EAE4D8]/80 dark:border-white/[0.06]">
                              <div className="inline-flex items-center justify-center rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-slate-100/80 dark:bg-white/[0.04] overflow-hidden opacity-80">
                                <input
                                  aria-label="Current Stock"
                                  type="number"
                                  value={row.totalStock}
                                  disabled
                                  readOnly
                                  tabIndex={-1}
                                  className="h-8 w-20 bg-transparent text-center font-sans text-sm font-bold text-slate-600 dark:text-slate-300 outline-none cursor-not-allowed select-none"
                                />
                              </div>
                            </td>
                            <td className="px-4 py-3 text-left border-r border-[#EAE4D8]/80 dark:border-white/[0.06]">
                              <div className="inline-flex items-center justify-start gap-2">
                                <div className="inline-flex items-center rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FFFDF5] dark:bg-[#131926] overflow-hidden">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setDraftNumber(
                                        row,
                                        (Number.isFinite(draftNum) ? draftNum : row.currentStock) - 1
                                      )
                                    }
                                    className="h-8 w-8 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                                  >
                                    <Minus className="h-3.5 w-3.5" />
                                  </button>
                                  <input aria-label="Enter number"
                                    type="number"
                                    min={0}
                                    step={1}
                                    value={draftStr}
                                    onChange={(e) => handleStockInputChange(row, e.target.value)}
                                    className="h-8 w-16 bg-transparent text-center font-sans text-sm font-bold text-[#0A0E1A] dark:text-white outline-none"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setDraftNumber(
                                        row,
                                        (Number.isFinite(draftNum) ? draftNum : row.currentStock) + 1
                                      )
                                    }
                                    className="h-8 w-8 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                                  >
                                    <Plus className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                                {hasChanged && (
                                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                                    (was {row.currentStock})
                                  </span>
                                )}
                                {renderAddStockControl(row, true)}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-left">
                              <button
                                type="button"
                                onClick={() => handleDoneRow(row)}
                                disabled={!isCountingActive || sessionBusy || !!updatingVariantId || (isDone && !hasChanged)}
                                className={getActionButtonClass(isDone, hasChanged, isUpdating, false)}
                              >
                                <Check className="h-3.5 w-3.5" />
                                <span>
                                  {isUpdating
                                    ? "Updating..."
                                    : isDone && !hasChanged
                                    ? "Updated"
                                    : "Done"}
                                </span>
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Before-Scan Pagination */}
                <div className="shrink-0">
                  <Pagination
                    variant="theme"
                    page={safeCatalogPage}
                    totalPages={totalCatalogPages}
                    totalRecords={allCatalogRows.length}
                    pageSize={catalogPageSize}
                    options={[10, 20, 50, 100]}
                    className="px-4 sm:px-6 py-3.5 border-t border-[#EAE4D8] dark:border-white/[0.08] bg-[#FEFAEE]/60 dark:bg-[#080B11] rounded-b-2xl sm:rounded-b-3xl"
                    onPageChange={setCatalogPage}
                    onPageSizeChange={(size) => {
                      setCatalogPageSize(size);
                      setCatalogPage(1);
                    }}
                  />
                </div>
              </>
            )
          ) : (
            <>
              {/* Size Tabs Bar */}
              <div className="flex flex-wrap items-center gap-2 px-4 sm:px-6 py-3 border-b border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/60 dark:bg-[#0B101B]">
                {sizeGroups.map((group) => {
                  const isActive = group.groupKey === activeSizeGroup.groupKey;
                  return (
                    <button
                      key={group.groupKey}
                      type="button"
                      onClick={() => setSelectedSizeKey(group.groupKey)}
                      className={`inline-flex items-center gap-2 shrink-0 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-bold border transition cursor-pointer ${
                        isActive
                          ? "bg-[#E8C16D] border-[#d4af5a] text-[#0A0E1A] shadow-xs"
                          : "bg-white dark:bg-[#131926] border-[#E7E0D2] dark:border-white/[0.08] text-slate-700 dark:text-slate-200 hover:bg-[#FFF9EC] dark:hover:bg-white/[0.06]"
                      }`}
                    >
                      <span>{group.size}</span>
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                          isActive
                            ? "bg-[#0A0E1A]/15 text-[#0A0E1A]"
                            : "bg-[#FFF9EC] dark:bg-[#F5C451]/15 text-[#B88728] dark:text-[#F5C451]"
                        }`}
                      >
                        {group.items.length}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Active Size Meta Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-2.5 bg-[#FFFDF8] dark:bg-[#0D1320] border-b border-[#EAE4D8]/80 dark:border-white/[0.06] text-xs">
                <div className="font-mono font-bold text-[#0A0E1A] dark:text-white">
                  Master SKU: <span className="text-[#B88728] dark:text-[#F5C451]">{activeSizeGroup.masterSku}</span>
                </div>
                <div className="text-slate-500 dark:text-slate-400">
                  Size Total Stock: <strong className="font-mono text-[#0A0E1A] dark:text-white">{activeSizeGroup.totalCurrentStock}</strong>
                </div>
              </div>

              {/* Mobile Card List (< md) */}
              <div className="divide-y divide-[#E7E0D2]/70 dark:divide-white/[0.06] md:hidden">
                {activeSizeGroup.items.map((row) => {
                  const isHighlighted = highlightedVariantIds.includes(row.variantId);
                  const draftStr = getDraftValue(row);
                  const draftNum = Number(draftStr);
                  const hasChanged =
                    Number.isFinite(draftNum) && draftNum !== row.currentStock;
                  const isUpdating = updatingVariantId === row.variantId;
                  const isDone = isRowCounted(row);

                  return (
                    <div
                      key={row.variantId}
                      className={`p-4 space-y-3 ${
                        isHighlighted ? "bg-[#FFF9EC]/90 dark:bg-[#F5C451]/[0.08]" : ""
                      }`}
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#E8C16D]/40 dark:border-[#F5C451]/30 bg-[#FFF9EC] dark:bg-[#F5C451]/10 px-2.5 py-0.5 text-xs font-bold text-[#B88728] dark:text-[#F5C451]">
                            {row.color !== "--" ? (
                              <span
                                className="h-2.5 w-2.5 rounded-full border border-black/20 dark:border-white/25 shrink-0"
                                style={{ backgroundColor: getColorHex(row.color) }}
                              />
                            ) : (
                              <Palette className="h-3 w-3" />
                            )}
                            <span>{row.color}</span>
                          </span>
                          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                            Master: <span className="text-xs font-bold text-[#0A0E1A] dark:text-white">{row.masterSku}</span>
                          </span>
                        </div>
                        <button
                          type="button"
                          disabled={!canOpenProduct}
                          onClick={() =>
                            router.push(
                              `/dashboard/settings/manage-product/product-profile/edit-product-varient/${row.variantId}?from=update-inventory`
                            )
                          }
                          className="font-sans text-sm font-bold text-[#B88728] dark:text-[#F5C451] hover:underline text-left break-all cursor-pointer block"
                        >
                          {row.sku}
                        </button>
                        {renderSkuTime(row.variantId)}
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-sans text-xs text-slate-500 dark:text-slate-400">
                          <span className="inline-flex items-center gap-1">
                            <span>ASIN: {row.asin}</span>
                            {row.asin !== "--" && (
                              <button
                                type="button"
                                onClick={() => handleCopy(row.asin, "ASIN")}
                                className="p-0.5 text-slate-400 hover:text-[#B88728] cursor-pointer"
                              >
                                <Copy className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </span>
                          {row.myntraSku !== "--" && (
                            <span className="inline-flex items-center gap-1">
                              <span>Myntra: {row.myntraSku}</span>
                              <button
                                type="button"
                                onClick={() => handleCopy(row.myntraSku, "Myntra SKU")}
                                className="p-0.5 text-slate-400 hover:text-[#B88728] cursor-pointer"
                              >
                                <Copy className="h-3.5 w-3.5" />
                              </button>
                            </span>
                          )}
                          {row.fsnCode !== "--" && (
                            <span className="inline-flex items-center gap-1">
                              <span>FSN: {row.fsnCode}</span>
                              <button
                                type="button"
                                onClick={() => handleCopy(row.fsnCode, "FSN Code")}
                                className="p-0.5 text-slate-400 hover:text-[#B88728] cursor-pointer"
                              >
                                <Copy className="h-3.5 w-3.5" />
                              </button>
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Row 1: Current Stock & Stock side by side */}
                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="space-y-1">
                          <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            Current Stock
                          </span>
                          <div className="flex items-center justify-center rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-slate-100/80 dark:bg-white/[0.04] overflow-hidden opacity-80">
                            <input
                              aria-label="Current Stock"
                              type="number"
                              value={row.totalStock}
                              disabled
                              readOnly
                              tabIndex={-1}
                              className="h-10 sm:h-11 w-full min-w-0 bg-transparent text-center font-sans text-sm font-bold text-slate-600 dark:text-slate-300 outline-none cursor-not-allowed select-none"
                            />
                          </div>
                        </div>

                        <div className="space-y-1">
                          <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            Stock
                          </span>
                          <div className="flex items-center justify-between rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#131926] overflow-hidden">
                            <button
                              type="button"
                              onClick={() =>
                                setDraftNumber(row, (Number.isFinite(draftNum) ? draftNum : row.currentStock) - 1)
                              }
                              className="h-10 w-10 sm:h-11 sm:w-11 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer shrink-0"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <input aria-label="Enter number"
                              type="number"
                              min={0}
                              step={1}
                              value={draftStr}
                              onChange={(e) => handleStockInputChange(row, e.target.value)}
                              className="h-10 sm:h-11 w-full min-w-0 bg-transparent text-center font-sans text-sm font-bold text-[#0A0E1A] dark:text-white outline-none"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setDraftNumber(row, (Number.isFinite(draftNum) ? draftNum : row.currentStock) + 1)
                              }
                              className="h-10 w-10 sm:h-11 sm:w-11 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer shrink-0"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Add to Stock quick box */}
                      {renderAddStockControl(row, false)}

                      {/* Row 2: Done Button */}
                      <button
                        type="button"
                        onClick={() => handleDoneRow(row)}
                        disabled={!isCountingActive || sessionBusy || !!updatingVariantId || (isDone && !hasChanged)}
                        className={getActionButtonClass(isDone, hasChanged, isUpdating, true)}
                      >
                        <Check className="h-4 w-4" />
                        <span>
                          {isUpdating ? "Updating..." : isDone && !hasChanged ? "Updated" : "Done"}
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Full-Width Table (>= md) */}
              <div
                ref={tableContainerRef}
                className="hidden md:block w-full lg:flex-1 lg:min-h-0 overflow-x-auto overflow-y-auto"
              >
                <table className="w-full border-collapse text-left font-sans text-sm">
                  <thead className="sticky top-0 z-10 bg-[#FEFAEE] dark:bg-[#080B11] text-xs sm:text-sm font-bold tracking-wider text-[#6A4D1D] dark:text-[#E8C16D] border-b border-[#F5E6BE] dark:border-white/[0.08]">
 <tr>
 <th className="px-4 py-2.5 sm:py-3 w-14 text-left border-r border-[#F5E6BE] dark:border-white/[0.08]">No.</th>
 <th className="px-4 py-2.5 sm:py-3 text-left border-r border-[#F5E6BE] dark:border-white/[0.08]">Color</th>
 <th className="px-4 py-2.5 sm:py-3 text-left border-r border-[#F5E6BE] dark:border-white/[0.08]">ASIN</th>
 <th className="px-4 py-2.5 sm:py-3 text-left border-r border-[#F5E6BE] dark:border-white/[0.08]">Variant SKU</th>
 <th className="px-4 py-2.5 sm:py-3 text-left border-r border-[#F5E6BE] dark:border-white/[0.08]">Current Stock</th>
 <th className="px-4 py-2.5 sm:py-3 text-left border-r border-[#F5E6BE] dark:border-white/[0.08]">Stock</th>
 <th className="px-4 py-2.5 sm:py-3 text-left">Action</th>
 </tr>
 </thead>
                  <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06] bg-white dark:bg-[#0F1626] text-xs sm:text-sm">
                    {activeSizeGroup.items.map((row, idx) => {
                      const isHighlighted = highlightedVariantIds.includes(row.variantId);
                      const draftStr = getDraftValue(row);
                      const draftNum = Number(draftStr);
                      const hasChanged =
                        Number.isFinite(draftNum) && draftNum !== row.currentStock;
                      const isUpdating = updatingVariantId === row.variantId;
                      const isDone = isRowCounted(row);

                      return (
                        <tr
                          key={row.variantId}
                          className={`transition-colors ${
                            isHighlighted
                              ? "bg-[#FFF9EC] dark:bg-[#F5C451]/[0.08]"
                              : "hover:bg-[#FEFAEE]/60 dark:hover:bg-white/[0.025]"
                          }`}
                        >
                          <td className="px-4 py-3 text-left font-semibold text-slate-500 dark:text-slate-400 border-r border-[#EAE4D8]/80 dark:border-white/[0.06]">
                            {idx + 1}
                          </td>

                          <td className="px-4 py-3 text-left border-r border-[#EAE4D8]/80 dark:border-white/[0.06]">
                            <span className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E8C16D]/40 dark:border-[#F5C451]/30 bg-[#FFF9EC] dark:bg-[#F5C451]/10 px-2.5 py-0.5 text-xs font-bold text-[#B88728] dark:text-[#F5C451]">
                              {row.color !== "--" && (
                                <span
                                  className="h-2.5 w-2.5 rounded-full border border-black/20 dark:border-white/25 shrink-0"
                                  style={{ backgroundColor: getColorHex(row.color) }}
                                />
                              )}
                              <span>{row.color}</span>
                            </span>
                          </td>

                          <td className="px-4 py-3 text-left font-semibold text-[#0A0E1A] dark:text-white border-r border-[#EAE4D8]/80 dark:border-white/[0.06]">
                            <div className="space-y-1">
                              <div className="inline-flex items-center justify-start gap-1.5">
                                <span>{row.asin}</span>
                                {row.asin !== "--" && (
                                  <button
                                    type="button"
                                    onClick={() => handleCopy(row.asin, "ASIN")}
                                    className="p-1 rounded-md text-slate-400 hover:text-[#B88728] dark:hover:text-[#F5C451] cursor-pointer"
                                    title="Copy ASIN"
                                  >
                                    <Copy className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                              {row.myntraSku !== "--" && (
                                <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                  <span>Myntra: {row.myntraSku}</span>
                                  <button
                                    type="button"
                                    onClick={() => handleCopy(row.myntraSku, "Myntra SKU")}
                                    className="p-0.5 rounded-md text-slate-400 hover:text-[#B88728] dark:hover:text-[#F5C451] cursor-pointer"
                                    title="Copy Myntra SKU"
                                  >
                                    <Copy className="h-3 w-3" />
                                  </button>
                                </div>
                              )}
                              {row.fsnCode !== "--" && (
                                <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                  <span>FSN: {row.fsnCode}</span>
                                  <button
                                    type="button"
                                    onClick={() => handleCopy(row.fsnCode, "FSN Code")}
                                    className="p-0.5 rounded-md text-slate-400 hover:text-[#B88728] dark:hover:text-[#F5C451] cursor-pointer"
                                    title="Copy FSN Code"
                                  >
                                    <Copy className="h-3 w-3" />
                                  </button>
                                </div>
                              )}
                            </div>
                          </td>

                          <td className="px-4 py-3 text-left border-r border-[#EAE4D8]/80 dark:border-white/[0.06]">
                            <button
                              type="button"
                              disabled={!canOpenProduct}
                              onClick={() =>
                                router.push(
                                  `/dashboard/settings/manage-product/product-profile/edit-product-varient/${row.variantId}?from=update-inventory`
                                )
                              }
                              className="font-bold text-[#B88728] dark:text-[#F5C451] hover:underline text-left cursor-pointer"
                            >
                              {row.sku}
                            </button>
                            {renderSkuTime(row.variantId)}
                          </td>

                          <td className="px-4 py-3 text-left border-r border-[#EAE4D8]/80 dark:border-white/[0.06]">
                            <div className="inline-flex items-center justify-start">
                              <div className="inline-flex items-center rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-slate-100/80 dark:bg-white/[0.04] overflow-hidden opacity-80">
                                <input
                                  aria-label="Current Stock"
                                  type="number"
                                  value={row.totalStock}
                                  disabled
                                  readOnly
                                  tabIndex={-1}
                                  className="h-8 w-20 bg-transparent text-center font-sans text-sm font-bold text-slate-600 dark:text-slate-300 outline-none cursor-not-allowed select-none"
                                />
                              </div>
                            </div>
                          </td>

                          <td className="px-4 py-3 text-left border-r border-[#EAE4D8]/80 dark:border-white/[0.06]">
                            <div className="inline-flex items-center justify-start gap-2">
                              <div className="inline-flex items-center rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#131926] overflow-hidden">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDraftNumber(
                                      row,
                                      (Number.isFinite(draftNum) ? draftNum : row.currentStock) - 1
                                    )
                                  }
                                  className="h-8 w-8 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                                  title="Decrease"
                                >
                                  <Minus className="h-3.5 w-3.5" />
                                </button>
                                <input aria-label="Enter number"
                                  type="number"
                                  min={0}
                                  step={1}
                                  value={draftStr}
                                  onChange={(e) => handleStockInputChange(row, e.target.value)}
                                  className="h-8 w-16 bg-transparent text-center font-sans text-sm font-bold text-[#0A0E1A] dark:text-white outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDraftNumber(
                                      row,
                                      (Number.isFinite(draftNum) ? draftNum : row.currentStock) + 1
                                    )
                                  }
                                  className="h-8 w-8 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                                  title="Increase"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                </button>
                              </div>
                              {hasChanged && (
                                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                                  (was {row.currentStock})
                                </span>
                              )}
                              {renderAddStockControl(row, true)}
                            </div>
                          </td>

                          <td className="px-4 py-3 text-left">
                            <div className="inline-flex items-center justify-start gap-2">
                              <button
                                type="button"
                                onClick={() => handleDoneRow(row)}
                                disabled={!isCountingActive || sessionBusy || !!updatingVariantId || (isDone && !hasChanged)}
                                className={getActionButtonClass(isDone, hasChanged, isUpdating, false)}
                              >
                                <Check className="h-3.5 w-3.5" />
                                <span>
                                  {isUpdating
                                    ? "Updating..."
                                    : isDone && !hasChanged
                                    ? "Updated"
                                    : "Done"}
                                </span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      </div>

      <MobileCameraScanner
        isOpen={isCameraOpen}
        onClose={handleCameraClose}
        onScan={handleCameraScan}
        message={feedback?.text}
        compactScanArea
      />
    </DashboardLayout>
  );
}
