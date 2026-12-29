"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  RotateCcw,
  Download,
  Upload,
  Search,
  X,
  Loader2,
  SlidersHorizontal,
} from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import FilterDropdown from "@/components/ui/FilterDropdown";
import { type ThemeSelectOption } from "@/components/ui/ThemeSelectDropdown";
import DateRangePicker from "@/components/ui/DateRangePicker";
import Pagination from "@/components/ui/Pagination";
import ReturnBarChart from "./ReturnBarChart";
import { settingMastersService } from "@/components/Dashboard/Settings/SettingMasters/services/settingMasters.service";
import {
  returnReportService,
  type CreatedMarketplaceOption,
  type WebstoreOption,
  type ReturnAnalysisTab,
  type ReturnAnalysisResponse,
  type ReturnAnalysisSummaryRow,
  type ReturnAnalysisDetailRow,
  type ReturnAnalysisReasonRow,
} from "../../services/returnReport.service";

const TABS: { key: ReturnAnalysisTab; label: string; description: string }[] = [
  {
    key: "summary",
    label: "Summary",
    description:
      "Provides Product SKU wise returns of specified Marketplace or All Marketplace in specified time duration...",
  },
  {
    key: "detail",
    label: "Detail",
    description:
      "Provides order wise returns of specified Marketplace or All Marketplace in specified time duration...",
  },
  {
    key: "reason",
    label: "Reason Wise",
    description:
      "Provides Reason wise returns of specified Marketplace or All Marketplace in specified time duration...",
  },
  {
    key: "sku",
    label: "SKU Wise",
    description:
      "Provides Product SKU wise returns of specified Marketplace or All Marketplace in specified time duration...",
  },
  {
    key: "month",
    label: "Month Wise",
    description:
      "Provides Month wise returns of specified Marketplace or All Marketplace in specified time duration...",
  },
  {
    key: "state",
    label: "State Wise",
    description:
      "Provides State wise returns of specified Marketplace or All Marketplace in specified time duration...",
  },
];

const SKU_LIMIT_OPTIONS: ThemeSelectOption[] = [
  { value: "All", label: "All" },
  { value: "Highest 20 SKU", label: "Highest 20 SKU" },
  { value: "Lowest 20 SKU", label: "Lowest 20 SKU" },
];

const RETURN_TYPE_OPTIONS: ThemeSelectOption[] = [
  { value: "All", label: "All" },
  { value: "Buyer Return", label: "Buyer Return" },
  { value: "RTO", label: "RTO" },
];

const STATE_CLAIM_TYPE_OPTIONS: ThemeSelectOption[] = [
  { value: "All", label: "All" },
  { value: "Wrong Product Received", label: "Wrong Product Received" },
  { value: "Damaged Return", label: "Damaged Return" },
];

const TRANSFER_IN_OPTIONS: ThemeSelectOption[] = [
  { value: "Inventory", label: "Inventory" },
  { value: "Scrap Inventory", label: "Scrap Inventory" },
];

function formatDisplayDate(dateStr?: string | null): string {
  if (!dateStr) return "-";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return format(d, "dd-MM-yyyy");
}

function AnimatedUnitsBar({ units, barPct }: { units: number; barPct: number }) {
  const [widthPct, setWidthPct] = useState(0);

  useEffect(() => {
    setWidthPct(0);
    const frameId = requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setWidthPct(barPct);
      });
    });
    return () => cancelAnimationFrame(frameId);
  }, [units, barPct]);

  return (
    <div className="flex items-center gap-3 max-w-md mx-auto">
      <div className="flex-1 h-3 rounded-xs bg-slate-200 dark:bg-white/[0.08] overflow-hidden">
        <div
          className="h-full bg-teal-500 dark:bg-teal-400 rounded-xs transition-[width] duration-[1800ms] ease-out"
          style={{ width: `${widthPct}%` }}
        />
      </div>
      <span className="font-bold text-slate-700 dark:text-slate-200 min-w-[44px] text-right font-mono">
        {units}
      </span>
    </div>
  );
}

