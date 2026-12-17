"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  FileCheck,
  FileSpreadsheet,
  Loader2,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import { authService } from "@/services/auth/auth.service";
import { usePagePermissions } from "@/utils/pagePermissions";
import ProcessingProgressModal from "../OrderProcess/components/ProcessingProgressModal";
import {
  marketingSaasService,
  type MarketingSaasUser,
} from "../OrderProcess/services/marketingSaas.service";
import {
  parseSpreadsheetMeta,
  type ParsedSpreadsheetMeta,
} from "../OrderProcess/utils/excelParser";
import {
  amazonMissingOrderService,
  type SaveMissingOrderInput,
} from "./services/amazonMissingOrder.service";

interface UploadedExcelFileItem {
  file: File;
  meta: ParsedSpreadsheetMeta;
}

function getRowField(
  row: Record<string, unknown>,
  candidates: string[]
): string {
  for (const key of candidates) {
    if (key in row && row[key] !== undefined && row[key] !== null) {
      const val = String(row[key]).trim();
      if (val) return val;
    }
  }
  const lowerMap = new Map<string, string>();
  for (const [k, v] of Object.entries(row)) {
    if (v !== undefined && v !== null) {
      lowerMap.set(k.trim().toLowerCase(), String(v).trim());
    }
  }
  for (const key of candidates) {
    const found = lowerMap.get(key.toLowerCase());
    if (found) return found;
  }
  return "";
}

function normalizeId(val: unknown): string {
  return String(val ?? "")
    .trim()
    .toUpperCase();
}

