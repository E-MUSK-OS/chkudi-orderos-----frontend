"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Banknote,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Columns3,
  Eye,
  Filter,
  MoreHorizontal,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Wallet,
} from "lucide-react";
import ExcelJS from "exceljs";
import { toast } from "sonner";
import DashboardLayout from "@/components/Dashboard/layout/DashboardLayout";
import SearchBar from "@/components/ui/SearchBar";
import Modal from "@/components/ui/Modal";
import ThemeSelectDropdown, {
  ThemeSelectOption,
} from "@/components/ui/ThemeSelectDropdown";
import {
  RemunerationSalaryRun,
  reportService,
} from "../services/report.service";

type OptionalColKey =
  | "parties"
  | "type"
  | "earning"
  | "deduction"
  | "netSalary"
  | "advancePayment"
  | "netPayable"
  | "status";

const COLUMN_DEFS: { key: OptionalColKey; label: string }[] = [
  { key: "parties", label: "Parties" },
  { key: "type", label: "Type" },
  { key: "earning", label: "Earning" },
  { key: "deduction", label: "Deduction" },
  { key: "netSalary", label: "Net Salary" },
  { key: "advancePayment", label: "Advance Payment" },
  { key: "netPayable", label: "Net Payable" },
  { key: "status", label: "Status" },
];

const STATUS_OPTIONS: ThemeSelectOption[] = [
  { value: "All", label: "All Status" },
  { value: "Pending", label: "Pending" },
  { value: "Confirmed", label: "Confirmed" },
];

const LIMIT_OPTIONS: ThemeSelectOption[] = [
  { value: "20", label: "20" },
  { value: "50", label: "50" },
  { value: "100", label: "100" },
];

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

