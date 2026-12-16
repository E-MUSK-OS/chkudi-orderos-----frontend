"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  FileSpreadsheet,
  UploadCloud,
  CheckCircle2,
  AlertCircle,
  Trash2,
  Loader2,
  ExternalLink,
  ShieldCheck,
  Plus,
} from "lucide-react";
import { toast } from "sonner";
import { authService } from "@/services/auth/auth.service";
import {
  marketingSaasService,
  type MarketingSaasUser,
} from "../services/marketingSaas.service";
import {
  parseSpreadsheetMeta,
  type ParsedSpreadsheetMeta,
} from "../utils/excelParser";

interface ExcelUploadItem {
  file: File;
  meta: ParsedSpreadsheetMeta;
}

interface ExcelUploadCardProps {
  disabled?: boolean;
  canCreate?: boolean;
  clearSignal?: number;
  onExcelDataChange?: (rows: Record<string, unknown>[], hasFiles: boolean) => void;
}

export default function ExcelUploadCard({
  disabled = false,
  canCreate = true,
  clearSignal = 0,
  onExcelDataChange,
}: ExcelUploadCardProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [msaUser, setMsaUser] = useState<MarketingSaasUser | null>(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [isCheckingAccount, setIsCheckingAccount] = useState(false);
  const [defaultEmail, setDefaultEmail] = useState("");
  const [accountExists, setAccountExists] = useState<boolean | null>(null);

  const [items, setItems] = useState<ExcelUploadItem[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Real-time user state sync across components/tabs without manual refresh
  useEffect(() => {
    return marketingSaasService.subscribeUser((user) => {
      setMsaUser(user);
    });
  }, []);

  // Notify parent OrderProcess whenever selected Excel rows change
  useEffect(() => {
    const allRows = items.flatMap((item) => item.meta.rows || []);
    onExcelDataChange?.(allRows, items.length > 0);
  }, [items, onExcelDataChange]);

  // Clear Excel files when parent requests Re-upload Latest Excel
  useEffect(() => {
    if (clearSignal > 0) {
      setItems([]);
      setErrorMsg(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }, [clearSignal]);

  // Initialize Marketing SaaS HttpOnly session or handle redirect callback (?msa_code=...&state=...)
  useEffect(() => {
    let mounted = true;

    const init = async () => {
      try {
        if (typeof window === "undefined") return;

        marketingSaasService.clearLegacyLocalSession();

        // Load logged-in OrderOS user email (OrderOS uses HttpOnly cookie auth, so pass "" if no localStorage token)
        let userEmail = "";
        const orderOsToken = localStorage.getItem("accessToken") || "";
        try {
          const res = await authService.getMe(orderOsToken);
          userEmail = res?.data?.email?.trim().toLowerCase() || "";
          if (mounted && userEmail) {
            setDefaultEmail(userEmail);
          }
        } catch {
          // Ignore if OrderOS user profile fetch fails
        }

        const url = new URL(window.location.href);
        const msaCode = url.searchParams.get("msa_code");
        const state = url.searchParams.get("state");

        if (msaCode) {
          // Strip params immediately before async exchange to prevent Strict Mode double-use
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

        // Automatically check whether the default OrderOS email already has a Marketing SaaS account
        if (userEmail) {
          try {
            const exists = await marketingSaasService.checkAccountExists(userEmail);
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
      setErrorMsg(null);
      const exists = await marketingSaasService.checkAccountExists(defaultEmail);
      setAccountExists(exists);
      marketingSaasService.redirectToMarketingSaas(
        exists ? "login" : "signup",
        defaultEmail
      );
    } catch (err: any) {
      const msg =
        err?.message || "Unable to verify Marketing SaaS account. Please try again.";
      setErrorMsg(msg);
      toast.error(msg);
      setIsCheckingAccount(false);
    }
  };

  const handleFileSelection = async (fileList: FileList | File[]) => {
    if (!msaUser) {
      toast.error("Please authenticate with Marketing SaaS before uploading.");
      return;
    }

    setErrorMsg(null);

    const incoming = Array.from(fileList);
    const parsedItems: ExcelUploadItem[] = [];

    for (const file of incoming) {
      try {
        const meta = await parseSpreadsheetMeta(file);
        parsedItems.push({ file, meta });
      } catch (err: any) {
        toast.error(err?.message || `Failed to read ${file.name}`);
      }
    }

    if (parsedItems.length > 0) {
      setItems((prev) => {
        const existingKeys = new Set(
          prev.map((i) => `${i.file.name}_${i.file.size}`)
        );
        const uniqueNew = parsedItems.filter(
          (i) => !existingKeys.has(`${i.file.name}_${i.file.size}`)
        );
        if (uniqueNew.length < parsedItems.length) {
          toast.info("Duplicate spreadsheet file(s) were skipped.");
        }
        return [...prev, ...uniqueNew];
      });
      toast.success(`Added ${parsedItems.length} spreadsheet file(s).`);
    }
  };

  const totalExcelSize = items.reduce((sum, item) => sum + item.file.size, 0);
  
  return (
    <div className="flex flex-col rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-4 sm:p-5 md:p-4 lg:p-5 xl:p-6 shadow-sm transition-all hover:border-[#E8C16D]/40 hover:shadow-md dark:hover:border-[#F5C451]/50 dark:hover:shadow-[0_8px_30px_rgba(0,0,0,0.5)]">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/[0.06] pb-3 sm:pb-3.5 gap-2">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <div className="grid h-10 w-10 sm:h-11 sm:w-11 md:h-9 md:w-9 lg:h-10 lg:w-10 xl:h-11 xl:w-11 place-items-center rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-900/40 shrink-0">
            <FileSpreadsheet className="h-5 w-5 md:h-4 md:w-4 xl:h-5 xl:w-5" />
          </div>
          <div className="min-w-0">
            <h3 className="font-bold text-[#0A0E1A] dark:text-white text-sm md:text-[13px] lg:text-sm xl:text-base truncate">
              3. Excel Upload {items.length > 0 ? `(${items.length})` : ""}
            </h3>
            <p className="text-[11px] sm:text-xs md:text-[11px] xl:text-xs text-slate-500 dark:text-slate-400 truncate">
              Upload .xlsx, .xls, or .csv to Marketing SaaS
            </p>
          </div>
        </div>

        {items.length > 0 ? (
          <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 text-[11px] xl:px-2.5 xl:text-xs font-bold text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/40 shrink-0">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {items.length} Ready
          </span>
        ) : (
          <span className="inline-flex items-center rounded-lg bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 text-[11px] xl:px-2.5 xl:text-xs font-bold text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/40 shrink-0">
            Required
          </span>
        )}
      </div>

      {/* Body */}
      <div className="mt-4 sm:mt-5 flex-1 flex flex-col justify-between gap-3">
        {isCheckingAuth ? (
          <div className="flex min-h-[160px] sm:min-h-[200px] md:min-h-[210px] xl:min-h-[230px] flex-col items-center justify-center rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F5] dark:bg-white/[0.02] p-4 text-center">
            <Loader2 className="h-6 w-6 animate-spin text-[#B88728] dark:text-[#E8C16D]" />
            <p className="mt-2 text-xs font-medium text-slate-600 dark:text-slate-400">
              Checking Marketing SaaS session...
            </p>
          </div>
        ) : !msaUser ? (
          <div className="flex min-h-[160px] sm:min-h-[200px] md:min-h-[210px] xl:min-h-[230px] flex-col items-center justify-center rounded-2xl sm:rounded-3xl border-2 border-dashed border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F5] dark:bg-white/[0.02] p-4 sm:p-5 md:p-4 xl:p-6 text-center transition-all hover:border-[#E8C16D] hover:bg-[#FFFDF5] dark:hover:bg-white/[0.04]">
            <div className="mb-2 sm:mb-2.5 grid h-11 w-11 sm:h-14 sm:w-14 place-items-center rounded-2xl bg-white dark:bg-[#0A0E1A] text-[#B88728] dark:text-[#E8C16D] border border-slate-200 dark:border-white/[0.08] shadow-xs">
              <ShieldCheck className="h-5 w-5 sm:h-7 sm:w-7" />
            </div>
            <p className="text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-white">
              {accountExists === true
                ? "Sign In to Marketing SaaS"
                : accountExists === false
                  ? "Create Marketing SaaS Account"
                  : "Verify Marketing SaaS Account"}
            </p>
            <p className="mt-0.5 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 max-w-xs sm:max-w-none">
              {accountExists === true
                ? "Account found. Sign in on Marketing SaaS to continue uploading Excel files."
                : accountExists === false
                  ? "No Marketing SaaS account found. Register to continue uploading Excel files."
                  : "Authenticate with Marketing SaaS before uploading Excel files."}
            </p>

            {defaultEmail && (
              <p className="mt-2 truncate text-xs font-semibold text-[#0A0E1A] dark:text-slate-200">
                {defaultEmail}
              </p>
            )}

            <button
              type="button"
              onClick={handleContinueAuth}
              disabled={isCheckingAccount || disabled}
              className="mt-2.5 sm:mt-3 inline-flex items-center justify-center gap-1.5 text-[11px] sm:text-xs font-bold text-[#0A0E1A] bg-[#E8C16D] hover:bg-[#d4af5a] px-4 py-2 rounded-xl shadow-xs transition active:scale-[0.98] cursor-pointer disabled:opacity-50"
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
                  <span>Check Account & Continue</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </>
              )}
            </button>
          </div>
        ) : (
          <>
            {items.length === 0 ? (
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
                className={`group relative flex min-h-[160px] sm:min-h-[200px] md:min-h-[210px] xl:min-h-[230px] cursor-pointer flex-col items-center justify-center rounded-2xl sm:rounded-3xl border-2 border-dashed p-4 sm:p-5 md:p-4 xl:p-6 text-center transition-all ${
                  isDragging
                    ? "border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E]"
                    : "border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F5] dark:bg-white/[0.02] hover:border-[#E8C16D] hover:bg-[#FFFDF5] dark:hover:bg-white/[0.04]"
                }`}
              >
                <div className="mb-2 sm:mb-2.5 grid h-11 w-11 sm:h-14 sm:w-14 place-items-center rounded-2xl bg-white dark:bg-[#0A0E1A] text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-white/[0.08] shadow-xs transition-all group-hover:scale-110 group-hover:border-[#E8C16D] group-hover:text-emerald-600 dark:group-hover:text-emerald-400">
                  <UploadCloud className="h-5 w-5 sm:h-7 sm:w-7" />
                </div>

                <p className="text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-white">
                  Click to upload or drag &amp; drop Excel(s)
                </p>
                <p className="mt-0.5 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 max-w-xs sm:max-w-none">
                  Select one or multiple{" "}
                  <code className="font-mono text-emerald-600 dark:text-emerald-400 font-semibold">.xlsx</code>,{" "}
                  <code className="font-mono text-emerald-600 dark:text-emerald-400 font-semibold">.xls</code>, or{" "}
                  <code className="font-mono text-emerald-600 dark:text-emerald-400 font-semibold">.csv</code> files
                </p>

                <div className="mt-2.5 sm:mt-3 inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-bold text-[#0A0E1A] dark:text-white bg-white dark:bg-[#0A0E1A] px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl border border-slate-200 dark:border-white/[0.08] shadow-2xs group-hover:border-[#E8C16D] transition active:scale-[0.98]">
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
                className={`flex min-h-[190px] sm:min-h-[210px] xl:min-h-[230px] flex-col justify-between rounded-2xl border-2 p-3 sm:p-4 transition-all cursor-pointer ${
                  isDragging
                    ? "border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E]"
                    : "border-emerald-200 dark:border-emerald-800/40 bg-emerald-50/20 dark:bg-emerald-950/10 hover:border-[#E8C16D]/70"
                }`}
              >
                <div className="flex-1 flex flex-col min-h-0">
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="max-h-36 sm:max-h-44 overflow-y-auto space-y-2 pr-1 cursor-default"
                  >
                    {items.map((item, idx) => (
                      <div
                        key={`${item.file.name}_${idx}`}
                        className="flex items-center justify-between gap-2.5 rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] p-2.5 sm:p-3 shadow-2xs hover:border-[#E8C16D]/40 transition"
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200/50 dark:border-emerald-900/40">
                            <FileSpreadsheet className="h-4 w-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p
                              className="truncate text-xs font-bold text-[#0A0E1A] dark:text-white"
                              title={item.file.name}
                            >
                              {item.file.name}
                            </p>
                            <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                              {formatFileSize(item.file.size)} · {item.meta.rowCount} rows
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setItems((prev) => prev.filter((_, i) => i !== idx));
                          }}
                          title="Remove this file"
                          className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600 dark:hover:text-red-400 transition cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div
                  onClick={(e) => e.stopPropagation()}
                  className="mt-3 pt-2.5 border-t border-emerald-200/70 dark:border-emerald-800/40 flex flex-wrap sm:flex-nowrap md:flex-wrap xl:flex-nowrap items-center justify-between gap-2 cursor-default"
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-900 dark:text-emerald-200 min-w-0 truncate">
                    <span className="whitespace-nowrap">
                      {items.length} file{items.length > 1 ? "s" : ""}
                    </span>
                    <span className="text-slate-400 dark:text-slate-500">•</span>
                    <span className="text-emerald-700 dark:text-emerald-400 font-medium truncate">
                      {formatFileSize(totalExcelSize)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto md:w-full xl:w-auto justify-end">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0A0E1A] dark:text-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] hover:bg-[#FFF3D6] dark:hover:bg-[#251E11] px-3 py-1.5 rounded-xl border border-[#E8C16D] ring-2 ring-[#E8C16D]/20 shadow-xs transition active:scale-[0.98] cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5 text-[#B88728] dark:text-[#E8C16D]" />
                      <span>Add More</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setItems([]);
                        setErrorMsg(null);
                        if (fileInputRef.current) fileInputRef.current.value = "";
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-red-600 dark:text-red-400 bg-white dark:bg-[#080B11] hover:bg-red-50 dark:hover:bg-red-950/40 px-3 py-1.5 rounded-xl border border-red-200 dark:border-red-900/40 hover:border-red-300 shadow-xs transition active:scale-[0.98] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5 text-red-500 dark:text-red-400" />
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
              accept=".xlsx,.xls,.csv"
              onChange={(e) => {
                if (e.target.files?.length) {
                  handleFileSelection(e.target.files);
                  e.target.value = "";
                }
              }}
            />
          </>
        )}

        {errorMsg && (
          <div className="flex items-center gap-2 rounded-xl bg-red-50 dark:bg-red-950/40 p-2.5 text-xs text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900/40">
            <AlertCircle className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>
    </div>
  );
}
