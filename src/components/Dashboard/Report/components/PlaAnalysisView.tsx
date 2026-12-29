"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Download, FileSpreadsheet, Loader2, Search, X } from "lucide-react";
import { format, subMonths } from "date-fns";
import * as XLSX from "exceljs";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import ThemeSelectDropdown, {
  ThemeSelectOption,
} from "@/components/ui/ThemeSelectDropdown";
import DateRangePicker from "@/components/ui/DateRangePicker";
import Pagination from "@/components/ui/Pagination";
import {
  PlaAnalysisResponse,
  PlaAnalysisRow,
  reportService,
} from "../services/report.service";

function parseFilterDate(dateStr?: string): Date | undefined {
  if (!dateStr) return undefined;
  const parts = dateStr.split("-");
  if (parts.length !== 3) return undefined;
  const [y, m, d] = parts.map(Number);
  if (isNaN(y) || isNaN(m) || isNaN(d)) return undefined;
  return new Date(y, m - 1, d);
}

function fmtMoney(val: number): string {
  const num = Number(val || 0);
  const abs = Math.abs(num).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return num < 0 ? `- ₹ ${abs}` : `₹ ${abs}`;
}

function getDefaultDateRange(): { start: string; end: string } {
  const now = new Date();
  const fourMonthsAgo = subMonths(now, 4);
  return {
    start: format(fourMonthsAgo, "yyyy-MM-dd"),
    end: format(now, "yyyy-MM-dd"),
  };
}