export default function RemunerationSalaryReportView() {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"All" | "Pending" | "Confirmed">("All");
  const [showFilters, setShowFilters] = useState(false);
  const [columnsMenuOpen, setColumnsMenuOpen] = useState(false);
  const [visibleCols, setVisibleCols] = useState<Record<OptionalColKey, boolean>>({
    parties: true,
    type: true,
    earning: true,
    deduction: true,
    netSalary: true,
    advancePayment: true,
    netPayable: true,
    status: true,
  });

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<RemunerationSalaryRun[]>([]);
  const [total, setTotal] = useState(0);

  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [detailRun, setDetailRun] = useState<RemunerationSalaryRun | null>(null);

  const fetchRuns = useCallback(async () => {
    try {
      setLoading(true);
      const data = await reportService.getRemunerationSalaryRuns({
        search,
        status: statusFilter,
        page,
        limit,
      });
      setRows(data.rows || []);
      setTotal(data.total || 0);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load remuneration & salary reports");
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, page, limit]);

  useEffect(() => {
    fetchRuns();
  }, [fetchRuns]);

  const handleResetFilters = () => {
    setSearch("");
    setStatusFilter("All");
    setPage(1);
  };

  const handleToggleStatus = async (run: RemunerationSalaryRun) => {
    const nextStatus = run.status === "Confirmed" ? "Pending" : "Confirmed";
    try {
      await reportService.updateRemunerationSalaryStatus(run.id, nextStatus);
      toast.success(`Report marked as ${nextStatus}.`);
      setOpenMenuId(null);
      fetchRuns();
    } catch (err: any) {
      toast.error(err?.message || "Failed to update status");
    }
  };

  const handleDelete = async (run: RemunerationSalaryRun) => {
    try {
      await reportService.deleteRemunerationSalary(run.id);
      toast.success("Salary report deleted.");
      setOpenMenuId(null);
      fetchRuns();
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete report");
    }
  };

  const handleExportBankReport = async (run: RemunerationSalaryRun) => {
    const runItems = run.items || [];
    if (runItems.length === 0) {
      toast.info("No employee items found in this report.");
      return;
    }
    try {
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet("Bank Report");
      const headers = [
        "No.",
        "Emp ID",
        "Employee Name",
        "Account Holder",
        "Bank Name",
        "Account Number",
        "IFSC Code",
        "Type",
        "Net Payable",
      ];
      const headerRow = ws.addRow(headers);
      headerRow.font = { bold: true, size: 11 };
      headerRow.height = 22;
      headerRow.eachCell((cell) => {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFFEF3C7" },
        };
        cell.border = {
          top: { style: "thin", color: { argb: "FFD1D5DB" } },
          bottom: { style: "thin", color: { argb: "FF9CA3AF" } },
          left: { style: "thin", color: { argb: "FFE5E7EB" } },
          right: { style: "thin", color: { argb: "FFE5E7EB" } },
        };
      });

      runItems.forEach((it, idx) => {
        const r = ws.addRow([
          idx + 1,
          it.employeeId || "",
          it.fullName || "",
          it.accountHolderName || it.fullName || "",
          it.bankName || "",
          it.accountNumber || "",
          it.ifscCode || "",
          it.type || "",
          Number(it.netPayable || 0),
        ]);
        const amtCell = r.getCell(9);
        amtCell.numFmt = '"₹"#,##,##0.00';
        amtCell.alignment = { horizontal: "right" };
      });

      const totalNet = runItems.reduce((s, it) => s + Number(it.netPayable || 0), 0);
      const totalRow = ws.addRow(["TOTAL", "", "", "", "", "", "", "", totalNet]);
      totalRow.font = { bold: true };
      totalRow.getCell(9).numFmt = '"₹"#,##,##0.00';
      totalRow.getCell(9).alignment = { horizontal: "right" };

      ws.columns.forEach((col, i) => {
        col.width = i === 0 ? 8 : i === 2 || i === 3 ? 24 : 18;
      });

      const buffer = await wb.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `bank-salary-report-${run.periodLabel.replace(/\s+/g, "")}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      setOpenMenuId(null);
      toast.success("Exported Bank Report Excel.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to export Bank Report");
    }
  };

  const toggleColumn = (key: OptionalColKey) => {
    setVisibleCols((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const totalPages = Math.max(1, Math.ceil(total / limit));
  const startEntry = total === 0 ? 0 : (page - 1) * limit + 1;
  const endEntry = Math.min(total, page * limit);

  return (
    <DashboardLayout title="Remuneration & Salary Report">
      <div className="flex flex-col gap-6">
        {/* Header Card matching allui.md */}
        <div className="shrink-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] p-3.5 min-[375px]:p-4 min-[425px]:p-5 md:p-7 flex flex-col md:flex-row md:items-center md:justify-between gap-4 shadow-sm">
          <div className="flex items-center gap-3.5 sm:gap-4 min-w-0 flex-1">
            <div className="grid h-10 w-10 min-[375px]:h-11 min-[375px]:w-11 min-[425px]:h-12 min-[425px]:w-12 md:h-14 md:w-14 place-items-center rounded-2xl bg-[#FFF9EC] text-[#B88728] border border-[#E8C16D]/30 shrink-0 dark:bg-[#1A160E] dark:text-[#E8C16D]">
              <Wallet className="h-5 w-5 min-[425px]:h-6 min-[425px]:w-6 md:h-7 md:w-7" />
            </div>
            <div className="min-w-0 flex-1 space-y-1.5">
              <h1 className="text-base min-[375px]:text-lg min-[425px]:text-xl md:text-[22px] lg:text-[24px] xl:text-[26px] font-black tracking-tight text-[#0A0E1A] dark:text-white truncate">
                Remuneration &amp; Salary Report
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                Manage remuneration &amp; salaried payroll periods
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              router.push("/dashboard/report/account/remuneration-salary/new")
            }
            className="inline-flex w-full md:w-auto items-center justify-center gap-1.5 h-10 sm:h-11 px-4 rounded-2xl bg-[#E8C16D] hover:bg-[#d4af5a] dark:bg-[#F5C451] dark:hover:bg-[#e0b040] text-[#0A0E1A] dark:text-[#080B11] text-xs sm:text-sm font-bold shadow-xs cursor-pointer transition active:scale-[0.98] shrink-0 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>New Salary</span>
          </button>
        </div>

        {/* Unified Table Card matching allui.md */}
        <div className="rounded-2xl sm:rounded-3xl border border-[#E7E0D2] dark:border-white/[0.08] bg-white dark:bg-[#0F1626] shadow-sm flex flex-col min-h-[72vh] overflow-hidden">
          {/* Integrated Top-Right Toolbar */}
          <div className="px-4 sm:px-5 py-3.5 border-b border-[#E7E0D2] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-2.5">
            {showFilters ? (
              <div className="flex items-center gap-2 flex-wrap">
                <ThemeSelectDropdown
                  value={statusFilter}
                  onChange={(v) => {
                    setStatusFilter((v as "All" | "Pending" | "Confirmed") || "All");
                    setPage(1);
                  }}
                  options={STATUS_OPTIONS}
                  placeholder="Status"
                  className="w-40"
                  buttonClassName="w-full justify-between h-10 sm:h-11 px-3.5 text-xs sm:text-sm rounded-2xl border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-[#0A0E1A] dark:text-white"
                />
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-3.5 rounded-2xl border border-rose-500/30 bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 text-xs sm:text-sm font-semibold cursor-pointer transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              </div>
            ) : (
              <div />
            )}

            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full sm:w-auto sm:ml-auto">
              <SearchBar
                value={search}
                onChange={(val) => {
                  setSearch(val);
                  setPage(1);
                }}
                placeholder="Global search..."
                ariaLabel="Global search"
                className="w-full min-w-0 sm:flex-none sm:w-60"
              />

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setColumnsMenuOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 h-10 sm:h-11 px-3.5 rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-xs sm:text-sm font-semibold text-[#0A0E1A] dark:text-white hover:border-[#E8C16D] cursor-pointer transition"
                >
                  <Columns3 className="w-4 h-4 text-[#B88728] dark:text-[#E8C16D]" />
                  <span>Columns</span>
                </button>
                {columnsMenuOpen && (
                  <div className="absolute right-0 mt-1.5 w-44 rounded-2xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] shadow-xl p-1.5 z-30">
                    {COLUMN_DEFS.map((col) => (
                      <label
                        key={col.key}
                        className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs text-[#0A0E1A] dark:text-slate-200 hover:bg-[#FAF8F4] dark:hover:bg-white/[0.05] cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={visibleCols[col.key]}
                          onChange={() => toggleColumn(col.key)}
                          className="rounded border-slate-300 text-[#E8C16D] focus:ring-0"
                        />
                        <span>{col.label}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowFilters((prev) => !prev)}
                className={`inline-flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-2xl border cursor-pointer transition ${
                  showFilters || statusFilter !== "All"
                    ? "border-[#E8C16D] bg-[#FFF9EC] dark:bg-[#E8C16D]/15 text-[#B88728] dark:text-[#E8C16D]"
                    : "border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080B11] text-slate-400 hover:border-[#E8C16D]"
                }`}
                title="Toggle filters"
              >
                <Filter className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="overflow-x-auto custom-scrollbar flex-1">
            <table className="w-full text-left border-collapse min-w-[1020px] font-sans">
              <thead>
 <tr className="border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] text-xs sm:text-sm font-bold tracking-wider text-[#6A4D1D] dark:text-[#E8C16D] divide-x divide-[#E7E0D2]/70 dark:divide-white/[0.06]">
 <th className="py-2.5 sm:py-3 px-3.5 text-left w-12">No.</th>
 <th className="py-2.5 sm:py-3 px-3.5 text-left">Period</th>
 {visibleCols.parties && (
 <th className="py-2.5 sm:py-3 px-3.5 text-left">Parties</th>
 )}
 {visibleCols.type && (
 <th className="py-2.5 sm:py-3 px-3.5 text-left">Type</th>
 )}
 {visibleCols.earning && (
 <th className="py-2.5 sm:py-3 px-3.5 text-left">Earning</th>
 )}
 {visibleCols.deduction && (
 <th className="py-2.5 sm:py-3 px-3.5 text-left">Deduction</th>
 )}
 {visibleCols.netSalary && (
 <th className="py-2.5 sm:py-3 px-3.5 text-left">Net Salary</th>
 )}
 {visibleCols.advancePayment && (
 <th className="py-2.5 sm:py-3 px-3.5 text-left">Advance Payment</th>
 )}
 {visibleCols.netPayable && (
 <th className="py-2.5 sm:py-3 px-3.5 text-left">Net Payable</th>
 )}
 {visibleCols.status && (
 <th className="py-2.5 sm:py-3 px-3.5 text-left">Status</th>
 )}
 <th className="py-2.5 sm:py-3 px-3.5 text-left w-14" />
 </tr>
 </thead>
              <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.06] text-xs sm:text-sm bg-white dark:bg-[#0F1626]">
                {loading ? (
                  <tr>
                    <td
                      colSpan={11}
                      className="py-20 text-center text-slate-400 text-xs"
                    >
                      Loading remuneration &amp; salary reports...
                    </td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={11}
                      className="py-20 text-center text-slate-400 text-xs"
                    >
                      No remuneration &amp; salary reports found. Click{" "}
                      <span className="font-bold text-[#B88728] dark:text-[#E8C16D]">
                        + New Salary
                      </span>{" "}
                      to generate one.
                    </td>
                  </tr>
                ) : (
                  rows.map((run, idx) => (
                    <tr
                      key={run.id}
                      className="hover:bg-[#FFFDF7] dark:hover:bg-white/[0.02] transition-colors divide-x divide-[#E7E0D2]/50 dark:divide-white/[0.06]"
                    >
                      <td className="py-2.5 px-3.5 text-left font-mono text-slate-500 dark:text-slate-400">
                        {(page - 1) * limit + idx + 1}
                      </td>
                      <td className="py-2.5 px-3.5 font-medium whitespace-nowrap text-left">
                        <button
                          type="button"
                          onClick={() =>
                            router.push(
                              `/dashboard/report/account/remuneration-salary/${run.id}`
                            )
                          }
                          className="text-[#0A0E1A] dark:text-white hover:text-[#B88728] dark:hover:text-[#E8C16D] hover:underline font-medium cursor-pointer transition-colors"
                        >
                          {run.periodLabel}
                        </button>
                      </td>
                      {visibleCols.parties && (
                        <td className="py-2.5 px-3.5 text-left font-mono font-semibold text-[#0A0E1A] dark:text-white">
                          {run.partiesCount}
                        </td>
                      )}
                      {visibleCols.type && (
                        <td className="py-2.5 px-3.5 text-left text-[11px] leading-5 text-slate-600 dark:text-slate-300">
                          <div>remuneration</div>
                          <div>salaried</div>
                        </td>
                      )}
                      {visibleCols.earning && (
                        <td className="py-2.5 px-3.5 text-left font-mono text-[11px] leading-5 font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                          <div>{fmtMoney(run.remunerationEarning)}</div>
                          <div>{fmtMoney(run.salariedEarning)}</div>
                        </td>
                      )}
                      {visibleCols.deduction && (
                        <td className="py-2.5 px-3.5 text-left font-mono text-[11px] leading-5 font-semibold text-rose-500 dark:text-rose-400 whitespace-nowrap">
                          <div>{fmtMoney(run.remunerationDeduction, true)}</div>
                          <div>{fmtMoney(run.salariedDeduction, true)}</div>
                        </td>
                      )}
                      {visibleCols.netSalary && (
                        <td className="py-2.5 px-3.5 text-left font-mono text-[11px] leading-5 font-semibold text-sky-600 dark:text-sky-400 whitespace-nowrap">
                          <div>{fmtMoney(run.remunerationNetSalary)}</div>
                          <div>{fmtMoney(run.salariedNetSalary)}</div>
                        </td>
                      )}
                      {visibleCols.advancePayment && (
                        <td className="py-2.5 px-3.5 text-left font-mono text-[11px] leading-5 font-semibold text-amber-600 dark:text-amber-400 whitespace-nowrap">
                          <div>{fmtMoney(run.remunerationAdvance)}</div>
                          <div>{fmtMoney(run.salariedAdvance)}</div>
                        </td>
                      )}
                      {visibleCols.netPayable && (
                        <td className="py-2.5 px-3.5 text-left font-mono text-[11px] leading-5 font-semibold text-sky-600 dark:text-sky-400 whitespace-nowrap">
                          <div>{fmtMoney(run.remunerationNetPayable)}</div>
                          <div>{fmtMoney(run.salariedNetPayable)}</div>
                        </td>
                      )}
                      {visibleCols.status && (
                        <td className="py-2.5 px-3.5 text-left whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                              run.status === "Confirmed"
                                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                                : "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30"
                            }`}
                          >
                            {run.status}
                          </span>
                        </td>
                      )}
                      <td className="py-2.5 px-3.5 text-left relative">
                        <button
                          type="button"
                          onClick={() =>
                            setOpenMenuId(openMenuId === run.id ? null : run.id)
                          }
                          className="inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-xl text-slate-400 hover:text-[#E8C16D] hover:bg-[#FEFAEE] dark:hover:bg-white/[0.06] cursor-pointer"
                        >
                          <MoreHorizontal className="w-4 h-4" />
                        </button>
                        {openMenuId === run.id && (
                          <div className="absolute right-6 top-9 w-44 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#0F1626] shadow-xl py-1 z-30 text-left">
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                router.push(
                                  `/dashboard/report/account/remuneration-salary/${run.id}`
                                );
                              }}
                              className="w-full flex items-center gap-2.5 px-3 py-1.5 text-xs text-[#0A0E1A] dark:text-slate-200 hover:bg-[#FAF8F4] dark:hover:bg-white/[0.05] cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5 text-slate-400" />
                              <span>View</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleExportBankReport(run)}
                              className="w-full flex items-center gap-2.5 px-3 py-1.5 text-xs text-[#0A0E1A] dark:text-slate-200 hover:bg-[#FAF8F4] dark:hover:bg-white/[0.05] cursor-pointer"
                            >
                              <Banknote className="w-3.5 h-3.5 text-slate-400" />
                              <span>Bank Report</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(run)}
                              className="w-full flex items-center gap-2.5 px-3 py-1.5 text-xs text-[#0A0E1A] dark:text-slate-200 hover:bg-[#FAF8F4] dark:hover:bg-white/[0.05] cursor-pointer"
                            >
                              {run.status === "Confirmed" ? (
                                <>
                                  <Clock className="w-3.5 h-3.5 text-amber-500" />
                                  <span>Mark Pending</span>
                                </>
                              ) : (
                                <>
                                  <CheckCircle2 className="w-3.5 h-3.5 text-slate-400" />
                                  <span>Confirm</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(run)}
                              className="w-full flex items-center gap-2.5 px-3 py-1.5 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Delete</span>
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Footer Pagination matching OrderOS UI */}
          <div className="px-4 py-3 border-t border-[#E7E0D2] dark:border-white/[0.06] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <div>
              Showing <span className="font-bold text-[#0A0E1A] dark:text-white">{startEntry}</span> -{" "}
              <span className="font-bold text-[#0A0E1A] dark:text-white">{endEntry}</span> of{" "}
              <span className="font-bold text-[#0A0E1A] dark:text-white">{total}</span> entries
            </div>

            <div className="flex flex-nowrap items-center gap-1 sm:gap-2 text-[11px] sm:text-xs">
              <span className="shrink-0">Rows:</span>
              <ThemeSelectDropdown
                value={String(limit)}
                onChange={(v) => {
                  setLimit(Number(v) || 20);
                  setPage(1);
                }}
                options={LIMIT_OPTIONS}
                className="w-14 sm:w-16 shrink-0"
                buttonClassName="h-8 sm:h-9 px-2.5 text-xs rounded-xl border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11]"
              />
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-0.5 sm:gap-1 h-8 sm:h-9 px-2.5 sm:px-3 rounded-xl bg-[#E8C16D]/80 hover:bg-[#E8C16D] text-[#0A0E1A] font-bold disabled:opacity-40 cursor-pointer transition whitespace-nowrap shrink-0"
              >
                <ChevronLeft className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                <span>Prev</span>
              </button>
              <span className="inline-flex items-center justify-center h-8 sm:h-9 px-2.5 sm:px-3 rounded-xl border border-[#E7E0D2] dark:border-white/[0.1] bg-white dark:bg-[#080B11] font-mono font-bold text-[#0A0E1A] dark:text-white whitespace-nowrap shrink-0">
                {page} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-0.5 sm:gap-1 h-8 sm:h-9 px-2.5 sm:px-3 rounded-xl bg-[#E8C16D]/80 hover:bg-[#E8C16D] text-[#0A0E1A] font-bold disabled:opacity-40 cursor-pointer transition whitespace-nowrap shrink-0"
              >
                <span>Next</span>
                <ChevronRight className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Breakdown Modal */}
        <Modal
          open={!!detailRun}
          onClose={() => setDetailRun(null)}
          title={detailRun ? `Salary Breakdown · ${detailRun.periodLabel}` : ""}
          size="xl"
        >
          {detailRun && (
            <div className="overflow-x-auto max-h-[65vh] custom-scrollbar">
              <table className="w-full text-left border-collapse text-xs font-sans">
                <thead>
 <tr className="border-b border-[#F5E6BE] dark:border-white/[0.08] bg-[#FEFAEE] dark:bg-[#080B11] text-xs sm:text-sm font-bold tracking-wider text-[#6A4D1D] dark:text-[#E8C16D]">
 <th className="py-2.5 sm:py-3 px-3 text-left">No.</th>
 <th className="py-2.5 sm:py-3 px-3 text-left">Emp ID.</th>
 <th className="py-2.5 sm:py-3 px-3 text-left">Employee / Party.</th>
 <th className="py-2.5 sm:py-3 px-3 text-left">Type.</th>
 <th className="py-2.5 sm:py-3 px-3 text-left">Earning.</th>
 <th className="py-2.5 sm:py-3 px-3 text-left">Deduction.</th>
 <th className="py-2.5 sm:py-3 px-3 text-left">Net Salary.</th>
 <th className="py-2.5 sm:py-3 px-3 text-left">Advance.</th>
 <th className="py-2.5 sm:py-3 px-3 text-left">Net Payable.</th>
 </tr>
 </thead>
                <tbody className="divide-y divide-[#E7E0D2] dark:divide-white/[0.05] bg-white dark:bg-[#0F1626] text-xs sm:text-sm">
                  {(detailRun.items || []).map((it, i) => (
                    <tr key={it.id || i}>
                      <td className="py-2 px-3 font-mono text-slate-400 text-left">{i + 1}</td>
                      <td className="py-2 px-3 font-mono text-left">{it.employeeId}</td>
                      <td className="py-2 px-3 font-medium text-left">{it.fullName}</td>
                      <td className="py-2 px-3 capitalize text-left">{it.type}</td>
                      <td className="py-2 px-3 text-left font-mono text-emerald-600 dark:text-emerald-400">
                        {fmtMoney(it.earning)}
                      </td>
                      <td className="py-2 px-3 text-left font-mono text-rose-500">
                        {fmtMoney(it.deduction, true)}
                      </td>
                      <td className="py-2 px-3 text-left font-mono text-sky-600 dark:text-sky-400">
                        {fmtMoney(it.netSalary)}
                      </td>
                      <td className="py-2 px-3 text-left font-mono text-amber-600 dark:text-amber-400">
                        {fmtMoney(it.advancePayment)}
                      </td>
                      <td className="py-2 px-3 text-left font-mono font-bold text-[#B88728] dark:text-[#E8C16D]">
                        {fmtMoney(it.netPayable)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Modal>
      </div>
    </DashboardLayout>
  );
}