function getSaasIstDateKey(dateStr?: string | null): string {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

function getSaasUploadDate(ord: unknown): string | undefined {
  if (!ord || typeof ord !== "object") return undefined;
  const record = ord as {
    uploadDate?: string;
    uploadedAt?: string;
    createdAt?: string;
  };
  return record.uploadDate || record.uploadedAt || record.createdAt;
}

export default function MissingOrdersView() {
  const router = useRouter();
  const { canCreate } = usePagePermissions("order-process/amazon/missing-orders");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [msaUser, setMsaUser] = useState<MarketingSaasUser | null>(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [isCheckingAccount, setIsCheckingAccount] = useState(false);
  const [defaultEmail, setDefaultEmail] = useState("");
  const [accountExists, setAccountExists] = useState<boolean | null>(null);

  const [files, setFiles] = useState<UploadedExcelFileItem[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentStage, setCurrentStage] = useState("");

  useEffect(() => {
    router.prefetch("/dashboard/order-process/amazon/missing-orders/result");
  }, [router]);

  useEffect(() => {
    return marketingSaasService.subscribeUser((user) => {
      setMsaUser(user);
    });
  }, []);

  // Verify Marketing SaaS auth against logged-in OrderOS user email
  useEffect(() => {
    let mounted = true;

    const init = async () => {
      try {
        if (typeof window === "undefined") return;
        marketingSaasService.clearLegacyLocalSession();

        let userEmail = "";
        const orderOsToken = localStorage.getItem("accessToken") || "";
        try {
          const res = await authService.getMe(orderOsToken);
          userEmail = res?.data?.email?.trim().toLowerCase() || "";
          if (mounted && userEmail) {
            setDefaultEmail(userEmail);
          }
        } catch {
          // Ignore
        }

        const url = new URL(window.location.href);
        const msaCode = url.searchParams.get("msa_code");
        const state = url.searchParams.get("state");

        if (msaCode) {
          url.searchParams.delete("msa_code");
          url.searchParams.delete("state");
          window.history.replaceState({}, "", url.toString());

          try {
            const user = await marketingSaasService.exchangeAuthCode(
              msaCode,
              state
            );
            if (!mounted) return;
            setMsaUser(user);
            toast.success(`Connected to Marketing SaaS as ${user.email}`);
          } catch (err: any) {
            if (!mounted) return;
            toast.error(
              err?.message || "Failed to complete Marketing SaaS authentication."
            );
          }
          return;
        }

        try {
          const verifiedUser = await marketingSaasService.verifySession();
          if (verifiedUser) {
            if (mounted) setMsaUser(verifiedUser);
            return;
          }
        } catch {
          if (mounted) setMsaUser(null);
        }

        if (userEmail) {
          try {
            const exists =
              await marketingSaasService.checkAccountExists(userEmail);
            if (mounted) setAccountExists(exists);
          } catch {
            if (mounted) setAccountExists(null);
          }
        }
      } finally {
        if (mounted) setIsCheckingAuth(false);
      }
    };

    init();
    return () => {
      mounted = false;
    };
  }, []);

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  const handleContinueAuth = async () => {
    if (accountExists === true) {
      marketingSaasService.redirectToMarketingSaas("login", defaultEmail);
      return;
    }
    if (accountExists === false) {
      marketingSaasService.redirectToMarketingSaas("signup", defaultEmail);
      return;
    }
    if (!defaultEmail) {
      marketingSaasService.redirectToMarketingSaas("login");
      return;
    }

    try {
      setIsCheckingAccount(true);
      const exists = await marketingSaasService.checkAccountExists(defaultEmail);
      setAccountExists(exists);
      marketingSaasService.redirectToMarketingSaas(
        exists ? "login" : "signup",
        defaultEmail
      );
    } catch (err: any) {
      toast.error(err?.message || "Unable to verify Marketing SaaS account.");
      setIsCheckingAccount(false);
    }
  };

  const handleFileSelection = async (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList);
    const parsedItems: UploadedExcelFileItem[] = [];

    for (const file of incoming) {
      try {
        const meta = await parseSpreadsheetMeta(file);
        parsedItems.push({ file, meta });
      } catch (err: any) {
        toast.error(err?.message || `Failed to read ${file.name}`);
      }
    }

    if (parsedItems.length > 0) {
      setFiles((prev) => {
        const existingKeys = new Set(
          prev.map((i) => `${i.file.name}_${i.file.size}`)
        );
        const uniqueNew = parsedItems.filter(
          (i) => !existingKeys.has(`${i.file.name}_${i.file.size}`)
        );
        if (uniqueNew.length < parsedItems.length) {
          toast.info("Duplicate file(s) were skipped.");
        }
        return [...prev, ...uniqueNew];
      });
      toast.success(`Added ${parsedItems.length} spreadsheet file(s).`);
    }
  };

  const handleResetAll = () => {
    setFiles([]);
    if (fileInputRef.current) fileInputRef.current.value = "";
    toast.info("Upload form cleared.");
  };

  const handleProcessMissingOrders = async () => {
    if (!canCreate) {
      toast.error("Access denied. You do not have permission to process.");
      return;
    }
    if (!msaUser) {
      toast.error("Please connect your Marketing SaaS account first.");
      return;
    }
    if (files.length === 0) {
      toast.error("Please upload at least one Excel or CSV file.");
      return;
    }

    setIsProcessing(true);
    setProgress(10);
    setCurrentStage("1. Reading Uploaded Excel File(s)...");

    try {
      const allExcelRows = files.flatMap((f) => f.meta.rows || []);

      setProgress(35);
      setCurrentStage("2. Loading Connected Marketing SaaS Orders by Date...");

      // Fetch ONLY the connected Marketing SaaS account's orders (not OrderOS login account batches)
      const rawSaasOrders = await marketingSaasService.fetchMyOrders(
        msaUser.id || undefined
      );

      // Strictly scope to the connected Marketing SaaS userId
      const saasOrders = msaUser.id
        ? rawSaasOrders.filter((ord) => !ord.userId || ord.userId === msaUser.id)
        : rawSaasOrders;

      if (!saasOrders || saasOrders.length === 0) {
        toast.error(
          "No orders found in your connected Marketing SaaS account."
        );
        return;
      }

      // Filter SaaS orders to the latest upload date (date-wise); fall back to orderPlaceDate only if no upload timestamp is present
      const hasAnyUploadDate = saasOrders.some((ord) =>
        Boolean(getSaasUploadDate(ord))
      );
      const getEffectiveDateKey = (ord: (typeof saasOrders)[number]) =>
        getSaasIstDateKey(
          hasAnyUploadDate ? getSaasUploadDate(ord) : ord.orderPlaceDate
        );

      let latestDateKey = "";
      for (const ord of saasOrders) {
        const key = getEffectiveDateKey(ord);
        if (key && key > latestDateKey) {
          latestDateKey = key;
        }
      }

      const dateWiseSaasOrders = latestDateKey
        ? saasOrders.filter((ord) => getEffectiveDateKey(ord) === latestDateKey)
        : saasOrders;

      if (dateWiseSaasOrders.length === 0) {
        toast.error(
          "No date-wise orders found in your connected Marketing SaaS account."
        );
        return;
      }

      setProgress(65);
      setCurrentStage(
        "3. Comparing Missing Orders Excel Against Connected Marketing SaaS Orders..."
      );

      const saasOrderIds = new Set<string>();
      const saasOrderAsinMap = new Map<string, string>();
      for (const ord of dateWiseSaasOrders) {
        const id = normalizeId(ord.orderId);
        if (id && id !== "N/A" && id !== "-") {
          saasOrderIds.add(id);
          if (ord.asin && String(ord.asin).trim()) {
            saasOrderAsinMap.set(id, String(ord.asin).trim());
          }
        }
      }

      const excelIdentifiers = new Set<string>();
      const missingToStore: SaveMissingOrderInput[] = [];
      let matchedCount = 0;

      for (const row of allExcelRows) {
        const orderId = getRowField(row, ["Order ID", "Order Id", "OrderID"]);
        const trackingId = getRowField(row, [
          "Tracking ID",
          "Tracking Id",
          "TrackingID",
          "AWB",
          "AWB#",
          "AWB Number",
          "Tracking Number",
        ]);
        const invoice = getRowField(row, [
          "Invoice No",
          "Invoice No.",
          "Invoice Number",
          "Invoice #",
          "INVOICE#",
          "Invoice",
        ]);
        const asin =
          getRowField(row, ["ASIN", "Asin"]) ||
          (normalizeId(orderId)
            ? saasOrderAsinMap.get(normalizeId(orderId)) || ""
            : "");
        const sellerSku = getRowField(row, ["SKU", "Seller SKU", "Sku"]);
        const customer = getRowField(row, [
          "Ship To Name",
          "Customer",
          "Customer Name",
        ]);

        const normOrderId = normalizeId(orderId);
        const normTrackingId = normalizeId(trackingId);
        if (normOrderId) excelIdentifiers.add(normOrderId);
        if (normTrackingId) excelIdentifiers.add(normTrackingId);

        const isMatchedInSaas =
          (Boolean(normOrderId) && saasOrderIds.has(normOrderId)) ||
          (Boolean(normTrackingId) && saasOrderIds.has(normTrackingId));

        if (isMatchedInSaas) {
          matchedCount += 1;
        } else {
          missingToStore.push({
            invoice: invoice || "-",
            orderId: orderId || "-",
            awb: trackingId || "-",
            asin: asin || "-",
            sellerSku: sellerSku || "-",
            customer: customer || "-",
            packingScanStatus: "PENDING",
            missingFrom: "Database",
          });
        }
      }

      // Bidirectional check: orders present in connected Marketing SaaS (date-wise)
      // but missing from the uploaded Excel
      const seenSaasOrderIds = new Set<string>();
      for (const ord of dateWiseSaasOrders) {
        const normSaasOrderId = normalizeId(ord.orderId);
        if (!normSaasOrderId || normSaasOrderId === "N/A" || normSaasOrderId === "-") {
          continue;
        }
        if (seenSaasOrderIds.has(normSaasOrderId)) continue;
        seenSaasOrderIds.add(normSaasOrderId);

        if (!excelIdentifiers.has(normSaasOrderId)) {
          missingToStore.push({
            invoice: "-",
            orderId: ord.orderId || "-",
            awb: "-",
            asin: ord.asin || "-",
            sellerSku: ord.sku || "-",
            customer: ord.shipToName || "-",
            packingScanStatus: "PENDING",
            missingFrom: "Excel",
          });
        }
      }

      setProgress(85);
      setCurrentStage("4. Saving Missing Orders to Amazon_MissingOrders...");

      let savedCount = 0;
      if (missingToStore.length > 0) {
        const saved = await amazonMissingOrderService.saveMissingOrders(
          missingToStore
        );
        savedCount = saved.count;
      }

      // Persist last run stats for the Result page KPI cards
      if (typeof window !== "undefined") {
        sessionStorage.setItem(
          "amazon_missing_orders_last_run",
          JSON.stringify({
            totalExcel: allExcelRows.length,
            matchedInSaas: matchedCount,
            missingCount: missingToStore.length,
            newlyStored: savedCount,
          })
        );
      }

      setProgress(100);
      setCurrentStage("5. Complete! Opening Missing Orders Result...");

      toast.success(
        missingToStore.length > 0
          ? `Found ${missingToStore.length} missing order(s). Stored ${savedCount} new record(s).`
          : `All ${allExcelRows.length} Excel order(s) matched your SaaS Order records!`
      );

      router.push("/dashboard/order-process/amazon/missing-orders/result");
    } catch (err: any) {
      toast.error(
        err?.message || "Failed to compare Excel orders with SaaS Order table."
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const totalExcelSize = files.reduce((sum, item) => sum + item.file.size, 0);
  const totalExcelRows = files.reduce((sum, item) => sum + item.meta.rowCount, 0);

  return (
    <DashboardLayout title="Amazon Missing Orders">
      <div className="flex flex-col gap-4 sm:gap-6 max-w-[1600px] mx-auto">
        {/* Progress Modal matching OrderProcess */}
        <ProcessingProgressModal
          isOpen={isProcessing}
          progress={progress}
          currentStage={currentStage}
        />

        {/* Header Card matching OrderProcess & allui.md */}
        <div className="rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-3.5 sm:gap-4 min-w-0 flex-1">
              <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
                <FileCheck className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
              </div>
              <div className="space-y-1.5 min-w-0 flex-1">
                <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black tracking-tight text-[#0A0E1A] dark:text-white truncate">
                  Amazon Missing Orders
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  Upload Excel files to compare Order ID &amp; Tracking ID against your Marketing SaaS orders.
                </p>
              </div>
            </div>

            <div className="flex flex-col min-[375px]:flex-row min-[375px]:flex-wrap min-[375px]:items-center gap-2 sm:gap-3 w-full md:w-auto shrink-0">
              {msaUser && (
                <div
                  className="inline-flex h-10 sm:h-11 items-center justify-center min-[375px]:justify-start gap-1.5 rounded-2xl border border-emerald-200 dark:border-emerald-800/40 bg-emerald-50/70 dark:bg-emerald-950/30 px-3 text-xs font-bold text-emerald-800 dark:text-emerald-300 shadow-xs max-w-full min-[375px]:max-w-[230px]"
                  title={`Connected SaaS Account: ${msaUser.email}`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span className="truncate">{msaUser.email}</span>
                </div>
              )}
              <div className="inline-flex w-full min-[375px]:w-auto h-10 sm:h-11 items-center justify-center min-[375px]:justify-start px-2.5 sm:px-4 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-slate-50/80 dark:bg-white/[0.02] shadow-xs">
                <div className="text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-white whitespace-nowrap">
                  <span
                    className={
                      files.length > 0
                        ? "text-emerald-700 dark:text-emerald-400"
                        : "text-slate-400 dark:text-slate-500"
                    }
                  >
                    {files.length} Excel{files.length !== 1 ? "s" : ""}
                  </span>
                  <span className="text-slate-300 dark:text-slate-700 mx-1.5">
                    •
                  </span>
                  <span
                    className={
                      totalExcelRows > 0
                        ? "text-[#B88728] dark:text-[#E8C16D]"
                        : "text-slate-400 dark:text-slate-500"
                    }
                  >
                    {totalExcelRows} Rows
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  router.push("/dashboard/order-process/amazon/missing-orders/result")
                }
                className="inline-flex w-full min-[375px]:w-auto h-10 sm:h-11 items-center justify-center gap-1.5 rounded-2xl border border-[#E8C16D] dark:border-[#E8C16D]/40 bg-[#FFF9EC] dark:bg-[#1A160E] px-3.5 sm:px-4 text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-[#E8C16D] transition-all shadow-xs hover:bg-[#FFF3D6] dark:hover:bg-[#251F14] active:scale-[0.98] cursor-pointer shrink-0 whitespace-nowrap"
              >
                <span>View Result</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Upload Card matching OrderProcess */}
        <div className="flex flex-col rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-6 shadow-sm transition-all hover:border-[#E8C16D]/40 hover:shadow-md dark:hover:border-[#F5C451]/50 dark:hover:shadow-[0_8px_30px_rgba(0,0,0,0.5)]">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/[0.06] pb-3 sm:pb-3.5 gap-2">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <div className="grid h-10 w-10 sm:h-11 sm:w-11 place-items-center rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-900/40 shrink-0">
                <FileSpreadsheet className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-[#0A0E1A] dark:text-white text-sm sm:text-base truncate">
                  1. Excel Upload {files.length > 0 ? `(${files.length})` : ""}
                </h3>
                <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 truncate">
                  Upload one or multiple .xlsx, .xls, .xlsm, .xlsb, .ods, or .csv files
                </p>
              </div>
            </div>

            {msaUser ? (
              <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-0.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/40 shrink-0">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Connected
              </span>
            ) : (
              <span className="inline-flex items-center rounded-lg bg-amber-50 dark:bg-amber-950/40 px-2.5 py-0.5 text-xs font-bold text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/40 shrink-0">
                Required
              </span>
            )}
          </div>

          <div className="mt-4 sm:mt-5">
            {isCheckingAuth ? (
              <div className="flex min-h-[210px] sm:min-h-[230px] flex-col items-center justify-center rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F5] dark:bg-white/[0.02] p-6 text-center">
                <Loader2 className="h-6 w-6 animate-spin text-[#B88728] dark:text-[#E8C16D]" />
                <p className="mt-2 text-xs font-medium text-slate-600 dark:text-slate-400">
                  Checking Marketing SaaS session...
                </p>
              </div>
            ) : !msaUser ? (
              <div className="flex min-h-[210px] sm:min-h-[230px] flex-col items-center justify-center rounded-2xl sm:rounded-3xl border-2 border-dashed border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F5] dark:bg-white/[0.02] p-6 text-center">
                <div className="mb-2.5 grid h-12 w-12 sm:h-14 sm:w-14 place-items-center rounded-2xl bg-white dark:bg-[#0A0E1A] text-[#B88728] dark:text-[#E8C16D] border border-slate-200 dark:border-white/[0.08] shadow-xs">
                  <ShieldCheck className="h-6 w-6 sm:h-7 sm:w-7" />
                </div>
                <p className="text-sm font-bold text-[#0A0E1A] dark:text-white">
                  {accountExists === true
                    ? "Sign In to Marketing SaaS"
                    : accountExists === false
                      ? "Create Marketing SaaS Account"
                      : "Verify Marketing SaaS Account"}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Connect your Marketing SaaS account to compare uploaded Excel orders with your SaaS Order table.
                </p>
                {defaultEmail && (
                  <p className="mt-2 text-xs font-semibold text-[#0A0E1A] dark:text-slate-200">
                    {defaultEmail}
                  </p>
                )}
                <button
                  type="button"
                  onClick={handleContinueAuth}
                  disabled={isCheckingAccount}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#E8C16D] px-4 py-2 text-xs font-bold text-[#0A0E1A] hover:bg-[#d4af5a] transition cursor-pointer disabled:opacity-50"
                >
                  {isCheckingAccount ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Checking Account...</span>
                    </>
                  ) : accountExists === true ? (
                    <>
                      <span>Sign In to Marketing SaaS</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </>
                  ) : accountExists === false ? (
                    <>
                      <span>Register on Marketing SaaS</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </>
                  ) : (
                    <>
                      <span>Check Account &amp; Continue</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </>
                  )}
                </button>
              </div>
            ) : files.length === 0 ? (
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsDragging(true);
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsDragging(false);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsDragging(false);
                  if (e.dataTransfer.files?.length) {
                    handleFileSelection(e.dataTransfer.files);
                  }
                }}
                className={`group flex min-h-[210px] sm:min-h-[230px] cursor-pointer flex-col items-center justify-center rounded-2xl sm:rounded-3xl border-2 border-dashed p-6 text-center transition-all ${
                  isDragging
                    ? "border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E]"
                    : "border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F5] dark:bg-white/[0.02] hover:border-[#E8C16D] hover:bg-[#FFFDF5] dark:hover:bg-white/[0.04]"
                }`}
              >
                <div className="mb-2.5 grid h-12 w-12 sm:h-14 sm:w-14 place-items-center rounded-2xl bg-white dark:bg-[#0A0E1A] text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-white/[0.08] shadow-xs transition-all group-hover:scale-110 group-hover:border-[#E8C16D] group-hover:text-emerald-600 dark:group-hover:text-emerald-400">
                  <UploadCloud className="h-6 w-6 sm:h-7 sm:w-7" />
                </div>
                <p className="text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-white">
                  Click to upload or drag &amp; drop Excel(s)
                </p>
                <p className="mt-1 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
                  Supports all spreadsheet formats (.xlsx, .xls, .xlsm, .xlsb, .ods, .csv) with no size limit
                </p>
                <div className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-[#0A0E1A] dark:text-white bg-white dark:bg-[#0A0E1A] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/[0.08] shadow-2xs group-hover:border-[#E8C16D]">
                  <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  Browse Excel Files
                </div>
              </div>
            ) : (
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsDragging(true);
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsDragging(false);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsDragging(false);
                  if (e.dataTransfer.files?.length) {
                    handleFileSelection(e.dataTransfer.files);
                  }
                }}
                className={`flex min-h-[210px] sm:min-h-[230px] flex-col justify-between rounded-2xl border-2 p-3 sm:p-4 transition-all cursor-pointer ${
                  isDragging
                    ? "border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E]"
                    : "border-emerald-200 dark:border-emerald-800/40 bg-emerald-50/20 dark:bg-emerald-950/10 hover:border-[#E8C16D]/70"
                }`}
              >
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="max-h-44 overflow-y-auto space-y-2 pr-1 cursor-default custom-scrollbar"
                >
                  {files.map((item, idx) => (
                    <div
                      key={`${item.file.name}_${idx}`}
                      className="flex items-center justify-between gap-2.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] p-2.5 sm:p-3 shadow-2xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200/50 dark:border-emerald-900/40">
                          <FileSpreadsheet className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-bold text-[#0A0E1A] dark:text-white">
                            {item.file.name}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {formatFileSize(item.file.size)} · {item.meta.rowCount} rows
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setFiles((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600 transition cursor-pointer"
                        title="Remove file"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <div
                  onClick={(e) => e.stopPropagation()}
                  className="mt-3 pt-2.5 border-t border-emerald-200/70 dark:border-emerald-800/40 flex flex-wrap items-center justify-between gap-2 cursor-default"
                >
                  <div className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                    {files.length} file{files.length > 1 ? "s" : ""} •{" "}
                    <span className="font-medium text-emerald-700 dark:text-emerald-400">
                      {formatFileSize(totalExcelSize)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0A0E1A] dark:text-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] hover:bg-[#FFF3D6] dark:hover:bg-[#251E11] px-3 py-1.5 rounded-xl border border-[#E8C16D] ring-2 ring-[#E8C16D]/20 shadow-xs transition cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                      <span>Add More</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleResetAll}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-red-600 dark:text-red-400 bg-white dark:bg-[#080B11] hover:bg-red-50 dark:hover:bg-red-950/40 px-3 py-1.5 rounded-xl border border-red-200 dark:border-red-900/40 shadow-xs transition cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Clear All</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              multiple
              hidden
              accept=".xlsx,.xls,.xlsm,.xlsb,.ods,.csv"
              onChange={(e) => {
                if (e.target.files?.length) {
                  handleFileSelection(e.target.files);
                  e.target.value = "";
                }
              }}
            />
          </div>
        </div>

        {/* Bottom Action Controls Bar matching OrderProcess */}
        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3 sm:gap-4 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 sm:p-5 shadow-sm">
          <button
            type="button"
            disabled={files.length === 0}
            onClick={handleResetAll}
            className="inline-flex h-10 sm:h-12 items-center justify-center gap-2 rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-slate-100 dark:bg-white/[0.04] px-4 sm:px-5 text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-300 hover:bg-red-50 dark:hover:bg-red-950/30 hover:text-red-600 dark:hover:text-red-400 hover:border-red-200 dark:hover:border-red-900/40 transition shadow-xs active:scale-[0.98] cursor-pointer disabled:opacity-40"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Clear All</span>
          </button>

          <button
            type="button"
            disabled={files.length === 0 || isProcessing || !msaUser || !canCreate}
            onClick={handleProcessMissingOrders}
            className="w-full sm:w-auto inline-flex h-10 sm:h-12 items-center justify-center gap-2 rounded-2xl border border-transparent bg-[#E8C16D] px-6 sm:px-8 text-xs sm:text-sm font-bold text-[#0A0E1A] shadow-xs hover:bg-[#d4af5a] transition active:scale-[0.98] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isProcessing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Processing Files...</span>
              </>
            ) : (
              <>
                <span>
                  {files.length > 0
                    ? `Verify & Find Missing Orders (${totalExcelRows} Rows)`
                    : "Upload Excel Files"}
                </span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </div>
      </div>
    </DashboardLayout>
  );
}
