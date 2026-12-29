"use client";

import React, { useState, useEffect, useCallback } from "react";
import { BarChart3, Download, Search, X, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import DateRangePicker from "@/components/ui/DateRangePicker";
import ReturnBarChart from "@/components/Dashboard/Report/components/return/ReturnBarChart";
import {
  purchaseAnalysisService,
  type PurchaseAnalysisTab,
  type PurchaseAnalysisResponse,
} from "./services/purchaseAnalysis.service";

const TABS: { key: PurchaseAnalysisTab; label: string; description: string }[] = [
  {
    key: "party",
    label: "Party Wise",
    description: "Provides Party wise Purchase of SKUs in specified time duration.",
  },
  {
    key: "month",
    label: "Month Wise",
    description: "Provides Month wise Purchase of SKUs in specified time duration...",
  },
  {
    key: "sku",
    label: "SKU Wise",
    description: "Provides purchase of SKUs in specified time duration.",
  },
];

export default function PurchaseAnalysisView() {
  const [activeTab, setActiveTab] = useState<PurchaseAnalysisTab>("party");

  // Nothing selected by default
  const [fromDate, setFromDate] = useState<Date | undefined>(undefined);
  const [toDate, setToDate] = useState<Date | undefined>(undefined);
  const [supplierName, setSupplierName] = useState("");

  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadingChallans, setDownloadingChallans] = useState(false);
  const [response, setResponse] = useState<PurchaseAnalysisResponse | null>(null);

  const buildFilterPayload = useCallback(
    () => ({
      tab: activeTab,
      startDate: fromDate ? format(fromDate, "yyyy-MM-dd") : undefined,
      endDate: toDate ? format(toDate, "yyyy-MM-dd") : undefined,
      supplierName:
        activeTab === "month" && supplierName.trim()
          ? supplierName.trim()
          : undefined,
    }),
    [activeTab, fromDate, toDate, supplierName]
  );

  const fetchAnalysis = useCallback(async () => {
    try {
      setLoading(true);
      const data = await purchaseAnalysisService.getPurchaseAnalysis(
        buildFilterPayload()
      );
      setResponse(data);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to load purchase analysis.";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [buildFilterPayload]);

  useEffect(() => {
    fetchAnalysis();
  }, [activeTab]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSearch = () => {
    fetchAnalysis();
  };

  const handleReset = () => {
    setFromDate(undefined);
    setToDate(undefined);
    setSupplierName("");
    setTimeout(() => {
      fetchAnalysis();
    }, 0);
  };

  const handleDownloadReport = async () => {
    try {
      setDownloading(true);
      const blob = await purchaseAnalysisService.exportPurchaseAnalysisExcel(
        buildFilterPayload()
      );
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `purchase-analysis-${activeTab}-${format(new Date(), "yyyy-MM-dd")}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success("Purchase analysis exported to Excel.");
    } catch {
      toast.error("Failed to export purchase analysis.");
    } finally {
      setDownloading(false);
    }
  };

  const handleDownloadChallans = async () => {
    try {
      setDownloadingChallans(true);
      const blob = await purchaseAnalysisService.exportReceivedChallansExcel({
        startDate: fromDate ? format(fromDate, "yyyy-MM-dd") : undefined,
        endDate: toDate ? format(toDate, "yyyy-MM-dd") : undefined,
        supplierName:
          activeTab === "month" && supplierName.trim()
            ? supplierName.trim()
            : undefined,
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `received-challans-${format(new Date(), "yyyy-MM-dd")}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success("Received challans exported to Excel.");
    } catch {
      toast.error("Failed to export received challans.");
    } finally {
      setDownloadingChallans(false);
    }
  };

  const activeTabMeta = TABS.find((t) => t.key === activeTab) || TABS[0];
  const chartData = response?.chartData ?? [];
  const needsHorizontalScroll =
    (activeTab === "sku" || activeTab === "party") && chartData.length > 35;

  return (
    <DashboardLayout title="Purchase Analysis">
      <div className="flex flex-col gap-3 sm:gap-4 font-sans max-w-[1600px] mx-auto w-full lg:h-[calc(100dvh-135px)] lg:min-h-[520px] lg:overflow-hidden">
        {/* 1. Page Header Card (Vouchers UI) */}
        <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-6 shadow-sm">
          <div className="flex flex-col gap-3.5 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
              <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
                <BarChart3 className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black font-heading tracking-tight text-[#0A0E1A] dark:text-white truncate">
                  Purchase Analysis
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  Analyze finish goods SKU purchases across parties, months, and SKUs.
                </p>
              </div>
            </div>

            <div className="flex flex-col min-[375px]:flex-row min-[375px]:flex-nowrap items-stretch min-[375px]:items-center gap-2 min-[375px]:gap-1.5 sm:gap-2.5 w-full md:w-auto shrink-0">
              <button
                type="button"
                onClick={handleDownloadReport}
                disabled={downloading}
                className="inline-flex w-full min-[375px]:w-auto shrink-0 min-h-[40px] sm:h-11 items-center justify-center gap-1.5 sm:gap-2 rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] dark:bg-[#F5C451] dark:hover:bg-[#e0b040] active:scale-[0.97] px-4 min-[375px]:px-3 sm:px-5 py-2 text-xs min-[375px]:text-[11px] min-[400px]:text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-[#080B11] transition-all cursor-pointer shadow-sm disabled:opacity-60 whitespace-nowrap"
              >
                {downloading ? (
                  <Loader2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 animate-spin shrink-0" />
                ) : (
                  <Download className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
                )}
                <span>Download</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadChallans}
                disabled={downloadingChallans}
                className="inline-flex w-full min-[375px]:flex-1 md:flex-none min-[375px]:w-auto min-w-0 min-h-[40px] sm:h-11 items-center justify-center gap-1.5 sm:gap-2 rounded-2xl border border-[#E8C16D]/60 dark:border-white/[0.15] bg-[#FEFAEE] dark:bg-[#080B11] px-3 min-[375px]:px-2.5 sm:px-5 py-2 text-xs min-[375px]:text-[11px] min-[400px]:text-xs sm:text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] transition-all hover:bg-[#FDF2D1] hover:border-[#E8C16D] hover:text-[#4A3514] dark:hover:bg-[#E8C16D] dark:hover:text-[#0A0E1A] ring-1 ring-[#E8C16D]/20 dark:ring-0 cursor-pointer shadow-xs disabled:opacity-60 whitespace-nowrap"
              >
                {downloadingChallans ? (
                  <Loader2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 animate-spin shrink-0" />
                ) : (
                  <Download className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
                )}
                <span className="truncate">Download Received Challan(s)</span>
              </button>
            </div>
          </div>
        </section>

        {/* 2. Tabs & Filter Toolbar Card (Vouchers UI) */}
        <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden">
          <div className="border-b border-[#E7E0D2] dark:border-white/[0.08] bg-[#FEFAEE]/70 dark:bg-[#080B11] px-2 sm:px-5 pt-2.5">
            <div className="grid grid-cols-3 sm:flex sm:items-center gap-1 sm:gap-1.5">
              {TABS.map((tab) => {
                const isActive = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveTab(tab.key)}
                    className={`px-2 sm:px-4 py-2 text-xs sm:text-sm font-bold rounded-t-xl border border-b-0 transition-all cursor-pointer whitespace-nowrap text-center ${
                      isActive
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

          <div className="p-3.5 sm:p-4 space-y-2.5">
            <p className="text-xs font-medium text-[#6A4D1D] dark:text-[#E8C16D]">
              {activeTabMeta.description}
            </p>

            <div className="flex flex-col min-[375px]:flex-row min-[375px]:flex-wrap lg:flex-nowrap items-stretch min-[375px]:items-center gap-2 sm:gap-2.5">
              <div className="w-full min-[375px]:flex-1 sm:flex-none sm:w-auto min-w-0 shrink-0">
                <DateRangePicker
                  compact
                  align="start"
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
                  className="w-full sm:w-auto"
                  triggerClassName="w-full min-w-0 sm:min-w-[230px]"
                />
              </div>

              {activeTab === "month" && (
                <div className="w-full min-[375px]:order-3 sm:order-none sm:flex-1 sm:min-w-[140px] lg:max-w-[260px]">
                  <input
                    type="text"
                    value={supplierName}
                    onChange={(e) => setSupplierName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleSearch();
                    }}
                    placeholder="Supplier Name"
                    className="h-10 sm:h-11 w-full rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] px-3.5 text-xs sm:text-sm font-medium text-[#0A0E1A] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#E8C16D] focus:ring-2 focus:ring-[#E8C16D]/30"
                  />
                </div>
              )}

              <div className="flex items-center gap-2 w-full min-[375px]:w-auto sm:ml-auto shrink-0">
                <button
                  type="button"
                  onClick={handleSearch}
                  title="Search"
                  className="inline-flex flex-1 min-[375px]:flex-none h-10 sm:h-11 px-3.5 items-center justify-center gap-1.5 rounded-xl bg-[#E8C16D] hover:bg-[#d8b05c] dark:bg-[#F5C451] dark:hover:bg-[#e0b040] text-[#0A0E1A] dark:text-[#080B11] text-xs font-bold shadow-xs transition cursor-pointer"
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
                  className="inline-flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#131622] text-slate-600 dark:text-slate-300 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 shadow-xs transition cursor-pointer shrink-0"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Full-Height Chart Card */}
        <section className="flex-1 min-h-[340px] min-[375px]:min-h-[380px] min-[425px]:min-h-[420px] sm:min-h-[460px] lg:min-h-0 flex flex-col rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden">
          <div
            className={`flex-1 min-h-0 p-2 sm:p-4 flex flex-col ${
              needsHorizontalScroll || chartData.length > 8
                ? "overflow-x-auto custom-scrollbar"
                : ""
            }`}
          >
            {loading ? (
              <div className="flex-1 flex items-center justify-center">
                <Loader2 className="h-7 w-7 animate-spin text-[#B88728] dark:text-[#E8C16D]" />
              </div>
            ) : (
              <div
                className="flex-1 min-h-0 flex flex-col"
                style={
                  needsHorizontalScroll
                    ? { minWidth: `${chartData.length * 40}px` }
                    : { width: "100%" }
                }
              >
                <ReturnBarChart
                  data={chartData}
                  emptyMessage="No Records Found."
                  verticalLabels={activeTab === "party" || activeTab === "sku"}
                />
              </div>
            )}
          </div>
        </section>
      </div>
    </DashboardLayout>
  );
}
