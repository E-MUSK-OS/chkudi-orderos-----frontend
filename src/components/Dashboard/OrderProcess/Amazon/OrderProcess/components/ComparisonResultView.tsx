"use client";

import { useEffect, useMemo, useState, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { coordinateTableWheelScroll } from "@/utils/tableScrollCoordinator";
import MissingSkuModal from "./MissingSkuModal";
import Pagination from "@/components/ui/Pagination";
import SearchBar from "@/components/ui/SearchBar";
import { socket } from "@/lib/socket";
import { getCurrentUser } from "@/utils/pagePermissions";
import {
  CheckCircle2,
  AlertTriangle,
  Download,
  Search,
  Layers,
  FileText,
  FileSpreadsheet,
  Barcode,
  RotateCcw,
  Sparkles,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Printer,
  Zap,
  X,
  Filter,
  Eye,
  EyeOff,
  ShieldAlert,
  Lock,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import { PDFDocument } from "pdf-lib";
import {
  chromeExtensionPrintService,
  resolveCurrentlyConnectedPrinter,
  isThermalOrLabelPrinter,
  isPrinterConnectedAndOnline,
  invalidatePrinterCache,
} from "@/components/Dashboard/Labels/services/printAgent.service";

import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import Button from "@/components/ui/Button";
import ReactSelect, { SelectOption } from "@/components/ui/ReactSelect";
import CopyButton from "@/components/ui/CopyButton";
import { useTheme } from "@/providers/ThemeProvider";
import {
  useAmazonOrderStore,
  loadFilesFromIDB,
  saveBatchBlobToIDB,
  loadBatchBlobFromIDB,
  StoredBatchPrintedRecord,
  getBatchKey,
} from "../store/useAmazonOrderStore";

const getStoredPrintedRows = (
  batchKey: string,
  batchId?: string | null,
  summary?: any
): Set<number> => {
  const set = new Set<number>();
  if (summary && Array.isArray(summary.printedIndices)) {
    summary.printedIndices.forEach((idx: number) => {
      if (typeof idx === "number") set.add(idx);
    });
  }
  return set;
};


const savePrintedRowsToStorage = (
  batchKey: string,
  set: Set<number>,
  batchId?: string | null,
  items?: { index: number; orderNumber?: string; awb?: string }[]
) => {
  // Completely removed local storage logic.
  // We now rely strictly on the backend Database (AmazonOrder table) 
  // and React memory state for real-time tracking during the active session.
};
import {
  cleanCustomerName,
  mapAsinToSellerSku,
  drawSkuOnLabelPage,
  isAmazonTransporterOrFeePage,
  addInvoicePagesToDoc,
  sanitizeSpreadsheetCell,
} from "../utils";
import {
  getOrLoadCombinedDoc,
  getCachedAmazonDocs,
  setCachedAmazonDocs,
  clearCachedAmazonDocs,
  getDocCacheKey,
  getCachedOrderPdf,
  setCachedOrderPdf,
  clearOrderPdfCache,
  getOrGenerateSingleOrderPdf,
  startBackgroundOrderPdfPrewarming,
  blobToBase64,
} from "../utils/pdfCache";
import { asinImportService } from "@/components/Dashboard/Products/ManageProducts/services/asinImport.service";
import { productService } from "@/components/Dashboard/Products/ManageProducts/services/product.service";
import { productVariantService } from "@/components/Dashboard/Products/ManageProducts/services/productVariant.service";
import { amazonOrderService } from "../services/amazonOrder.service";
import PackingComplete from "./PackingComplete";
import { AmazonOrderType } from "../types";
import {
  generateAmazonPicklist,
  downloadAmazonPicklistExcel,
} from "../utils/generateAmazonPicklist";
import { ComparisonSummaryCards } from "./ComparisonSummaryCards";

export type AmazonOrderTypeFilter = AmazonOrderType;

export const getOrderTypeLabel = (type: AmazonOrderType | AmazonOrderTypeFilter | string): string => {
  switch (type) {
    case "single_quantity":
      return "Single Quantity";
    case "multiple_asin":
      return "Multiple ASIN";
    case "multiple_pieces":
      return "Multiple Pieces";
    default:
      return "Single Quantity";
  }
};
export type AmazonPdfViewType =
  | "combined"
  | "zpl"
  | "original"
  | "unmatched_pdf"
  | "unmatched_zpl";

export interface OrderItemRequirement {
  asin: string;
  sku: string;
  requiredQty: number;
  scannedQty: number;
  orderTotalRequired?: number;
}

function renderItemListCell(val?: string) {
  if (!val || val === "N/A") {
    return <span className="italic text-muted-foreground">N/A</span>;
  }

  const rawItems = val
    .split(/[\r\n]+|\s+\/\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const items = Array.from(new Set(rawItems));

  if (items.length <= 1) {
    const text = items[0] || val;
    return (
      <div className="inline-flex items-center justify-center gap-1">
        <span>{text}</span>
        <CopyButton text={text} />
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center gap-0.5 py-0.5">
      {items.map((item, idx) => {
        const isNotLast = idx < items.length - 1;
        return (
          <div
            key={idx}
            className="break-all sm:break-normal sm:whitespace-nowrap flex flex-wrap sm:flex-nowrap items-center justify-center gap-1"
          >
            <span>{item}</span>
            <CopyButton text={item} />
            {isNotLast ? (
              <span className="font-bold text-slate-400 text-[11px] ml-0.5">/</span>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

interface ComparisonResultViewProps {
  isStandaloneTab?: boolean;
  onReset?: () => void;
}

// Central registry for tracked Blob URLs to prevent memory leaks and browser tab crashes
const trackedBlobUrls = new Set<string>();

export function createTrackedBlobUrl(blob: Blob): string {
  const url = URL.createObjectURL(blob);
  trackedBlobUrls.add(url);
  return url;
}

export function revokeAllTrackedBlobUrls(): void {
  trackedBlobUrls.forEach((url) => {
    try {
      URL.revokeObjectURL(url);
    } catch { }
  });
  trackedBlobUrls.clear();
}

async function generateUnmatchedPdfFromFiles(
  files: any,
  results: any[]
): Promise<string> {
  if (!files?.originalPdfBase64) return "";
  try {
    const { PDFDocument } = await import("pdf-lib");
    const unmatchedDoc = await PDFDocument.create();
    let hasPages = false;

    const origBytes = Uint8Array.from(atob(files.originalPdfBase64), (c) => c.charCodeAt(0));
    const origDoc = await PDFDocument.load(origBytes, { ignoreEncryption: true });

    for (const item of results) {
      if (!item.isMatch && item.pdfPages && item.pdfPages.length > 0) {
        const pageIndices = item.pdfPages
          .map((p: number) => p - 1)
          .filter((idx: number) => idx >= 0 && idx < origDoc.getPageCount());
        if (pageIndices.length > 0) {
          const copied = await unmatchedDoc.copyPages(origDoc, pageIndices);
          copied.forEach((p: any) => unmatchedDoc.addPage(p));
          hasPages = true;
        }
      }
    }

    if (!hasPages) return "";
    const pdfBytes = await unmatchedDoc.save({ useObjectStreams: true });
    const blob = new Blob([pdfBytes as unknown as BlobPart], { type: "application/pdf" });
    return createTrackedBlobUrl(blob);
  } catch (err) {
    console.warn("Failed to generate unmatched PDF on the fly:", err);
    return "";
  }
}

function fastBase64ToUint8Array(base64: string): Uint8Array {
  const clean = base64.includes(",") ? base64.split(",")[1] : base64;
  const binary = atob(clean);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function generateUnmatchedZplFromFiles(
  files: any,
  results: any[]
): Promise<string> {
  if (!files?.convertedZplPdfBase64) return "";
  try {
    const { PDFDocument } = await import("pdf-lib");
    const unmatchedDoc = await PDFDocument.create();
    let hasPages = false;

    const zplBytes = Uint8Array.from(atob(files.convertedZplPdfBase64), (c) => c.charCodeAt(0));
    const zplDoc = await PDFDocument.load(zplBytes, { ignoreEncryption: true });

    for (const item of results) {
      if (!item.isMatch && item.zplPage > 0 && item.zplPage <= zplDoc.getPageCount()) {
        const copied = await unmatchedDoc.copyPages(zplDoc, [item.zplPage - 1]);
        copied.forEach((p: any) => unmatchedDoc.addPage(p));
        hasPages = true;
      }
    }

    if (!hasPages) return "";
    const pdfBytes = await unmatchedDoc.save({ useObjectStreams: true });
    const blob = new Blob([pdfBytes as unknown as BlobPart], { type: "application/pdf" });
    return createTrackedBlobUrl(blob);
  } catch (err) {
    console.warn("Failed to generate unmatched ZPL PDF on the fly:", err);
    return "";
  }
}

export default function ComparisonResultView({
  onReset,
}: ComparisonResultViewProps) {
  const {
    summary,
    results,
    files,
    combinedPdfUrl,
    convertedZplPdfUrl,
    originalPdfUrl,
    unmatchedPdfUrl,
    unmatchedZplPdfUrl,
    downloadCombinedPdf,
    downloadConvertedZplPdf,
    downloadOriginalPdf,
    downloadUnmatchedPdf,
    downloadUnmatchedZplPdf,
    restoreProcessData,
    clearProcessData,
    activeHistoryBatchId,
    historySyncStatus,
    initialShowPrinted,
    setInitialShowPrinted,
  } = useAmazonOrderStore();

  const batchKey = useMemo(
    () => getBatchKey(summary, results.length, activeHistoryBatchId),
    [summary, results.length, activeHistoryBatchId]
  );
  const activeBatchKeyRef = useRef(batchKey);
  useEffect(() => {
    activeBatchKeyRef.current = batchKey;
  }, [batchKey]);
  const nasHydrationPromisesRef = useRef<Map<string, Promise<{ files: any; error?: string }>>>(new Map());

  const [activeTab, setActiveTab] = useState<"table" | "pdf">("table");
  const [selectedPdfType, setSelectedPdfType] = useState<AmazonPdfViewType>("combined");

  const { theme } = useTheme();
  const isDark = theme === "dark";

  const selectThemeStyles = useMemo(
    () => ({
      borderColor: isDark ? "rgba(255, 255, 255, 0.15)" : "#E7E0D2",
      backgroundColor: isDark ? "#0A0E1A" : "#FFFFFF",
      textColor: isDark ? "#E8C16D" : "#0A0E1A",
      placeholderColor: isDark ? "#E8C16D" : "#64748B",
      indicatorColor: isDark ? "#E8C16D" : "#0A0E1A",
      menuBackgroundColor: isDark ? "#0A0E1A" : "#FFFFFF",
      optionHoverColor: isDark ? "#161D2E" : "#FFF9EC",
      optionSelectedColor: "#E8C16D",
      optionSelectedTextColor: "#0A0E1A",
      optionTextColor: isDark ? "#ffffff" : "#0A0E1A",
      menuPortalTarget: typeof window !== "undefined" ? document.body : undefined,
    }),
    [isDark]
  );

  // Fast in-memory PDF document caching for instant barcode scan printing
  const loadedPdfDocsRef = useRef<{
    zplDoc: PDFDocument;
    origDoc: PDFDocument;
    cacheKey: string;
  } | null>(null);
  const isPreloadingDocsRef = useRef(false);

  const getOrLoadParsedDocs = async (activeFiles: any) => {
    const cached = getCachedAmazonDocs();
    if (cached?.zplDoc && cached?.origDoc && cached.batchKey === batchKey) {
      return { zplDoc: cached.zplDoc, origDoc: cached.origDoc, cacheKey: cached.cacheKey };
    }

    const cacheKey = `${activeFiles?.convertedZplPdfBase64?.length || 0}_${activeFiles?.originalPdfBase64?.length || 0}`;
    if (loadedPdfDocsRef.current && loadedPdfDocsRef.current.cacheKey === cacheKey) {
      return loadedPdfDocsRef.current;
    }

    const zplBytes = fastBase64ToUint8Array(activeFiles.convertedZplPdfBase64);
    const pdfBytes = fastBase64ToUint8Array(activeFiles.originalPdfBase64);

    const [zplDoc, origDoc] = await Promise.all([
      PDFDocument.load(zplBytes, { ignoreEncryption: true }),
      PDFDocument.load(pdfBytes, { ignoreEncryption: true }),
    ]);

    loadedPdfDocsRef.current = { zplDoc, origDoc, cacheKey };
    return loadedPdfDocsRef.current;
  };

  const hydrateBatchFilesFromNas = useCallback(
    async (
      targetBatchId: string,
      targetBatchKey: string,
      baseFiles: any,
      options: { silent?: boolean } = {}
    ): Promise<{ files: any; error?: string }> => {
      const dedupeKey = `${targetBatchId}::${targetBatchKey}`;
      const existing = nasHydrationPromisesRef.current.get(dedupeKey);
      if (existing) return existing;

      const task = (async (): Promise<{ files: any; error?: string }> => {
        if (!options.silent) {
          toast.loading("Fetching batch labels for printing...", { id: "print-prep" });
        }

        let lastErrorMsg = "";

        try {
          // 1. Try IndexedDB cache or NAS 'combined' PDF
          let combinedBlob = await loadBatchBlobFromIDB(targetBatchId);
          if (!combinedBlob || combinedBlob.size === 0) {
            try {
              combinedBlob = await amazonOrderService.fetchBatchFileBlob(targetBatchId, "combined");
              if (combinedBlob && combinedBlob.size > 0) {
                saveBatchBlobToIDB(targetBatchId, combinedBlob);
              }
            } catch (err: any) {
              lastErrorMsg = err?.message || "Failed to fetch combined PDF from NAS";
              combinedBlob = null;
            }
          }

          if (combinedBlob && combinedBlob.size > 0) {
            if (activeBatchKeyRef.current !== targetBatchKey) {
              return { files: baseFiles };
            }

            const base64 = await blobToBase64(combinedBlob);
            const combUrl = createTrackedBlobUrl(combinedBlob);
            const buf = await combinedBlob.arrayBuffer();
            const doc = await PDFDocument.load(buf, { ignoreEncryption: true });

            if (activeBatchKeyRef.current !== targetBatchKey) {
              return { files: baseFiles };
            }

            const newFiles = {
              ...(baseFiles || {}),
              combinedPdfBase64: base64,
            } as any;

            useAmazonOrderStore.setState({
              files: newFiles,
              combinedPdfUrl: combUrl,
            });

            const bKey = targetBatchKey || `batch_${targetBatchId}`;
            setCachedAmazonDocs({
              combinedDoc: doc,
              combinedBytes: new Uint8Array(buf),
              cacheKey: `batch_${targetBatchId}`,
              batchKey: bKey,
            });
            startBackgroundOrderPdfPrewarming(
              results,
              doc,
              bKey,
              Array.from(printedRowsRef.current)
            );
            return { files: newFiles };
          }

          // 2. Fallback: fetch 'original' + 'zpl' PDFs from NAS when 'combined' is unavailable
          try {
            const [origBlob, zplBlob] = await Promise.all([
              amazonOrderService.fetchBatchFileBlob(targetBatchId, "original"),
              amazonOrderService.fetchBatchFileBlob(targetBatchId, "zpl"),
            ]);

            if (origBlob && origBlob.size > 0 && zplBlob && zplBlob.size > 0) {
              if (activeBatchKeyRef.current !== targetBatchKey) {
                return { files: baseFiles };
              }

              const [origBase64, zplBase64] = await Promise.all([
                blobToBase64(origBlob),
                blobToBase64(zplBlob),
              ]);
              const origUrl = createTrackedBlobUrl(origBlob);
              const zplUrl = createTrackedBlobUrl(zplBlob);

              if (activeBatchKeyRef.current !== targetBatchKey) {
                return { files: baseFiles };
              }

              const newFiles = {
                ...(baseFiles || {}),
                originalPdfBase64: origBase64,
                convertedZplPdfBase64: zplBase64,
              } as any;

              useAmazonOrderStore.setState({
                files: newFiles,
                originalPdfUrl: origUrl,
                convertedZplPdfUrl: zplUrl,
              });
              return { files: newFiles };
            }
          } catch (fallbackErr: any) {
            if (!lastErrorMsg) {
              lastErrorMsg = fallbackErr?.message || "Failed to fetch batch files from NAS";
            }
          }

          return { files: baseFiles, error: lastErrorMsg || undefined };
        } finally {
          if (!options.silent) {
            toast.dismiss("print-prep");
          }
          nasHydrationPromisesRef.current.delete(dedupeKey);
        }
      })();

      nasHydrationPromisesRef.current.set(dedupeKey, task);
      return task;
    },
    [results]
  );

  // Pre-load combined PDF document & parsed documents in background for instant sub-second printing
  useEffect(() => {
    const existingCache = getCachedAmazonDocs();
    if (
      existingCache?.combinedDoc &&
      (existingCache.batchKey === batchKey || existingCache.cacheKey === batchKey) &&
      results &&
      results.length > 0
    ) {
      startBackgroundOrderPdfPrewarming(results, existingCache.combinedDoc, batchKey, Array.from(printedRowsRef.current));
    } else if (files?.combinedPdfBase64 || activeHistoryBatchId) {
      getOrLoadCombinedDoc(files, batchKey)
        .then((doc) => {
          if (doc && results && results.length > 0 && activeBatchKeyRef.current === batchKey) {
            startBackgroundOrderPdfPrewarming(results, doc, batchKey, Array.from(printedRowsRef.current));
          }
        })
        .catch((e) => console.warn("Background combinedDoc preload error:", e));
    }
  }, [files, results, batchKey, activeHistoryBatchId]);

useEffect(() => {
  if (!files?.convertedZplPdfBase64 || !files?.originalPdfBase64 || isPreloadingDocsRef.current) return;
  const cacheKey = `${files.convertedZplPdfBase64.length}_${files.originalPdfBase64.length}`;
  if (loadedPdfDocsRef.current?.cacheKey === cacheKey) return;

  isPreloadingDocsRef.current = true;
  getOrLoadParsedDocs(files)
    .catch((e) => console.warn("Background PDF preload error:", e))
    .finally(() => {
      isPreloadingDocsRef.current = false;
    });
}, [files]);

// Ensure blob preview URLs are generated if files are present in store
useEffect(() => {
  if (!files) {
    restoreProcessData();
    return;
  }
  const updates: Partial<{
    convertedZplPdfUrl: string;
    combinedPdfUrl: string;
    originalPdfUrl: string;
    unmatchedPdfUrl: string;
    unmatchedZplPdfUrl: string;
  }> = {};

  const base64ToBlobUrl = (base64Data: string, mimeType = "application/pdf"): string => {
    try {
      if (!base64Data) return "";
      const clean = base64Data.includes(",") ? base64Data.split(",")[1] : base64Data;
      const binary = atob(clean);
      const len = binary.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: mimeType });
      return createTrackedBlobUrl(blob);
    } catch (e) {
      return "";
    }
  };

  if (!convertedZplPdfUrl && files.convertedZplPdfBase64) {
    const url = base64ToBlobUrl(files.convertedZplPdfBase64);
    if (url) updates.convertedZplPdfUrl = url;
  }
  if (!combinedPdfUrl && files.combinedPdfBase64) {
    const url = base64ToBlobUrl(files.combinedPdfBase64);
    if (url) updates.combinedPdfUrl = url;
  }
  if (!originalPdfUrl && files.originalPdfBase64) {
    const url = base64ToBlobUrl(files.originalPdfBase64);
    if (url) updates.originalPdfUrl = url;
  }
  if (!unmatchedPdfUrl) {
    if (files.unmatchedPdfBase64) {
      const url = base64ToBlobUrl(files.unmatchedPdfBase64);
      if (url) updates.unmatchedPdfUrl = url;
    } else if (results.some((r) => !r.isMatch && r.pdfPages && r.pdfPages.length > 0)) {
      generateUnmatchedPdfFromFiles(files, results).then((url) => {
        if (url) useAmazonOrderStore.setState({ unmatchedPdfUrl: url });
      });
    }
  }
  if (!unmatchedZplPdfUrl) {
    if (files.unmatchedZplBase64) {
      const url = base64ToBlobUrl(files.unmatchedZplBase64);
      if (url) updates.unmatchedZplPdfUrl = url;
    } else if (results.some((r) => !r.isMatch && r.zplPage > 0)) {
      generateUnmatchedZplFromFiles(files, results).then((url) => {
        if (url) useAmazonOrderStore.setState({ unmatchedZplPdfUrl: url });
      });
    }
  }

  if (Object.keys(updates).length > 0) {
    useAmazonOrderStore.setState(updates);
  }
}, [files, convertedZplPdfUrl, combinedPdfUrl, originalPdfUrl, unmatchedPdfUrl, unmatchedZplPdfUrl, results]);

// On-demand streaming for the PDF viewer tab when loading from 7-day history
useEffect(() => {
  if (activeTab !== "pdf" || !activeHistoryBatchId) return;

  if (selectedPdfType === "combined" && !combinedPdfUrl) {
    amazonOrderService
      .fetchBatchFileBlob(activeHistoryBatchId, "combined")
      .then((blob) => {
        if (blob && blob.size > 0) {
          useAmazonOrderStore.setState({ combinedPdfUrl: createTrackedBlobUrl(blob) });
        }
      })
      .catch((e) => console.warn("Notice: On-demand combined PDF streaming notice:", e));
  } else if (selectedPdfType === "original" && !originalPdfUrl) {
    amazonOrderService
      .fetchBatchFileBlob(activeHistoryBatchId, "original")
      .then((blob) => {
        if (blob && blob.size > 0) {
          useAmazonOrderStore.setState({ originalPdfUrl: createTrackedBlobUrl(blob) });
        }
      })
      .catch((e) => console.warn("Notice: On-demand original PDF streaming notice:", e));
  } else if (selectedPdfType === "zpl" && !convertedZplPdfUrl) {
    amazonOrderService
      .fetchBatchFileBlob(activeHistoryBatchId, "zpl")
      .then((blob) => {
        if (blob && blob.size > 0) {
          useAmazonOrderStore.setState({ convertedZplPdfUrl: createTrackedBlobUrl(blob) });
        }
      })
      .catch((e) => console.warn("Notice: On-demand ZPL PDF streaming notice:", e));
  } else if (selectedPdfType === "unmatched_pdf" && !unmatchedPdfUrl) {
    amazonOrderService
      .fetchBatchFileBlob(activeHistoryBatchId, "unmatched-pdf")
      .then((blob) => {
        if (blob && blob.size > 0) {
          useAmazonOrderStore.setState({ unmatchedPdfUrl: createTrackedBlobUrl(blob) });
        }
      })
      .catch((e) => console.warn("Notice: On-demand unmatched PDF streaming notice:", e));
  } else if (selectedPdfType === "unmatched_zpl" && !unmatchedZplPdfUrl) {
    amazonOrderService
      .fetchBatchFileBlob(activeHistoryBatchId, "unmatched-zpl")
      .then((blob) => {
        if (blob && blob.size > 0) {
          useAmazonOrderStore.setState({ unmatchedZplPdfUrl: createTrackedBlobUrl(blob) });
        }
      })
      .catch((e) => console.warn("Notice: On-demand unmatched ZPL streaming notice:", e));
  }
}, [
  activeTab,
  selectedPdfType,
  activeHistoryBatchId,
  combinedPdfUrl,
  originalPdfUrl,
  convertedZplPdfUrl,
  unmatchedPdfUrl,
  unmatchedZplPdfUrl,
]);

const unmatchedPdfCount = useMemo(
  () => results.filter((r) => !r.isMatch && r.pdfPages && r.pdfPages.length > 0).length,
  [results]
);
const unmatchedZplCount = useMemo(
  () => results.filter((r) => !r.isMatch && r.zplPage > 0).length,
  [results]
);

const [unmatchedPdfPageCount, setUnmatchedPdfPageCount] = useState<number | null>(null);

useEffect(() => {
  if (summary?.unmatchedPdfPagesCount !== undefined) {
    setUnmatchedPdfPageCount(summary.unmatchedPdfPagesCount);
    return;
  }
  if (unmatchedPdfUrl) {
    let isMounted = true;
    (async () => {
      try {
        const res = await fetch(unmatchedPdfUrl);
        const buf = await res.arrayBuffer();
        const { PDFDocument } = await import("pdf-lib");
        const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
        if (isMounted) {
          setUnmatchedPdfPageCount(doc.getPageCount());
        }
      } catch {
        // ignore
      }
    })();
    return () => {
      isMounted = false;
    };
  } else {
    setUnmatchedPdfPageCount(0);
  }
}, [unmatchedPdfUrl, summary?.unmatchedPdfPagesCount]);

const displayUnmatchedPdfCount =
  unmatchedPdfPageCount !== null
    ? unmatchedPdfPageCount
    : summary?.unmatchedPdfPagesCount ?? unmatchedPdfCount;

const pdfViewOptions: SelectOption[] = useMemo(
  () => [
    {
      label: `Combined Matched Paired PDF (${summary?.matchedCount ?? 0})`,
      value: "combined",
    },
    {
      label: `All Converted ZPL PDF (${summary?.totalZplLabels ?? 0})`,
      value: "zpl",
    },
    {
      label: `Original Uploaded PDF (${summary?.totalPdfOrders ?? summary?.totalPdfPages ?? 0})`,
      value: "original",
    },
    {
      label: `Unmatched PDF Invoices (${displayUnmatchedPdfCount})`,
      value: "unmatched_pdf",
    },
    {
      label: `Unmatched ZPL Labels (${unmatchedZplCount})`,
      value: "unmatched_zpl",
    },
  ],
  [summary, displayUnmatchedPdfCount, unmatchedZplCount]
);

const currentPdfConfig = useMemo(() => {
  switch (selectedPdfType) {
    case "zpl":
      return {
        title: "All Converted ZPL Labels PDF",
        description: `All Amazon shipping barcode labels converted from ZPL to PDF (${summary?.totalZplLabels ?? 0} labels)`,
        downloadText: "Download Converted ZPL PDF",
        onDownload: downloadConvertedZplPdf,
        url: convertedZplPdfUrl,
        unavailableText: "Converted ZPL PDF preview unavailable. Please use the download button above.",
      };
    case "original":
      return {
        title: "Original Uploaded Invoices PDF",
        description: `Original customer invoice PDF uploaded for processing (${summary?.pdfFileName || "Uploaded PDF"} • ${summary?.totalPdfPages ?? 0} pages)`,
        downloadText: "Download Uploaded PDF",
        onDownload: downloadOriginalPdf,
        url: originalPdfUrl,
        unavailableText: "Original Uploaded PDF preview unavailable. Please use the download button above.",
      };
    case "unmatched_pdf":
      return {
        title: "Unmatched PDF Invoices",
        description: `Customer tax invoices & excluded copies with no matching ZPL shipping label (${displayUnmatchedPdfCount} pages)`,
        downloadText: "Download Unmatched Invoices PDF",
        onDownload: downloadUnmatchedPdf,
        url: unmatchedPdfUrl,
        unavailableText: "No unmatched PDF invoices found, or preview unavailable.",
      };
    case "unmatched_zpl":
      return {
        title: "Unmatched ZPL Shipping Labels",
        description: `Amazon shipping barcode labels in ZPL with no matching PDF invoice (${unmatchedZplCount} labels)`,
        downloadText: "Download Unmatched ZPL Labels",
        onDownload: downloadUnmatchedZplPdf,
        url: unmatchedZplPdfUrl,
        unavailableText: "No unmatched ZPL shipping labels found, or preview unavailable.",
      };
    case "combined":
    default:
      return {
        title: "Combined Matched Paired PDF",
        description: `Interleaved dispatch document (Each ZPL barcode label is immediately followed by its matching invoice • ${summary?.matchedCount ?? 0} matched orders)`,
        downloadText: "Download Matched PDF",
        onDownload: downloadCombinedPdf,
        url: combinedPdfUrl,
        unavailableText: "Combined PDF preview unavailable. Please use the download button above.",
      };
  }
}, [
  selectedPdfType,
  summary,
  unmatchedPdfCount,
  unmatchedZplCount,
  combinedPdfUrl,
  convertedZplPdfUrl,
  originalPdfUrl,
  unmatchedPdfUrl,
  unmatchedZplPdfUrl,
  downloadCombinedPdf,
  downloadConvertedZplPdf,
  downloadOriginalPdf,
  downloadUnmatchedPdf,
  downloadUnmatchedZplPdf,
]);
const [searchQuery, setSearchQuery] = useState("");
const [autoPrintQuery, setAutoPrintQuery] = useState("");
const autoPrintInputRef = useRef<HTMLInputElement>(null);
const orderScanProgressRef = useRef<Map<number, OrderItemRequirement[]>>(new Map());
const [, setScanProgressTick] = useState(0);
const scanStorageKey = `amazon_scan_progress_${activeHistoryBatchId || batchKey || "current"}`;

const syncScanProgressStorage = useCallback(() => {
  if (typeof window === "undefined") return;
  try {
    const entries = Array.from(orderScanProgressRef.current.entries());
    if (entries.length > 0) {
      sessionStorage.setItem(scanStorageKey, JSON.stringify(entries));
    } else {
      sessionStorage.removeItem(scanStorageKey);
    }
  } catch { }
}, [scanStorageKey]);

useEffect(() => {
  if (typeof window === "undefined") return;
  try {
    const raw = sessionStorage.getItem(scanStorageKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        orderScanProgressRef.current = new Map(parsed);
        setScanProgressTick((t) => t + 1);
      }
    }
  } catch { }
}, [scanStorageKey]);
const [selectedRows, setSelectedRows] = useState<Set<number>>(new Set());
const [printedRows, setPrintedRows] = useState<Set<number>>(() =>
  getStoredPrintedRows(batchKey, activeHistoryBatchId, summary)
);
const printedRowsRef = useRef<Set<number>>(new Set());
const printQueuePromiseRef = useRef<Promise<void>>(Promise.resolve());
const orderPrintPdfCacheRef = useRef<Map<number, string>>(new Map());
const skipCombinedFastPathRef = useRef<boolean>(false);
const persistedIndicesRef = useRef<Set<number>>(
  getStoredPrintedRows(batchKey, activeHistoryBatchId, summary)
);
const inFlightPersistAwbsRef = useRef<Set<string>>(new Set());
const prevBatchIdentifierRef = useRef<string>("");

// Strict unmount cleanup: destroy all in-memory PDF caches, combined docs, memoizers, and revoke Blob URLs
useEffect(() => {
  return () => {
    clearCachedAmazonDocs();
    orderPrintPdfCacheRef.current.clear();
    orderScanProgressRef.current.clear();
    if (typeof window !== "undefined") {
      try {
        sessionStorage.removeItem(scanStorageKey);
      } catch { }
    }
    loadedPdfDocsRef.current = null;
    revokeAllTrackedBlobUrls();
  };
}, []);

// Restore printed rows when batchKey, activeHistoryBatchId, or summary changes
useEffect(() => {
  const currentId = activeHistoryBatchId || batchKey;
  const isNewBatch = prevBatchIdentifierRef.current !== currentId;
  if (isNewBatch) {
    prevBatchIdentifierRef.current = currentId;
    skipCombinedFastPathRef.current = false;
    setPage(1);
    setSelectedRows(new Set());
  }
  const stored = getStoredPrintedRows(batchKey, activeHistoryBatchId, summary);
  printedRowsRef.current = stored;
  persistedIndicesRef.current = new Set(stored);
  setPrintedRows(stored);
}, [batchKey, activeHistoryBatchId, summary]);

const markRowsAsPrinted = useCallback(
  (indices: number[]) => {
    // Safeguard: Ensure any existing printed indices from store summary are preserved
    const summaryIndices = (useAmazonOrderStore.getState().summary as any)?.printedIndices;
    const existingSummaryIndices: number[] = Array.isArray(summaryIndices) ? summaryIndices : [];
    existingSummaryIndices.forEach((idx) => {
      if (typeof idx === "number") {
        printedRowsRef.current.add(idx);
        persistedIndicesRef.current.add(idx);
      }
    });

    indices.forEach((idx) => {
      printedRowsRef.current.add(idx);
      persistedIndicesRef.current.add(idx);
    });
    const newSet = new Set(printedRowsRef.current);
    setPrintedRows(newSet);
    savePrintedRowsToStorage(batchKey, newSet, activeHistoryBatchId, results);

    // Keep Zustand store summary and session metadata synchronized with newly printed indices
    useAmazonOrderStore.setState((state) => {
      const nextSummary = state.summary
        ? {
          ...state.summary,
          printedIndices: Array.from(newSet),
          printedCount: newSet.size,
        }
        : state.summary;
      if (typeof window !== "undefined" && nextSummary) {
        try {
          const rawSession = sessionStorage.getItem("amazon_order_process_data_v1");
          if (rawSession) {
            const parsed = JSON.parse(rawSession);
            sessionStorage.setItem(
              "amazon_order_process_data_v1",
              JSON.stringify({ ...parsed, summary: nextSummary })
            );
          }
        } catch { }
      }
      return { summary: nextSummary };
    });
  },
  [batchKey, activeHistoryBatchId, results]
);

const unmarkRowsAsPrinted = useCallback(
  (indices: number[]) => {
    indices.forEach((idx) => {
      printedRowsRef.current.delete(idx);
      persistedIndicesRef.current.delete(idx);
    });
    const newSet = new Set(printedRowsRef.current);
    setPrintedRows(newSet);
    savePrintedRowsToStorage(batchKey, newSet, activeHistoryBatchId, results);

    useAmazonOrderStore.setState((state) => {
      const nextSummary = state.summary
        ? {
          ...state.summary,
          printedIndices: Array.from(newSet),
          printedCount: newSet.size,
        }
        : state.summary;
      if (typeof window !== "undefined" && nextSummary) {
        try {
          const rawSession = sessionStorage.getItem("amazon_order_process_data_v1");
          if (rawSession) {
            const parsed = JSON.parse(rawSession);
            sessionStorage.setItem(
              "amazon_order_process_data_v1",
              JSON.stringify({ ...parsed, summary: nextSummary })
            );
          }
        } catch { }
      }
      return { summary: nextSummary };
    });
  },
  [batchKey, activeHistoryBatchId, results]
);

const [showPrinted, setShowPrinted] = useState<boolean>(() => {
  if (initialShowPrinted) return true;
  if (typeof window === "undefined") return false;
  return sessionStorage.getItem("amazon_show_printed_active") === "true";
});

// Automatically activate showPrinted if batch was opened via "Show Printed" action from History
useEffect(() => {
  if (initialShowPrinted) {
    setShowPrinted(true);
    setInitialShowPrinted(false);
  }
}, [initialShowPrinted, setInitialShowPrinted]);

useEffect(() => {
  if (typeof window !== "undefined") {
    sessionStorage.setItem("amazon_show_printed_active", showPrinted ? "true" : "false");
  }
}, [showPrinted]);
const [orderTypeFilter, setOrderTypeFilter] = useState<AmazonOrderTypeFilter>("single_quantity");

// Fetch ASIN to Seller SKU mapping from AsinImport table (primary), products, and variants (fallback)
const [asinToSkuMap, setAsinToSkuMap] = useState<Map<string, string>>(new Map());
const asinToSkuMapRef = useRef<Map<string, string>>(new Map());
const [skuDetailsMap, setSkuDetailsMap] = useState<
  Map<string, { rackAddress?: string; generateBarcode?: string }>
>(new Map());
const skuDetailsMapRef = useRef<Map<string, { rackAddress?: string; generateBarcode?: string }>>(new Map());
const [isMappingsLoading, setIsMappingsLoading] = useState(true);
const [isGeneratingPicklist, setIsGeneratingPicklist] = useState(false);

// Missing SKU modal state
const [isMissingSkuModalOpen, setIsMissingSkuModalOpen] = useState(false);
const [modalMissingAsins, setModalMissingAsins] = useState<string[]>([]);

// Strictly compute unique missing ASINs across all matched orders
const computeMissingAsins = useCallback((currentMap: Map<string, string>) => {
  const missing = new Set<string>();
  results.forEach((item) => {
    if (!item.isMatch || !item.asin) return;
    const rawAsins = item.asin.split(/[\r\n]+|\s+\/\s+/).map((s) => s.trim()).filter(Boolean);
    rawAsins.forEach((asin) => {
      const norm = asin.toUpperCase();
      if (norm === "N/A" || norm === "-") return;
      const sku = currentMap.get(norm)?.trim();
      if (!sku || sku === "N/A" || sku === "-") {
        missing.add(norm);
      }
    });
  });
  return Array.from(missing);
}, [results]);

// Refetch ASIN mappings from database (AsinImport, Products, Variants)
const fetchAsinMappings = useCallback(async (): Promise<{ success: boolean; remainingCount: number }> => {
  setIsMappingsLoading(true);
  try {
    const token = typeof window !== "undefined" ? localStorage.getItem("accessToken") ?? "" : "";
    const map = new Map<string, string>();
    const detailsMap = new Map<string, { rackAddress?: string; generateBarcode?: string }>();

    const hasUnbakedResolvedSkus = (resolvedMap: Map<string, string>) =>
      results.some((item) => {
        if (!item.isMatch || !item.asin) return false;
        if (item.formattedLabelSku && item.formattedLabelSku.trim() !== "") return false;
        return item.asin
          .split(/[\r\n]+|\s+\/\s+/)
          .map((s) => s.trim().toUpperCase())
          .some((a) => {
            const sku = resolvedMap.get(a)?.trim();
            return Boolean(sku && sku !== "N/A" && sku !== "-");
          });
      });

    const mergeDetails = (key: string, rack?: string | null, barcode?: string | null) => {
      if (!key) return;
      const trimmedKey = String(key).trim();
      const normKey = trimmedKey.toUpperCase();
      if (!normKey) return;

      const cleanRack = rack && typeof rack === "string" ? rack.trim() : "";
      const cleanBarcode = barcode && typeof barcode === "string" ? barcode.trim() : "";

      const existing =
        detailsMap.get(normKey) ||
        detailsMap.get(trimmedKey) ||
        { rackAddress: "", generateBarcode: "" };

      const updated = {
        rackAddress: cleanRack || existing.rackAddress || "",
        generateBarcode: cleanBarcode || existing.generateBarcode || "",
      };

      detailsMap.set(normKey, updated);
      if (trimmedKey !== normKey) {
        detailsMap.set(trimmedKey, updated);
      }
    };

    // ==========================================
    // FAST PATH: Fetch first 10 missing ASINs instantly
    // ==========================================
    const initialMissing = computeMissingAsins(map);
    if (initialMissing.length > 0) {
      const urgentAsins = initialMissing.slice(0, 10);
      await Promise.all(urgentAsins.map(async (asin) => {
        try {
          const res = await asinImportService.getAll(asin, token);
          if (res?.data && Array.isArray(res.data)) {
            res.data.forEach((item: any) => {
              const cleanAsin = item.asin ? String(item.asin).trim().toUpperCase() : "";
              const cleanSku = (item.sku ? String(item.sku).trim() : "") || (item.sellerSku ? String(item.sellerSku).trim() : "");
              const rawRack = item.rackAddress || item.rack_address || item.rack || "";
              const rawBarcode = item.generateBarcode || item.generate_barcode || item.generateBarCode || "";

              if (cleanAsin && cleanSku) map.set(cleanAsin, cleanSku);
              if (cleanAsin) mergeDetails(cleanAsin, rawRack, rawBarcode);
              if (cleanSku) mergeDetails(cleanSku, rawRack, rawBarcode);
            });
          }
        } catch (e) {
          console.warn(`Fast path fetch failed for ${asin}:`, e);
        }
      }));

      // Instantly update UI with the first 10 items
      skuDetailsMapRef.current = detailsMap;
      asinToSkuMapRef.current = new Map(map);
      setAsinToSkuMap(new Map(map));
      setSkuDetailsMap(new Map(detailsMap));

      const remainingAfterFast = computeMissingAsins(map);
      if (remainingAfterFast.length === 0) {
        if (modalMissingAsins.length > 0 || hasUnbakedResolvedSkus(map)) {
          skipCombinedFastPathRef.current = true;
          clearCachedAmazonDocs();
          clearOrderPdfCache();
          orderPrintPdfCacheRef.current.clear();
          loadedPdfDocsRef.current = null;
        }
        setModalMissingAsins([]);
        setIsMissingSkuModalOpen(false);
        return { success: true, remainingCount: 0 };
      }
    }

    // ==========================================
    // FULL FETCH: Load the rest of the database
    // ==========================================
    // 1. Primary: Fetch from AsinImport table
    try {
      const asinRes = await asinImportService.getAll("", token);
      if (asinRes?.data && Array.isArray(asinRes.data)) {
        asinRes.data.forEach((item: any) => {
          const cleanAsin = item.asin ? String(item.asin).trim().toUpperCase() : "";
          const cleanSku = (item.sku ? String(item.sku).trim() : "") || (item.sellerSku ? String(item.sellerSku).trim() : "");
          const rawRack = item.rackAddress || item.rack_address || item.rack || "";
          const rawBarcode = item.generateBarcode || item.generate_barcode || item.generateBarCode || "";

          if (cleanAsin && cleanSku) {
            map.set(cleanAsin, cleanSku);
          }
          if (cleanAsin) {
            mergeDetails(cleanAsin, rawRack, rawBarcode);
          }
          if (cleanSku) {
            mergeDetails(cleanSku, rawRack, rawBarcode);
          }
        });
      }
    } catch (aErr) {
      console.warn("Could not fetch AsinImports:", aErr);
    }

    // 2. Fallback: Check products table (masterSku)
    try {
      const prodRes = await productService.getAll(token);
      if (prodRes?.data && Array.isArray(prodRes.data)) {
        prodRes.data.forEach((prod: any) => {
          const cleanAsin = prod.asin ? String(prod.asin).trim().toUpperCase() : "";
          const cleanSku = (prod.masterSku ? String(prod.masterSku).trim() : "") || (prod.sku ? String(prod.sku).trim() : "");
          const rawRack = prod.rackAddress || prod.rack_address || prod.rack || "";
          const rawBarcode = prod.generateBarcode || prod.generate_barcode || prod.generateBarCode || "";

          if (cleanAsin && !map.has(cleanAsin) && cleanSku) {
            map.set(cleanAsin, cleanSku);
          }
          if (cleanAsin) {
            mergeDetails(cleanAsin, rawRack, rawBarcode);
          }
          if (cleanSku) {
            mergeDetails(cleanSku, rawRack, rawBarcode);
          }

          // Also check nested variants if any
          if (Array.isArray(prod.variants)) {
            prod.variants.forEach((v: any) => {
              const vAsin = v.asin ? String(v.asin).trim().toUpperCase() : "";
              const vSku = (v.variantSku ? String(v.variantSku).trim() : "") || (v.sku ? String(v.sku).trim() : "");
              const vRack = v.rackAddress || v.rack_address || v.rack || "";
              const vBarcode = v.generateBarcode || v.generate_barcode || v.generateBarCode || "";

              if (vAsin && !map.has(vAsin) && vSku) {
                map.set(vAsin, vSku);
              }
              if (vAsin) {
                mergeDetails(vAsin, vRack, vBarcode);
              }
              if (vSku) {
                mergeDetails(vSku, vRack, vBarcode);
              }
            });
          }
        });
      }
    } catch (pErr) {
      console.warn("Could not fetch products for ASIN mapping:", pErr);
    }

    // 3. Fallback: Check product variants table (variantSku)
    try {
      const varRes = await productVariantService.getAll(token);
      if (varRes?.data && Array.isArray(varRes.data)) {
        varRes.data.forEach((variant: any) => {
          const cleanAsin = variant.asin ? String(variant.asin).trim().toUpperCase() : "";
          const cleanSku = (variant.variantSku ? String(variant.variantSku).trim() : "") || (variant.sku ? String(variant.sku).trim() : "");
          const rawRack = variant.rackAddress || variant.rack_address || variant.rack || "";
          const rawBarcode = variant.generateBarcode || variant.generate_barcode || variant.generateBarCode || "";

          if (cleanAsin && !map.has(cleanAsin) && cleanSku) {
            map.set(cleanAsin, cleanSku);
          }
          if (cleanAsin) {
            mergeDetails(cleanAsin, rawRack, rawBarcode);
          }
          if (cleanSku) {
            mergeDetails(cleanSku, rawRack, rawBarcode);
          }
        });
      }
    } catch (vErr) {
      console.warn("Could not fetch product variants for ASIN mapping:", vErr);
    }

    skuDetailsMapRef.current = detailsMap;
    asinToSkuMapRef.current = map;
    setAsinToSkuMap(map);
    setSkuDetailsMap(detailsMap);

    const stillMissing = computeMissingAsins(map);
    setModalMissingAsins(stillMissing);

    if (stillMissing.length === 0) {
      // Invalidate cached PDF document if missing SKUs were resolved or any matched order missed its label SKU during initial processing
      if (modalMissingAsins.length > 0 || hasUnbakedResolvedSkus(map)) {
        skipCombinedFastPathRef.current = true;
        clearCachedAmazonDocs();
        clearOrderPdfCache();
        orderPrintPdfCacheRef.current.clear();
        loadedPdfDocsRef.current = null;
      }
      setIsMissingSkuModalOpen(false);
      return { success: true, remainingCount: 0 };
    } else {
      setIsMissingSkuModalOpen(true);
      return { success: false, remainingCount: stillMissing.length };
    }
  } catch (err) {
    console.warn("Failed to fetch ASIN mappings:", err);
    return { success: false, remainingCount: modalMissingAsins.length };
  } finally {
    setIsMappingsLoading(false);
  }
}, [computeMissingAsins, modalMissingAsins.length]);

useEffect(() => {
  fetchAsinMappings();
}, [fetchAsinMappings]);

// Automatically focus and keep scan input ready for handheld barcode scanners
useEffect(() => {
  if (activeTab === "table") {
    const timer = setTimeout(() => {
      autoPrintInputRef.current?.focus();
    }, 120);
    return () => clearTimeout(timer);
  }
}, [activeTab]);

// Global scanner redirect: if operator pulls scanner trigger without clicking input, automatically focus the scan box
useEffect(() => {
  const handleGlobalKeyDown = (e: KeyboardEvent) => {
    if (isMissingSkuModalOpen) return;
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable)
    ) {
      return;
    }

    if (e.ctrlKey || e.altKey || e.metaKey || e.key.length > 1) {
      return;
    }

    if (activeTab === "table" && autoPrintInputRef.current) {
      autoPrintInputRef.current.focus();
    }
  };

  window.addEventListener("keydown", handleGlobalKeyDown);
  return () => window.removeEventListener("keydown", handleGlobalKeyDown);
}, [activeTab, isMissingSkuModalOpen]);

// Map each order item's ASIN to the corresponding variantSku from DB
const mappedResults = useMemo(() => {
  if (!asinToSkuMap || asinToSkuMap.size === 0) {
    // Preserve already mapped sellerSku from OrderProcess if available
    return results;
  }

  const isAsin = (s?: string) => Boolean(s && /^B0[A-Z0-9]{8}$/i.test(s.trim()));
  return results.map((item) => {
    const mappedSku = mapAsinToSellerSku(item.asin, asinToSkuMap, item.sellerSku);
    const validExisting = item.sellerSku && item.sellerSku !== "N/A" && item.sellerSku !== "-" && !isAsin(item.sellerSku) ? item.sellerSku : "";
    return {
      ...item,
      sellerSku: (mappedSku && mappedSku !== "N/A" && !isAsin(mappedSku)) ? mappedSku : (validExisting || mappedSku || "N/A"),
    };
  });
}, [results, asinToSkuMap]);

const router = useRouter();

  const [wrongPackMap, setWrongPackMap] = useState<Record<string, boolean>>({});

  const getWrongPackKey = useCallback((item: { awb?: string; orderNumber?: string; index: number }) => {
    const cleanAwb = (item.awb || "").trim().toUpperCase();
    if (cleanAwb && cleanAwb !== "N/A" && cleanAwb !== "-") return `AWB:${cleanAwb}`;
    const cleanOrder = (item.orderNumber || "").trim().toUpperCase();
    if (cleanOrder && cleanOrder !== "N/A" && cleanOrder !== "-") return `ORD:${cleanOrder}`;
    return `IDX:${item.index}`;
  }, []);

  const isOrderWrongPack = useCallback(
    (item: { awb?: string; orderNumber?: string; index: number; wrongPack?: boolean }) => {
      const key = getWrongPackKey(item);
      if (Object.prototype.hasOwnProperty.call(wrongPackMap, key)) {
        return wrongPackMap[key];
      }
      return Boolean(item.wrongPack);
    },
    [wrongPackMap, getWrongPackKey]
  );

  const handleToggleWrongPack = useCallback(
    async (item: (typeof mappedResults)[number], nextValue: boolean) => {
      const key = getWrongPackKey(item);
      const prevValue = isOrderWrongPack(item);

      setWrongPackMap((prev) => ({ ...prev, [key]: nextValue }));

      const targetBatchId =
        activeHistoryBatchId || (summary as any)?.id || (summary as any)?.batchId || null;

      try {
        await amazonOrderService.updateWrongPackStatus({
          orderId: item.orderNumber && item.orderNumber !== "N/A" ? item.orderNumber : undefined,
          awb: item.awb && item.awb !== "N/A" ? item.awb : undefined,
          wrongPack: nextValue,
          batchId: targetBatchId,
        });
      } catch (err) {
        setWrongPackMap((prev) => ({ ...prev, [key]: prevValue }));
        toast.error("Failed to update Wrong Pack status. Please try again.");
      }
    },
    [getWrongPackKey, isOrderWrongPack, activeHistoryBatchId, summary]
  );

  // Socket listener for real-time printed updates across PCs
useEffect(() => {
  if (typeof window === "undefined" || !socket) return;

  // Attempt connecting explicitly to ensure socket is connected
  if (!socket.connected) {
    socket.connect();
  }

  const emitJoin = () => {
    const user = getCurrentUser();
    if (user?.id) {
      socket.emit("join:user", user.id);
    }
  };

  emitJoin();
  socket.on("connect", emitJoin);
  window.addEventListener("user_permissions_updated", emitJoin);

  const handlePrinted = (data: { batchId?: string, awbs: string[] }) => {
    let targetBatchId = activeHistoryBatchId || (summary as any)?.id || (summary as any)?.batchId;
    if (data.batchId && data.batchId !== targetBatchId) {
      return; // belongs to a different batch
    }

    const newlyPrintedAwbs = new Set(data.awbs);
    let changed = false;
    const newPrintedRows = new Set(printedRowsRef.current);

    mappedResults.forEach(item => {
      const cleanAwb = (item.awb || "").trim();
      if (cleanAwb && newlyPrintedAwbs.has(cleanAwb)) {
        if (!newPrintedRows.has(item.index)) {
          newPrintedRows.add(item.index);
          persistedIndicesRef.current.add(item.index); // Prevent re-persisting
          changed = true;
        }
      }
    });

    if (changed) {
      printedRowsRef.current = newPrintedRows;
      setPrintedRows(newPrintedRows);
    }
  };

  socket.on("amazonOrderPrinted", handlePrinted);

  const handleWrongPackUpdated = (data: {
    orderId?: string | null;
    awb?: string | null;
    wrongPack: boolean;
  }) => {
    const incomingOrder = (data.orderId || "").trim().toUpperCase();
    const incomingAwb = (data.awb || "").trim().toUpperCase();
    if (!incomingOrder && !incomingAwb) return;

    setWrongPackMap((prev) => {
      let changed = false;
      const next = { ...prev };
      mappedResults.forEach((item) => {
        const itemOrder = (item.orderNumber || "").trim().toUpperCase();
        const itemAwb = (item.awb || "").trim().toUpperCase();
        const matches =
          (incomingAwb && itemAwb && itemAwb === incomingAwb) ||
          (incomingOrder && itemOrder && itemOrder === incomingOrder);
        if (matches) {
          const key = getWrongPackKey(item);
          if (next[key] !== Boolean(data.wrongPack)) {
            next[key] = Boolean(data.wrongPack);
            changed = true;
          }
        }
      });
      return changed ? next : prev;
    });
  };

  socket.on("amazonWrongPackUpdated", handleWrongPackUpdated);

  return () => {
    socket.off("connect", emitJoin);
    socket.off("amazonOrderPrinted", handlePrinted);
    socket.off("amazonWrongPackUpdated", handleWrongPackUpdated);
  };
}, [mappedResults, activeHistoryBatchId, summary, getWrongPackKey]);

// Helper to reliably persist printed orders directly into backend database for immediate AWB Scan verification
const persistPrintedOrdersToAwbScan = useCallback(
  async (items: typeof mappedResults, isExplicitPrint: boolean = false) => {
    if (!items || items.length === 0) return;

    // Filter out items already in-flight or without valid identity
    const eligibleItems = items.filter((item) => {
      const cleanAwb = (item.awb || "").trim().toUpperCase();
      const cleanOrder = (item.orderNumber || "").trim().toUpperCase();
      const hasAwb = cleanAwb && cleanAwb !== "N/A" && cleanAwb !== "-";
      const hasOrder = cleanOrder && cleanOrder !== "N/A" && cleanOrder !== "-";
      const key = hasAwb ? `AWB:${cleanAwb}` : hasOrder ? `ORD:${cleanOrder}` : `IDX:${item.index}`;
      if (!key) return false;
      if (inFlightPersistAwbsRef.current.has(key)) return false;
      return true;
    });

    if (eligibleItems.length === 0) return;

    // Mark indices and in-flight keys synchronously to block any duplicate concurrent triggers
    eligibleItems.forEach((item) => {
      persistedIndicesRef.current.add(item.index);
      const cleanAwb = (item.awb || "").trim().toUpperCase();
      const cleanOrder = (item.orderNumber || "").trim().toUpperCase();
      const hasAwb = cleanAwb && cleanAwb !== "N/A" && cleanAwb !== "-";
      const hasOrder = cleanOrder && cleanOrder !== "N/A" && cleanOrder !== "-";
      const key = hasAwb ? `AWB:${cleanAwb}` : hasOrder ? `ORD:${cleanOrder}` : `IDX:${item.index}`;
      if (key) inFlightPersistAwbsRef.current.add(key);
    });

    try {
      const nowIso = new Date().toISOString();
      // Deduplicate in memory before sending payload: strictly 1 entry per unique AWB/OrderId
      const seenPayloadKeys = new Set<string>();
      const ordersToSave: Array<{
        invoice: string;
        orderId: string;
        awb: string;
        asin: string;
        sellerSku: string;
        customer: string;
        packingScanStatus: "PENDING";
        isExplicitPrint?: boolean;
        createdAt: string;
        updatedAt: string;
      }> = [];

      eligibleItems.forEach((item) => {
        const cleanAwb = (item.awb || "").trim();
        const cleanOrder = (item.orderNumber || "").trim();
        const hasAwb = cleanAwb && cleanAwb !== "N/A" && cleanAwb !== "-";
        const hasOrder = cleanOrder && cleanOrder !== "N/A" && cleanOrder !== "-";
        const payloadKey = hasAwb
          ? `AWB:${cleanAwb.toUpperCase()}`
          : hasOrder
            ? `ORD:${cleanOrder.toUpperCase()}`
            : `IDX:${item.index}`;

        if (seenPayloadKeys.has(payloadKey)) return;
        seenPayloadKeys.add(payloadKey);

        const inv =
          item.pdfInvoice && item.pdfInvoice !== "Not Found in PDF"
            ? item.pdfInvoice
            : item.zplInvoice && item.zplInvoice !== "Not Found in ZPL" && item.zplInvoice !== "N/A"
              ? item.zplInvoice
              : "N/A";
        const cust = cleanCustomerName(item.customer) || "N/A";

        ordersToSave.push({
          invoice: inv,
          orderId: cleanOrder || "N/A",
          awb: cleanAwb || "N/A",
          asin: item.asin || "N/A",
          sellerSku: item.sellerSku || "N/A",
          customer: cust,
          packingScanStatus: "PENDING" as const,
          wrongPack: isOrderWrongPack(item),
          isExplicitPrint,
          createdAt: nowIso,
          updatedAt: nowIso,
        } as any);
      });

      if (ordersToSave.length === 0) return;

      // The chunk uploader polls every five seconds. An early print must wait for
      // the actual database ID, not the temporary file upload ID.
      let targetBatchId =
        activeHistoryBatchId || (summary as any)?.id || (summary as any)?.batchId ||
        useAmazonOrderStore.getState().activeHistoryBatchId;
      if (!targetBatchId && useAmazonOrderStore.getState().historySyncStatus === "syncing") {
        targetBatchId = await new Promise<string | null>((resolve, reject) => {
          const timeout = setTimeout(() => {
            unsubscribe();
            reject(new Error("Batch sync timed out. Retry printing from batch history."));
          }, 180000);
          const unsubscribe = useAmazonOrderStore.subscribe(state => {
            if (state.historySyncStatus === "syncing") return;
            clearTimeout(timeout);
            unsubscribe();
            resolve(state.activeHistoryBatchId);
          });
        });
      }

      try {
        await amazonOrderService.savePrintedOrders(
          ordersToSave,
          undefined,
          targetBatchId || undefined
        );
      } catch (initialErr) {
        // If primary save attempt failed (e.g. temporary network glitch or timeout), retry with targetBatchId preserved
        console.warn("Primary save with targetBatchId failed, retrying with targetBatchId:", initialErr);
        try {
          await amazonOrderService.savePrintedOrders(
            ordersToSave,
            undefined,
            targetBatchId || undefined
          );
        } catch (retryErr) {
          // As a last resort only if batch foreign key actually fails, save without batchId so order scan is not lost
          console.warn("Retry with targetBatchId failed, fallback to general save without batchId:", retryErr);
          await amazonOrderService.savePrintedOrders(
            ordersToSave,
            undefined,
            undefined
          );
        }
      }
    } catch (saveErr) {
      console.warn("Background Amazon order save error for AWB scan:", saveErr);
      // Roll back persistedIndicesRef so background sync or future print can retry saving these orders
      eligibleItems.forEach((item) => {
        persistedIndicesRef.current.delete(item.index);
      });
      toast.error("Could not sync printed orders to AWB Scan database. Please check connection.", {
        id: "awb-scan-sync-error",
        duration: 5000,
      });
    } finally {
      eligibleItems.forEach((item) => {
        const cleanAwb = (item.awb || "").trim().toUpperCase();
        const cleanOrder = (item.orderNumber || "").trim().toUpperCase();
        const hasAwb = cleanAwb && cleanAwb !== "N/A" && cleanAwb !== "-";
        const hasOrder = cleanOrder && cleanOrder !== "N/A" && cleanOrder !== "-";
        const key = hasAwb ? `AWB:${cleanAwb}` : hasOrder ? `ORD:${cleanOrder}` : `IDX:${item.index}`;
        if (key) inFlightPersistAwbsRef.current.delete(key);
      });
    }
  },
  [activeHistoryBatchId, summary]
);

// Synchronize newly printed orders into AWB Scan database in background so none are left behind
useEffect(() => {
  if (mappedResults.length > 0 && printedRows.size > 0) {
    const newlyPrintedItems = mappedResults.filter(
      (r) => printedRows.has(r.index) && !persistedIndicesRef.current.has(r.index)
    );
    if (newlyPrintedItems.length > 0) {
      newlyPrintedItems.forEach((r) => persistedIndicesRef.current.add(r.index));
      persistPrintedOrdersToAwbScan(newlyPrintedItems, false);
    }
  }
}, [mappedResults, printedRows, persistPrintedOrdersToAwbScan]);

// Auto-sync printed status from database for historical batches so all printed orders appear in the table
// CRITICAL: Only runs when explicitly loading a HISTORICAL batch (activeHistoryBatchId is set by loadBatchFromHistory).
// Must NOT run on fresh uploads, because the DB stores printed orders by AWB globally —
// if the same data is uploaded twice, both batches share identical AWBs, and syncing would
// incorrectly mark orders in the new batch as "printed" based on the old batch's print history.
useEffect(() => {
  // STRICT GUARD: Only sync from DB when we are viewing a historical batch.
  // Fresh uploads will never have activeHistoryBatchId set.
  if (!activeHistoryBatchId) return;

  let isCancelled = false;
  const syncPrintedFromDb = async () => {
    if (!mappedResults || mappedResults.length === 0) return;
    try {
      const queryStr = `?batchId=${encodeURIComponent(activeHistoryBatchId)}&limit=5000`;
      const res = await amazonOrderService.getOrders(queryStr);
      if (isCancelled || !res?.data || !Array.isArray(res.data)) return;

      const dbPrintedOrderIds = new Set<string>();
      const dbPrintedAwbs = new Set<string>();

      res.data.forEach((o) => {
        if (o.orderId && o.orderId !== "N/A" && o.orderId !== "-") {
          dbPrintedOrderIds.add(o.orderId.trim().toUpperCase());
        }
        if (o.awb && o.awb !== "N/A" && o.awb !== "-") {
          dbPrintedAwbs.add(o.awb.trim().toUpperCase());
        }
      });

      let hasNewPrinted = false;
      mappedResults.forEach((item) => {
        if (!item.isMatch) return;
        const cleanOrder = (item.orderNumber || "").trim().toUpperCase();
        const cleanAwb = (item.awb || "").trim().toUpperCase();

        const hasAwbMatch =
          cleanAwb && cleanAwb !== "N/A" && cleanAwb !== "-"
            ? dbPrintedAwbs.has(cleanAwb)
            : false;
        const hasOrderMatch =
          cleanOrder && cleanOrder !== "N/A" && cleanOrder !== "-"
            ? dbPrintedOrderIds.has(cleanOrder)
            : false;

        // Verify print strictly by AWB Tracking when available; fallback to Order ID when AWB is absent
        const isPrintedInDb = hasAwbMatch || (!cleanAwb || cleanAwb === "N/A" || cleanAwb === "-" ? hasOrderMatch : false);

        if (isPrintedInDb) {
          persistedIndicesRef.current.add(item.index);
          if (!printedRowsRef.current.has(item.index)) {
            printedRowsRef.current.add(item.index);
            hasNewPrinted = true;
          }
        }
      });

      if (hasNewPrinted && !isCancelled) {
        const updated = new Set(printedRowsRef.current);
        setPrintedRows(updated);
        savePrintedRowsToStorage(batchKey, updated, activeHistoryBatchId, mappedResults);

        // Synchronize Zustand summary so subsequent prints in this session never drop historical prints!
        useAmazonOrderStore.setState((state) => ({
          summary: state.summary
            ? {
              ...state.summary,
              printedIndices: Array.from(updated),
              printedCount: updated.size,
            }
            : state.summary,
        }));
      }
    } catch (err) {
      console.warn("Failed to sync printed orders from DB:", err);
    }
  };

  syncPrintedFromDb();
  return () => {
    isCancelled = true;
  };
}, [mappedResults, batchKey, activeHistoryBatchId]);


// Missing SKU items detection: strictly checks if sellerSku is missing or any part is N/A
const missingSkuItems = useMemo(() => {
  return mappedResults.filter((item) => {
    if (!item.isMatch) return false;
    if (!item.sellerSku || item.sellerSku === "N/A" || item.sellerSku === "-") return true;
    const parts = item.sellerSku.split(/[\r\n]+|\s+\/\s+/).map((s) => s.trim());
    return parts.some((p) => !p || p === "N/A" || p === "-");
  });
}, [mappedResults]);

// Automatically keep modal open as long as genuine missing ASINs exist and mappings are loaded
useEffect(() => {
  if (!isMappingsLoading && modalMissingAsins.length > 0) {
    setIsMissingSkuModalOpen(true);
  }
}, [isMappingsLoading, modalMissingAsins.length]);

// Helper to get item's order type (strictly honors row-based classification from clientMatcher)
const getOrderTypeForItem = (item: (typeof results)[0]): AmazonOrderType => {
  if (item.orderType) {
    return item.orderType;
  }

  const rawAsins = (item.asin && item.asin !== "N/A" ? item.asin : "")
    .split(/[\r\n]+|\s+\/\s+/)
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);

  const rawSkus = (item.sellerSku && item.sellerSku !== "N/A" && item.sellerSku !== "-" ? item.sellerSku : "")
    .split(/[\r\n]+|\s+\/\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const uniqueAsins = new Set(rawAsins);
  const uniqueSkus = new Set(rawSkus);

  // 1. Multiple different ASINs OR multiple different Seller SKUs -> Multiple ASIN
  if (uniqueAsins.size > 1 || uniqueSkus.size > 1) {
    return "multiple_asin";
  }

  // 2. Exactly one ASIN and SKU: genuinely multiple pieces if totalQuantity >= 2
  if (item.totalQuantity && item.totalQuantity >= 2) {
    return "multiple_pieces";
  }

  return "single_quantity";
};

// Order composition filter counts
const orderTypeCounts = useMemo(() => {
  const counts = {
    single_quantity: 0,
    multiple_asin: 0,
    multiple_pieces: 0,
  };
  mappedResults.forEach((item) => {
    if (!item.isMatch) return;
    if (showPrinted) {
      if (!printedRows.has(item.index)) return;
    } else {
      if (printedRows.has(item.index)) return;
    }
    const type = getOrderTypeForItem(item);
    counts[type]++;
  });
  return counts;
}, [mappedResults, printedRows, showPrinted]);

const remainingMatchedCount = useMemo(() => {
  return mappedResults.filter((i) => i.isMatch && !printedRows.has(i.index)).length;
}, [mappedResults, printedRows]);

const orderTypeOptions: SelectOption[] = useMemo(
  () => [
    { label: `Single Quantity (${orderTypeCounts.single_quantity})`, value: "single_quantity" },
    { label: `Multiple ASIN (${orderTypeCounts.multiple_asin})`, value: "multiple_asin" },
    { label: `Multiple Pieces (${orderTypeCounts.multiple_pieces})`, value: "multiple_pieces" },
  ],
  [orderTypeCounts]
);

// Printer selection state with persistent local storage retention
const [availablePrinters, setAvailablePrinters] = useState<string[]>([]);
const [selectedPrinter, setSelectedPrinter] = useState<string>(() => {
  if (typeof window !== "undefined") {
    return (
      localStorage.getItem("amazon_selected_printer") ||
      localStorage.getItem("lastUsedPrinter") ||
      ""
    );
  }
  return "";
});
const lastVerifiedPrinterRef = useRef<{
  printerName: string;
  timestamp: number;
} | null>(
  typeof window !== "undefined" &&
    (localStorage.getItem("amazon_selected_printer") || localStorage.getItem("lastUsedPrinter"))
    ? {
      printerName: (localStorage.getItem("amazon_selected_printer") || localStorage.getItem("lastUsedPrinter"))!,
      timestamp: Date.now(),
    }
    : null
);
const autoScanTimerRef = useRef<NodeJS.Timeout | null>(null);

const printerOptions: SelectOption[] = useMemo(
  () =>
    availablePrinters.map((p) => ({
      label: p,
      value: p,
    })),
  [availablePrinters]
);

useEffect(() => {
  let isMounted = true;
  async function loadPrinters() {
    try {
      const details = await chromeExtensionPrintService.getPrintersDetailed();
      let list = details.map((p) => p.name).filter(Boolean);
      if (!list || list.length === 0) {
        list = await chromeExtensionPrintService.getPrinters();
      }
      if (isMounted && list && list.length > 0) {
        setAvailablePrinters(list);

        const saved = typeof window !== "undefined"
          ? (localStorage.getItem("amazon_selected_printer") || localStorage.getItem("lastUsedPrinter"))
          : null;

        setSelectedPrinter((current) => {
          const candidate = current || saved;
          if (candidate) {
            const matched = list.find(
              (p) => p.toLowerCase().trim() === candidate.toLowerCase().trim()
            );
            if (matched) {
              lastVerifiedPrinterRef.current = {
                printerName: matched,
                timestamp: Date.now(),
              };
              if (typeof window !== "undefined") {
                localStorage.setItem("amazon_selected_printer", matched);
                localStorage.setItem("lastUsedPrinter", matched);
              }
              return matched;
            }
          }

          const { printer: preferred } = resolveCurrentlyConnectedPrinter(list, details);
          const chosen = preferred && list.includes(preferred) ? preferred : list[0];
          lastVerifiedPrinterRef.current = {
            printerName: chosen,
            timestamp: Date.now(),
          };
          if (typeof window !== "undefined" && chosen) {
            localStorage.setItem("amazon_selected_printer", chosen);
            localStorage.setItem("lastUsedPrinter", chosen);
          }
          return chosen;
        });
      }
    } catch (e) {
      console.warn("Failed to load initial printers:", e);
    }
  }
  loadPrinters();
  const t1 = setTimeout(loadPrinters, 400);
  const t2 = setTimeout(loadPrinters, 1500);

  return () => {
    isMounted = false;
    clearTimeout(t1);
    clearTimeout(t2);
  };
}, []);

// Pagination state (same as Myntra order)
const [page, setPage] = useState(1);
const [limit, setLimit] = useState(10);

const containerRef = useRef<HTMLDivElement>(null);
const tableContainerRef = useRef<HTMLDivElement>(null);
const previewCardRef = useRef<HTMLDivElement>(null);
const row1Ref = useRef<HTMLDivElement>(null);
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

// Seamless scroll coordinator:
// 1. When scrolling down, outer page scrolls until Header & Stats Cards are hidden and docks at row 1.
// 2. Once docked, scrolling down over the table scrolls the table rows internally.
// 3. When table rows finish scrolling down, scrolling down continues scrolling the outer page.
// 4. When scrolling up, table scrolls up to the first row; then scrolling up reveals the Header & Stats Cards.
useEffect(() => {
  const scrollContainer = containerRef.current?.closest(".overflow-y-auto") as HTMLElement | null;
  if (!scrollContainer) return;

  const onWheel = (e: WheelEvent) => {
    if (window.innerWidth < 1024) return;
    const tableContainer = tableContainerRef.current;
    const maxPageScroll = Math.max(
      0,
      scrollContainer.scrollHeight - scrollContainer.clientHeight
    );
    if (maxPageScroll <= 0) return;

    const row1Rect = row1Ref.current?.getBoundingClientRect();
    const containerRect = scrollContainer.getBoundingClientRect();
    const distanceToRow1 = row1Rect ? row1Rect.top - containerRect.top : maxPageScroll;
    const isRow1AtTop = distanceToRow1 <= 2;
    const isPageAtTop = scrollContainer.scrollTop <= 4;

    if (activeTab === "pdf") {
      // Distance from top of scroll container to the PDF Preview Card
      const previewRect = previewCardRef.current?.getBoundingClientRect();
      const distanceToPreview = previewRect ? previewRect.top - containerRect.top : maxPageScroll;
      const isPreviewAtTop = distanceToPreview <= 2;

      if (e.deltaY > 0) {
        // Scrolling DOWN: scroll outer page down until the Preview Card reaches the top
        if (!isPreviewAtTop && scrollContainer.scrollTop < maxPageScroll) {
          e.preventDefault();
          scrollContainer.scrollTop = Math.min(
            maxPageScroll,
            scrollContainer.scrollTop + Math.min(e.deltaY, Math.max(1, distanceToPreview))
          );
        } else {
          // Preview Card is docked at top: strictly stop scrolling that page down
          e.preventDefault();
        }
      } else if (e.deltaY < 0) {
        // Scrolling UP: reveal Header/Cards
        if (!isPageAtTop) {
          e.preventDefault();
          scrollContainer.scrollTop = Math.max(
            0,
            scrollContainer.scrollTop + e.deltaY
          );
        }
      }
      return;
    }

    coordinateTableWheelScroll({
      e,
      scrollContainer,
      tableContainer,
      maxPageScroll,
      isDocked: isRow1AtTop,
    });
  };

  scrollContainer.addEventListener("wheel", onWheel, { passive: false });
  return () => {
    scrollContainer.removeEventListener("wheel", onWheel);
  };
}, [summary, results, activeTab]);

useEffect(() => {
  tableContainerRef.current?.scrollTo({ top: 0, behavior: "smooth" });
}, [page, limit]);

const handleReset = () => {
  loadedPdfDocsRef.current = null;
  lastVerifiedPrinterRef.current = null;
  clearCachedAmazonDocs();
  orderPrintPdfCacheRef.current.clear();
  printedRowsRef.current.clear();
  setPrintedRows(new Set());
  if (typeof window !== "undefined") {
    try {
      sessionStorage.removeItem("amazon_show_printed_active");
    } catch (e) { }
  }
  setShowPrinted(false);
  setOrderTypeFilter("single_quantity");
  setPage(1);
  orderScanProgressRef.current.clear();
  if (typeof window !== "undefined") {
    try {
      sessionStorage.removeItem(scanStorageKey);
    } catch { }
  }
  if (onReset) {
    onReset();
  } else {
    clearProcessData();
  }
};

const prevBatchKeyRef = useRef<string>(batchKey);
useEffect(() => {
  if (prevBatchKeyRef.current !== batchKey) {
    prevBatchKeyRef.current = batchKey;
    clearCachedAmazonDocs();
    orderPrintPdfCacheRef.current.clear();
    orderScanProgressRef.current.clear();
    if (typeof window !== "undefined") {
      try {
        sessionStorage.removeItem(scanStorageKey);
      } catch { }
    }
    loadedPdfDocsRef.current = null;
    setPage(1);
  }
}, [batchKey]);

// Background preheating of single-order printable PDF base64 cache for instant < 0.5s barcode scanning prints
useEffect(() => {
  let isCancelled = false;
  async function preheatOrderCache() {
    if (!files?.combinedPdfBase64 && !activeHistoryBatchId) return;
    const combinedDoc = await getOrLoadCombinedDoc(files, batchKey);
    if (!combinedDoc || isCancelled) return;

    const matchedList = mappedResults.filter((r) => r.isMatch);
    for (const item of matchedList) {
      if (isCancelled) break;
      if (orderPrintPdfCacheRef.current.has(item.index) || getCachedOrderPdf(item.index, batchKey)) continue;

      let pages: number[] = [];
      if (item.combinedPages && item.combinedPages.length > 0) {
        pages = item.combinedPages.filter((p) => p >= 0 && p < combinedDoc.getPageCount());
      }

      if (pages.length > 0) {
        try {
          const singleDoc = await PDFDocument.create();
          const copied = await singleDoc.copyPages(combinedDoc, pages);
          copied.forEach((p) => singleDoc.addPage(p));
          const b64 = await singleDoc.saveAsBase64();
          if (!isCancelled) {
            if (orderPrintPdfCacheRef.current.size >= 5000 && !orderPrintPdfCacheRef.current.has(item.index)) {
              const oldestKey = orderPrintPdfCacheRef.current.keys().next().value;
              if (oldestKey !== undefined) {
                orderPrintPdfCacheRef.current.delete(oldestKey);
              }
            }
            orderPrintPdfCacheRef.current.set(item.index, b64);
            setCachedOrderPdf(item.index, b64, batchKey);
          }
        } catch {
          // Ignore background preheat errors
        }
        // Yield to UI thread every order so browser remains 100% responsive
        await new Promise((r) => setTimeout(r, 10));
      }
    }
  }

  preheatOrderCache();
  return () => {
    isCancelled = true;
  };
}, [mappedResults, files, batchKey, activeHistoryBatchId]);

// Filter and search results (Only matched orders are displayed in table)
const filteredResults = useMemo(() => {
  return mappedResults.filter((item) => {
    // Exclude unmatched items from table (viewed via PDF viewer)
    if (!item.isMatch) return false;

    // Filter by printed status:
    // When showPrinted is TRUE: show ONLY already printed items
    // When showPrinted is FALSE: show ONLY pending / unprinted items
    if (showPrinted) {
      if (!printedRows.has(item.index)) return false;
    } else {
      if (printedRows.has(item.index)) return false;
    }

    // Filter by order composition type
    const type = getOrderTypeForItem(item);
    if (type !== orderTypeFilter) return false;

    const activeQuery = (autoPrintQuery || searchQuery).trim().toLowerCase();

    // Search query
    if (!activeQuery) return true;
    return (
      item.zplInvoice.toLowerCase().includes(activeQuery) ||
      item.pdfInvoice.toLowerCase().includes(activeQuery) ||
      (item.asin && item.asin.toLowerCase().includes(activeQuery)) ||
      (item.sellerSku && item.sellerSku.toLowerCase().includes(activeQuery)) ||
      item.orderNumber.toLowerCase().includes(activeQuery) ||
      item.awb.toLowerCase().includes(activeQuery) ||
      item.customer.toLowerCase().includes(activeQuery)
    );
  });
}, [mappedResults, searchQuery, autoPrintQuery, orderTypeFilter, printedRows, showPrinted]);

const currentTypeOrders = useMemo(
  () => mappedResults.filter((r) => r.isMatch && getOrderTypeForItem(r) === orderTypeFilter),
  [mappedResults, orderTypeFilter]
);
const printedInCurrentTypeCount = useMemo(
  () => currentTypeOrders.filter((r) => printedRows.has(r.index)).length,
  [currentTypeOrders, printedRows]
);
const unprintedInCurrentTypeCount = useMemo(
  () => currentTypeOrders.filter((r) => !printedRows.has(r.index)).length,
  [currentTypeOrders, printedRows]
);

// All matched orders eligible for picklist across ALL order types (Single Quantity, Multiple Pieces, Multiple ASIN)
const allPicklistOrders = useMemo(() => {
  const unprintedMatched = mappedResults.filter((r) => r.isMatch && !printedRows.has(r.index));
  if (!showPrinted) {
    return unprintedMatched.length > 0
      ? unprintedMatched
      : mappedResults.filter((r) => r.isMatch);
  }
  return mappedResults.filter((r) => r.isMatch && printedRows.has(r.index));
}, [mappedResults, printedRows, showPrinted]);

// Pagination calculations (exact Myntra logic)
const totalRecords = filteredResults.length;
const totalPages = Math.max(1, Math.ceil(totalRecords / limit));
const currentPage = Math.min(page, totalPages);
const startIndex = totalRecords === 0 ? 0 : (currentPage - 1) * limit;
const endIndex = Math.min(startIndex + limit, totalRecords);
const paginatedResults = filteredResults.slice(startIndex, endIndex);

const allPageSelected =
  paginatedResults.length > 0 &&
  paginatedResults.every((item) => selectedRows.has(item.index));

const toggleAllPage = () => {
  const next = new Set(selectedRows);
  if (allPageSelected) {
    paginatedResults.forEach((item) => next.delete(item.index));
  } else {
    paginatedResults.forEach((item) => next.add(item.index));
  }
  setSelectedRows(next);
};

const handleSelectRow = (index: number, checked: boolean) => {
  const next = new Set(selectedRows);
  if (checked) {
    next.add(index);
  } else {
    next.delete(index);
  }
  setSelectedRows(next);
};

const renderPdfBytesToImages = async (pdfBytes: Uint8Array): Promise<string[]> => {
  const pdfjs = await import("pdfjs-dist");
  if (!pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version || "6.3.289"}/build/pdf.worker.min.mjs`;
  }

  const loadingTask = pdfjs.getDocument({ data: pdfBytes });
  const pdf = await loadingTask.promise;
  const images: string[] = [];

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const viewport = page.getViewport({ scale: 3.0 });
    const canvas = document.createElement("canvas");
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const context = canvas.getContext("2d");
    if (context) {
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      await (page.render as any)({ canvasContext: context, viewport, canvas }).promise;
      const base64 = canvas.toDataURL("image/png").replace(/^data:image\/png;base64,/, "");
      images.push(base64);
    }
  }

  return images;
};

const executePrintForItems = async (
  targetResults: typeof mappedResults,
  skipPersist = false
) => {
  if (modalMissingAsins.length > 0) {
    toast.error(`Cannot print orders: ${modalMissingAsins.length} ASIN(s) are missing Seller SKU. Please resolve missing SKUs first.`);
    setIsMissingSkuModalOpen(true);
    return;
  }

  if (targetResults.length === 0) {
    toast.error('No orders found to print.');
    return;
  }

  let activeFiles = files;
  if (!activeFiles?.combinedPdfBase64 && (!activeFiles?.convertedZplPdfBase64 || !activeFiles?.originalPdfBase64)) {
    const recovered = await loadFilesFromIDB();
    if (recovered?.combinedPdfBase64 || (recovered?.convertedZplPdfBase64 && recovered?.originalPdfBase64)) {
      useAmazonOrderStore.setState({ files: recovered });
      activeFiles = recovered;
    }
  }

  // Check if combinedDoc is already in memory or can be fetched on demand for historical batches
  const currentCached = getCachedAmazonDocs();
  const currentBatchId = activeHistoryBatchId || (summary as any)?.id || (summary as any)?.batchId;
  const hasCachedCombinedDoc =
    !!currentCached?.combinedDoc &&
    (currentCached.batchKey === batchKey ||
      currentCached.cacheKey === `batch_${currentBatchId}` ||
      currentCached.cacheKey === batchKey);

  let nasFetchError: string | undefined;
  if (
    !activeFiles?.combinedPdfBase64 &&
    !hasCachedCombinedDoc &&
    !(activeFiles?.convertedZplPdfBase64 && activeFiles?.originalPdfBase64) &&
    currentBatchId
  ) {
    const hydrated = await hydrateBatchFilesFromNas(
      currentBatchId,
      batchKey,
      activeFiles,
      { silent: false }
    );
    activeFiles = hydrated.files;
    nasFetchError = hydrated.error;
  }

  const finalCached = getCachedAmazonDocs();
  const isReadyToPrint =
    (!!finalCached?.combinedDoc &&
      (finalCached.batchKey === batchKey ||
        finalCached.cacheKey === `batch_${currentBatchId}` ||
        finalCached.cacheKey === batchKey)) ||
    !!activeFiles?.combinedPdfBase64 ||
    (!!activeFiles?.convertedZplPdfBase64 && !!activeFiles?.originalPdfBase64);

  if (!isReadyToPrint) {
    toast.error(nasFetchError || 'Processed order files are not ready for printing.');
    return;
  }

    // 1. Strictly resolve whichever physical printer is CURRENTLY connected and online on the PC
    const now = Date.now();
    let targetPrinter: string | null =
      selectedPrinter ||
      lastVerifiedPrinterRef.current?.printerName ||
      (typeof window !== "undefined"
        ? localStorage.getItem("amazon_selected_printer") || localStorage.getItem("lastUsedPrinter")
        : null);

    if (targetPrinter) {
      lastVerifiedPrinterRef.current = {
        printerName: targetPrinter,
        timestamp: now,
      };
      if (!selectedPrinter) {
        setSelectedPrinter(targetPrinter);
      }
    } else {
      // Verify PrintBridge extension is reachable
      const extCheck = await chromeExtensionPrintService.checkExtension();
      if (!extCheck.ok) {
        lastVerifiedPrinterRef.current = null;
        toast.error("PrintBridge is not running or not detected. Please setup PrintBridge.", {
          id: 'print-prep',
          duration: 8000,
          action: {
            label: 'Setup PrintBridge',
            onClick: () => window.open('/printbridge', '_blank'),
          },
        });
        return;
      }

      if (extCheck.response?.silentPrinting === false) {
        toast.warning(
          "Silent Printing is OFF in the PrintBridge extension. Click the extension icon in the Chrome toolbar and switch 'Silent Printing' to ON.",
          { duration: 8000 }
        );
      }

      // Fetch live printers directly connected to the PC right now
      const detailedPrinters = await chromeExtensionPrintService.getPrintersDetailed();
      const extPrinters = detailedPrinters.map((p) => p.name);
      if (extPrinters.length > 0) {
        setAvailablePrinters(extPrinters);
      }

      // Strictly resolve target printer
      const saved = typeof window !== 'undefined'
        ? (localStorage.getItem("amazon_selected_printer") || localStorage.getItem("lastUsedPrinter"))
        : null;
      if (saved) {
        const matched = extPrinters.find(p => p.toLowerCase().trim() === saved.toLowerCase().trim());
        if (matched) {
          targetPrinter = matched;
          setSelectedPrinter(matched);
        }
      }
      if (!targetPrinter) {
        const { printer: onlineConnected } = resolveCurrentlyConnectedPrinter(extPrinters, detailedPrinters);
        if (onlineConnected && isPrinterConnectedAndOnline(onlineConnected, detailedPrinters)) {
          targetPrinter = onlineConnected;
          setSelectedPrinter(onlineConnected);
          if (typeof window !== 'undefined') {
            localStorage.setItem('amazon_selected_printer', onlineConnected);
            localStorage.setItem('lastUsedPrinter', onlineConnected);
          }
        } else if (extPrinters.length > 0) {
          targetPrinter = extPrinters[0];
          setSelectedPrinter(extPrinters[0]);
        }
      }

      // STRICT REQUIREMENT: If no physical printer is connected and online, DO NOT SEND TO QUEUE!
      if (!targetPrinter) {
        lastVerifiedPrinterRef.current = null;
        toast.error("No printer connected. Print cancelled to avoid queuing.", {
          id: 'print-prep',
          duration: 8000,
          action: {
            label: 'Setup PrintBridge',
            onClick: () => window.open('/printbridge', '_blank'),
          },
        });
        return;
      }

      lastVerifiedPrinterRef.current = {
        printerName: targetPrinter,
        timestamp: Date.now(),
      };
    }

    const canRebuildFromSource = Boolean(
      activeFiles?.convertedZplPdfBase64 && activeFiles?.originalPdfBase64
    );
    const useCombinedFastPath = !skipCombinedFastPathRef.current || !canRebuildFromSource;

    // 2. ULTRA-FAST SUB-SECOND PATH FOR SINGLE ORDER (Barcode ASIN scan print):
    if (targetResults.length === 1 && useCombinedFastPath) {
      const singleItem = targetResults[0];
      let singlePrintBase64: string | null = getCachedOrderPdf(singleItem.index, batchKey) || orderPrintPdfCacheRef.current.get(singleItem.index) || null;

      if (!singlePrintBase64) {
        const combinedDoc = await getOrLoadCombinedDoc(activeFiles, batchKey);
        if (combinedDoc) {
          singlePrintBase64 = await getOrGenerateSingleOrderPdf(singleItem, combinedDoc, batchKey);
        }
      }

      if (singlePrintBase64) {
        toast.loading(`Printing order on ${targetPrinter}...`, { id: "print-prep" });
        const extRes = await chromeExtensionPrintService.printPdf(singlePrintBase64, targetPrinter, 1, true);
        if (extRes && (extRes.success === false || extRes.error)) {
          throw new Error(extRes.error || `Print failure on ${targetPrinter}`);
        }

        toast.success(`Printed order (4" x 6") directly on ${targetPrinter}!`, {
          id: "print-prep",
          duration: 6000,
          action: {
            label: "Go to AWB Scan →",
            onClick: () => router.push("/dashboard/order-process/amazon/awb-scan"),
          },
        });
        markRowsAsPrinted([singleItem.index]);
        setSelectedRows((prev) => {
          const next = new Set(prev);
          next.delete(singleItem.index);
          return next;
        });

        // Direct database save for AWB scan (if not already initiated by caller)
        if (!skipPersist) {
          await persistPrintedOrdersToAwbScan([singleItem], true);
        }

        return;
      }
    }

    toast.loading(`Printing ${targetResults.length} order(s) on ${targetPrinter}...`, {
      id: 'print-prep',
    });

    try {
      let currentPrinter = targetPrinter;

      // 0. ULTRA-FAST SUB-SECOND PATH for single order (Barcode scan / single row direct print)
      if (targetResults.length === 1) {
        const singleItem = targetResults[0];
        let singlePdfBase64: string | null = getCachedOrderPdf(singleItem.index, batchKey) || orderPrintPdfCacheRef.current.get(singleItem.index) || null;

        if (!singlePdfBase64) {
          const combinedDoc = await getOrLoadCombinedDoc(activeFiles, batchKey);
          if (combinedDoc && combinedDoc.getPageCount() > 0) {
            let pages: number[] = [];
            if (singleItem.combinedPages && singleItem.combinedPages.length > 0) {
              pages = singleItem.combinedPages.filter((p) => p >= 0 && p < combinedDoc.getPageCount());
            }

            if (pages.length > 0) {
              const singleDoc = await PDFDocument.create();
              const copiedPages = await singleDoc.copyPages(combinedDoc, pages);
              copiedPages.forEach((p) => singleDoc.addPage(p));
              singlePdfBase64 = await singleDoc.saveAsBase64();
              orderPrintPdfCacheRef.current.set(singleItem.index, singlePdfBase64);
              setCachedOrderPdf(singleItem.index, singlePdfBase64, batchKey);
            }
          }
        }

        if (singlePdfBase64) {
          const extRes = await chromeExtensionPrintService.printPdf(singlePdfBase64, currentPrinter, 1, true);
          if (extRes && (extRes.success === false || extRes.error)) {
            throw new Error(extRes.error || `Print failure on ${currentPrinter}`);
          }

          toast.success(`Printed order (4" x 6") directly on ${currentPrinter}!`, {
            id: "print-prep",
            duration: 6000,
            action: {
              label: "Go to AWB Scan →",
              onClick: () => router.push("/dashboard/order-process/amazon/awb-scan"),
            },
          });
          markRowsAsPrinted([singleItem.index]);
          setSelectedRows((prev) => {
            const next = new Set(prev);
            next.delete(singleItem.index);
            return next;
          });

          // Direct database save for AWB scan (if not already initiated by caller)
          if (!skipPersist) {
            await persistPrintedOrdersToAwbScan([singleItem], true);
          }

          return;
        }
      }

      const printDoc = await PDFDocument.create();
      let builtSuccessfully = false;

      // 1. FAST PATH: Instant page extraction from pre-generated combinedDoc (< 50ms!)
      const combinedDoc = useCombinedFastPath
        ? await getOrLoadCombinedDoc(activeFiles, batchKey)
        : null;
      if (combinedDoc && combinedDoc.getPageCount() > 0) {
        const targetPageIndices: number[] = [];
        const matchedList = mappedResults.filter((r) => r.isMatch);

        for (const item of targetResults) {
          if (item.combinedPages && item.combinedPages.length > 0) {
            const allExist = item.combinedPages.every(
              (p) => p >= 0 && p < combinedDoc.getPageCount()
            );
            if (allExist) {
              targetPageIndices.push(...item.combinedPages);
              continue;
            }
          }

          // If we reach here, combinedPages is missing or invalid.
          // We must abort the fast path and rebuild from origDoc to prevent misaligned/shifted orders.
          builtSuccessfully = false;
          targetPageIndices.length = 0;
          break;
        }

        if (targetPageIndices.length > 0) {
          const copiedPages = await printDoc.copyPages(combinedDoc, targetPageIndices);
          copiedPages.forEach((p) => printDoc.addPage(p));
          builtSuccessfully = true;
        }
      }

      // 2. FALLBACK PATH: If combinedDoc is not available or pages couldn't be extracted
      if (!builtSuccessfully) {
        const { zplDoc, origDoc } = await getOrLoadParsedDocs(activeFiles);

        const TARGET_WIDTH = 4 * 72;
        const TARGET_HEIGHT = 6 * 72;

        const addScaledPage = async (srcPage: any, isZpl = false, sellerSku?: string, totalQuantity?: number) => {
          const embedded = await printDoc.embedPage(srcPage);
          const { width: srcW, height: srcH } = embedded;

          if (isZpl) {
            // Equalize top and bottom whitespace so barcode at top and SKU at bottom have equal margins
            const TOP_SPACING = 8;
            const BOTTOM_SPACING = 20;
            const SIDE_SPACING = 8;

            const availW = TARGET_WIDTH - 2 * SIDE_SPACING;
            const availH = TARGET_HEIGHT - TOP_SPACING - BOTTOM_SPACING;

            const scale = Math.min(availW / srcW, availH / srcH);
            const finalW = srcW * scale;
            const finalH = srcH * scale;

            // Perfectly centered horizontally (equal left & right margins)
            const x = (TARGET_WIDTH - finalW) / 2;
            const y = TARGET_HEIGHT - TOP_SPACING - finalH;

            const newPage = printDoc.addPage([TARGET_WIDTH, TARGET_HEIGHT]);
            newPage.drawPage(embedded, { x, y, width: finalW, height: finalH });

            if (sellerSku) {
              await drawSkuOnLabelPage(printDoc, newPage, sellerSku, x, y, finalW, finalH, totalQuantity);
            }
          } else {
            const MARGIN = 6;
            const availW = TARGET_WIDTH - 2 * MARGIN;
            const availH = TARGET_HEIGHT - 2 * MARGIN;

            const scale = Math.min(availW / srcW, availH / srcH);
            const finalW = srcW * scale;
            const finalH = srcH * scale;

            // Perfectly centered horizontally (equal left & right margins)
            const x = (TARGET_WIDTH - finalW) / 2;
            const y = (TARGET_HEIGHT - finalH) / 2;

            const newPage = printDoc.addPage([TARGET_WIDTH, TARGET_HEIGHT]);
            newPage.drawPage(embedded, { x, y, width: finalW, height: finalH });
          }
        };

        for (const item of targetResults) {
          if (item.pdfPages && item.pdfPages.length > 0) {
            const itemCount = Math.max(
              item.asinsCount || 0,
              item.totalQuantity || 0,
              item.asin ? new Set(item.asin.split(/[\r\n]+|\s+\/\s+/).filter(Boolean)).size : 0,
              1
            );

            await addInvoicePagesToDoc(
              printDoc,
              origDoc,
              item.pdfPages,
              undefined,
              { totalAmount: item.amount, itemCount }
            );
          }
          if (item.zplPage > 0 && item.zplPage <= zplDoc.getPageCount()) {
            const mappedItem = mappedResults.find((m) => m.index === item.index) || item;
            await addScaledPage(zplDoc.getPage(item.zplPage - 1), true, mappedItem.formattedLabelSku || mappedItem.sellerSku, mappedItem.totalQuantity);
          }
        }
      }

      let printedSuccessfully = false;

      try {
        let currentPrinter = targetPrinter;
        const totalPages = printDoc.getPageCount();

        if (totalPages === 0) {
          throw new Error("No printable pages generated for selected orders.");
        }

        if (totalPages <= 10) {
          // Fast instant single-shot print for barcode scanning and small batches
          const printBase64 = await printDoc.saveAsBase64();
          const extRes = await chromeExtensionPrintService.printPdf(printBase64, currentPrinter, 1, true);
          if (extRes && (extRes.success === false || extRes.error)) {
            throw new Error(extRes.error || `Print failure on ${currentPrinter}`);
          }
        } else {
          // Batch printing for large batches (10 pages per chunk)
          const BATCH_SIZE = 10;
          for (let i = 0; i < totalPages; i += BATCH_SIZE) {
            const endIdx = Math.min(i + BATCH_SIZE, totalPages);
            toast.loading(`Direct printing label ${i + 1} to ${endIdx} of ${totalPages} to ${currentPrinter}...`, { id: 'print-prep' });

            const chunkDoc = await PDFDocument.create();
            const pageIndices = Array.from({ length: endIdx - i }, (_, idx) => i + idx);
            const copiedPages = await chunkDoc.copyPages(printDoc, pageIndices);
            copiedPages.forEach((p) => chunkDoc.addPage(p));

            const chunkBase64 = await chunkDoc.saveAsBase64();
            const extRes = await chromeExtensionPrintService.printPdf(chunkBase64, currentPrinter, 1, true);
            if (extRes && (extRes.success === false || extRes.error)) {
              throw new Error(extRes.error || `Print failure on pages ${i + 1}-${endIdx}`);
            }
          }
        }

        toast.success(
          `Printed ${totalPages} page(s) (4" x 6") directly on ${currentPrinter}! All printed orders sent to AWB Scan.`,
          {
            id: 'print-prep',
            duration: 8000,
            action: {
              label: 'Go to AWB Scan →',
              onClick: () => router.push('/dashboard/order-process/amazon/awb-scan'),
            },
          }
        );
        printedSuccessfully = true;
        markRowsAsPrinted(targetResults.map((r) => r.index));
        setSelectedRows((prev) => {
          const next = new Set(prev);
          targetResults.forEach((r) => next.delete(r.index));
          return next;
        });

        // Direct database save for AWB scan (if not already initiated by caller)
        if (!skipPersist) {
          await persistPrintedOrdersToAwbScan(targetResults, true);
        }
      } catch (printLoopErr: any) {
        throw printLoopErr;
      }
    } catch (err: any) {
      console.error('Print error:', err);
      lastVerifiedPrinterRef.current = null;
      invalidatePrinterCache();

      const msg = String(err?.message || err || '');
      const isPrintBridgeIssue =
        msg.includes("PrintBridge") ||
        msg.toLowerCase().includes("extension") ||
        msg.includes("Receiving end does not exist") ||
        msg.includes("Could not establish connection") ||
        msg.includes("runtime is not available") ||
        msg.includes("Failed to communicate");

      if (isPrintBridgeIssue) {
        toast.error(
          "PrintBridge is not running or not detected. Please setup PrintBridge.",
          {
            id: 'print-prep',
            duration: 9000,
            action: {
              label: 'Setup PrintBridge',
              onClick: () => window.open('/printbridge', '_blank'),
            },
          }
        );
        return;
      }

      const isConnectionIssue =
        msg.includes("No printer connected") ||
        msg.includes("offline") ||
        msg.includes("not connected") ||
        msg.includes("disconnected") ||
        msg.includes("No connected printer") ||
        msg.includes("not ready") ||
        msg.includes("SumatraPDF");

      toast.error(
        isConnectionIssue
          ? "No printer connected. Print cancelled to avoid queuing."
          : msg || "Print failure occurred. Please check printer.",
        {
          id: 'print-prep',
          duration: 8000,
          action: {
            label: 'Setup PrintBridge',
            onClick: () => window.open('/printbridge', '_blank'),
          },
        }
      );
    }
  };

  const handlePrintSelected = async () => {
    if (modalMissingAsins.length > 0) {
      toast.error(`Cannot print orders: ${modalMissingAsins.length} ASIN(s) are missing Seller SKU.`);
      setIsMissingSkuModalOpen(true);
      return;
    }

    if (selectedRows.size === 0) {
      toast.error('Please select at least one order to print.');
      return;
    }

    const targetResults = mappedResults.filter((r) => selectedRows.has(r.index) && r.isMatch);
    if (targetResults.length === 0) {
      toast.error('No printable matched orders selected.');
      return;
    }

    const targetIndices = targetResults.map((r) => r.index);

    // 1. Synchronously mark rows as printed in state, storage, and store
    markRowsAsPrinted(targetIndices);

    // 2. Clear selected checkboxes immediately
    setSelectedRows((prev) => {
      const next = new Set(prev);
      targetIndices.forEach((idx) => next.delete(idx));
      return next;
    });

    // 3. Persist and refresh creation/updated timestamps in AWB Scan database
    await persistPrintedOrdersToAwbScan(targetResults, true);

    // 4. Send to physical printer (pass skipPersist: true since persist is already initiated)
    await executePrintForItems(targetResults, true);
  };

  const handleGeneratePicklist = async () => {
    if (modalMissingAsins.length > 0) {
      toast.error(`Cannot generate picklist: ${modalMissingAsins.length} ASIN(s) are missing Seller SKU.`);
      setIsMissingSkuModalOpen(true);
      return;
    }

    // If specific rows are selected, use selected rows; otherwise include ALL matched orders across all quantity types
    const targetSet =
      selectedRows.size > 0
        ? selectedRows
        : new Set(allPicklistOrders.map((item) => item.index));

    if (targetSet.size === 0) {
      toast.error('No matched orders available to generate a picklist.');
      return;
    }

    setIsGeneratingPicklist(true);
    try {
      let currentDetailsMap = skuDetailsMapRef.current.size > 0 ? skuDetailsMapRef.current : skuDetailsMap;
      let currentAsinMap = asinToSkuMapRef.current.size > 0 ? asinToSkuMapRef.current : asinToSkuMap;
      if (currentDetailsMap.size === 0 || currentAsinMap.size === 0) {
        await fetchAsinMappings();
        currentDetailsMap = skuDetailsMapRef.current.size > 0 ? skuDetailsMapRef.current : skuDetailsMap;
        currentAsinMap = asinToSkuMapRef.current.size > 0 ? asinToSkuMapRef.current : asinToSkuMap;
      }

      const picklist = generateAmazonPicklist(mappedResults, targetSet, currentDetailsMap, currentAsinMap);

      // Download Excel (.xlsx) picklist directly without opening a new tab
      await downloadAmazonPicklistExcel(picklist);

      if (selectedRows.size > 0) {
        toast.success(
          `Generated picklist for ${selectedRows.size} selected order(s) (${picklist.items.length} unique SKUs, ${picklist.totalQuantity} total qty).`
        );
      } else {
        toast.success(
          `Generated picklist for ALL ${targetSet.size} matched order(s) (${picklist.items.length} unique SKUs, ${picklist.totalQuantity} total qty).`
        );
      }
    } catch (err) {
      console.error("Failed to generate picklist:", err);
      toast.error("Failed to generate Excel picklist.");
    } finally {
      setIsGeneratingPicklist(false);
    }
  };


  // Helper to cleanly format multiple ASINs or SKUs without raw newlines
  const formatCleanList = (val?: string): string => {
    if (!val || val === "N/A" || val === "-") return "N/A";
    const rawItems = val
      .split(/[\r\n]+|\s+\/\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const items = Array.from(new Set(rawItems));
    if (items.length === 0) return "N/A";
    return items.join(" / ");
  };

  // Reusable Excel exporter for matched unprinted or printed Amazon orders
  const exportOrdersToExcel = async (
    targetOrders: typeof mappedResults,
    sheetTitle: string,
    filePrefix: string,
    totalLabel: string,
    toastId: string
  ) => {
    try {
      toast.loading(`Generating Excel for ${targetOrders.length} order(s)...`, {
        id: toastId,
      });

      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet(sheetTitle);

      // Columns specification matching table layout (Sr No removed as requested)
      worksheet.columns = [
        { header: "Invoices", key: "invoice", width: 24 },
        { header: "Amazon Order ID", key: "orderId", width: 26 },
        { header: "AWB Tracking", key: "awb", width: 22 },
        { header: "ASIN", key: "asin", width: 20 },
        { header: "Seller SKU", key: "sellerSku", width: 36 },
        { header: "Customer", key: "customer", width: 26 },
        { header: "Order Type", key: "orderType", width: 18 },
      ];

      // Header row styling: standard Excel background (no fill), bold black text (matching picklist)
      const headerRow = worksheet.getRow(1);
      headerRow.height = 24;
      headerRow.eachCell((cell, colNumber) => {
        cell.font = { bold: true, color: { argb: "FF000000" }, size: 11, name: "Calibri" };
        cell.alignment = {
          vertical: "middle",
          horizontal: colNumber === 5 || colNumber === 6 ? "left" : "center",
        };
        cell.border = {
          top: { style: "thin", color: { argb: "FFD4D4D8" } },
          left: { style: "thin", color: { argb: "FFD4D4D8" } },
          bottom: { style: "medium", color: { argb: "FF000000" } },
          right: { style: "thin", color: { argb: "FFD4D4D8" } },
        };
      });

      // Add Data Rows
      targetOrders.forEach((item) => {
        const invoiceVal =
          item.pdfInvoice && item.pdfInvoice !== "Not Found in PDF" && item.pdfInvoice !== "N/A"
            ? item.pdfInvoice.trim()
            : item.zplInvoice && item.zplInvoice !== "Not Found in ZPL" && item.zplInvoice !== "N/A"
              ? item.zplInvoice.trim()
              : "N/A";

        const orderTypeLabel = getOrderTypeLabel(getOrderTypeForItem(item));
        const cleanAsin = formatCleanList(item.asin);
        const cleanSku = formatCleanList(item.sellerSku);
        const cleanCust = cleanCustomerName(item.customer) || "N/A";

        const row = worksheet.addRow({
          invoice: sanitizeSpreadsheetCell(invoiceVal),
          orderId: sanitizeSpreadsheetCell(item.orderNumber || "N/A"),
          awb: sanitizeSpreadsheetCell(item.awb || "N/A"),
          asin: sanitizeSpreadsheetCell(cleanAsin),
          sellerSku: sanitizeSpreadsheetCell(cleanSku),
          customer: sanitizeSpreadsheetCell(cleanCust),
          orderType: sanitizeSpreadsheetCell(orderTypeLabel),
        });

        row.height = 20;

        row.eachCell((cell, colNumber) => {
          cell.border = {
            top: { style: "thin", color: { argb: "FFD4D4D8" } },
            left: { style: "thin", color: { argb: "FFD4D4D8" } },
            bottom: { style: "thin", color: { argb: "FFD4D4D8" } },
            right: { style: "thin", color: { argb: "FFD4D4D8" } },
          };
          cell.font = { size: 10, name: "Calibri", color: { argb: "FF000000" } };
          cell.alignment = {
            vertical: "middle",
            horizontal: colNumber === 5 || colNumber === 6 ? "left" : "center",
          };
        });
      });

      // Total Summary Row
      const totalRow = worksheet.addRow({
        invoice: "",
        orderId: "",
        awb: "",
        asin: "",
        sellerSku: totalLabel,
        customer: `${targetOrders.length} Orders`,
        orderType: "",
      });

      totalRow.height = 24;
      totalRow.eachCell((cell, colNumber) => {
        cell.border = {
          top: { style: "thin", color: { argb: "FF000000" } },
          bottom: { style: "double", color: { argb: "FF000000" } },
          left: { style: "thin", color: { argb: "FFD4D4D8" } },
          right: { style: "thin", color: { argb: "FFD4D4D8" } },
        };
        cell.font = { bold: true, size: 10.5, name: "Calibri", color: { argb: "FF000000" } };
        cell.alignment = {
          vertical: "middle",
          horizontal: colNumber === 5 ? "right" : colNumber === 6 ? "left" : "center",
        };
      });

      const buffer = await workbook.xlsx.writeBuffer();
      const fileName = `${filePrefix}_${targetOrders.length}_${new Date().toISOString().slice(0, 10)}.xlsx`;

      saveAs(
        new Blob([buffer], {
          type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        }),
        fileName
      );

      toast.success(`Downloaded ${targetOrders.length} order(s) in Excel!`, {
        id: toastId,
      });
    } catch (err) {
      console.error(`Failed to export ${sheetTitle} excel:`, err);
      toast.error(`Failed to generate ${sheetTitle} Excel file.`, {
        id: toastId,
      });
    }
  };

  // Download unprinted matched orders in Excel format matching the table
  const handleDownloadUnprintedExcel = async () => {
    const unprintedOrders = mappedResults.filter(
      (item) => item.isMatch && !printedRows.has(item.index)
    );

    if (unprintedOrders.length === 0) {
      toast.info("All matched orders have already been printed!");
      return;
    }

    await exportOrdersToExcel(
      unprintedOrders,
      "Unprinted Orders",
      "Amazon_Unprinted_Orders",
      "TOTAL UNPRINTED",
      "download-unprinted-excel"
    );
  };

  // Download printed matched orders in Excel format matching the table
  const handleDownloadPrintedExcel = async () => {
    const printedOrders = mappedResults.filter(
      (item) => item.isMatch && printedRows.has(item.index)
    );

    if (printedOrders.length === 0) {
      toast.info("No matched orders have been printed yet!");
      return;
    }

    await exportOrdersToExcel(
      printedOrders,
      "Printed Orders",
      "Amazon_Printed_Orders",
      "TOTAL PRINTED",
      "download-printed-excel"
    );
  };

  // Helper to construct order requirements for scanning verification
  const buildOrderRequirements = (item: (typeof mappedResults)[0]): OrderItemRequirement[] => {
    if (item.items && item.items.length > 0) {
      const reqMap = new Map<string, OrderItemRequirement>();
      item.items.forEach((it) => {
        const cleanAsin = (it.asin && it.asin !== "N/A" ? it.asin : "").trim().toUpperCase();
        const mappedSku = cleanAsin ? asinToSkuMap.get(cleanAsin) : undefined;
        const cleanSku =
          mappedSku && mappedSku !== "N/A" && mappedSku !== "-"
            ? mappedSku
            : cleanAsin || "N/A";
        const key = cleanAsin || cleanSku.toUpperCase();
        const qty = Math.max(it.qty || 1, 1);
        const existing = reqMap.get(key);
        if (existing) {
          existing.requiredQty += qty;
        } else {
          reqMap.set(key, {
            asin: cleanAsin || "N/A",
            sku: cleanSku,
            requiredQty: qty,
            scannedQty: 0,
          });
        }
      });
      if (reqMap.size > 0) {
        return Array.from(reqMap.values());
      }
    }

    const rawAsins = (item.asin && item.asin !== "N/A" ? item.asin : "")
      .split(/[\r\n]+|\s+\/\s+/)
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);

    const rawSkus = (item.sellerSku && item.sellerSku !== "N/A" && item.sellerSku !== "-" ? item.sellerSku : "")
      .split(/[\r\n]+|\s+\/\s+/)
      .map((s) => s.trim())
      .filter(Boolean);

    const orderType = getOrderTypeForItem(item);
    const totalQty = Math.max(item.totalQuantity || 1, 1);

    if (orderType === "single_quantity") {
      return [
        {
          asin: rawAsins[0] || (item.asin && item.asin !== "N/A" ? item.asin.trim().toUpperCase() : "") || "N/A",
          sku: rawSkus[0] || (item.sellerSku && item.sellerSku !== "N/A" ? item.sellerSku.trim() : "") || "N/A",
          requiredQty: 1,
          scannedQty: 0,
        },
      ];
    }

    if (orderType === "multiple_pieces" && new Set(rawAsins).size <= 1) {
      const singleAsin = rawAsins[0] || (item.asin && item.asin !== "N/A" ? item.asin.trim().toUpperCase() : "") || "N/A";
      const singleSku = rawSkus[0] || (item.sellerSku && item.sellerSku !== "N/A" ? item.sellerSku.trim() : "") || "N/A";
      const pieceCount = Math.max(item.totalQuantity || 2, 2);
      return [
        {
          asin: singleAsin,
          sku: singleSku,
          requiredQty: pieceCount,
          scannedQty: 0,
        },
      ];
    }

    // Multiple ASINs (or multiple items with distinct ASINs)
    if (rawAsins.length > 0) {
      const asinCounts = new Map<string, number>();
      rawAsins.forEach((a) => {
        asinCounts.set(a, (asinCounts.get(a) || 0) + 1);
      });

      const reqs: OrderItemRequirement[] = [];
      asinCounts.forEach((count, asin) => {
        const asinIdx = rawAsins.indexOf(asin);
        const sku = asinIdx !== -1 && rawSkus[asinIdx] ? rawSkus[asinIdx] : (asinToSkuMap.get(asin) || "N/A");
        reqs.push({
          asin,
          sku,
          requiredQty: count,
          scannedQty: 0,
        });
      });

      const currentSum = reqs.reduce((sum, r) => sum + r.requiredQty, 0);
      if (totalQty > currentSum && reqs.length === 1) {
        reqs[0].requiredQty = totalQty;
      } else if (totalQty > currentSum && reqs.length > 1) {
        reqs.forEach((r) => {
          r.orderTotalRequired = totalQty;
        });
      }

      return reqs;
    }

    if (rawSkus.length > 0) {
      const skuCounts = new Map<string, number>();
      rawSkus.forEach((s) => {
        skuCounts.set(s, (skuCounts.get(s) || 0) + 1);
      });
      const reqs: OrderItemRequirement[] = [];
      skuCounts.forEach((count, sku) => {
        reqs.push({
          asin: "N/A",
          sku,
          requiredQty: count,
          scannedQty: 0,
        });
      });
      return reqs;
    }

    return [
      {
        asin: "N/A",
        sku: "N/A",
        requiredQty: totalQty,
        scannedQty: 0,
      },
    ];
  };

  const isReqMatch = (req: OrderItemRequirement, query: string): boolean => {
    const qN = query.trim().toUpperCase();
    if (!qN) return false;

    // 1. ASIN match
    if (req.asin && req.asin !== "N/A") {
      if (req.asin.toUpperCase() === qN) return true;
      if (qN.length >= 6 && req.asin.toUpperCase().includes(qN)) return true;
    }

    // 2. Seller SKU match
    if (req.sku && req.sku !== "N/A" && req.sku !== "-") {
      const skuNorm = req.sku.toUpperCase();
      if (skuNorm === qN) return true;
      if (qN.length >= 3 && skuNorm.includes(qN)) return true;
    }

    // 3. Barcode match from skuDetailsMap
    if (req.asin && req.asin !== "N/A") {
      const details = skuDetailsMap.get(req.asin.toUpperCase());
      if (details?.generateBarcode && details.generateBarcode.toUpperCase() === qN) return true;
    }
    if (req.sku && req.sku !== "N/A" && req.sku !== "-") {
      const details = skuDetailsMap.get(req.sku.toUpperCase());
      if (details?.generateBarcode && details.generateBarcode.toUpperCase() === qN) return true;
    }

    return false;
  };

  const isOrderLevelMatch = (item: (typeof mappedResults)[0], query: string): boolean => {
    const qN = query.trim().toUpperCase();
    if (!qN) return false;

    const orderNum = (item.orderNumber || "").trim().toUpperCase();
    const pdfInv = (item.pdfInvoice || "").trim().toUpperCase();
    const zplInv = (item.zplInvoice || "").trim().toUpperCase();
    const awb = (item.awb || "").trim().toUpperCase();

    if (orderNum && (orderNum === qN || (qN.length >= 8 && orderNum.includes(qN)))) return true;
    if (pdfInv && pdfInv !== "N/A" && pdfInv !== "NOT FOUND IN PDF" && (pdfInv === qN || (qN.length >= 6 && pdfInv.includes(qN)))) return true;
    if (zplInv && zplInv !== "N/A" && zplInv !== "NOT FOUND IN ZPL" && (zplInv === qN || (qN.length >= 6 && zplInv.includes(qN)))) return true;
    if (awb && awb !== "N/A" && (awb === qN || (qN.length >= 8 && awb.includes(qN)))) return true;

    return false;
  };

  const doesOrderMatchQuery = (item: (typeof mappedResults)[0], query: string): boolean => {
    const qL = query.trim().toLowerCase();
    if (!qL) return false;

    if (isOrderLevelMatch(item, query)) return true;

    const reqs = orderScanProgressRef.current.get(item.index) || buildOrderRequirements(item);
    if (reqs.some((r) => isReqMatch(r, query))) return true;

    const asinMatch = item.asin && item.asin.toLowerCase().includes(qL);
    const skuMatch = item.sellerSku && item.sellerSku.toLowerCase().includes(qL);
    return !!(asinMatch || skuMatch);
  };

  const enqueuePrint = useCallback(
    (item: (typeof mappedResults)[0]) => {
      // 1. Immediately and synchronously mark row as printed so any subsequent scans
      // (even within milliseconds) see this order as already printed!
      markRowsAsPrinted([item.index]);

      // 2. Immediately persist to AWB Scan database so direct barcode scan enters AWB Scan
      persistPrintedOrdersToAwbScan([item], true);

      // 3. Chain print execution to serialize printer calls (pass skipPersist: true since persist is already initiated)
      const printTask = printQueuePromiseRef.current
        .catch(() => { })
        .then(async () => {
          try {
            await executePrintForItems([item], true);
          } catch (err) {
            // If printing threw an error, unmark so the user can re-scan and retry
            unmarkRowsAsPrinted([item.index]);
            throw err;
          }
        });

      printQueuePromiseRef.current = printTask;
      return printTask;
    },
    [markRowsAsPrinted, persistPrintedOrdersToAwbScan, unmarkRowsAsPrinted, executePrintForItems]
  );

  const handleAutoPrintSearch = async (query: string) => {
    const q = query.trim();
    if (!q) return;

    if (modalMissingAsins.length > 0) {
      toast.error(`Scanning locked: ${modalMissingAsins.length} ASIN(s) are missing Seller SKU. Please resolve SKUs first.`);
      setIsMissingSkuModalOpen(true);
      return;
    }

    // Immediately clear input field to prevent duplicate scans from trailing Enter/carriage return
    setAutoPrintQuery("");
    autoPrintInputRef.current?.focus();

    // 1. Find all matched orders in the uploaded dataset matching query q
    const allMatchingOrders = mappedResults.filter((item) => item.isMatch && doesOrderMatchQuery(item, q));

    if (allMatchingOrders.length === 0) {
      toast.error(`No matching order found for "${query}"`);
      return;
    }

    // 2. Enforce active Order Composition Filter (single_quantity, multiple_asin, multiple_pieces)
    const candidateOrders = allMatchingOrders.filter(
      (item) => getOrderTypeForItem(item) === orderTypeFilter
    );

    if (candidateOrders.length === 0) {
      // Scanned item exists in batch but NOT in the active filter mode
      const otherTypes = Array.from(
        new Set(allMatchingOrders.map((item) => getOrderTypeForItem(item)))
      ).map(getOrderTypeLabel);

      toast.warning(
        `Only ${getOrderTypeLabel(orderTypeFilter)} orders allowed in this mode! Scanned item belongs to a ${otherTypes.join(" / ")} order.`,
        { id: "order-type-mismatch", duration: 6000 }
      );
      return;
    }

    // 3. Filter candidate orders to unprinted ones
    const unprintedCandidates = candidateOrders.filter(
      (item) => !printedRowsRef.current.has(item.index)
    );

    if (unprintedCandidates.length === 0) {
      const otherUnprintedOrders = allMatchingOrders.filter(
        (item) => !printedRowsRef.current.has(item.index) && getOrderTypeForItem(item) !== orderTypeFilter
      );

      if (otherUnprintedOrders.length > 0) {
        const otherTypes = Array.from(
          new Set(otherUnprintedOrders.map((item) => getOrderTypeForItem(item)))
        ).map(getOrderTypeLabel);

        toast.warning(
          `All ${candidateOrders.length} ${getOrderTypeLabel(orderTypeFilter)} order(s) for "${query}" have already been printed! (Item also exists in ${otherTypes.join(" / ")} - switch filter to process).`,
          { id: "auto-print", duration: 6000 }
        );
        return;
      }

      const totalOrdersCount = allMatchingOrders.length;
      toast.error(
        `All ${totalOrdersCount} order(s) for "${query}" have already been scanned and printed! Re-scanning is not allowed. To reprint or print again, select the order from the table.`,
        { id: "all-scanned-error", duration: 6000 }
      );
      return;
    }

    // 4. Check if any unprinted candidate order is currently in-progress (partially scanned)
    let targetItem: (typeof mappedResults)[0] | undefined;
    let seqNotice = "";

    const unprintedIndexes = new Set(unprintedCandidates.map((c) => c.index));
    const inProgressEntries = Array.from(orderScanProgressRef.current.entries()).filter(
      ([index, reqs]) => {
        if (!unprintedIndexes.has(index)) return false;
        const hasScanned = reqs.some((r) => r.scannedQty > 0);
        const hasRemaining = reqs.some((r) => r.scannedQty < r.requiredQty);
        return hasScanned && hasRemaining;
      }
    );

    // Prioritize in-progress candidate order if scanned query matches its remaining requirement or order ID
    for (const [inProgIdx, reqs] of inProgressEntries) {
      const item = mappedResults.find((m) => m.index === inProgIdx);
      if (!item) continue;

      const matchesRemainingReq = reqs.some(
        (r) => r.scannedQty < r.requiredQty && isReqMatch(r, q)
      );
      const matchesAnyReq = reqs.some((r) => isReqMatch(r, q));
      const matchesOrderId = isOrderLevelMatch(item, q);

      if (matchesRemainingReq || matchesAnyReq || matchesOrderId) {
        targetItem = item;
        break;
      }
    }

    // 5. If no in-progress candidate matched, pick via deterministic FIFO sorting by index ascending
    if (!targetItem) {
      unprintedCandidates.sort((a, b) => a.index - b.index);
      targetItem = unprintedCandidates[0];
      const remainingAfterThis = unprintedCandidates.length - 1;
      seqNotice = "";
      if (candidateOrders.length > 1) {
        const currentStep = candidateOrders.length - unprintedCandidates.length + 1;
        seqNotice = `Printed ${currentStep} of ${candidateOrders.length} (${remainingAfterThis} remaining)`;
      }
    }

    if (!targetItem) {
      toast.error(`No matching order found for "${query}"`);
      return;
    }

    // 3. Retrieve or initialize requirement list for this order
    let reqs = orderScanProgressRef.current.get(targetItem.index);
    if (!reqs) {
      reqs = buildOrderRequirements(targetItem);
      orderScanProgressRef.current.set(targetItem.index, reqs);
      syncScanProgressStorage();
    }

    const orderType = getOrderTypeForItem(targetItem);

    // 4. If single quantity order, immediately print
    if (orderType === "single_quantity") {
      orderScanProgressRef.current.delete(targetItem.index);
      syncScanProgressStorage();
      try {
        await enqueuePrint(targetItem);
        if (seqNotice) {
          toast.info(`${seqNotice} • Customer: ${cleanCustomerName(targetItem.customer)}`, {
            duration: 4000,
          });
        }
      } catch (err) {
        console.error("Auto print error for single_quantity item:", err);
      }
      setTimeout(() => {
        autoPrintInputRef.current?.focus();
        autoPrintInputRef.current?.select();
      }, 50);
      return;
    }

    // 5. For multiple_asin and multiple_pieces:
    // If user scanned an order-level identifier (Invoice #, Order ID, AWB) directly:
    const isOrderScan = isOrderLevelMatch(targetItem, q);
    if (isOrderScan) {
      const orderTotalReq = reqs[0]?.orderTotalRequired;
      const totalRequired = orderTotalReq
        ? Math.max(orderTotalReq, reqs.reduce((sum, r) => sum + r.requiredQty, 0))
        : reqs.reduce((sum, r) => sum + r.requiredQty, 0);
      const totalScanned = reqs.reduce((sum, r) => sum + r.scannedQty, 0);
      const allScanned = reqs.every((r) => r.scannedQty >= r.requiredQty) && totalScanned >= totalRequired;
      if (allScanned) {
        orderScanProgressRef.current.delete(targetItem.index);
        syncScanProgressStorage();
        try {
          await enqueuePrint(targetItem);
          if (seqNotice) {
            toast.info(`Sequential Print (${seqNotice}): Customer ${cleanCustomerName(targetItem.customer)}`, {
              duration: 4000,
            });
          }
        } catch (err) {
          console.error("Auto print error for order-level item:", err);
        }
        setTimeout(() => {
          autoPrintInputRef.current?.focus();
          autoPrintInputRef.current?.select();
        }, 50);
        return;
      } else {
        // Invoice scanned, but not all Seller SKUs/pieces are scanned yet -> block print!
        const getReqSellerSku = (r: OrderItemRequirement): string => {
          if (r.sku && r.sku !== "N/A" && r.sku !== "-") return r.sku;
          if (r.asin && r.asin !== "N/A") {
            const mapped = asinToSkuMap.get(r.asin) || asinToSkuMap.get(r.asin.toUpperCase());
            if (mapped && mapped !== "N/A" && mapped !== "-") return mapped;
          }
          return r.asin !== "N/A" ? r.asin : "SKU";
        };

        const totalRequired = reqs.reduce((sum, r) => sum + r.requiredQty, 0);
        const totalScanned = reqs.reduce((sum, r) => sum + r.scannedQty, 0);

        toast.warning(
          `Scan items first (${totalScanned}/${totalRequired} scanned)`,
          { duration: 4000 }
        );
        return;
      }
    }

    const getReqSellerSku = (r: OrderItemRequirement): string => {
      if (r.sku && r.sku !== "N/A" && r.sku !== "-") return r.sku;
      if (r.asin && r.asin !== "N/A") {
        const mapped = asinToSkuMap.get(r.asin) || asinToSkuMap.get(r.asin.toUpperCase());
        if (mapped && mapped !== "N/A" && mapped !== "-") return mapped;
      }
      return r.asin !== "N/A" ? r.asin : "SKU";
    };

    const orderTotalReq = reqs[0]?.orderTotalRequired;
    const totalRequired = orderTotalReq
      ? Math.max(orderTotalReq, reqs.reduce((sum, r) => sum + r.requiredQty, 0))
      : reqs.reduce((sum, r) => sum + r.requiredQty, 0);
    const currentTotalScanned = reqs.reduce((sum, r) => sum + r.scannedQty, 0);

    // 6. User scanned an ASIN / SKU / Barcode:
    // Find requirement matching query (preferring one that still needs scans)
    let matchingReq = reqs.find((r) => r.scannedQty < r.requiredQty && isReqMatch(r, q));

    if (!matchingReq) {
      matchingReq = reqs.find((r) => isReqMatch(r, q));
    }

    if (!matchingReq) {
      toast.error(`No match: "${q}"`);
      return;
    }

    // Check if this specific item is already fully scanned (unless legacy multi-ASIN flexible total still has remaining pieces)
    const allowFlexibleLegacyScan = Boolean(orderTotalReq && currentTotalScanned < totalRequired);
    if (matchingReq.scannedQty >= matchingReq.requiredQty && !allowFlexibleLegacyScan) {
      const totalScanned = currentTotalScanned;
      const currentItemSku = getReqSellerSku(matchingReq);

      toast.info(
        `Already scanned: ${currentItemSku} (${totalScanned}/${totalRequired})`,
        { duration: 3500 }
      );
      return;
    }

    // Record the scan for this requirement and trigger instant table re-render
    matchingReq.scannedQty++;
    syncScanProgressStorage();
    setScanProgressTick((t) => t + 1);

    const remainingReqs = reqs.filter((r) => r.scannedQty < r.requiredQty);
    const totalScanned = reqs.reduce((sum, r) => sum + r.scannedQty, 0);

    // If items still remain, do NOT print -> show short scanned toast
    if (remainingReqs.length > 0 || totalScanned < totalRequired) {
      const scannedLabel = getReqSellerSku(matchingReq);
      toast.success(
        `Scanned: ${scannedLabel} (${totalScanned}/${totalRequired})`,
        { duration: 3500 }
      );
      return;
    }

    // ALL items/pieces for this order have been scanned!
    toast.success(
      `Scanned (${totalScanned}/${totalRequired}) — Printing...`,
      { duration: 3000 }
    );

    // Clear progress for completed order
    orderScanProgressRef.current.delete(targetItem.index);
    syncScanProgressStorage();

    // Trigger print
    try {
      await enqueuePrint(targetItem);
      if (seqNotice) {
        toast.info(`Sequential Print (${seqNotice}): Customer ${cleanCustomerName(targetItem.customer)}`, {
          duration: 4000,
        });
      }
    } catch (err) {
      console.error("Auto print error for multi-item order:", err);
    }
    setTimeout(() => {
      autoPrintInputRef.current?.focus();
      autoPrintInputRef.current?.select();
    }, 50);
  };

  if (!summary || results.length === 0) {
    return (
      <div className="rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-12 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#FFF9EC] dark:bg-[#1A160E] border border-[#E8C16D]/30 text-[#B88728] dark:text-[#E8C16D]">
          <AlertTriangle className="h-8 w-8" />
        </div>
        <h3 className="text-xl font-bold text-[#0A0E1A] dark:text-white">No Processed Order Data Found</h3>
        <p className="mx-auto mt-2 mb-6 max-w-md text-sm text-slate-500 dark:text-slate-400">
          Please upload both Amazon PDF and ZPL files to run conversion and verification.
        </p>
        <Button
          type="button"
          onClick={handleReset}
          className="mx-auto rounded-2xl border-transparent bg-[#E8C16D] text-[#0A0E1A] font-bold hover:bg-[#d4af5a]"
        >
          Go to File Upload
        </Button>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="flex flex-col gap-6">
      {/* ===================================================== */}
      {/* AMAZON ORDER VERIFICATION RESULTS SECTION */}
      {/* ===================================================== */}
      <div className="shrink-0 rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
            <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
              <CheckCircle2 className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black tracking-tight text-[#0A0E1A] dark:text-white">
                Amazon Order Process Results
              </h1>

              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                Files: <strong className="text-slate-800 dark:text-slate-200">{summary.pdfFileName}</strong> &{" "}
                <strong className="text-slate-800 dark:text-slate-200">{summary.zplFileName}</strong>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex h-11 sm:h-12 w-full sm:w-auto items-center justify-center gap-2 rounded-2xl border border-[#E8C16D]/60 dark:border-white/[0.15] bg-[#FEFAEE] dark:bg-[#080B11] px-4 sm:px-5 text-xs sm:text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] transition-all hover:bg-[#FDF2D1] hover:border-[#E8C16D] hover:text-[#4A3514] dark:hover:bg-[#E8C16D] dark:hover:text-[#0A0E1A] ring-1 ring-[#E8C16D]/20 dark:ring-0 cursor-pointer"
            >
              <RotateCcw size={16} />
              New Batch
            </button>
          </div>
        </div>

        {activeHistoryBatchId && (
          <PackingComplete
            batchId={activeHistoryBatchId}
            allPrinted={summary.matchedCount > 0 && remainingMatchedCount === 0}
          />
        )}
        {!activeHistoryBatchId && historySyncStatus === "syncing" && (
          <p className="mt-3 text-xs text-slate-500">Saving batch…</p>
        )}
        {/* Persistent Warning Banner if any Seller SKU is missing */}
        {modalMissingAsins.length > 0 && (
          <div className="mt-5 rounded-2xl border border-rose-300 dark:border-rose-900/50 bg-rose-50/90 dark:bg-rose-950/30 p-4 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400">
                <ShieldAlert className="h-5 w-5 animate-pulse" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-rose-900 dark:text-rose-200">
                  Strict Guard Active: {modalMissingAsins.length} ASIN(s) Missing Seller SKU
                </h4>
                <p className="text-xs text-rose-700 dark:text-rose-300">
                  Order dispatch and label printing are locked until all Seller SKUs are mapped in Products.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsMissingSkuModalOpen(true)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-2xl border border-[#0A0E1A] dark:border-white/[0.15] bg-[#0A0E1A] dark:bg-[#080B11] hover:bg-[#E8C16D] hover:text-[#0A0E1A] hover:border-[#E8C16D] px-4 py-2.5 text-xs font-bold text-[#E8C16D] shadow-sm transition active:scale-95 cursor-pointer"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>Resolve Missing SKUs ({modalMissingAsins.length})</span>
            </button>
          </div>
        )}

        {/* =================================================== */}
        {/* STATS CARDS */}
        {/* =================================================== */}
        <ComparisonSummaryCards
          summary={summary}
          printedCount={printedRows.size}
          remainingMatchedCount={remainingMatchedCount}
          unmatchedPdfCount={unmatchedPdfCount}
          unmatchedZplCount={unmatchedZplCount}
          onSelectPdfType={setSelectedPdfType}
          onTabChange={(tab) => {
            setActiveTab(tab);
            if (tab === "table") setPage(1);
          }}
          onDownloadUnprintedExcel={handleDownloadUnprintedExcel}
          onDownloadPrintedExcel={handleDownloadPrintedExcel}
        />
      </div>

      {/* ===================================================== */}
      {/* LOWER SECTION: TOP CONTROLS & TABLE TOOLBAR & VIEWS */}
      {/* ===================================================== */}
      <div
        className="flex flex-col gap-3 sm:gap-4 flex-1 min-h-0"
        style={{
          height: isDesktop && targetHeight && activeTab === "pdf" ? `${targetHeight}px` : undefined,
          maxHeight: isDesktop && targetHeight ? `${targetHeight}px` : undefined,
        }}
      >
        {/* ===================================================== */}
        {/* TOP CONTROLS & TABLE TOOLBAR: UNIFIED 2-COLUMN ALIGNMENT */}
        {/* ===================================================== */}
        <div ref={row1Ref} className="shrink-0 grid grid-cols-1 md:grid-cols-[auto_1fr] xl:grid-cols-[1fr_auto] gap-x-3 gap-y-3 items-center">
          {/* ROW 1 LEFT: Matched Orders Tab & Unified PDF View Selector */}
          <div className="grid grid-cols-1 min-[375px]:grid-cols-2 md:flex md:items-center gap-2 sm:gap-3 w-full justify-start">
            <button
              type="button"
              onClick={() => {
                setActiveTab("table");
                setPage(1);
              }}
              className={`inline-flex h-11 sm:h-12 w-full md:w-auto md:min-w-[160px] xl:min-w-[180px] px-3 sm:px-5 items-center justify-center gap-2 rounded-2xl border text-xs sm:text-sm font-bold transition-all duration-200 shrink-0 cursor-pointer whitespace-nowrap ${activeTab === "table"
                  ? "border-transparent bg-[#E8C16D] text-[#0A0E1A] shadow-xs"
                  : "border-[#E8C16D]/60 dark:border-white/[0.15] bg-[#FEFAEE] dark:bg-[#080B11] text-[#6A4D1D] dark:text-[#E8C16D] hover:bg-[#FDF2D1] hover:border-[#E8C16D] hover:text-[#4A3514] dark:hover:bg-[#E8C16D] dark:hover:text-[#0A0E1A]"
                }`}
            >
              Matched Orders ({showPrinted ? summary.matchedCount : remainingMatchedCount})
            </button>

            {/* Unified PDF Viewer Dropdown Selector (Matched, All ZPL, Original, Unmatched PDF, Unmatched ZPL) */}
            <div
              className={`w-full md:w-64 xl:w-80 transition-all outline-none rounded-2xl shrink-0 min-w-0 ${activeTab === "pdf" ? "ring-2 ring-[#E8C16D] shadow-xs" : ""
                }`}
              onClick={() => {
                if (activeTab !== "pdf") {
                  setActiveTab("pdf");
                }
              }}
            >
              <ReactSelect
                borderRadius={16}
                options={pdfViewOptions}
                value={
                  pdfViewOptions.find((opt) => opt.value === selectedPdfType) ??
                  pdfViewOptions[0]
                }
                onChange={(opt) => {
                  if (opt?.value) {
                    setSelectedPdfType(opt.value as AmazonPdfViewType);
                    setActiveTab("pdf");
                  }
                }}
                height={48}
                {...selectThemeStyles}
              />
            </div>
          </div>

          {/* ROW 1 RIGHT: Instant Auto-Print Search Bar (Starts EXACTLY where Single Quantity Dropdown starts) */}
          <div className="w-full min-w-0 xl:min-w-[480px]">
            <div className="group relative flex items-center gap-2.5 rounded-2xl border-2 border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] px-3.5 sm:px-4 py-2 sm:py-2.5 shadow-xs transition-all w-full h-11 sm:h-12 focus-within:ring-2 focus-within:ring-[#E8C16D]/30">
              <div className="grid h-6 w-6 place-items-center rounded-md bg-[#FAF0D4] dark:bg-[#251E11] text-[#B88728] dark:text-[#E8C16D] shrink-0 border border-[#E8C16D]/40">
                <Zap className="h-3.5 w-3.5 animate-pulse" />
              </div>
              <input aria-label="Input field"
                ref={autoPrintInputRef}
                type="text"
                autoFocus
                placeholder={
                  orderTypeFilter === "single_quantity"
                    ? "Scan Single Quantity ASIN, Order ID, or AWB to print..."
                    : orderTypeFilter === "multiple_asin"
                      ? "Scan Multiple ASIN items to print..."
                      : "Scan Multiple Pieces items to print..."
                }
                value={autoPrintQuery}
                onChange={(e) => {
                  const val = e.target.value;
                  setAutoPrintQuery(val);
                  if (autoScanTimerRef.current) {
                    clearTimeout(autoScanTimerRef.current);
                  }
                  const trimmed = val.trim();
                  if (trimmed.length >= 10) {
                    autoScanTimerRef.current = setTimeout(() => {
                      const currentInput = autoPrintInputRef.current?.value.trim();
                      if (currentInput && currentInput === trimmed) {
                        autoPrintInputRef.current?.select();
                        handleAutoPrintSearch(currentInput);
                      }
                    }, 180);
                  }
                }}
                onFocus={(e) => e.target.select()}
                onClick={(e) => e.currentTarget.select()}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    if (autoScanTimerRef.current) {
                      clearTimeout(autoScanTimerRef.current);
                    }
                    const raw = e.currentTarget.value.trim() || autoPrintQuery.trim();
                    if (raw) {
                      autoPrintInputRef.current?.select();
                      handleAutoPrintSearch(raw);
                    }
                  }
                }}
                className="w-full bg-transparent text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 placeholder:font-normal outline-none"
              />
              {autoPrintQuery ? (
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setAutoPrintQuery("");
                    setTimeout(() => {
                      autoPrintInputRef.current?.focus();
                    }, 10);
                  }}
                  onClick={() => {
                    setAutoPrintQuery("");
                    autoPrintInputRef.current?.focus();
                  }}
                  className="grid h-5 w-5 place-items-center rounded-full text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 transition cursor-pointer shrink-0"
                  title="Clear scanner input"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>
          </div>

          {/* FULL WIDTH DIVIDER BETWEEN ROW 1 (Tabs/Scan) AND ROW 2 (Filters/Actions) */}
          <div className="col-span-full border-b border-[#E7E0D2] dark:border-white/[0.08] my-0.5" />

          {/* ROW 2 (Rendered when activeTab === "table") */}
          {activeTab === "table" && (
            <div className="col-span-full grid grid-cols-2 md:grid-cols-4 xl:flex xl:items-center xl:justify-between gap-2 sm:gap-2.5 w-full">
              {/* Search Box */}
              <SearchBar
                value={searchQuery}
                onChange={(val) => {
                  setSearchQuery(val);
                  setPage(1);
                }}
                placeholder="Search Order ID, Invoice #, ASIN, AWB, Customer..."
                ariaLabel="Search Order ID, Invoice #, ASIN, AWB, Customer"
                className="col-span-2 md:col-span-2 xl:flex-1 min-w-0"
              />

              {/* Connected Printer Selection Dropdown */}
              <div className="col-span-1 md:col-span-1 xl:w-48 shrink-0 min-w-0">
                <ReactSelect
                  borderRadius={16}
                  options={printerOptions}
                  value={
                    printerOptions.find((opt) => opt.value === selectedPrinter) ??
                    (selectedPrinter ? { label: selectedPrinter, value: selectedPrinter } : null)
                  }
                  onChange={(opt) => {
                    if (opt?.value) {
                      setSelectedPrinter(opt.value);
                      if (typeof window !== "undefined") {
                        localStorage.setItem("amazon_selected_printer", opt.value);
                        localStorage.setItem("lastUsedPrinter", opt.value);
                      }
                      lastVerifiedPrinterRef.current = {
                        printerName: opt.value,
                        timestamp: Date.now(),
                      };
                    }
                  }}
                  placeholder={
                    availablePrinters.length === 0
                      ? "No Printers Found"
                      : "Select Printer"
                  }
                  height={48}
                  {...selectThemeStyles}
                />
              </div>

              {/* Order Composition Filter Select Dropdown (Single Quantity) */}
              <div className="col-span-1 md:col-span-1 xl:w-52 shrink-0 min-w-0">
                <ReactSelect
                  borderRadius={16}
                  options={orderTypeOptions}
                  value={
                    orderTypeOptions.find((opt) => opt.value === orderTypeFilter) ??
                    orderTypeOptions[0]
                  }
                  onChange={(opt) => {
                    if (opt?.value) {
                      setOrderTypeFilter(opt.value as AmazonOrderTypeFilter);
                      setPage(1);
                    }
                  }}
                  height={48}
                  {...selectThemeStyles}
                />
              </div>

              {/* Action Buttons */}
              <div className="col-span-2 md:col-span-4 grid grid-cols-2 min-[375px]:flex min-[375px]:items-center gap-2 w-full xl:w-auto xl:justify-end">

                {missingSkuItems.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setIsMissingSkuModalOpen(true)}
                    className="inline-flex h-11 sm:h-12 flex-1 sm:flex-initial items-center justify-center rounded-2xl border border-red-200 dark:border-red-900/40 bg-red-50 dark:bg-red-950/40 hover:bg-red-100 dark:hover:bg-red-950/60 text-red-600 dark:text-red-400 px-3.5 sm:px-4 text-xs sm:text-sm font-bold transition-all shadow-xs active:scale-[0.98] cursor-pointer"
                    title="Click to view ASINs missing Seller SKU in database"
                  >
                    <span className="whitespace-nowrap">Missing Sku ({missingSkuItems.length})</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={isMappingsLoading || isGeneratingPicklist}
                  onClick={handleGeneratePicklist}
                  className={`inline-flex h-11 sm:h-12 flex-1 min-w-0 xl:flex-initial px-2.5 sm:px-4 items-center justify-center gap-1.5 rounded-2xl border text-xs sm:text-sm font-bold transition-all shadow-xs active:scale-[0.98] ${isMappingsLoading || isGeneratingPicklist
                      ? "cursor-not-allowed border-[#E8C16D]/30 bg-[#FEFAEE]/60 text-[#6A4D1D]/60 dark:border-[#0A0E1A]/40 dark:bg-[#0A0E1A]/60 dark:text-[#E8C16D]/60"
                      : "cursor-pointer border-[#E8C16D]/60 dark:border-white/[0.15] bg-[#FEFAEE] dark:bg-[#080B11] text-[#6A4D1D] dark:text-[#E8C16D] hover:border-[#E8C16D] hover:bg-[#FDF2D1] hover:text-[#4A3514] dark:hover:bg-[#E8C16D] dark:hover:text-[#0A0E1A] ring-1 ring-[#E8C16D]/20 dark:ring-0"
                    }`}
                  title={
                    isMappingsLoading || isGeneratingPicklist
                      ? "Preparing SKU mappings for picklist..."
                      : "Download Excel picklist (2-column 40 left / 40 right A4 layout)"
                  }
                >
                  {isMappingsLoading || isGeneratingPicklist ? (
                    <>
                      <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#E8C16D]" />
                      <span className="whitespace-nowrap">Generating Picklist...</span>
                    </>
                  ) : (
                    <>
                      <FileText className="h-4 w-4 shrink-0" />
                      <span className="truncate">
                        Picklist {selectedRows.size > 0 ? `(${selectedRows.size})` : `(All ${allPicklistOrders.length})`}
                      </span>
                    </>
                  )}
                </button>

                {printedRows.size > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowPrinted((prev) => !prev);
                      setPage(1);
                      setSelectedRows(new Set());
                    }}
                    className={`inline-flex h-11 sm:h-12 flex-1 min-w-0 xl:flex-initial items-center justify-center gap-1.5 rounded-2xl border px-2.5 sm:px-4 text-xs sm:text-sm font-bold transition-all shadow-xs active:scale-[0.98] cursor-pointer ${showPrinted
                        ? "border-emerald-300 dark:border-emerald-800/50 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950/60"
                        : "border-[#E8C16D] dark:border-[#E8C16D]/60 bg-[#FFF9EC] dark:bg-[#1A160E] text-[#0A0E1A] dark:text-[#E8C16D] hover:bg-[#FFF3D6] dark:hover:bg-[#251E11] ring-2 ring-[#E8C16D]/30"
                      }`}
                    title={showPrinted ? "Return to unprinted orders" : "View only already printed orders"}
                  >
                    {showPrinted ? (
                      <>
                        <EyeOff className="h-4 w-4 shrink-0" />
                        <span className="truncate">Back to Unprinted ({unprintedInCurrentTypeCount})</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span className="truncate">Show Printed ({printedInCurrentTypeCount > 0 ? printedInCurrentTypeCount : printedRows.size})</span>
                      </>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  disabled={selectedRows.size === 0}
                  onClick={handlePrintSelected}
                  className={`col-span-2 min-[375px]:col-span-1 inline-flex h-11 sm:h-12 flex-1 xl:flex-initial px-4 sm:px-5 items-center justify-center gap-1.5 rounded-2xl border text-xs sm:text-sm font-bold transition-all shadow-xs active:scale-[0.98] ${selectedRows.size > 0
                      ? "cursor-pointer border-transparent bg-[#E8C16D] hover:bg-[#d4af5a] text-[#0A0E1A]"
                      : "cursor-not-allowed border-[#E8C16D]/40 bg-[#E8C16D]/25 dark:bg-[#E8C16D]/15 text-[#0A0E1A]/60 dark:text-[#E8C16D]/40"
                    }`}
                >
                  <Printer className="h-4 w-4 shrink-0" />
                  <span className="whitespace-nowrap">Print {selectedRows.size > 0 ? `(${selectedRows.size})` : ""}</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* ===================================================== */}
        {/* TAB 1: COMPARISON TABLE VIEW (TABLE & PAGINATION) */}
        {/* ===================================================== */}
        {activeTab === "table" && (
          <div className="flex-1 min-h-0 flex flex-col gap-3">

            {/* Active "Show Printed Only" Banner Indicator */}
            {showPrinted && (
              <div className="shrink-0 flex items-center justify-between rounded-2xl border border-emerald-200 dark:border-emerald-800/40 bg-emerald-50/90 dark:bg-emerald-950/30 px-4 py-3 text-xs sm:text-sm text-emerald-900 dark:text-emerald-200 shadow-xs">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className="font-bold">
                    Viewing Printed Orders Only ({filteredResults.length})
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400 hidden sm:inline">
                    — Displaying only orders that have already been printed.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowPrinted(false);
                    setPage(1);
                    setSelectedRows(new Set());
                  }}
                  className="font-bold underline underline-offset-4 hover:opacity-80 cursor-pointer text-xs ml-2 shrink-0 text-emerald-700 dark:text-emerald-400"
                >
                  Back to Unprinted ({unprintedInCurrentTypeCount})
                </button>
              </div>
            )}

            {/* =================================================== */}
            {/* MOBILE VIEW: RESPONSIVE ORDER CARDS (< 768px) */}
            {/* =================================================== */}
            <div className="space-y-3 md:hidden">
              {/* Mobile Select All Bar */}
              <div className="flex items-center justify-between rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#0A0E1A] dark:bg-[#080B11] p-3 text-xs font-bold text-white shadow-xs">
                <label className="flex items-center gap-2 cursor-pointer">
                  <Checkbox
                    checked={allPageSelected}
                    onCheckedChange={toggleAllPage}
                  />
                  <span>Select All Page ({paginatedResults.length})</span>
                </label>
                <span className="text-[#E8C16D] font-bold">
                  {selectedRows.size} Selected
                </span>
              </div>

              {paginatedResults.length === 0 ? (
                <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-6 sm:p-8 text-center text-xs text-slate-500 dark:text-slate-400 shadow-sm space-y-2">
                  <p>
                    {showPrinted
                      ? "No printed orders match your current search or filter."
                      : printedRows.size > 0
                        ? `All matched orders in this view have been printed! (${printedInCurrentTypeCount} printed)`
                        : "No orders match your current search or filter."}
                  </p>
                  {printedRows.size > 0 && !showPrinted ? (
                    <button
                      type="button"
                      onClick={() => {
                        setShowPrinted(true);
                        setPage(1);
                        setSelectedRows(new Set());
                      }}
                      className="font-bold text-[#B88728] dark:text-[#E8C16D] underline underline-offset-4 hover:opacity-80 cursor-pointer"
                    >
                      View printed orders ({printedInCurrentTypeCount > 0 ? printedInCurrentTypeCount : printedRows.size})
                    </button>
                  ) : showPrinted ? (
                    <button
                      type="button"
                      onClick={() => {
                        setShowPrinted(false);
                        setPage(1);
                        setSelectedRows(new Set());
                      }}
                      className="font-bold text-[#B88728] dark:text-[#E8C16D] underline underline-offset-4 hover:opacity-80 cursor-pointer"
                    >
                      Return to unprinted orders ({unprintedInCurrentTypeCount})
                    </button>
                  ) : null}
                </div>
              ) : (
                paginatedResults.map((item) => (
                  <div
                    key={item.index}
                    className={`rounded-2xl border p-3.5 sm:p-4 shadow-sm transition-all space-y-2.5 ${selectedRows.has(item.index)
                        ? "border-[#E8C16D] bg-[#FFF9EC]/40 dark:bg-[#1A160E]/50 ring-1 ring-[#E8C16D]"
                        : "border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0B0F17] hover:border-[#E8C16D]/40"
                      }`}
                  >
                    {/* Card Header */}
                    <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/[0.06] pb-2">
                      <label className="flex items-center gap-2 cursor-pointer min-w-0 flex-1">
                        <Checkbox
                          checked={selectedRows.has(item.index)}
                          onCheckedChange={(checked) =>
                            handleSelectRow(item.index, Boolean(checked))
                          }
                        />
                        <span className="font-mono text-xs font-bold text-[#0A0E1A] dark:text-white truncate">
                          {item.orderNumber}
                        </span>
                      </label>

                      <div className="flex items-center gap-1.5 shrink-0 ml-2">
                        <span className="rounded-lg bg-amber-100/80 dark:bg-amber-950/40 px-2 py-0.5 text-[10px] font-bold text-amber-900 dark:text-amber-300 uppercase tracking-wider border border-amber-200/60 dark:border-amber-900/40">
                          {getOrderTypeLabel(getOrderTypeForItem(item))}
                        </span>
                      </div>
                    </div>

                    {/* Card Detail Grid (Symmetrical 2x2 with full-width top & bottom) */}
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      {/* Invoices */}
                      <div className="col-span-2 rounded-xl bg-[#FAF8F5] dark:bg-white/[0.02] border border-[#E7E0D2]/60 dark:border-white/[0.06] p-2 space-y-0.5">
                        <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 block uppercase tracking-wider">
                          Invoice
                        </span>
                        {item.pdfInvoice && item.pdfInvoice !== "Not Found in PDF" ? (
                          <span className="font-bold text-blue-600 dark:text-blue-400 truncate block">
                            {item.pdfInvoice}
                          </span>
                        ) : item.zplInvoice &&
                          item.zplInvoice !== "Not Found in ZPL" &&
                          item.zplInvoice !== "N/A" ? (
                          <span className="font-bold text-blue-600 dark:text-blue-400 truncate block">
                            {item.zplInvoice}
                          </span>
                        ) : (
                          <span className="italic text-slate-400 dark:text-slate-500 text-[11px] block">
                            N/A
                          </span>
                        )}
                      </div>

                      {/* Seller SKU */}
                      <div className="rounded-xl bg-[#FAF8F5] dark:bg-white/[0.02] border border-[#E7E0D2]/60 dark:border-white/[0.06] p-2 space-y-0.5">
                        <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 block uppercase tracking-wider">
                          Seller SKU
                        </span>
                        <div className="break-all font-semibold text-slate-800 dark:text-slate-200">
                          {renderItemListCell(item.sellerSku)}
                        </div>
                      </div>

                      {/* ASIN */}
                      <div className="rounded-xl bg-[#FAF8F5] dark:bg-white/[0.02] border border-[#E7E0D2]/60 dark:border-white/[0.06] p-2 space-y-0.5">
                        <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 block uppercase tracking-wider">
                          ASIN
                        </span>
                        <div className="break-all font-semibold text-slate-800 dark:text-slate-200">
                          {renderItemListCell(item.asin)}
                        </div>
                      </div>

                      {/* AWB Tracking */}
                      <div className="rounded-xl bg-[#FAF8F5] dark:bg-white/[0.02] border border-[#E7E0D2]/60 dark:border-white/[0.06] p-2 space-y-0.5">
                        <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 block uppercase tracking-wider">
                          AWB Tracking
                        </span>
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-semibold text-slate-800 dark:text-slate-200 truncate block">
                            {item.awb || "N/A"}
                          </span>
                          {printedRows.has(item.index) && (
                            <span className="rounded-md bg-blue-50 dark:bg-blue-950/40 border border-blue-200/60 dark:border-blue-800/40 px-1.5 py-0.2 text-[9px] font-bold text-blue-700 dark:text-blue-300 inline-flex items-center gap-0.5 shrink-0">
                              <CheckCircle2 className="h-2.5 w-2.5" /> Printed
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Total Quantity */}
                      <div className="rounded-xl bg-[#FAF8F5] dark:bg-white/[0.02] border border-[#E7E0D2]/60 dark:border-white/[0.06] p-2 space-y-0.5">
                        <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 block uppercase tracking-wider">
                          Total Quantity
                        </span>
                        <span className="font-bold text-slate-800 dark:text-slate-200 truncate block">
                          {item.totalQuantity || 1} {item.totalQuantity === 1 ? "Piece" : "Pieces"}
                        </span>
                      </div>

                      {/* Customer */}
                      <div className="col-span-2 rounded-xl bg-[#FAF8F5] dark:bg-white/[0.02] border border-[#E7E0D2]/60 dark:border-white/[0.06] p-2 space-y-0.5">
                        <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 block uppercase tracking-wider">
                          Customer
                        </span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200 truncate block">
                          {cleanCustomerName(item.customer) || "N/A"}
                        </span>
                      </div>
                    </div>
                  </div>
                ))
              )}

              {/* Mobile Pagination */}
              <div className="md:hidden">
                <Pagination
                  page={currentPage}
                  totalPages={totalPages}
                  total={totalRecords}
                  limit={limit}
                  itemName="records"
                  variant="dark"
                  className="border border-[#E7E0D2] dark:border-white/[0.08] rounded-2xl bg-[#FEFAEE] dark:bg-none dark:bg-[#080B11] px-4 py-3"
                  onPageChange={setPage}
                  onLimitChange={(newLimit) => {
                    setLimit(newLimit);
                    setPage(1);
                  }}
                />
              </div>
            </div>

            {/* =================================================== */}
            {/* DESKTOP VIEW: FULL COMPARISON TABLE (>= 768px) */}
            {/* =================================================== */}
            <div className="hidden md:flex flex-col flex-1 min-h-0 overflow-hidden rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm">
              <div
                ref={tableContainerRef}
                className="w-full overflow-x-auto flex-1 min-h-0 max-h-[620px] lg:max-h-none overflow-y-auto custom-scrollbar"
                style={{ WebkitOverflowScrolling: "touch" }}
              >
                <table className="w-full min-w-[940px] lg:min-w-[1000px] border-collapse text-left font-sans relative">
                  <thead className="sticky top-0 z-10 bg-[#FEFAEE] dark:bg-[#080B11] dark:bg-[#080B11] text-xs sm:text-sm font-bold tracking-wider text-[#6A4D1D] dark:text-[#E8C16D] border-b border-[#F5E6BE] dark:border-white/[0.08] shadow-xs">
 <tr>
 <th className="w-12 min-w-[44px] px-3 sm:px-4 py-2.5 sm:py-3 text-left whitespace-nowrap">
 <div className="flex items-center justify-start">
 <Checkbox
 checked={allPageSelected}
 onCheckedChange={toggleAllPage}
 />
 </div>
 </th>
 <th className="w-36 min-w-[130px] px-3 sm:px-4 py-2.5 sm:py-3 text-left font-bold whitespace-nowrap">Invoices</th>
 <th className="w-44 min-w-[150px] px-3 sm:px-4 py-2.5 sm:py-3 text-left font-bold whitespace-nowrap">Amazon Order ID</th>
 <th className="w-44 min-w-[150px] px-3 sm:px-4 py-2.5 sm:py-3 text-left font-bold whitespace-nowrap">AWB Tracking</th>
 <th className="w-32 min-w-[120px] px-3 sm:px-4 py-2.5 sm:py-3 text-left font-bold whitespace-nowrap">ASIN</th>
 <th className="w-40 min-w-[140px] px-3 sm:px-4 py-2.5 sm:py-3 text-left font-bold whitespace-nowrap">Seller SKU</th>
 <th className="w-40 min-w-[130px] px-3 sm:px-4 py-2.5 sm:py-3 text-left font-bold whitespace-nowrap">Customer</th>
 {showPrinted && (
 <th className="w-28 min-w-[110px] px-3 sm:px-4 py-2.5 sm:py-3 text-center font-bold whitespace-nowrap">Wrong Pack</th>
 )}
 </tr>
 </thead>
                  <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06] bg-white dark:bg-[#0F1626] text-xs sm:text-sm font-sans">
                    {paginatedResults.length === 0 ? (
                      <tr>
                        <td colSpan={showPrinted ? 8 : 7} className="py-12 text-center text-slate-500 dark:text-slate-400">
                          <div className="flex flex-col items-center justify-center gap-2">
                            <CheckCircle2 className="h-8 w-8 text-emerald-500" />
                            <p className="font-bold text-[#0A0E1A] dark:text-white">
                              {showPrinted
                                ? "No printed orders match your current search or filter."
                                : printedRows.size > 0
                                  ? `All matched orders in this view have been printed! (${printedInCurrentTypeCount > 0 ? printedInCurrentTypeCount : printedRows.size} printed)`
                                  : "No orders match your current search or filter."}
                            </p>
                            {printedRows.size > 0 && !showPrinted ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setShowPrinted(true);
                                  setPage(1);
                                  setSelectedRows(new Set());
                                }}
                                className="text-xs font-bold text-[#B88728] dark:text-[#E8C16D] underline underline-offset-4 hover:opacity-80 cursor-pointer"
                              >
                                Click here to view printed orders ({printedInCurrentTypeCount > 0 ? printedInCurrentTypeCount : printedRows.size})
                              </button>
                            ) : showPrinted ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setShowPrinted(false);
                                  setPage(1);
                                  setSelectedRows(new Set());
                                }}
                                className="text-xs font-bold text-[#B88728] dark:text-[#E8C16D] underline underline-offset-4 hover:opacity-80 cursor-pointer"
                              >
                                Click here to return to unprinted orders ({unprintedInCurrentTypeCount})
                              </button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    ) : (
                      paginatedResults.map((item) => (
                        <tr
                          key={item.index}
                          className="transition hover:bg-[#FAF8F5] dark:hover:bg-white/[0.06]"
                        >
                          <td className="w-12 min-w-[44px] px-3 sm:px-4 py-3.5 text-left whitespace-nowrap">
                            <div className="flex items-center justify-start">
                              <Checkbox
                                checked={selectedRows.has(item.index)}
                                onCheckedChange={(checked) =>
                                  handleSelectRow(item.index, Boolean(checked))
                                }
                              />
                            </div>
                          </td>
                          <td className="w-36 min-w-[130px] px-3 sm:px-4 py-3.5 text-left font-medium whitespace-nowrap">
                            {item.isMatch ? (
                              item.pdfInvoice && item.pdfInvoice !== "Not Found in PDF" ? (
                                <div className="inline-flex items-center justify-start gap-1">
                                  <span className="font-semibold text-slate-900 dark:text-white">{item.pdfInvoice}</span>
                                  <CopyButton text={item.pdfInvoice} />
                                </div>
                              ) : item.zplInvoice &&
                                item.zplInvoice !== "Not Found in ZPL" &&
                                item.zplInvoice !== "N/A" ? (
                                <div className="inline-flex items-center justify-start gap-1">
                                  <span className="font-semibold text-slate-900 dark:text-white">{item.zplInvoice}</span>
                                  <CopyButton text={item.zplInvoice} />
                                </div>
                              ) : (
                                <span className="italic text-slate-400 dark:text-slate-500">N/A</span>
                              )
                            ) : item.zplInvoice === "Not Found in ZPL" ? (
                              <div className="flex flex-col items-start gap-1">
                                <div className="inline-flex items-center justify-start gap-1">
                                  <span className="font-semibold text-slate-900 dark:text-white">{item.pdfInvoice || "N/A"}</span>
                                  {item.pdfInvoice && item.pdfInvoice !== "N/A" && <CopyButton text={item.pdfInvoice} />}
                                </div>
                                <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-red-100 dark:bg-red-950/40 text-red-700 dark:text-red-300">
                                  Missing in ZPL
                                </span>
                              </div>
                            ) : (
                              <div className="flex flex-col items-start gap-1">
                                <div className="inline-flex items-center justify-start gap-1">
                                  <span className="font-semibold text-slate-900 dark:text-white">{item.zplInvoice || "N/A"}</span>
                                  {item.zplInvoice && item.zplInvoice !== "N/A" && <CopyButton text={item.zplInvoice} />}
                                </div>
                                <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300">
                                  Missing in PDF
                                </span>
                              </div>
                            )}
                          </td>
                          <td className="w-44 min-w-[150px] px-3 sm:px-4 py-3.5 text-left font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                            <div className="inline-flex items-center justify-start gap-1">
                              <span>{item.orderNumber}</span>
                              <CopyButton text={item.orderNumber} />
                            </div>
                          </td>
                          <td className="w-44 min-w-[150px] px-3 sm:px-4 py-3.5 text-left font-medium whitespace-nowrap">
                            <div className="flex items-center justify-start gap-1.5">
                              <div className="inline-flex items-center gap-1">
                                <span className="font-semibold text-slate-900 dark:text-white">{item.awb}</span>
                                <CopyButton text={item.awb} />
                              </div>
                              {printedRows.has(item.index) && (
                                <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 dark:bg-blue-950/40 border border-blue-200/60 dark:border-blue-800/40 px-2 py-0.5 text-[10px] font-bold text-blue-700 dark:text-blue-300">
                                  <CheckCircle2 className="h-3 w-3" /> Printed
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="w-32 min-w-[120px] px-3 sm:px-4 py-3.5 text-left font-medium text-slate-900 dark:text-white">
                            {item.items && item.items.length > 0 ? (
                              <div className="flex flex-col items-start justify-center gap-0.5 py-0.5">
                                {item.items.map((i, idx) => {
                                  const isNotLast = idx < (item.items?.length || 1) - 1;
                                  const displayAsin = i.asin !== "N/A" ? i.asin : "--";
                                  const activeReqs = orderScanProgressRef.current.get(item.index);
                                  const matchedReq = activeReqs?.find(
                                    (r) =>
                                      (i.asin && r.asin?.toUpperCase() === i.asin.toUpperCase()) ||
                                      (i.sku && r.sku?.toUpperCase() === i.sku.toUpperCase())
                                  );
                                  const isFullyScanned = Boolean(
                                    matchedReq && matchedReq.scannedQty >= matchedReq.requiredQty
                                  );
                                  const isPartialScanned = Boolean(
                                    matchedReq && matchedReq.scannedQty > 0 && matchedReq.scannedQty < matchedReq.requiredQty
                                  );
                                  const reqQty = matchedReq?.requiredQty ?? (i.qty || 1);
                                  return (
                                    <div
                                      key={idx}
                                      className="break-all sm:break-normal sm:whitespace-nowrap flex flex-wrap sm:flex-nowrap items-center justify-start gap-1"
                                    >
                                      <span
                                        className={
                                          isFullyScanned
                                            ? "font-bold text-emerald-600 dark:text-emerald-400"
                                            : isPartialScanned
                                              ? "font-semibold text-amber-600 dark:text-amber-400"
                                              : undefined
                                        }
                                      >
                                        {displayAsin}
                                      </span>
                                      {displayAsin !== "--" && <CopyButton text={displayAsin} />}
                                      {reqQty > 1 && (
                                        <span className="inline-flex items-center rounded bg-amber-100 dark:bg-amber-950/40 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-800 dark:text-amber-300">
                                          {reqQty} Pieces
                                        </span>
                                      )}
                                      {isFullyScanned && matchedReq && (
                                        <span className="inline-flex items-center gap-0.5 rounded bg-emerald-100 dark:bg-emerald-950/50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                                          ✓ {matchedReq.scannedQty}/{matchedReq.requiredQty}
                                        </span>
                                      )}
                                      {isPartialScanned && matchedReq && (
                                        <span className="inline-flex items-center rounded bg-blue-100 dark:bg-blue-950/50 px-1.5 py-0.5 text-[10px] font-bold text-blue-700 dark:text-blue-300">
                                          {matchedReq.scannedQty}/{matchedReq.requiredQty}
                                        </span>
                                      )}
                                      {isNotLast ? (
                                        <span className="font-bold text-slate-400 dark:text-slate-500 text-[11px] ml-1">/</span>
                                      ) : null}
                                    </div>
                                  );
                                })}
                              </div>
                            ) : (
                              <div className="flex flex-col items-start justify-center gap-0.5">
                                {renderItemListCell(item.asin)}
                                {(() => {
                                  const activeReqs = orderScanProgressRef.current.get(item.index);
                                  const totalS = activeReqs ? activeReqs.reduce((s, r) => s + r.scannedQty, 0) : 0;
                                  const totalR = activeReqs
                                    ? activeReqs.reduce((s, r) => s + r.requiredQty, 0)
                                    : item.totalQuantity || 1;
                                  return (
                                    <div className="flex flex-wrap items-center justify-start gap-1">
                                      {totalR > 1 && (
                                        <span className="inline-flex items-center rounded bg-amber-100 dark:bg-amber-950/40 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-800 dark:text-amber-300">
                                          {totalR} Pieces
                                        </span>
                                      )}
                                      {totalS > 0 && (
                                        <span
                                          className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-bold ${totalS >= totalR
                                              ? "bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300"
                                              : "bg-blue-100 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300"
                                            }`}
                                        >
                                          {totalS >= totalR ? `✓ ${totalS}/${totalR}` : `${totalS}/${totalR}`}
                                        </span>
                                      )}
                                    </div>
                                  );
                                })()}
                              </div>
                            )}
                          </td>
                          <td className="w-40 min-w-[140px] px-3 sm:px-4 py-3.5 text-left font-medium text-slate-900 dark:text-white">
                            <div className="flex flex-col items-start justify-center gap-0.5">
                              {item.items && item.items.length > 0 ? (
                                item.items.map((i, idx) => {
                                  const isNotLast = idx < (item.items?.length || 1) - 1;
                                  const dbSku = i.asin && i.asin !== "N/A" ? asinToSkuMap.get(i.asin.toUpperCase()) : undefined;
                                  const displaySku = dbSku && dbSku !== "N/A" && dbSku !== "-" ? dbSku : i.asin !== "N/A" ? i.asin : "UNKNOWN-SKU";
                                  const activeReqs = orderScanProgressRef.current.get(item.index);
                                  const matchedReq = activeReqs?.find(
                                    (r) =>
                                      (i.asin && r.asin?.toUpperCase() === i.asin.toUpperCase()) ||
                                      (displaySku && r.sku?.toUpperCase() === displaySku.toUpperCase())
                                  );
                                  const isFullyScanned = Boolean(
                                    matchedReq && matchedReq.scannedQty >= matchedReq.requiredQty
                                  );
                                  const isPartialScanned = Boolean(
                                    matchedReq && matchedReq.scannedQty > 0 && matchedReq.scannedQty < matchedReq.requiredQty
                                  );
                                  return (
                                    <div
                                      key={idx}
                                      className="break-all sm:break-normal sm:whitespace-nowrap flex flex-wrap sm:flex-nowrap items-center justify-start gap-1"
                                    >
                                      <span
                                        className={
                                          isFullyScanned
                                            ? "font-bold text-emerald-600 dark:text-emerald-400"
                                            : isPartialScanned
                                              ? "font-semibold text-amber-600 dark:text-amber-400"
                                              : undefined
                                        }
                                      >
                                        {displaySku}
                                      </span>
                                      {displaySku !== "UNKNOWN-SKU" && <CopyButton text={displaySku} />}
                                      {i.qty > 1 && (
                                        <span className="inline-flex items-center rounded bg-amber-100 dark:bg-amber-950/40 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-800 dark:text-amber-300 ml-0.5">
                                          {i.qty} Pieces
                                        </span>
                                      )}
                                      {isFullyScanned && matchedReq && (
                                        <span className="inline-flex items-center gap-0.5 rounded bg-emerald-100 dark:bg-emerald-950/50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                                          ✓ {matchedReq.scannedQty}/{matchedReq.requiredQty}
                                        </span>
                                      )}
                                      {isPartialScanned && matchedReq && (
                                        <span className="inline-flex items-center rounded bg-amber-100 dark:bg-amber-950/50 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                                          {matchedReq.scannedQty}/{matchedReq.requiredQty}
                                        </span>
                                      )}
                                      {isNotLast ? (
                                        <span className="font-bold text-slate-400 dark:text-slate-500 text-[11px] ml-1">/</span>
                                      ) : null}
                                    </div>
                                  );
                                })
                              ) : (
                                <>
                                  {renderItemListCell(item.sellerSku)}
                                  {(getOrderTypeForItem(item) === "multiple_pieces" || (getOrderTypeForItem(item) === "multiple_asin" && (item.totalQuantity || 0) > (item.asinsCount || 1))) && (
                                    <span className="inline-flex items-center rounded bg-amber-100 dark:bg-amber-950/40 px-1.5 py-0.2 text-[10px] font-extrabold text-amber-800 dark:text-amber-300 mt-1">
                                      {Math.max(item.totalQuantity || 0, 2)} Pieces
                                    </span>
                                  )}
                                </>
                              )}
                            </div>
                          </td>
                          <td className="w-40 min-w-[130px] px-3 sm:px-4 py-3.5 text-left font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                            {cleanCustomerName(item.customer)}
                          </td>
                          {showPrinted && (
                            <td
                              className="w-28 min-w-[110px] px-3 sm:px-4 py-3.5 text-center whitespace-nowrap"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div className="inline-flex items-center justify-center">
                                <Switch
                                  checked={isOrderWrongPack(item)}
                                  onCheckedChange={(checked) => handleToggleWrongPack(item, Boolean(checked))}
                                  className="data-checked:bg-emerald-600 dark:data-checked:bg-emerald-500 data-checked:[&_[data-slot=switch-thumb]]:bg-white dark:data-checked:[&_[data-slot=switch-thumb]]:bg-white"
                                  aria-label={`Toggle wrong pack for ${item.orderNumber || item.awb}`}
                                />
                              </div>
                            </td>
                          )}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Desktop Pinned Pagination */}
              <Pagination
                page={currentPage}
                totalPages={totalPages}
                total={totalRecords}
                limit={limit}
                itemName="records"
                variant="dark"
                className="shrink-0 border-t border-[#F1E8D0] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-none dark:bg-[#080B11] px-4 sm:px-6 py-3 sm:py-3.5"
                onPageChange={setPage}
                onLimitChange={(newLimit) => {
                  setLimit(newLimit);
                  setPage(1);
                }}
              />
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* TAB 2: PDF VIEWER (COMBINED / CONVERTED ZPL / ORIGINAL UPLOADED) */}
        {/* ======================================================== */}
        {activeTab === "pdf" && (
          <div
            ref={previewCardRef}
            className="flex flex-col flex-1 min-h-0 space-y-4 border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-6 rounded-2xl sm:rounded-3xl shadow-sm"
            style={{
              height: isDesktop && targetHeight ? `${targetHeight}px` : undefined,
              minHeight: isDesktop && targetHeight ? `${targetHeight}px` : undefined,
            }}
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between shrink-0">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-[#0A0E1A] dark:text-white flex items-center gap-2">
                  {selectedPdfType.startsWith("unmatched") ? (
                    <AlertTriangle className="h-5 w-5 text-red-500" />
                  ) : (
                    <FileText className="h-5 w-5 text-[#B88728] dark:text-[#E8C16D]" />
                  )}
                  {currentPdfConfig.title}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {currentPdfConfig.description}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <div className="w-full sm:w-72 md:w-80 shrink-0">
                  <ReactSelect
                    borderRadius={16}
                    options={pdfViewOptions}
                    value={
                      pdfViewOptions.find((opt) => opt.value === selectedPdfType) ??
                      pdfViewOptions[0]
                    }
                    onChange={(opt) => {
                      if (opt?.value) {
                        setSelectedPdfType(opt.value as AmazonPdfViewType);
                      }
                    }}
                    height={48}
                    {...selectThemeStyles}
                  />
                </div>

                <Button
                  type="button"
                  onClick={currentPdfConfig.onDownload}
                  leftIcon={<Download className="h-4 w-4" />}
                  className="h-11 sm:h-12 w-full sm:w-auto rounded-2xl border-transparent bg-[#E8C16D] text-xs sm:text-sm font-bold text-[#0A0E1A] hover:bg-[#d4af5a] px-4 cursor-pointer shrink-0"
                >
                  {currentPdfConfig.downloadText}
                </Button>
              </div>
            </div>

            {currentPdfConfig.url ? (
              <div className="relative w-full flex-1 min-h-[300px] overflow-hidden rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#0A0E1A] dark:bg-[#080B11] shadow-inner">
                <iframe
                  src={`${currentPdfConfig.url}#toolbar=1&navpanes=1&statusbar=1`}
                  className="absolute inset-0 w-full h-full border-none"
                  title={currentPdfConfig.title}
                />
              </div>
            ) : (
              <div className="py-20 text-center text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                {currentPdfConfig.unavailableText}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Missing Seller SKU Modal */}
      <MissingSkuModal
        isOpen={isMissingSkuModalOpen}
        onClose={() => setIsMissingSkuModalOpen(false)}
        missingAsins={modalMissingAsins}
        onRefreshMappings={fetchAsinMappings}
        onReset={handleReset}
      />
    </div>
  );
}