export default function ReturnAnalysisView() {
  const [activeTab, setActiveTab] = useState<ReturnAnalysisTab>("summary");

  // Created marketplaces & dependent webstores
  const [marketplaces, setMarketplaces] = useState<CreatedMarketplaceOption[]>([]);
  const [webstores, setWebstores] = useState<WebstoreOption[]>([]);
  const [loadingWebstores, setLoadingWebstores] = useState(false);

  // Filters — nothing selected by default
  const [channel, setChannel] = useState<string>("");
  const [webstore, setWebstore] = useState<string>("");
  const [fromDate, setFromDate] = useState<Date | undefined>(undefined);
  const [toDate, setToDate] = useState<Date | undefined>(undefined);
  const [showAdvanceSearch, setShowAdvanceSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [productName, setProductName] = useState("");
  const [category, setCategory] = useState("");
  const [subCategories, setSubCategories] = useState<string[]>([]);
  const [uploadFromDate, setUploadFromDate] = useState<Date | undefined>(undefined);
  const [uploadToDate, setUploadToDate] = useState<Date | undefined>(undefined);
  const [transferIn, setTransferIn] = useState("");
  const [reasonFilter, setReasonFilter] = useState("");
  const [availableReasons, setAvailableReasons] = useState<string[]>([]);
  const [includeWarehouseReturns, setIncludeWarehouseReturns] = useState(false);
  const [includeAllCompanies, setIncludeAllCompanies] = useState(false);
  const [limitOption, setLimitOption] = useState("");
  const [returnType, setReturnType] = useState("");
  const [stateFilter, setStateFilter] = useState("");
  const [availableStates, setAvailableStates] = useState<string[]>([]);

  // Global pagination default 10 rows
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  // Data & Loading
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadingSummary, setDownloadingSummary] = useState(false);
  const [uploadingTemplate, setUploadingTemplate] = useState(false);
  const [response, setResponse] = useState<ReturnAnalysisResponse | null>(null);

  const claimFileInputRef = useRef<HTMLInputElement>(null);

  // Load created marketplaces & Product Sub Category options on mount
  useEffect(() => {
    let mounted = true;
    returnReportService
      .getCreatedMarketplaces()
      .then((list) => {
        if (mounted) setMarketplaces(list);
      })
      .catch(() => {
        if (mounted) setMarketplaces([]);
      });
    settingMastersService
      .getFieldOptions("subcategory")
      .then((opts) => {
        if (mounted) {
          const active = opts
            .filter((o) => o && o.isActive !== false && (o.label || o.value))
            .map((o) => o.label || o.value);
          setSubCategories(Array.from(new Set(active)));
        }
      })
      .catch(() => {
        if (mounted) setSubCategories([]);
      });
    return () => {
      mounted = false;
    };
  }, []);

  // Load webstores when selected marketplace (channel) changes
  useEffect(() => {
    let mounted = true;
    if (!channel) {
      setWebstores([]);
      setWebstore("");
      return;
    }
    setLoadingWebstores(true);
    setWebstore("");
    returnReportService
      .getWebstoresByMarketplace(channel)
      .then((list) => {
        if (mounted) setWebstores(list);
      })
      .catch(() => {
        if (mounted) setWebstores([]);
      })
      .finally(() => {
        if (mounted) setLoadingWebstores(false);
      });
    return () => {
      mounted = false;
    };
  }, [channel]);

  const buildFilterPayload = useCallback(
    (overridePage?: number, overrideLimit?: number) => ({
      tab: activeTab,
      channel: channel || undefined,
      webstore: webstore || undefined,
      startDate: fromDate ? format(fromDate, "yyyy-MM-dd") : undefined,
      endDate: toDate ? format(toDate, "yyyy-MM-dd") : undefined,
      search: searchQuery.trim() || undefined,
      productName:
        activeTab === "summary" || activeTab === "detail"
          ? productName.trim() || undefined
          : undefined,
      category:
        (activeTab === "summary" || activeTab === "detail") && category
          ? category
          : undefined,
      uploadStartDate:
        activeTab === "detail" && uploadFromDate
          ? format(uploadFromDate, "yyyy-MM-dd")
          : undefined,
      uploadEndDate:
        activeTab === "detail" && uploadToDate
          ? format(uploadToDate, "yyyy-MM-dd")
          : undefined,
      transferIn: activeTab === "detail" && transferIn ? transferIn : undefined,
      reason:
        activeTab === "detail" && reasonFilter
          ? reasonFilter
          : activeTab === "state" && stateFilter
          ? stateFilter
          : undefined,
      includeWarehouseReturns,
      includeAllCompanies,
      limitOption: activeTab === "sku" && limitOption ? limitOption : undefined,
      returnType:
        (activeTab === "sku" || activeTab === "month" || activeTab === "state") && returnType
          ? returnType
          : undefined,
      page: overridePage ?? page,
      limit: overrideLimit ?? limit,
    }),
    [
      activeTab,
      channel,
      webstore,
      fromDate,
      toDate,
      searchQuery,
      productName,
      category,
      uploadFromDate,
      uploadToDate,
      transferIn,
      reasonFilter,
      includeWarehouseReturns,
      includeAllCompanies,
      limitOption,
      returnType,
      stateFilter,
      page,
      limit,
    ]
  );

  const fetchAnalysis = useCallback(
    async (overridePage?: number, overrideLimit?: number) => {
      try {
        setLoading(true);
        const data = await returnReportService.getReturnAnalysis(
          buildFilterPayload(overridePage, overrideLimit)
        );
        setResponse(data);
        if (Array.isArray(data?.states) && data.states.length > 0) {
          setAvailableStates(data.states);
        }
        if (Array.isArray(data?.reasons) && data.reasons.length > 0) {
          setAvailableReasons(data.reasons);
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Failed to load return analysis.";
        toast.error(msg);
      } finally {
        setLoading(false);
      }
    },
    [buildFilterPayload]
  );

  useEffect(() => {
    fetchAnalysis();
  }, [activeTab, page, limit]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSearch = () => {
    setPage(1);
    fetchAnalysis(1, limit);
  };

  const handleReset = () => {
    setChannel("");
    setWebstore("");
    setFromDate(undefined);
    setToDate(undefined);
    setSearchQuery("");
    setProductName("");
    setCategory("");
    setUploadFromDate(undefined);
    setUploadToDate(undefined);
    setTransferIn("");
    setReasonFilter("");
    setShowAdvanceSearch(false);
    setIncludeWarehouseReturns(false);
    setIncludeAllCompanies(false);
    setLimitOption("");
    setReturnType("");
    setStateFilter("");
    setPage(1);
    setTimeout(() => {
      fetchAnalysis(1, limit);
    }, 0);
  };

  const handleDownloadReport = async () => {
    try {
      setDownloading(true);
      const blob = await returnReportService.exportAnalysisExcel(buildFilterPayload());
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `return-analysis-${activeTab}-${format(new Date(), "yyyy-MM-dd")}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success("Return analysis exported to Excel.");
    } catch {
      toast.error("Failed to export return analysis.");
    } finally {
      setDownloading(false);
    }
  };

  const handleDownloadSummaryReport = async () => {
    try {
      setDownloadingSummary(true);
      const blob = await returnReportService.exportSummaryExcel(buildFilterPayload());
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `return-summary-${format(new Date(), "yyyy-MM-dd")}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success("Return summary exported to Excel.");
    } catch {
      toast.error("Failed to export return summary.");
    } finally {
      setDownloadingSummary(false);
    }
  };

  const handleUploadClaimTemplate = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploadingTemplate(true);
      const res = await returnReportService.uploadClaimTemplate(file);
      toast.success(
        `Processed ${res.totalRows} row(s), updated ${res.updatedCount} return claim(s).`
      );
      fetchAnalysis();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to upload claim template.";
      toast.error(msg);
    } finally {
      setUploadingTemplate(false);
      if (claimFileInputRef.current) claimFileInputRef.current.value = "";
    }
  };

  const channelOptions: ThemeSelectOption[] = marketplaces.map((m) => ({
    value: m.marketplaceName,
    label: m.marketplaceName,
  }));

  const webstoreOptions: ThemeSelectOption[] = webstores.map((w) => ({
    value: w.storeName,
    label: w.storeName,
  }));

  const stateOptions: ThemeSelectOption[] = availableStates.map((s) => ({
    value: s,
    label: s,
  }));

  const subCategoryOptions: ThemeSelectOption[] = subCategories.map((c) => ({
    value: c,
    label: c,
  }));

  const reasonOptions: ThemeSelectOption[] = availableReasons.map((r) => ({
    value: r,
    label: r,
  }));

  const meta = response?.meta || { total: 0, page, limit, totalPages: 1 };
  const summaryRows = (
    activeTab === "summary" ? response?.items ?? [] : []
  ) as ReturnAnalysisSummaryRow[];
  const detailRows = (
    activeTab === "detail" ? response?.items ?? [] : []
  ) as ReturnAnalysisDetailRow[];
  const reasonRows = (
    activeTab === "reason" ? response?.items ?? [] : []
  ) as ReturnAnalysisReasonRow[];
  const chartData = response?.chartData ?? [];

  return (
    <DashboardLayout title="Return Analysis">
      <div className="flex flex-col gap-3 sm:gap-4 font-sans max-w-[1600px] mx-auto w-full lg:h-[calc(100dvh-135px)] lg:min-h-[520px] lg:overflow-hidden">
        {/* 1. Page Header Card (Bank Voucher UI) */}
        <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm">
          <div className="flex flex-col gap-3.5 md:grid md:grid-cols-[1fr_auto] md:items-center xl:flex xl:flex-row xl:items-center xl:justify-between">
            <div className="flex items-center gap-3.5 sm:gap-4 min-w-0 md:col-start-1 md:row-start-1 xl:flex-1">
              <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
                <RotateCcw className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
              </div>
              <div className="min-w-0 flex-1 space-y-1.5">
                <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black font-heading tracking-tight text-[#0A0E1A] dark:text-white truncate">
                  Return Analysis
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  Analyze marketplace returns across SKUs, orders, reasons, months, and states.
                </p>
              </div>
            </div>

            {activeTab !== "detail" ? (
              <button
                type="button"
                onClick={handleDownloadSummaryReport}
                disabled={downloadingSummary}
                className="inline-flex w-full md:col-start-2 md:row-start-1 xl:order-3 xl:w-auto min-h-[40px] sm:h-11 items-center justify-center gap-2 rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] dark:bg-[#F5C451] dark:hover:bg-[#e0b040] active:scale-[0.97] px-4 sm:px-6 py-1.5 sm:py-2.5 text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-[#080B11] transition-all cursor-pointer shadow-sm shrink-0 disabled:opacity-60 whitespace-nowrap"
              >
                {downloadingSummary ? (
                  <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                ) : (
                  <Download className="h-4 w-4 shrink-0" />
                )}
                <span>Download</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleDownloadReport}
                  disabled={downloading}
                  className="inline-flex w-full md:col-start-2 md:row-start-1 xl:order-3 xl:w-auto min-h-[40px] sm:h-11 items-center justify-center gap-2 rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] dark:bg-[#F5C451] dark:hover:bg-[#e0b040] active:scale-[0.97] px-4 sm:px-6 py-1.5 sm:py-2.5 text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-[#080B11] transition-all cursor-pointer shadow-sm shrink-0 disabled:opacity-60 whitespace-nowrap"
                >
                  {downloading ? (
                    <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                  ) : (
                    <Download className="h-4 w-4 shrink-0" />
                  )}
                  <span>Download</span>
                </button>

                <div className="grid grid-cols-2 gap-2 w-full md:col-span-2 md:row-start-2 md:flex md:items-center md:justify-end xl:col-span-1 xl:row-start-1 xl:order-2 xl:w-auto shrink-0">
                  <button
                    type="button"
                    onClick={handleDownloadSummaryReport}
                    disabled={downloadingSummary}
                    className="inline-flex w-full md:w-auto min-w-0 min-h-[40px] min-[425px]:h-11 items-center justify-center gap-1.5 sm:gap-2 rounded-2xl border border-[#E8C16D]/60 dark:border-white/[0.15] bg-[#FEFAEE] dark:bg-[#080B11] px-2.5 sm:px-5 py-1.5 sm:py-2.5 text-[11px] min-[425px]:text-xs sm:text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] transition-all hover:bg-[#FDF2D1] hover:border-[#E8C16D] hover:text-[#4A3514] dark:hover:bg-[#E8C16D] dark:hover:text-[#0A0E1A] ring-1 ring-[#E8C16D]/20 dark:ring-0 cursor-pointer shadow-xs disabled:opacity-60 whitespace-nowrap"
                  >
                    {downloadingSummary ? (
                      <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                    ) : (
                      <Download className="h-4 w-4 shrink-0" />
                    )}
                    <span className="truncate">Download Template</span>
                  </button>

                  <input
                    ref={claimFileInputRef}
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    className="hidden"
                    onChange={handleUploadClaimTemplate}
                  />
                  <button
                    type="button"
                    onClick={() => claimFileInputRef.current?.click()}
                    disabled={uploadingTemplate}
                    title="Upload filled return claim detail"
                    className="inline-flex w-full md:w-auto min-w-0 min-h-[40px] sm:h-11 items-center justify-center gap-1.5 sm:gap-2 rounded-2xl border border-[#E8C16D]/60 dark:border-white/[0.15] bg-[#FEFAEE] dark:bg-[#080B11] px-2.5 sm:px-5 py-1.5 sm:py-2.5 text-[11px] min-[425px]:text-xs sm:text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] transition-all hover:bg-[#FDF2D1] hover:border-[#E8C16D] hover:text-[#4A3514] dark:hover:bg-[#E8C16D] dark:hover:text-[#0A0E1A] ring-1 ring-[#E8C16D]/20 dark:ring-0 cursor-pointer shadow-xs disabled:opacity-60 whitespace-nowrap"
                  >
                    {uploadingTemplate ? (
                      <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                    ) : (
                      <Upload className="h-4 w-4 shrink-0" />
                    )}
                    <span>Upload</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </section>

        {/* 2. Tabs & Filter Toolbar Card (Vouchers UI) */}
        <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden">
          {/* 6-Tab Navigation */}
          <div className="border-b border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/70 dark:bg-[#080B11] px-3 sm:px-5 pt-2.5">
            <div className="flex items-center gap-1.5 overflow-x-auto custom-scrollbar">
              {TABS.map((tab) => {
                const isActive = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => {
                      setActiveTab(tab.key);
                      setPage(1);
                    }}
                    className={`shrink-0 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-bold rounded-t-xl border border-b-0 transition-all cursor-pointer whitespace-nowrap ${isActive
                      ? "bg-white dark:bg-[#0F1626] text-[#B88728] dark:text-[#E8C16D] border-[#E7E0D2] dark:border-white/[0.08] shadow-2xs"
                      : "bg-transparent text-slate-600 dark:text-slate-400 border-transparent hover:text-[#0A0E1A] dark:hover:text-white hover:bg-white/60 dark:hover:bg-white/[0.04]"
                      }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Filter Bar */}
          <div className="p-3.5 sm:p-4 space-y-2.5">
            <div className="flex flex-col md:flex-row md:flex-wrap md:items-center gap-2.5">
              {/* Select Channel (Created Marketplaces Only) */}
              <FilterDropdown
                className="w-full md:flex-1 md:min-w-0 lg:max-w-[210px] xl:flex-none xl:w-[190px] md:order-1 xl:order-none"
                value={channel}
                onChange={(val) => {
                  setChannel(val);
                  setPage(1);
                }}
                options={channelOptions}
                placeholder="Select Channel"
                fallbackToFirst={false}
                fontSize={13}
                paddingHorizontal={12}
              />

              {/* Select WebStore (Dependent on Selected Marketplace) */}
              <FilterDropdown
                className="w-full md:flex-1 md:min-w-0 lg:max-w-[220px] xl:flex-none xl:w-[210px] md:order-2 xl:order-none"
                value={webstore}
                onChange={(val) => {
                  setWebstore(val);
                  setPage(1);
                }}
                options={webstoreOptions}
                placeholder={loadingWebstores ? "Loading WebStores..." : "Select WebStore"}
                isDisabled={!channel || loadingWebstores}
                fallbackToFirst={false}
                fontSize={13}
                paddingHorizontal={12}
              />

              {/* Date Range Picker */}
              <div className="w-full md:flex-1 md:min-w-0 lg:max-w-[250px] xl:flex-none xl:w-auto xl:max-w-none md:order-3 xl:order-none xl:shrink-0">
                <DateRangePicker
                  compact
                  from={fromDate}
                  to={toDate}
                  onChange={(range) => {
                    setFromDate(range.from);
                    setToDate(range.to);
                  }}
                  onClear={() => {
                    setFromDate(undefined);
                    setToDate(undefined);
                  }}
                  placeholder="Select Date Range"
                  triggerClassName="w-full sm:w-full min-w-0 sm:min-w-0 xl:w-auto xl:min-w-[200px]"
                />
              </div>

              {/* SKU Wise Controls */}
              {activeTab === "sku" && (
                <>
                  <FilterDropdown
                    className="w-full sm:w-[175px] md:order-4 xl:order-none"
                    value={limitOption}
                    onChange={setLimitOption}
                    options={SKU_LIMIT_OPTIONS}
                    placeholder="Select SKU Limit"
                    fallbackToFirst={false}
                    fontSize={13}
                    paddingHorizontal={12}
                  />
                  <FilterDropdown
                    className="w-full sm:w-[165px] md:order-4 xl:order-none"
                    value={returnType}
                    onChange={setReturnType}
                    options={RETURN_TYPE_OPTIONS}
                    placeholder="Return Type"
                    fallbackToFirst={false}
                    fontSize={13}
                    paddingHorizontal={12}
                  />
                </>
              )}

              {/* Month Wise Controls */}
              {activeTab === "month" && (
                <FilterDropdown
                  className="w-full sm:w-[165px] md:order-4 xl:order-none"
                  value={returnType}
                  onChange={setReturnType}
                  options={RETURN_TYPE_OPTIONS}
                  placeholder="Return Type"
                  fallbackToFirst={false}
                  fontSize={13}
                  paddingHorizontal={12}
                />
              )}

              {/* State Wise Controls */}
              {activeTab === "state" && (
                <>
                  <FilterDropdown
                    className="w-full sm:w-[165px] md:order-4 xl:order-none"
                    value={returnType}
                    onChange={setReturnType}
                    options={RETURN_TYPE_OPTIONS}
                    placeholder="Return Type"
                    fallbackToFirst={false}
                    fontSize={13}
                    paddingHorizontal={12}
                  />
                  <FilterDropdown
                    className="w-full sm:w-[215px] md:order-4 xl:order-none"
                    value={stateFilter}
                    onChange={setStateFilter}
                    options={STATE_CLAIM_TYPE_OPTIONS}
                    placeholder="Select Return Category"
                    fallbackToFirst={false}
                    fontSize={13}
                    paddingHorizontal={12}
                  />
                </>
              )}

              {/* Advance Search */}
              {(activeTab === "summary" || activeTab === "detail") && (
                <button
                  type="button"
                  onClick={() => setShowAdvanceSearch((prev) => !prev)}
                  className={`inline-flex h-10 sm:h-11 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors cursor-pointer shrink-0 md:order-6 lg:order-5 xl:order-none ${showAdvanceSearch
                    ? "border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#1A160E] text-[#6A4D1D] dark:text-[#E8C16D]"
                    : "border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#131622] text-[#0A0E1A] dark:text-slate-200 hover:border-[#E8C16D] hover:bg-[#FFF9EC] dark:hover:bg-white/[0.04]"
                    }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 text-[#6A4D1D] dark:text-[#E8C16D]" />
                  <span>Advance Search</span>
                </button>
              )}

              {/* Tablet line break: Row 1 (Channel, WebStore, Date, Search, Clear) | Row 2 (Advance Search + Checkboxes) */}
              {(activeTab === "summary" || activeTab === "detail") && (
                <div className="hidden md:block lg:hidden md:order-5 basis-full h-0" aria-hidden="true" />
              )}

              {/* Laptop line break: Row 1 (Channel, WebStore, Date, Advance Search, Search, Clear) | Row 2 (Checkboxes) */}
              {(activeTab === "summary" || activeTab === "detail") && (
                <div className="hidden lg:block xl:hidden lg:order-7 basis-full h-0" aria-hidden="true" />
              )}

              {/* Checkboxes */}
              {(activeTab === "summary" || activeTab === "detail") && (
                <div className="flex flex-wrap items-center gap-4 px-1 md:order-7 lg:order-8 xl:order-none">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeWarehouseReturns}
                      onChange={(e) => setIncludeWarehouseReturns(e.target.checked)}
                      className="h-4 w-4 rounded accent-[#B88728] dark:accent-[#F5C451]"
                    />
                    <span>Include Warehouse Returns</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeAllCompanies}
                      onChange={(e) => setIncludeAllCompanies(e.target.checked)}
                      className="h-4 w-4 rounded accent-[#B88728] dark:accent-[#F5C451]"
                    />
                    <span>Include all Company(s) Return</span>
                  </label>
                </div>
              )}

              {/* Search & Reset Action Buttons (Crisp rounded-xl Vouchers style) */}
              <div className="flex items-center gap-2 w-full md:w-auto md:order-4 lg:order-6 xl:order-none md:ml-auto shrink-0">
                <button
                  type="button"
                  onClick={handleSearch}
                  title="Search"
                  className="inline-flex flex-1 md:flex-none h-10 sm:h-11 px-3.5 items-center justify-center gap-1.5 rounded-xl bg-[#E8C16D] hover:bg-[#d8b05c] dark:bg-[#F5C451] dark:hover:bg-[#e0b040] text-[#0A0E1A] dark:text-[#080B11] text-xs font-bold shadow-xs transition cursor-pointer"
                >
                  {loading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Search className="h-3.5 w-3.5" />
                  )}
                  <span>Search</span>
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  title="Reset Filters"
                  className="inline-flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#131622] text-slate-600 dark:text-slate-300 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 shadow-xs transition cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {showAdvanceSearch && activeTab === "summary" && (
              <div className="pt-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <div className="w-full sm:w-[410px] shrink-0">
                  <input
                    type="text"
                    value={productName}
                    onChange={(e) => setProductName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleSearch();
                    }}
                    placeholder="Product Name"
                    className="h-10 sm:h-11 w-full rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] px-3.5 text-xs sm:text-sm font-medium text-[#0A0E1A] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#E8C16D] focus:ring-2 focus:ring-[#E8C16D]/30"
                  />
                </div>
                <FilterDropdown
                  className="w-full sm:w-[350px] shrink-0"
                  value={category}
                  onChange={setCategory}
                  options={subCategoryOptions}
                  placeholder="Select Category"
                  fallbackToFirst={false}
                  isSearchable
                  fontSize={13}
                  paddingHorizontal={12}
                />
              </div>
            )}

            {showAdvanceSearch && activeTab === "detail" && (
              <div className="pt-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-2.5 w-full">
                <div className="w-full min-w-0">
                  <input
                    type="text"
                    value={productName}
                    onChange={(e) => setProductName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleSearch();
                    }}
                    placeholder="Product Name"
                    className="h-10 sm:h-11 w-full rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] px-3.5 text-xs sm:text-sm font-medium text-[#0A0E1A] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#E8C16D] focus:ring-2 focus:ring-[#E8C16D]/30"
                  />
                </div>
                <FilterDropdown
                  className="w-full min-w-0"
                  value={category}
                  onChange={setCategory}
                  options={subCategoryOptions}
                  placeholder="Select Category"
                  fallbackToFirst={false}
                  isSearchable
                  fontSize={13}
                  paddingHorizontal={12}
                />
                <div className="w-full min-w-0">
                  <DateRangePicker
                    compact
                    from={uploadFromDate}
                    to={uploadToDate}
                    onChange={(range) => {
                      setUploadFromDate(range.from);
                      setUploadToDate(range.to);
                    }}
                    onClear={() => {
                      setUploadFromDate(undefined);
                      setUploadToDate(undefined);
                    }}
                    placeholder="Return Upload Date"
                    className="w-full"
                    triggerClassName="w-full min-w-0"
                  />
                </div>
                <FilterDropdown
                  className="w-full min-w-0"
                  value={transferIn}
                  onChange={setTransferIn}
                  options={TRANSFER_IN_OPTIONS}
                  placeholder="Select Transfer-in"
                  fallbackToFirst={false}
                  fontSize={13}
                  paddingHorizontal={12}
                />
                <FilterDropdown
                  className="w-full min-w-0"
                  value={reasonFilter}
                  onChange={setReasonFilter}
                  options={reasonOptions}
                  placeholder="Select Reason"
                  fallbackToFirst={false}
                  isSearchable
                  fontSize={13}
                  paddingHorizontal={12}
                />
              </div>
            )}
          </div>
        </section>

        {/* 3. Full-Height Table / Chart Card (Reaches to bottom whether data exists or not) */}
        <section className="flex-1 min-h-0 flex flex-col max-h-[65dvh] lg:max-h-none rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden">
          {/* Scrollable Body Area */}
          {activeTab === "summary" ? (
            <>
              <div className="flex-1 min-h-0 w-full overflow-auto custom-scrollbar">
                <table className="w-full min-w-[780px] h-full border-collapse text-left">
                  <thead className="sticky top-0 z-10 bg-[#FEFAEE] dark:bg-[#080B11] text-xs sm:text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] border-b border-[#F5E6BE] dark:border-white/[0.08]">
                    <tr>
                      <th className="px-4 py-3 w-14">#</th>
                      <th className="px-4 py-3">Product Details</th>
                      <th className="px-4 py-3 text-center">Damaged Qty</th>
                      <th className="px-4 py-3 text-center">Undamaged Qty</th>
                      <th className="px-4 py-3 text-center">Quantity</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06] text-xs sm:text-sm">
                    {loading ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-16 text-center align-middle">
                          <Loader2 className="h-7 w-7 animate-spin mx-auto text-[#B88728] dark:text-[#E8C16D]" />
                        </td>
                      </tr>
                    ) : summaryRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-4 py-16 text-center align-middle text-slate-500 dark:text-slate-400 font-medium"
                        >
                          No Records Found.
                        </td>
                      </tr>
                    ) : (
                      summaryRows.map((row, idx) => (
                        <tr
                          key={row.id}
                          className="hover:bg-[#FEFAEE]/60 dark:hover:bg-white/[0.03] transition-colors"
                        >
                          <td className="px-4 py-3.5 font-bold text-slate-500 dark:text-slate-400 align-top">
                            {(meta.page - 1) * meta.limit + idx + 1}
                          </td>
                          <td className="px-4 py-3.5 space-y-0.5">
                            <div className="text-xs sm:text-sm">
                              <span className="font-bold text-[#0A0E1A] dark:text-white">
                                Product SKU.{" "}
                              </span>
                              <span className="font-mono text-slate-700 dark:text-slate-300">
                                {row.productSku}
                              </span>
                            </div>
                            <div className="text-xs">
                              <span className="font-bold text-slate-700 dark:text-slate-300">
                                Product Name.{" "}
                              </span>
                              <span className="text-slate-600 dark:text-slate-400">
                                {row.productName}
                              </span>
                            </div>
                            <div className="text-xs">
                              <span className="font-bold text-slate-700 dark:text-slate-300">
                                Category.{" "}
                              </span>
                              <span className="text-slate-600 dark:text-slate-400">
                                {row.category}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-center font-bold text-rose-600 dark:text-rose-400">
                            {row.damagedQty}
                          </td>
                          <td className="px-4 py-3.5 text-center font-bold text-emerald-600 dark:text-emerald-400">
                            {row.undamagedQty}
                          </td>
                          <td className="px-4 py-3.5 text-center font-bold text-blue-600 dark:text-blue-400">
                            {row.quantity}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  <tfoot className="sticky bottom-0 z-10 bg-[#FEFAEE] dark:bg-[#080B11] border-t border-[#E7E0D2] dark:border-white/[0.08] text-xs sm:text-sm font-bold">
                    <tr>
                      <td className="px-4 py-2.5 text-[#0A0E1A] dark:text-white" colSpan={2}>
                        Total
                      </td>
                      <td className="px-4 py-2.5 text-center text-rose-600 dark:text-rose-400">
                        {response?.totals?.damagedQty ?? 0}
                      </td>
                      <td className="px-4 py-2.5 text-center text-emerald-600 dark:text-emerald-400">
                        {response?.totals?.undamagedQty ?? 0}
                      </td>
                      <td className="px-4 py-2.5 text-center text-blue-600 dark:text-blue-400">
                        {response?.totals?.quantity ?? 0}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              <div className="shrink-0">
                <Pagination
                  page={meta.page}
                  totalPages={meta.totalPages}
                  total={meta.total}
                  limit={meta.limit}
                  options={[10, 20, 50, 100]}
                  itemName="records"
                  isLoading={loading}
                  variant="dark"
                  className="border-t border-[#F1E8D0] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-none dark:bg-[#080B11] px-4 sm:px-6 py-3 sm:py-3.5"
                  onPageChange={setPage}
                  onLimitChange={(newLimit) => {
                    setLimit(newLimit);
                    setPage(1);
                  }}
                />
              </div>
            </>
          ) : activeTab === "detail" ? (
            <>
              <div className="flex-1 min-h-0 w-full overflow-auto custom-scrollbar">
                <table className="w-full min-w-[1150px] h-full border-collapse text-left">
                  <thead className="sticky top-0 z-10 bg-[#FEFAEE] dark:bg-[#080B11] text-xs sm:text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] border-b border-[#F5E6BE] dark:border-white/[0.08]">
                    <tr>
                      <th className="px-4 py-3">Webstore / #</th>
                      <th className="px-4 py-3">Order & SKU Details</th>
                      <th className="px-4 py-3">Return Date</th>
                      <th className="px-4 py-3">Transfer In</th>
                      <th className="px-4 py-3">Reason</th>
                      <th className="px-4 py-3 text-center">Return Qty</th>
                      <th className="px-4 py-3 text-right">Return Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06] text-xs sm:text-sm">
                    {loading ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-16 text-center align-middle">
                          <Loader2 className="h-7 w-7 animate-spin mx-auto text-[#B88728] dark:text-[#E8C16D]" />
                        </td>
                      </tr>
                    ) : detailRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          className="px-4 py-16 text-center align-middle text-slate-500 dark:text-slate-400 font-medium"
                        >
                          No Records Found.
                        </td>
                      </tr>
                    ) : (
                      detailRows.map((row, idx) => (
                        <tr
                          key={row.id}
                          className="hover:bg-[#FEFAEE]/60 dark:hover:bg-white/[0.03] transition-colors"
                        >
                          <td className="px-4 py-3.5 align-top">
                            <div className="font-bold text-[#0A0E1A] dark:text-white mb-1">
                              {(meta.page - 1) * meta.limit + idx + 1}
                            </div>
                            <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] px-2 py-1 text-[11px] font-bold text-[#6A4D1D] dark:text-[#E8C16D]">
                              {row.marketplaceName}
                            </div>
                            <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 font-medium max-w-[160px]">
                              {row.webstoreName}
                            </div>
                          </td>
                          <td className="px-4 py-3.5 space-y-1">
                            <div className="text-xs flex flex-wrap gap-x-2">
                              <span>
                                <strong className="text-slate-700 dark:text-slate-300">
                                  Order No.{" "}
                                </strong>
                                <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                                  {row.orderNo}
                                </span>
                              </span>
                              <span className="text-slate-400">|</span>
                              <span>
                                <strong className="text-slate-700 dark:text-slate-300">
                                  Date.{" "}
                                </strong>
                                <span className="text-rose-600 dark:text-rose-400 font-semibold">
                                  {formatDisplayDate(row.orderDate)}
                                </span>
                              </span>
                              <span className="text-slate-400">|</span>
                              <span>
                                <strong className="text-slate-700 dark:text-slate-300">
                                  Fwd. Courier Partner.{" "}
                                </strong>
                                <span>{row.fwdCourierPartner}</span>
                              </span>
                              <span className="text-slate-400">|</span>
                              <span>
                                <strong className="text-slate-700 dark:text-slate-300">
                                  Fwd. Tracking No.{" "}
                                </strong>
                                <span>{row.fwdTrackingNo}</span>
                              </span>
                            </div>
                            <div className="text-xs">
                              <strong className="text-slate-700 dark:text-slate-300">
                                Marketplace SKU.{" "}
                              </strong>
                              <span className="font-mono text-slate-600 dark:text-slate-400">
                                {row.marketplaceSku}
                              </span>
                            </div>
                            <div className="text-xs">
                              <strong className="text-slate-700 dark:text-slate-300">
                                Product SKU.{" "}
                              </strong>
                              <span className="font-mono text-slate-800 dark:text-slate-200">
                                {row.productSku}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap text-slate-700 dark:text-slate-300">
                            {formatDisplayDate(row.returnDate)}
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap font-semibold text-emerald-600 dark:text-emerald-400">
                            {row.transferIn}
                          </td>
                          <td className="px-4 py-3.5 text-slate-600 dark:text-slate-400">
                            {row.reason}
                          </td>
                          <td className="px-4 py-3.5 text-center font-bold text-rose-600 dark:text-rose-400">
                            {row.returnQty}
                          </td>
                          <td className="px-4 py-3.5 text-right font-bold text-emerald-600 dark:text-emerald-400 font-mono">
                            {Number(row.returnAmount || 0).toFixed(2)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  <tfoot className="sticky bottom-0 z-10 bg-[#FEFAEE] dark:bg-[#080B11] border-t border-[#E7E0D2] dark:border-white/[0.08] text-xs sm:text-sm font-bold">
                    <tr>
                      <td className="px-4 py-2.5 text-[#0A0E1A] dark:text-white" colSpan={5}>
                        Total
                      </td>
                      <td className="px-4 py-2.5 text-center text-rose-600 dark:text-rose-400">
                        {response?.totals?.returnQty ?? 0}
                      </td>
                      <td className="px-4 py-2.5 text-right text-emerald-600 dark:text-emerald-400 font-mono">
                        {Number(response?.totals?.returnAmount ?? 0).toFixed(2)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              <div className="shrink-0">
                <Pagination
                  page={meta.page}
                  totalPages={meta.totalPages}
                  total={meta.total}
                  limit={meta.limit}
                  options={[10, 20, 50, 100]}
                  itemName="records"
                  isLoading={loading}
                  variant="dark"
                  className="border-t border-[#F1E8D0] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-none dark:bg-[#080B11] px-4 sm:px-6 py-3 sm:py-3.5"
                  onPageChange={setPage}
                  onLimitChange={(newLimit) => {
                    setLimit(newLimit);
                    setPage(1);
                  }}
                />
              </div>
            </>
          ) : activeTab === "reason" ? (
            <>
              <div className="flex-1 min-h-0 w-full overflow-auto custom-scrollbar">
                <table className="w-full min-w-[600px] border-collapse text-left">
                  <thead className="sticky top-0 z-10 bg-[#FEFAEE] dark:bg-[#080B11] text-xs sm:text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] border-b border-[#F5E6BE] dark:border-white/[0.08]">
                    <tr>
                      <th className="px-4 py-3">Return Reason</th>
                      <th className="px-4 py-3 text-center">No. of Units</th>
                      <th className="px-4 py-3 text-right">Return %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06] text-xs sm:text-sm">
                    {loading ? (
                      <tr>
                        <td colSpan={3} className="px-4 py-16 text-center align-middle">
                          <Loader2 className="h-7 w-7 animate-spin mx-auto text-[#B88728] dark:text-[#E8C16D]" />
                        </td>
                      </tr>
                    ) : reasonRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={3}
                          className="px-4 py-16 text-center text-slate-500 dark:text-slate-400 font-medium"
                        >
                          No Records Found.
                        </td>
                      </tr>
                    ) : (
                      (() => {
                        const maxUnits = Math.max(...reasonRows.map((r) => r.units || 0), 1);
                        return reasonRows.map((row) => {
                          const barPct = Math.max(4, Math.round(((row.units || 0) / maxUnits) * 100));
                          return (
                            <tr
                              key={row.id}
                              className="hover:bg-[#FEFAEE]/60 dark:hover:bg-white/[0.03] transition-colors"
                            >
                              <td className="px-4 py-3.5 font-semibold text-[#0A0E1A] dark:text-white">
                                {row.reason}
                              </td>
                              <td className="px-4 py-3.5">
                                <AnimatedUnitsBar units={row.units || 0} barPct={barPct} />
                              </td>
                              <td className="px-4 py-3.5 text-right font-mono font-bold text-[#B88728] dark:text-[#E8C16D]">
                                {row.returnPercent}%
                              </td>
                            </tr>
                          );
                        });
                      })()
                    )}
                  </tbody>
                </table>
              </div>

              {(() => {
                const highestReason = reasonRows.length > 0 ? reasonRows[0] : null;
                const lowestReason =
                  reasonRows.length > 1
                    ? reasonRows[reasonRows.length - 1]
                    : reasonRows.length === 1
                    ? reasonRows[0]
                    : null;
                return (
                  <div className="shrink-0 flex flex-wrap items-center gap-6 sm:gap-8 px-4 sm:px-6 py-3 border-t border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/80 dark:bg-[#080B11]/90 text-xs">
                    <div className="flex flex-col gap-1 font-semibold">
                      <div className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300">
                        <span className="h-2.5 w-2.5 rounded-xs bg-rose-600 inline-block" />
                        <span>High</span>
                      </div>
                      <div className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300">
                        <span className="h-2.5 w-2.5 rounded-xs bg-emerald-600 inline-block" />
                        <span>Low</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="h-8 w-1.5 rounded-xs bg-rose-600 inline-block" />
                      <div className="flex flex-col">
                        <span className="font-bold text-[#0A0E1A] dark:text-white">
                          {highestReason ? highestReason.reason : "High"}
                        </span>
                        <span className="font-mono font-bold text-slate-700 dark:text-slate-300">
                          {highestReason ? highestReason.units : response?.totals?.highCount ?? 0}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="h-8 w-1.5 rounded-xs bg-emerald-600 inline-block" />
                      <div className="flex flex-col">
                        <span className="font-bold text-[#0A0E1A] dark:text-white">
                          {lowestReason ? lowestReason.reason : "Low"}
                        </span>
                        <span className="font-mono font-bold text-slate-700 dark:text-slate-300">
                          {lowestReason ? lowestReason.units : response?.totals?.lowCount ?? 0}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })()}

              <div className="shrink-0">
                <Pagination
                  page={meta.page}
                  totalPages={meta.totalPages}
                  total={meta.total}
                  limit={meta.limit}
                  options={[10, 20, 50, 100]}
                  itemName="reasons"
                  isLoading={loading}
                  variant="dark"
                  className="border-t border-[#F1E8D0] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-none dark:bg-[#080B11] px-4 sm:px-6 py-3 sm:py-3.5"
                  onPageChange={setPage}
                  onLimitChange={(newLimit) => {
                    setLimit(newLimit);
                    setPage(1);
                  }}
                />
              </div>
            </>
          ) : (
            <div className="flex-1 min-h-0 p-2 sm:p-4 flex flex-col">
              {loading ? (
                <div className="flex-1 flex items-center justify-center">
                  <Loader2 className="h-7 w-7 animate-spin text-[#B88728] dark:text-[#E8C16D]" />
                </div>
              ) : (
                <div className="w-full flex-1 min-h-0 flex flex-col">
                  <ReturnBarChart
                    data={chartData}
                    emptyMessage="No Records Found."
                    verticalLabels={activeTab === "sku" || activeTab === "state"}
                  />
                </div>
              )}
            </div>
          )}
        </section>

      </div>
    </DashboardLayout>
  );
}
