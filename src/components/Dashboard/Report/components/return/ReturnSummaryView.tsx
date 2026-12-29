"use client";

import React, { useState, useEffect, useCallback } from "react";
import { RotateCcw, Loader2, Eye, ArrowLeft } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import SearchBar from "@/components/ui/SearchBar";
import DateRangePicker from "@/components/ui/DateRangePicker";
import Pagination from "@/components/ui/Pagination";
import {
  returnReportService,
  type ReturnSummaryItem,
  type ReturnSummaryResponse,
} from "../../services/returnReport.service";

function formatDisplayDate(dateStr?: string | null): string {
  if (!dateStr) return "-";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return format(d, "dd-MM-yyyy");
}

function formatAmount(val: number): string {
  return Number(val || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function ReturnSummaryView() {
  // Nothing selected by default
  const [searchQuery, setSearchQuery] = useState("");
  const [fromDate, setFromDate] = useState<Date | undefined>(undefined);
  const [toDate, setToDate] = useState<Date | undefined>(undefined);

  // Global pagination default 10 rows
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<ReturnSummaryResponse | null>(null);
  const [selectedBatch, setSelectedBatch] = useState<ReturnSummaryItem | null>(null);

  const fetchSummary = useCallback(
    async (overridePage?: number, overrideLimit?: number) => {
      try {
        setLoading(true);
        const res = await returnReportService.getReturnSummary({
          search: searchQuery.trim() || undefined,
          startDate: fromDate ? format(fromDate, "yyyy-MM-dd") : undefined,
          endDate: toDate ? format(toDate, "yyyy-MM-dd") : undefined,
          page: overridePage ?? page,
          limit: overrideLimit ?? limit,
        });
        setData(res);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Failed to load return summary.";
        toast.error(msg);
      } finally {
        setLoading(false);
      }
    },
    [searchQuery, fromDate, toDate, page, limit]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchSummary();
    }, 250);
    return () => clearTimeout(timer);
  }, [fetchSummary]);

  const items = data?.items ?? [];
  const meta = data?.meta || { total: 0, page, limit, totalPages: 1 };
  const totals = data?.totals || { totalReturnQty: 0, totalReturnAmount: 0 };

  return (
    <DashboardLayout title="Return Summary">
      <div className="flex flex-col gap-3 sm:gap-4 font-sans max-w-[1600px] mx-auto w-full lg:h-[calc(100dvh-135px)] lg:min-h-[520px] lg:overflow-hidden">
        {/* Page Header Card (Vouchers UI) */}
        <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-6 shadow-sm">
          <div className="flex flex-col gap-3.5 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
              <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
                <RotateCcw className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black font-heading tracking-tight text-[#0A0E1A] dark:text-white truncate">
                  Return Summary
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  {selectedBatch
                    ? `Batch details for ${selectedBatch.returnBatchNo}`
                    : "Batch-wise marketplace return summary and return batch details."}
                </p>
              </div>
            </div>

            {selectedBatch && (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setSelectedBatch(null)}
                  className="inline-flex min-h-[40px] sm:h-11 items-center justify-center gap-2 rounded-2xl bg-[#E8C16D] hover:bg-[#d8b05c] dark:bg-[#F5C451] dark:hover:bg-[#e0b040] active:scale-[0.97] px-4 sm:px-5 py-2 text-xs sm:text-sm font-bold text-[#0A0E1A] dark:text-[#080B11] transition-all cursor-pointer shadow-sm whitespace-nowrap"
                >
                  <ArrowLeft className="h-4 w-4 shrink-0" />
                  <span>Back to Summary</span>
                </button>
              </div>
            )}
          </div>
        </section>

        {selectedBatch ? (
          /* Inline Batch Details View */
          <section className="flex-1 min-h-0 flex flex-col max-h-[65dvh] lg:max-h-none rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden">
            <div className="flex-1 min-h-0 w-full overflow-auto custom-scrollbar">
              <table className="w-full min-w-[900px] h-full border-collapse text-left">
                <thead className="sticky top-0 z-10 bg-[#FEFAEE] dark:bg-[#080B11] text-xs sm:text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] border-b border-[#F5E6BE] dark:border-white/[0.08]">
                  <tr>
                    <th className="px-4 py-3.5 w-14">No.</th>
                    <th className="px-4 py-3.5">Batch Code</th>
                    <th className="px-4 py-3.5">Rack Address</th>
                    <th className="px-4 py-3.5">Product SKU</th>
                    <th className="px-4 py-3.5 text-center">Units</th>
                    <th className="px-4 py-3.5 text-center">Date</th>
                    <th className="px-4 py-3.5 text-center">Inward By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06] text-xs sm:text-sm">
                  {selectedBatch.details.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-4 py-16 text-center align-middle text-slate-500 dark:text-slate-400 font-medium"
                      >
                        No Records Found.
                      </td>
                    </tr>
                  ) : (
                    selectedBatch.details.map((d, idx) => (
                      <tr
                        key={d.id}
                        className="hover:bg-[#FEFAEE]/60 dark:hover:bg-white/[0.03] transition-colors"
                      >
                        <td className="px-4 py-3.5 font-bold text-slate-500 dark:text-slate-400">
                          {idx + 1}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs font-semibold text-[#0A0E1A] dark:text-white">
                          {selectedBatch.returnBatchNo}
                        </td>
                        <td className="px-4 py-3.5 text-slate-700 dark:text-slate-300">
                          {d.rackAddress || selectedBatch.webstoreName}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs font-semibold text-[#0A0E1A] dark:text-white">
                          {d.productSku}
                        </td>
                        <td className="px-4 py-3.5 text-center font-bold text-blue-600 dark:text-blue-400">
                          {d.returnQty}
                        </td>
                        <td className="px-4 py-3.5 text-center whitespace-nowrap text-slate-700 dark:text-slate-300">
                          {formatDisplayDate(selectedBatch.ocReturnDate)}
                        </td>
                        <td className="px-4 py-3.5 text-center text-slate-700 dark:text-slate-300">
                          {selectedBatch.returnedBy}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                <tfoot className="sticky bottom-0 z-10 bg-[#FEFAEE] dark:bg-[#080B11] border-t border-[#E7E0D2] dark:border-white/[0.08] text-xs sm:text-sm font-bold">
                  <tr>
                    <td className="px-4 py-2.5 text-right text-[#0A0E1A] dark:text-white" colSpan={4}>
                      Total Inward Units
                    </td>
                    <td className="px-4 py-2.5 text-center text-blue-600 dark:text-blue-400">
                      {selectedBatch.returnQty}
                    </td>
                    <td colSpan={2} />
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>
        ) : (
          <>
            {/* Filter Toolbar Card (Vouchers UI) */}
        <section className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 sm:p-4 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <SearchBar
              value={searchQuery}
              onChange={(val) => {
                setSearchQuery(val);
                setPage(1);
              }}
              placeholder="Global search..."
              ariaLabel="Global search"
              className="w-full sm:w-auto sm:max-w-md sm:flex-1"
            />

            <div className="w-full sm:w-auto shrink-0">
              <DateRangePicker
                compact
                from={fromDate}
                to={toDate}
                onChange={(range) => {
                  setFromDate(range.from);
                  setToDate(range.to);
                  setPage(1);
                }}
                onClear={() => {
                  setFromDate(undefined);
                  setToDate(undefined);
                  setPage(1);
                }}
                placeholder="Select Date Range"
                triggerClassName="min-w-0 sm:min-w-[230px]"
              />
            </div>
          </div>
        </section>

        {/* Full-Height Table Card */}
        <section className="flex-1 min-h-0 flex flex-col max-h-[65dvh] lg:max-h-none rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm overflow-hidden">
          <div className="flex-1 min-h-0 w-full overflow-auto custom-scrollbar">
            <table className="w-full min-w-[1050px] h-full border-collapse text-left">
              <thead className="sticky top-0 z-10 bg-[#FEFAEE] dark:bg-[#080B11] text-xs sm:text-sm font-bold text-[#6A4D1D] dark:text-[#E8C16D] border-b border-[#F5E6BE] dark:border-white/[0.08]">
                <tr>
                  <th className="px-4 py-3.5 w-14">No.</th>
                  <th className="px-4 py-3.5">Return Batch No.</th>
                  <th className="px-4 py-3.5 text-center">OC ReturnDate</th>
                  <th className="px-4 py-3.5 text-center">Marketplace Name</th>
                  <th className="px-4 py-3.5 text-center">Webstore</th>
                  <th className="px-4 py-3.5 text-center">Return Qty</th>
                  <th className="px-4 py-3.5 text-right">Return Amount</th>
                  <th className="px-4 py-3.5 text-center">Returned By</th>
                  <th className="px-4 py-3.5 text-center">Return Batch Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06] text-xs sm:text-sm">
                {loading ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-16 text-center align-middle">
                      <Loader2 className="h-6 w-6 animate-spin mx-auto text-[#B88728] dark:text-[#E8C16D]" />
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td
                      colSpan={9}
                      className="px-4 py-16 text-center align-middle text-slate-500 dark:text-slate-400 font-medium"
                    >
                      No Records Found.
                    </td>
                  </tr>
                ) : (
                  items.map((item, idx) => (
                    <tr
                      key={item.id}
                      className="hover:bg-[#FEFAEE]/60 dark:hover:bg-white/[0.03] transition-colors"
                    >
                      <td className="px-4 py-3 font-bold text-slate-500 dark:text-slate-400">
                        {(meta.page - 1) * meta.limit + idx + 1}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-[#0A0E1A] dark:text-white">
                        {item.returnBatchNo}
                      </td>
                      <td className="px-4 py-3 text-center whitespace-nowrap text-slate-700 dark:text-slate-300">
                        {formatDisplayDate(item.ocReturnDate)}
                      </td>
                      <td className="px-4 py-3 text-center font-semibold text-[#0A0E1A] dark:text-white">
                        {item.marketplaceName}
                      </td>
                      <td className="px-4 py-3 text-center text-slate-600 dark:text-slate-300">
                        {item.webstoreName}
                      </td>
                      <td className="px-4 py-3 text-center font-bold text-blue-600 dark:text-blue-400">
                        {item.returnQty}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-[#0A0E1A] dark:text-white">
                        {formatAmount(item.returnAmount)}
                      </td>
                      <td className="px-4 py-3 text-center text-slate-700 dark:text-slate-300">
                        {item.returnedBy}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => setSelectedBatch(item)}
                          className="inline-flex h-8 sm:h-9 items-center justify-center gap-1.5 rounded-xl border border-[#E8C16D]/60 dark:border-white/[0.15] bg-[#FEFAEE] dark:bg-[#080B11] px-3.5 text-xs font-bold text-[#6A4D1D] dark:text-[#E8C16D] hover:bg-[#E8C16D] hover:text-[#0A0E1A] dark:hover:bg-[#F5C451] dark:hover:text-[#080B11] transition-all cursor-pointer whitespace-nowrap"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>Return Batch Details</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot className="sticky bottom-0 z-10 bg-[#FEFAEE] dark:bg-[#080B11] border-t border-[#E7E0D2] dark:border-white/[0.08] text-xs sm:text-sm font-bold">
                <tr>
                  <td
                    className="px-4 py-2.5 text-slate-500 dark:text-slate-400 font-medium text-xs"
                    colSpan={4}
                  >
                    Note. In RackInwardOutward Inventory mode include units which is transfer in Inventory...
                  </td>
                  <td className="px-4 py-2.5 text-center text-[#0A0E1A] dark:text-white">
                    Total Return.
                  </td>
                  <td className="px-4 py-2.5 text-center text-blue-600 dark:text-blue-400">
                    {totals.totalReturnQty}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-[#0A0E1A] dark:text-white">
                    {formatAmount(totals.totalReturnAmount)}
                  </td>
                  <td colSpan={2} />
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
              itemName="batches"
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
        </section>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