export default function PlaAnalysisView() {
  const defaults = useMemo(() => getDefaultDateRange(), []);

  const [marketplace, setMarketplace] = useState("");
  const [webstore, setWebstore] = useState("");
  const [startDate, setStartDate] = useState(defaults.start);
  const [endDate, setEndDate] = useState(defaults.end);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [hasSearched, setHasSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [data, setData] = useState<PlaAnalysisResponse | null>(null);

  useEffect(() => {
    let active = true;
    reportService
      .getPlaAnalysisReport({ page: 1, limit: 10 })
      .then((res) => {
        if (!active) return;
        setData(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const marketplaceOptions: ThemeSelectOption[] = useMemo(() => {
    const list = data?.filterOptions?.marketplaces || [];
    return list.map((name) => ({ value: name, label: name }));
  }, [data?.filterOptions?.marketplaces]);

  const webstoreOptions: ThemeSelectOption[] = useMemo(() => {
    const allStores = data?.filterOptions?.webstores || [];
    const filtered = marketplace
      ? allStores.filter(
          (ws) => ws.marketplaceName.toLowerCase() === marketplace.toLowerCase()
        )
      : allStores;
    return [
      { value: "", label: "Select Webstore" },
      ...filtered.map((ws) => ({ value: ws.storeName, label: ws.storeName })),
    ];
  }, [data?.filterOptions?.webstores, marketplace]);

  const runSearch = useCallback(
    async (targetPage = 1, targetLimit = pageSize) => {
      if (!webstore.trim()) {
        toast.error("Please select a Webstore.");
        return;
      }
      try {
        setLoading(true);
        const res = await reportService.getPlaAnalysisReport({
          marketplace,
          webstore,
          startDate,
          endDate,
          page: targetPage,
          limit: targetLimit,
        });
        setData(res);
        setPage(res.page || targetPage);
        setHasSearched(true);
      } catch (err: unknown) {
        toast.error(
          err instanceof Error ? err.message : "Failed to load PLA Analysis report"
        );
      } finally {
        setLoading(false);
      }
    },
    [marketplace, webstore, startDate, endDate, pageSize]
  );

  const handleReset = () => {
    const resetRange = getDefaultDateRange();
    setMarketplace("");
    setWebstore("");
    setStartDate(resetRange.start);
    setEndDate(resetRange.end);
    setPage(1);
    setHasSearched(false);
    setData((prev) =>
      prev
        ? {
            ...prev,
            rows: [],
            allRows: [],
            total: 0,
            page: 1,
            totalPages: 1,
            summary: {
              totalAdvertisement: 0,
              totalUnitsSold: 0,
              avgCostPerUnit: 0,
            },
          }
        : null
    );
  };

  const handleDownload = async () => {
    const exportRows: PlaAnalysisRow[] = data?.allRows || data?.rows || [];
    if (exportRows.length === 0) {
      toast.error("No records available to download.");
      return;
    }

    try {
      setDownloading(true);
      const wb = new XLSX.Workbook();
      const ws = wb.addWorksheet("PLA Analysis");

      ws.columns = [
        { header: "No.", key: "no", width: 8 },
        { header: "Month-Year", key: "monthYear", width: 18 },
        { header: "Advertisement", key: "advertisement", width: 18 },
        { header: "Units Sold", key: "unitsSold", width: 14 },
        { header: "Cost / Unit", key: "costPerUnit", width: 16 },
      ];

      exportRows.forEach((row, idx) => {
        ws.addRow({
          no: idx + 1,
          monthYear: row.monthYear,
          advertisement: Number(row.advertisement || 0),
          unitsSold: Number(row.unitsSold || 0),
          costPerUnit: Number(row.costPerUnit || 0),
        });
      });

      const headerRow = ws.getRow(1);
      headerRow.font = { bold: true };

      const buffer = await wb.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const storeSlug = webstore.replace(/[^a-zA-Z0-9_-]/g, "_") || "pla";
      a.href = url;
      a.download = `pla-analysis-${storeSlug}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error("Failed to download Excel file.");
    } finally {
      setDownloading(false);
    }
  };

  const rows = data?.rows || [];
  const totalRecords = data?.total || 0;
  const totalPages = data?.totalPages || 1;
  const summary = data?.summary || {
    totalAdvertisement: 0,
    totalUnitsSold: 0,
    avgCostPerUnit: 0,
  };

  return (
    <DashboardLayout title="Marketplace Advertisements [PLA Analysis 2]">
      <div className="flex flex-col gap-3 sm:gap-4 font-sans w-full lg:h-[calc(100dvh-135px)] lg:min-h-[520px] lg:overflow-hidden">
        {/* Header Card matching Bank Voucher page */}
        <div className="shrink-0">
          <section className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 shadow-sm">
            <div className="flex flex-col gap-3.5 md:flex-row md:items-center md:justify-between">
              <div className="flex items-center gap-3.5 sm:gap-4 min-w-0 flex-1">
                <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
                  <FileSpreadsheet className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
                </div>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black font-heading tracking-tight text-[#0A0E1A] dark:text-white truncate">
                    Marketplace Advertisements [PLA Analysis 2]
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                    Analyze monthly marketplace advertisement spend, units sold, and cost per unit.
                  </p>
                </div>
              </div>

              {hasSearched && (
                <button
                  type="button"
                  onClick={handleDownload}
                  disabled={downloading || loading || rows.length === 0}
                  className="inline-flex w-full md:w-auto min-h-[40px] min-[425px]:h-11 items-center justify-center gap-2 rounded-2xl border border-[#E8C16D]/60 dark:border-white/[0.15] bg-[#FEFAEE] dark:bg-[#080B11] px-3 sm:px-5 py-1.5 sm:py-2.5 text-xs sm:text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] transition-all hover:bg-[#FDF2D1] hover:border-[#E8C16D] hover:text-[#4A3514] dark:hover:bg-[#E8C16D] dark:hover:text-[#0A0E1A] ring-1 ring-[#E8C16D]/20 dark:ring-0 cursor-pointer shadow-xs disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  {downloading ? (
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                  ) : (
                    <Download className="h-4 w-4 shrink-0" />
                  )}
                  <span>Download</span>
                </button>
              )}
            </div>
          </section>
        </div>

        {/* Filter Bar Card matching BankVoucherFilters */}
        <div className="shrink-0 relative rounded-2xl sm:rounded-3xl bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.08] p-3 sm:p-4 shadow-sm">
          <div className="flex flex-col md:flex-row md:flex-wrap xl:flex-nowrap md:items-center gap-2.5 xl:justify-between">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:contents gap-2.5 flex-1 min-w-0">
              <div className="w-full md:w-[calc(50%-5px)] xl:w-52 shrink-0">
                <ThemeSelectDropdown
                  value={marketplace}
                  onChange={(val) => {
                    setMarketplace(val);
                    setWebstore("");
                    setHasSearched(false);
                    setPage(1);
                  }}
                  options={marketplaceOptions}
                  placeholder="Select Marketplace"
                  ariaLabel="Select Marketplace"
                  className="w-full"
                  buttonClassName={`w-full justify-between h-10 sm:h-11 px-3 text-xs sm:text-sm rounded-2xl border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] ${
                    !marketplace
                      ? "font-normal text-slate-400"
                      : "font-semibold text-[#0A0E1A] dark:text-white"
                  }`}
                />
              </div>

              <div className="w-full md:w-[calc(50%-5px)] xl:w-64 shrink-0">
                <ThemeSelectDropdown
                  value={webstore}
                  onChange={(val) => {
                    setWebstore(val);
                    if (!val) setHasSearched(false);
                  }}
                  options={webstoreOptions}
                  placeholder="Select Webstore"
                  ariaLabel="Select Webstore"
                  className="w-full"
                  buttonClassName={`w-full justify-between h-10 sm:h-11 px-3 text-xs sm:text-sm rounded-2xl border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11] ${
                    !webstore
                      ? "font-normal text-slate-400"
                      : "font-semibold text-[#0A0E1A] dark:text-white"
                  }`}
                />
              </div>

              <div className="w-full sm:col-span-2 md:flex-1 xl:flex-none xl:w-auto min-w-0">
                <DateRangePicker
                  from={parseFilterDate(startDate)}
                  to={parseFilterDate(endDate)}
                  onChange={(range) => {
                    setStartDate(
                      range.from ? format(range.from, "yyyy-MM-dd") : ""
                    );
                    setEndDate(
                      range.to ? format(range.to, "yyyy-MM-dd") : ""
                    );
                  }}
                  onClear={() => {
                    setStartDate("");
                    setEndDate("");
                  }}
                  placeholder="Select Date Range"
                  className="w-full"
                  triggerClassName="w-full sm:w-full min-w-0 sm:min-w-0 xl:w-auto xl:min-w-[240px] h-10 sm:h-11 py-0 px-3 text-xs sm:text-sm rounded-2xl border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#080B11]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:flex sm:items-center sm:justify-end gap-2 w-full sm:w-auto md:ml-auto shrink-0">
              <button
                type="button"
                onClick={() => runSearch(1, pageSize)}
                disabled={loading}
                title="Search"
                aria-label="Search PLA Analysis"
                className="inline-flex w-full sm:w-auto h-10 sm:h-11 items-center justify-center gap-2 rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] active:scale-[0.97] px-4 sm:px-5 text-xs sm:text-sm font-bold text-[#0A0E1A] transition-all cursor-pointer shadow-sm sm:shrink-0 disabled:opacity-50 whitespace-nowrap"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4 stroke-[2.5]" />
                )}
                <span>Search</span>
              </button>

              <button
                type="button"
                onClick={handleReset}
                disabled={loading}
                title="Reset"
                aria-label="Reset filters"
                className="inline-flex w-full sm:w-auto h-10 sm:h-11 items-center justify-center gap-1.5 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.15] bg-white dark:bg-[#080B11] px-3.5 sm:px-4 text-xs sm:text-sm font-bold text-rose-600 dark:text-rose-400 transition-all hover:border-rose-400/60 hover:bg-rose-50/50 dark:hover:bg-rose-500/10 cursor-pointer sm:shrink-0 disabled:opacity-50 whitespace-nowrap"
              >
                <X className="h-4 w-4" />
                <span>Reset</span>
              </button>
            </div>
          </div>
        </div>

        {/* Table Card matching BankVoucherTable */}
        {hasSearched && (
          <div className="flex-1 min-h-0 flex flex-col max-h-[65dvh] lg:max-h-none">
            <div className="flex-1 flex flex-col min-h-0 max-h-full overflow-hidden w-full rounded-2xl sm:rounded-3xl bg-white dark:bg-[#0F1626] border border-[#E7E0D2] dark:border-white/[0.08] shadow-sm font-sans">
              <div
                className="w-full min-h-0 flex-1 overflow-x-auto overflow-y-auto custom-scrollbar overscroll-contain"
                style={{ WebkitOverflowScrolling: "touch" }}
              >
                <table
                  className={`w-full min-w-[680px] text-left border-collapse font-sans ${
                    !loading && rows.length > 0 ? "h-full" : ""
                  }`}
                >
                  <thead className="sticky top-0 z-20 bg-[#FEFAEE] dark:bg-[#080B11] text-xs sm:text-sm font-bold tracking-wider text-[#6A4D1D] dark:text-[#E8C16D] border-b border-[#F5E6BE] dark:border-white/[0.08] select-none">
                    <tr>
                      <th className="whitespace-nowrap px-3 sm:px-4 py-3 w-16 text-center">
                        No.
                      </th>
                      <th className="whitespace-nowrap px-3 sm:px-4 py-3">
                        Month-Year
                      </th>
                      <th className="whitespace-nowrap px-3 sm:px-4 py-3 text-right">
                        Advertisement
                      </th>
                      <th className="whitespace-nowrap px-3 sm:px-4 py-3 text-right">
                        Units Sold
                      </th>
                      <th className="whitespace-nowrap px-3 sm:px-4 py-3 text-right">
                        Cost / Unit
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06] text-xs sm:text-[13px] text-[#0A0E1A] dark:text-slate-200 bg-white dark:bg-[#0F1626]">
                    {loading ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-4 py-12 text-center text-slate-500 dark:text-slate-400"
                        >
                          <div className="inline-flex items-center gap-2">
                            <Loader2 className="h-4 w-4 animate-spin text-[#B88728] dark:text-[#E8C16D]" />
                            <span>Loading PLA Analysis...</span>
                          </div>
                        </td>
                      </tr>
                    ) : rows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-4 py-12 text-center text-sm font-medium text-slate-500 dark:text-slate-400"
                        >
                          No Records Found.
                        </td>
                      </tr>
                    ) : (
                      rows.map((row, idx) => (
                        <tr
                          key={row.monthKey}
                          className="transition-colors hover:bg-[#FEFAEE]/60 dark:hover:bg-white/[0.03]"
                        >
                          <td className="px-3 sm:px-4 py-2.5 text-center tabular-nums text-slate-500 dark:text-slate-400">
                            {(page - 1) * pageSize + idx + 1}
                          </td>
                          <td className="px-3 sm:px-4 py-2.5 whitespace-nowrap font-medium">
                            {row.monthYear}
                          </td>
                          <td className="px-3 sm:px-4 py-2.5 whitespace-nowrap text-right font-medium tabular-nums">
                            {fmtMoney(row.advertisement)}
                          </td>
                          <td className="px-3 sm:px-4 py-2.5 whitespace-nowrap text-right font-medium tabular-nums">
                            {Number(row.unitsSold || 0).toLocaleString("en-IN")}
                          </td>
                          <td className="px-3 sm:px-4 py-2.5 whitespace-nowrap text-right font-bold tabular-nums text-[#B88728] dark:text-[#E8C16D]">
                            {fmtMoney(row.costPerUnit)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>

                  {!loading && rows.length > 0 && (
                    <tfoot className="sticky bottom-0 z-20 bg-[#FEFAEE] dark:bg-[#080B11] text-xs sm:text-[13px] font-bold text-[#0A0E1A] dark:text-white border-t-2 border-[#E7E0D2] dark:border-white/[0.1]">
                      <tr>
                        <td className="px-3 sm:px-4 py-3" colSpan={2}>
                          Total. {totalRecords}
                        </td>
                        <td className="px-3 sm:px-4 py-3 text-right tabular-nums">
                          Sum. {fmtMoney(summary.totalAdvertisement)}
                        </td>
                        <td className="px-3 sm:px-4 py-3 text-right tabular-nums">
                          Sum.{" "}
                          {Number(summary.totalUnitsSold || 0).toLocaleString(
                            "en-IN"
                          )}
                        </td>
                        <td className="px-3 sm:px-4 py-3 text-right tabular-nums text-[#B88728] dark:text-[#E8C16D]">
                          Avg. {fmtMoney(summary.avgCostPerUnit)}
                        </td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>

              <div className="shrink-0">
                <Pagination
                  page={page}
                  totalPages={Math.max(1, totalPages)}
                  totalRecords={totalRecords}
                  total={totalRecords}
                  pageSize={pageSize}
                  limit={pageSize}
                  itemName="entries"
                  variant="dark"
                  options={[10, 20, 50, 100]}
                  className="border-t border-[#F1E8D0] bg-[#FEFAEE] dark:bg-none px-4 sm:px-6 py-3 sm:py-3.5 dark:border-white/[0.08] dark:bg-[#080B11] rounded-b-2xl sm:rounded-b-3xl"
                  isLoading={loading}
                  onPageChange={(nextPage) => {
                    setPage(nextPage);
                    runSearch(nextPage, pageSize);
                  }}
                  onLimitChange={(nextSize) => {
                    setPageSize(nextSize);
                    setPage(1);
                    runSearch(1, nextSize);
                  }}
                  onPageSizeChange={(nextSize) => {
                    setPageSize(nextSize);
                    setPage(1);
                    runSearch(1, nextSize);
                  }}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
