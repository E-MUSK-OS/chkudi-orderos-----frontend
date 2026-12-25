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
import { exportPOItemSheet } from "./utils/poExport";
import { getCellStringValue } from "./utils/excelParser";
import { api } from "@/services/api";
import ExcelJS from "exceljs";
import {
  ArrowLeft,
  Download,
  Upload,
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
  const [hasDownloadedSheet, setHasDownloadedSheet] = useState(false);
  const [isUploadingSheet, setIsUploadingSheet] = useState(false);
  const [pendingUploadFile, setPendingUploadFile] = useState<File | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const enrichPromiseRef = useRef<Promise<RequestedPO | null> | null>(null);
  const enrichedPoIdRef = useRef<string | null>(null);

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

  const mergeAmazonNames = useCallback(
    (current: RequestedPO, enriched: RequestedPO): RequestedPO => {
      const nameByItemId = new Map<string, string>();
      const nameByAsin = new Map<string, string>();
      for (const item of enriched.items || []) {
        const name = item.rawData?.["Amazon product name"];
        if (typeof name === "string" && name) {
          if (item.id) nameByItemId.set(item.id, name);
          if (item.asin) nameByAsin.set(item.asin.toUpperCase(), name);
        }
      }
      if (nameByItemId.size === 0 && nameByAsin.size === 0) return current;
      return {
        ...current,
        items: (current.items || []).map((item) => {
          const amazonName =
            (item.id ? nameByItemId.get(item.id) : undefined) ||
            (item.asin ? nameByAsin.get(item.asin.toUpperCase()) : undefined);
          if (!amazonName || item.rawData?.["Amazon product name"] === amazonName) {
            return item;
          }
          return {
            ...item,
            rawData: {
              ...(item.rawData || {}),
              "Amazon product name": amazonName,
            },
          };
        }),
      };
    },
    []
  );

  const runEnrichAmazonNames = useCallback(
    (targetPo: RequestedPO): Promise<RequestedPO | null> => {
      const needsAmazonNames =
        (Boolean(targetPo.vendorAccountId) || targetPo.fileName === "Amazon API") &&
        Array.isArray(targetPo.items) &&
        targetPo.items.some((item) => item.asin && !item.rawData?.["Amazon product name"]);

      if (!needsAmazonNames) return Promise.resolve(null);
      if (enrichPromiseRef.current && enrichedPoIdRef.current === targetPo.id) {
        return enrichPromiseRef.current;
      }

      enrichedPoIdRef.current = targetPo.id;
      const promise = api
        .post<{ success?: boolean; data?: RequestedPO }>(
          `/requested-pos/${targetPo.id}/enrich-amazon-names`
        )
        .then((res) => {
          if (res?.success && res?.data) {
            const enriched = res.data;
            setPo((prev) => (prev && prev.id === enriched.id ? mergeAmazonNames(prev, enriched) : prev));
            return enriched;
          }
          return null;
        })
        .catch(() => null)
        .finally(() => {
          if (enrichPromiseRef.current === promise) {
            enrichPromiseRef.current = null;
          }
        });

      enrichPromiseRef.current = promise;
      return promise;
    },
    [mergeAmazonNames]
  );

  // Pre-fetch Amazon full product names once in the background when opening the PO page
  useEffect(() => {
    if (!po || enrichedPoIdRef.current === po.id) return;
    void runEnrichAmazonNames(po);
  }, [po, runEnrichAmazonNames]);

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

  const handleDownloadSheet = async () => {
    if (!po) return;
    try {
      let targetPo = po;
      const enriched = await runEnrichAmazonNames(po);
      if (enriched) {
        targetPo = mergeAmazonNames(po, enriched);
      }

      await exportPOItemSheet(targetPo);
      setHasDownloadedSheet(true);
      toast.success(`Downloaded POItemExport for PO #${targetPo.poNumber}`);
    } catch (err: unknown) {
      console.error("Failed to export PO sheet:", err);
      toast.error("Failed to download PO sheet.");
    }
  };

  const handleUploadSheetClick = () => {
    uploadInputRef.current?.click();
  };

  const handleUploadSheetChange = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !po) return;
    setPendingUploadFile(file);
  };

  const handleConfirmUploadSheet = async () => {
    const file = pendingUploadFile;
    if (!file || !po) return;

    setIsUploadingSheet(true);
    try {
      const buffer = await file.arrayBuffer();
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(buffer);
      const sheet =
        workbook.getWorksheet("Line Items") || workbook.worksheets[0];
      if (!sheet) {
        toast.error("No worksheet found in uploaded file.");
        return;
      }

      const headerRow = sheet.getRow(1);
      const colIndexByName = new Map<string, number>();
      headerRow.eachCell((cell, colNumber) => {
        const name = getCellStringValue(cell).toLowerCase().trim();
        if (name) colIndexByName.set(name, colNumber);
      });

      const asinCol = colIndexByName.get("asin");
      const extIdCol = colIndexByName.get("external id");
      const modelCol = colIndexByName.get("model number");
      const availCol = colIndexByName.get("availability");
      const accQtyCol = colIndexByName.get("accepted quantity");
      const expDateCol = colIndexByName.get("expected date");

      const rowUpdates = new Map<
        string,
        { acceptedQty?: number; availability?: string; expectedDate?: string }
      >();

      for (let r = 2; r <= sheet.rowCount; r++) {
        const row = sheet.getRow(r);
        const asin = asinCol ? getCellStringValue(row.getCell(asinCol)).toUpperCase() : "";
        const extId = extIdCol ? getCellStringValue(row.getCell(extIdCol)).toUpperCase() : "";
        const model = modelCol ? getCellStringValue(row.getCell(modelCol)).toUpperCase() : "";
        const rawAcc = accQtyCol ? getCellStringValue(row.getCell(accQtyCol)) : "";
        const parsedAcc = rawAcc !== "" ? Number(rawAcc.replace(/[^0-9.-]/g, "")) : NaN;
        const availability = availCol ? getCellStringValue(row.getCell(availCol)) : "";
        const expectedDate = expDateCol ? getCellStringValue(row.getCell(expDateCol)) : "";

        const updateObj = {
          ...(Number.isFinite(parsedAcc) ? { acceptedQty: Math.max(0, parsedAcc) } : {}),
          ...(availability ? { availability } : {}),
          ...(expectedDate ? { expectedDate } : {}),
        };
        if (asin) rowUpdates.set(`asin:${asin}`, updateObj);
        if (extId) rowUpdates.set(`sku:${extId}`, updateObj);
        if (model) rowUpdates.set(`sku:${model}`, updateObj);
      }

      let matchedCount = 0;
      const updatedItems = (po.items || []).map((item) => {
        const itemAsin = String(item.asin || "").trim().toUpperCase();
        const itemSku = String(item.sku || "").trim().toUpperCase();
        const patch =
          (itemAsin ? rowUpdates.get(`asin:${itemAsin}`) : undefined) ||
          (itemSku ? rowUpdates.get(`sku:${itemSku}`) : undefined);
        if (!patch) return item;

        matchedCount++;
        const nextAcc =
          patch.acceptedQty !== undefined ? patch.acceptedQty : item.acceptedQuantity;
        const nextReq = item.initialQuantity ?? item.quantity ?? 0;
        const nextRej =
          nextAcc !== undefined && nextAcc !== null
            ? Math.max(0, nextReq - Number(nextAcc))
            : item.rejectedQuantity;

        return {
          ...item,
          ...(typeof nextAcc === "number"
            ? { acceptedQuantity: nextAcc, packableQuantity: nextAcc }
            : {}),
          ...(typeof nextRej === "number" ? { rejectedQuantity: nextRej } : {}),
          rawData: {
            ...(item.rawData || {}),
            ...(patch.availability ? { Availability: patch.availability } : {}),
            ...(typeof nextAcc === "number" ? { "Accepted quantity": nextAcc } : {}),
            ...(patch.expectedDate ? { "Expected date": patch.expectedDate } : {}),
          },
        };
      });

      if (matchedCount === 0) {
        toast.warning("No matching PO line items found in the uploaded sheet.");
        return;
      }

      await handleItemsChange(updatedItems);
      toast.success(`Updated ${matchedCount} line item(s) from uploaded sheet.`);

      // Also submit PO Confirmation to Amazon Vendor API when this is an open Amazon Vendor PO
      if (po.vendorAccountId && po.amazonState === "Pending acceptance") {
        const toIsoYmd = (raw?: string): string | undefined => {
          if (!raw) return undefined;
          const s = raw.trim();
          if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
          const dt = new Date(s);
          if (Number.isNaN(dt.getTime())) return undefined;
          const y = dt.getFullYear();
          const m = String(dt.getMonth() + 1).padStart(2, "0");
          const d = String(dt.getDate()).padStart(2, "0");
          return `${y}-${m}-${d}`;
        };

        const mapReason = (avail?: unknown): string => {
          const text = String(avail || "").toLowerCase();
          if (text.includes("invalid")) return "InvalidProductIdentifier";
          if (text.includes("obsolete")) return "ObsoleteProduct";
          return "TemporarilyUnavailable";
        };

        const decisions = updatedItems.map((it) => {
          const seq = String(it.sequence ?? it.lineNo ?? "");
          const ordered = Number(it.initialQuantity ?? it.quantity ?? 0);
          const accepted = Number(
            it.acceptedQuantity ?? it.packableQuantity ?? ordered
          );
          const availVal = it.rawData?.Availability ?? it.rawData?.availability;
          return {
            sequence: seq,
            accepted,
            ...(accepted < ordered ? { reason: mapReason(availVal) } : {}),
          };
        });

        let deliveryDate: string | undefined;
        for (const it of updatedItems) {
          const rawExp = it.rawData?.["Expected date"];
          const parsed = toIsoYmd(typeof rawExp === "string" ? rawExp : undefined);
          if (parsed) {
            deliveryDate = parsed;
            break;
          }
        }

        const token =
          typeof window !== "undefined"
            ? localStorage.getItem("accessToken") ?? ""
            : "";

        try {
          await api.post(
            "/amazon/po/acknowledge",
            {
              poId: po.id,
              confirm: po.poNumber,
              revision: po.amazonRevision,
              decisions,
              ...(deliveryDate ? { deliveryDate } : {}),
            },
            token
          );
          toast.success(`PO #${po.poNumber} confirmation submitted to Amazon Vendor API.`);
        } catch (amazonErr: unknown) {
          const msg =
            amazonErr instanceof Error
              ? amazonErr.message
              : "Amazon Vendor API confirmation failed.";
          toast.warning(`OrderOS saved, but Amazon confirmation failed: ${msg}`);
        }
      }
    } catch (err: unknown) {
      console.error("Failed to upload PO sheet:", err);
      toast.error("Failed to read uploaded sheet. Please upload a valid .xlsx file.");
    } finally {
      setIsUploadingSheet(false);
      setPendingUploadFile(null);
    }
  };

  const totalScanned = useMemo(() => {
    if (!po?.items) return 0;
    return po.items.reduce((acc, it) => acc + (it.scannedQuantity || 0), 0);
  }, [po]);

  const totalInitialUnits = useMemo(() => {
    if (!po?.items) return po?.totalQuantity || 0;
    return po.items.reduce(
      (acc, it) => acc + (po.vendorAccountId ? it.packableQuantity ?? 0 : it.initialQuantity ?? it.quantity ?? 0),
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
    const frame = requestAnimationFrame(calculateHeight);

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
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      clearTimeout(timer2);
      window.removeEventListener("resize", calculateHeight);
      resizeObserver?.disconnect();
    };
  }, [calculateHeight, loading, po]);

  // Reset scroll to top on initial load
  useEffect(() => {
    if (!loading && po?.id) {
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

            {/* Top Action Buttons (Back, Download / Upload & Delete PO) */}
            <div className="flex shrink-0 items-center gap-2 self-start sm:self-center">
              <button
                type="button"
                onClick={handleBack}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-[#E8C16D] bg-[#FFF9EC] px-3 py-2 text-xs font-bold text-[#0A0E1A] shadow-xs transition-all hover:bg-[#FFF3D6] active:scale-[0.98] dark:border-[#E8C16D]/40 dark:bg-[#1A160E] dark:text-[#E8C16D] dark:hover:bg-[#251F14] sm:px-3.5"
              >
                <ArrowLeft size={14} />
                <span>Back</span>
              </button>
              <input
                ref={uploadInputRef}
                type="file"
                accept=".xlsx,.xls"
                onChange={handleUploadSheetChange}
                className="hidden"
              />
              {!hasDownloadedSheet ? (
                <button
                  type="button"
                  onClick={handleDownloadSheet}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-[#E7E0D2] bg-white px-3 py-2 text-xs font-bold text-[#0A0E1A] shadow-xs transition-all hover:border-[#E8C16D] hover:bg-[#FFF9EC] active:scale-[0.98] dark:border-white/[0.12] dark:bg-white/[0.04] dark:text-white dark:hover:border-[#E8C16D]/40 dark:hover:bg-[#1A160E] sm:px-3.5"
                >
                  <Download size={14} className="text-[#B88728] dark:text-[#E8C16D]" />
                  <span>Download</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isUploadingSheet}
                  onClick={handleUploadSheetClick}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-[#E8C16D] bg-[#FFF9EC] px-3 py-2 text-xs font-bold text-[#0A0E1A] shadow-xs transition-all hover:bg-[#FFF3D6] active:scale-[0.98] disabled:opacity-50 dark:border-[#E8C16D]/40 dark:bg-[#1A160E] dark:text-[#E8C16D] dark:hover:bg-[#251F14] sm:px-3.5"
                >
                  {isUploadingSheet ? (
                    <Loader2 size={14} className="animate-spin text-[#B88728] dark:text-[#E8C16D]" />
                  ) : (
                    <Upload size={14} className="text-[#B88728] dark:text-[#E8C16D]" />
                  )}
                  <span>{isUploadingSheet ? "Uploading..." : "Upload"}</span>
                </button>
              )}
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
                <span>{totalInitialUnits} {po.vendorAccountId ? "Packable units" : "Units"}</span>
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
        {po.vendorAccountId && <p className="mb-2 text-sm font-medium text-slate-700 dark:text-slate-200">
          Amazon · {po.amazonState} · Ordered {po.totalQuantity} · Packable {totalInitialUnits}
          {!totalInitialUnits && " · Scanning and picking are unavailable until Amazon confirms packable units."}
        </p>}
        <POItemsTable
          items={po.vendorAccountId ? po.items.map(i=>i.packableQuantity==null?{...i,packableQuantity:0}:i) : po.items || []}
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
      {deleteModalOpen && (
        <DeletePOModal po={po} onClose={() => setDeleteModalOpen(false)} onDeleted={handleBack} />
      )}

      {/* Upload Confirmation Modal */}
      {pendingUploadFile && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          onClick={() => {
            if (!isUploadingSheet) setPendingUploadFile(null);
          }}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#E7E0D2] bg-white p-5 shadow-2xl dark:border-white/[0.1] dark:bg-[#0F1626] sm:rounded-3xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3.5">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[#E8C16D]/40 bg-[#FFF9EC] text-[#B88728] dark:bg-[#1A160E] dark:text-[#E8C16D]">
                <Upload size={18} />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-base font-black text-[#0A0E1A] dark:text-white">
                  Confirm PO Sheet Upload
                </h3>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                  Are you sure you want to upload{" "}
                  <span className="font-bold text-[#0A0E1A] dark:text-white break-all">
                    {pendingUploadFile.name}
                  </span>{" "}
                  for <span className="font-bold">PO #{po.poNumber}</span>?
                </p>
                <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                  This will update Accepted quantity, Availability, and Expected date in OrderOS
                  {po.vendorAccountId && po.amazonState === "Pending acceptance"
                    ? " and submit PO confirmation to Amazon Vendor API."
                    : "."}
                </p>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={isUploadingSheet}
                onClick={() => setPendingUploadFile(null)}
                className="inline-flex cursor-pointer items-center rounded-2xl border border-[#E7E0D2] bg-white px-4 py-2 text-xs font-bold text-slate-700 transition-all hover:bg-slate-50 disabled:opacity-50 dark:border-white/[0.1] dark:bg-white/[0.04] dark:text-slate-200 dark:hover:bg-white/[0.08]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isUploadingSheet}
                onClick={handleConfirmUploadSheet}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl bg-[#E8C16D] px-4 py-2 text-xs font-bold text-[#0A0E1A] shadow-xs transition-all hover:bg-[#d4af5a] disabled:opacity-50"
              >
                {isUploadingSheet ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Upload size={14} />
                )}
                <span>{isUploadingSheet ? "Uploading..." : "Confirm & Upload"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
