"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { format, endOfMonth } from "date-fns";
import {
  ArrowLeft,
  Check,
  Loader2,
  RotateCcw,
  Search,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import DateRangePicker from "@/components/ui/DateRangePicker";
import {
  RemunerationSalaryItem,
  RemunerationSalarySummary,
  reportService,
} from "../services/report.service";

function getDefaultPeriod(): { start: string; end: string } {
  const now = new Date();
  const day = now.getDate();
  if (day <= 15) {
    return {
      start: format(new Date(now.getFullYear(), now.getMonth(), 1), "yyyy-MM-dd"),
      end: format(new Date(now.getFullYear(), now.getMonth(), 15), "yyyy-MM-dd"),
    };
  }
  return {
    start: format(new Date(now.getFullYear(), now.getMonth(), 16), "yyyy-MM-dd"),
    end: format(endOfMonth(now), "yyyy-MM-dd"),
  };
}

function parseYmd(str?: string): Date | undefined {
  if (!str) return undefined;
  const parts = str.split("-").map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return undefined;
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

function fmtMoney(val: number, negativePrefix = false): string {
  const num = Number(val || 0);
  const formatted = num.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (negativePrefix && num > 0) {
    return `- ₹ ${formatted}`;
  }
  return `₹ ${formatted}`;
}

export default function NewSalaryReportView() {
  const router = useRouter();
  const initialPeriod = useMemo(() => getDefaultPeriod(), []);

  const [startDate, setStartDate] = useState(initialPeriod.start);
  const [endDate, setEndDate] = useState(initialPeriod.end);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [generated, setGenerated] = useState(false);
  const [summary, setSummary] = useState<RemunerationSalarySummary | null>(null);
  const [items, setItems] = useState<RemunerationSalaryItem[]>([]);

  const handleGenerate = async () => {
    if (!startDate || !endDate) {
      toast.info("Please select a date range first.");
      return;
    }
    try {
      setGenerating(true);
      const data = await reportService.generateRemunerationSalary({
        startDate,
        endDate,
      });
      setSummary(data.summary);
      setItems(data.items || []);
      setGenerated(true);
    } catch (err: any) {
      toast.error(err?.message || "Failed to generate report");
    } finally {
      setGenerating(false);
    }
  };

  const handleReset = () => {
    setStartDate(initialPeriod.start);
    setEndDate(initialPeriod.end);
    setGenerated(false);
    setSummary(null);
    setItems([]);
  };

  const handleSave = async () => {
    if (!summary) return;
    try {
      setSaving(true);
      await reportService.saveRemunerationSalary({
        ...summary,
        items,
      });
      toast.success("Salary report saved.");
      router.push("/dashboard/report/account/remuneration-salary");
    } catch (err: any) {
      toast.error(err?.message || "Failed to save salary report");
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout title="Remuneration & Salary Report">
      <div className="p-4 sm:p-6 space-y-4">
        {/* Header Card matching OrderOS UI */}
        <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0B0F1A] p-4 sm:px-6 sm:py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() =>
                router.push("/dashboard/report/account/remuneration-salary")
              }
              className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-[#E7E0D2] dark:border-white/[0.1] bg-[#FAF8F4] dark:bg-[#080B11] text-[#0A0E1A] dark:text-slate-200 hover:border-[#E8C16D] cursor-pointer transition shrink-0"
              title="Back to Remuneration & Salary Report"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>

            <div className="w-10 h-10 rounded-full bg-[#FEFAEE] dark:bg-[#E8C16D]/10 border border-[#E8C16D]/30 flex items-center justify-center text-[#B88728] dark:text-[#E8C16D] shrink-0">
              <Wallet className="w-5 h-5" />
            </div>

            <div>
              <h1 className="text-lg font-bold tracking-tight text-[#0A0E1A] dark:text-white">
                Remuneration &amp; Salary Report
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Select period dates and generate payroll breakdown
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <DateRangePicker
              from={parseYmd(startDate)}
              to={parseYmd(endDate)}
              onChange={(range) => {
                setStartDate(range.from ? format(range.from, "yyyy-MM-dd") : "");
                setEndDate(range.to ? format(range.to, "yyyy-MM-dd") : "");
              }}
              onClear={() => {
                setStartDate("");
                setEndDate("");
              }}
              placeholder="Select date range"
              className="w-56 shrink-0"
              triggerClassName="w-56 sm:w-56 min-w-0 sm:min-w-0 h-9 sm:h-9 py-0 px-3.5 text-xs rounded-full border-[#E7E0D2] dark:border-white/[0.08] bg-[#FAF8F4] dark:bg-[#080B11]"
            />

            <button
              type="button"
              onClick={handleGenerate}
              disabled={generating}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#E8C16D] hover:bg-[#d9b25d] text-[#0A0E1A] text-xs font-bold shadow-xs cursor-pointer disabled:opacity-50 transition"
            >
              {generating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Search className="w-3.5 h-3.5" />
              )}
              <span>{generating ? "Generating..." : "Generate"}</span>
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-rose-500/30 bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 cursor-pointer transition"
              title="Reset"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Main Content Card */}
        <div className="rounded-2xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0B0F1A] shadow-xs min-h-[70vh] flex flex-col overflow-hidden">
          {!generated ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <div className="w-12 h-12 rounded-full bg-[#FEFAEE] dark:bg-[#E8C16D]/10 border border-[#E8C16D]/30 flex items-center justify-center text-[#B88728] dark:text-[#E8C16D] mb-3">
                <Search className="w-5 h-5" />
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Select a dates and click{" "}
                <span className="font-bold text-[#B88728] dark:text-[#E8C16D]">
                  Generate
                </span>{" "}
                to view the Report.
              </p>
            </div>
          ) : (
            <div className="flex flex-col flex-1">
              {/* Generated Summary Bar + Save Action */}
              {summary && (
                <div className="p-4 border-b border-[#E7E0D2] dark:border-white/[0.08] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 bg-[#FEFAEE]/40 dark:bg-[#080B11]">
                  <div className="flex flex-wrap items-center gap-4 text-xs">
                    <div>
                      <span className="text-slate-400">Period: </span>
                      <span className="font-mono font-bold text-[#B88728] dark:text-[#E8C16D]">
                        {summary.periodLabel}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400">Parties: </span>
                      <span className="font-bold text-[#0A0E1A] dark:text-white">
                        {summary.partiesCount}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400">Net Payable (Remuneration): </span>
                      <span className="font-mono font-bold text-[#B88728] dark:text-[#E8C16D]">
                        {fmtMoney(summary.remunerationNetPayable)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400">Net Payable (Salaried): </span>
                      <span className="font-mono font-bold text-[#B88728] dark:text-[#E8C16D]">
                        {fmtMoney(summary.salariedNetPayable)}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#E8C16D] hover:bg-[#d9b25d] text-xs font-bold text-[#0A0E1A] shadow-xs cursor-pointer disabled:opacity-50 transition self-start lg:self-auto"
                  >
                    {saving ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Check className="w-3.5 h-3.5" />
                    )}
                    <span>{saving ? "Saving..." : "Save Report"}</span>
                  </button>
                </div>
              )}

              {/* Breakdown Table */}
              <div className="overflow-x-auto custom-scrollbar flex-1">
                <table className="w-full text-left border-collapse min-w-[920px]">
                  <thead>
                    <tr className="border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE]/70 dark:bg-[#080B11] text-[10px] font-bold uppercase tracking-wider text-[#6A4D1D] dark:text-[#E8C16D]">
                      <th className="py-3 px-4 text-center w-12">NO.</th>
                      <th className="py-3 px-4">EMP ID.</th>
                      <th className="py-3 px-4">EMPLOYEE / PARTY.</th>
                      <th className="py-3 px-4">DEPARTMENT.</th>
                      <th className="py-3 px-4 text-center">TYPE.</th>
                      <th className="py-3 px-4 text-right">EARNING.</th>
                      <th className="py-3 px-4 text-right">DEDUCTION.</th>
                      <th className="py-3 px-4 text-right">NET SALARY.</th>
                      <th className="py-3 px-4 text-right">ADVANCE PAYMENT.</th>
                      <th className="py-3 px-4 text-right">NET PAYABLE.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05] text-xs">
                    {items.length === 0 ? (
                      <tr>
                        <td
                          colSpan={10}
                          className="py-12 text-center text-slate-400"
                        >
                          No active employees found for this period.
                        </td>
                      </tr>
                    ) : (
                      items.map((it, idx) => (
                        <tr
                          key={it.id}
                          className="hover:bg-[#FFFDF7] dark:hover:bg-white/[0.02]"
                        >
                          <td className="py-3 px-4 text-center font-mono text-slate-400">
                            {idx + 1}
                          </td>
                          <td className="py-3 px-4 font-mono">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border border-[#E8C16D]/30 bg-[#FEFAEE] dark:bg-[#E8C16D]/10 text-[#6A4D1D] dark:text-[#E8C16D]">
                              {it.employeeId}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-semibold text-[#0A0E1A] dark:text-white">
                            {it.fullName}
                          </td>
                          <td className="py-3 px-4 text-slate-500 dark:text-slate-300">
                            {it.department || "—"}
                          </td>
                          <td className="py-3 px-4 text-center capitalize text-slate-600 dark:text-slate-300">
                            {it.type}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                            {fmtMoney(it.earning)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-semibold text-rose-500 dark:text-rose-400 whitespace-nowrap">
                            {fmtMoney(it.deduction, true)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-semibold text-sky-600 dark:text-sky-400 whitespace-nowrap">
                            {fmtMoney(it.netSalary)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-semibold text-amber-600 dark:text-amber-400 whitespace-nowrap">
                            {fmtMoney(it.advancePayment)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-bold text-[#B88728] dark:text-[#E8C16D] whitespace-nowrap">
                            {fmtMoney(it.netPayable)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
